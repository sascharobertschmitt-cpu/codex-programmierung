# AFTERHOURS – Entwurf Server-Vertrag (NICHT angewendet)

Status: Entwurf aus dem lokalen Reducer (`play/js/game-state.js`). **Kein SQL, keine Migration, keine Produktion.** Zweck: Batch C übernimmt Aktionen/Zustand 1:1 und setzt sie serverautoritativ um. Vor Umsetzung: Backup + isolierte Test-DB (WP01).

## Prinzipien
- Server besitzt Raum, aktuellen Spieler, Zufall, Kasse, XP, Besitz, Duellergebnis. Client sendet nur Absichten.
- Jede Aktion: `id` (UUID/ID-Muster `[A-Za-z0-9_.:-]{1,64}`, wiederholungssicher), optional `expectedRevision`. Wiederholte ID = Erfolg ohne Wirkung. Falsche Revision = `stale_revision`.
- Verboten in Aktionen: `price, cost, amount, cash, fee, roll, dice, xp, reward, rent, level` (Ablehnung `client_value_not_allowed`).
- Mitgliedschaft/Token-Prüfung vor jeder Änderung; Zeilensperre je Raum; eine Transaktion je Aktion; Snapshot mit `revision` zurück.

## Aktionen (Parameter → Fehlercodes)
| Typ | Parameter | Wer | Phase | Fehler |
|---|---|---|---|---|
| roll | – | aktueller Spieler | roll | wrong_phase, not_your_turn |
| buy / decline | – | aktueller Spieler | buy | wrong_phase, not_your_turn, already_owned, insufficient_funds |
| upgrade | siteId | aktueller Spieler | manage | unknown_site, not_owner, max_tier, upgrade_limit, insufficient_funds |
| end_turn | – | aktueller Spieler | manage | wrong_phase, not_your_turn |
| battle_challenge / battle_skip | opponentId | aktueller Spieler | battle_pick | unknown_opponent, self_duel, opponent_used_this_round |
| battle_choose | useMagic | Duellteilnehmer | battle | not_participant, already_chosen, invalid_choice, no_magic_charge |
| minigame_result | matchId, gameId, scores{playerId: 0..max\|null} | Host/aktueller Spieler | minigame | wrong_match, wrong_game, not_participant, invalid_score |
| minigame_cancel | matchId | Host | minigame | wrong_match |
| allocate | stat | jeder Spieler | außer Duell des Spielers | unknown_stat, no_points, stat_cap, locked_in_battle |
| timeout | – | nur `system` | jede | system_only |

## Zustand (Auszug, siehe `createGame`)
`version, boardId('ayt-40'), seed, rng, revision, config, rounds, round, seat, order[], players{id:{cash,pos,xp,level,points,upgrades{5},charges,turns,avatarId}}, sites{siteId:{owner,tier}}, phase, pending, turn, duelPairs{round:[pair]}, xpLedger{key:1}, applied{actionId:1}, log[], result`.
Server speichert zusätzlich Spielerbindung (Token ↔ playerId) außerhalb des öffentlichen Snapshots; Hände/Geheimnisse gibt es in Batch A nicht.

## Zu klärende Punkte für Batch C
- Duell-Magiewahl verdeckt pro Client; Frist je Wahl (derzeit `timeout`-Aktion).
- Minispiel-Ergebnisse: Server sollte Rohdaten (Zeitstempel) validieren, nicht Punkte vertrauen.
- Rechte: Tabellen nur über Funktionen; Auszahlung/XP nur im Reducer-Pfad; RLS + minimale Grants; keine Schreibrechte für `anon`.
- Persistenz von XP/Level über mehrere Partien ist nicht Teil von Batch A.
