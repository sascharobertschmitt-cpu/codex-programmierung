# WP03: Hosting-Entscheidung für den Multiplayer-Teststand

Stand 17.12.2026. **Empfehlung, keine Freigabe.** Nichts deployt, nichts gebucht.

## Analyse des vorhandenen Servers

- Transport: HTTP-POST-Polling (Client fragt etwa alle 1,8 s, Timeout 12 s, wiederholte Aktion mit gleicher Action-ID). **Kein WebSocket**, keine dauerhafte Verbindung nötig.
- Zustand: ein JSON je Raum, je Raum eine Sperre (wie `select … for update`). Fristen werden bei jeder Anfrage nachgezogen (`tick()`), es gibt keinen Hintergrundprozess.
- Spielregeln: `ayt-room.js` umhüllt den unveränderten Batch-A-Reducer. Der Server ist maßgeblich, der Client rendert nur Snapshots.
- Anforderung an Hosting: HTTPS, serialisierte Zugriffe je Raum, persistenter Speicher je Raum (überlebt Neustart), kein Schlafmodus mit Zustandsverlust.

## Optionen

| Option | Kosten | Server unverändert? | Zustand persistent | Bewertung |
|---|---|---|---|---|
| **Cloudflare Worker + SQLite-Durable-Object je Raum** | Free-Tarif, 0 EUR | Raumlogik und Reducer ja, nur Ablage getauscht (ca. 100 Zeilen Adapter) | ja, überlebt Neustart (getestet mit `wrangler dev`) | **empfohlen** |
| Fly.io (Node-Server mit Volume) | laut Recherche neuer Free-Plan mit 5 USD Guthaben im Monat (Details, Karte und Limits nicht bestätigt), sonst ca. 2 bis 3 USD/Monat | ja, vollständig | ja mit Volume | gute bezahlte oder Guthaben-Alternative |
| Render Free | 0 EUR | ja | **nein** (flüchtiges Dateisystem), Schlaf nach 15 min, ca. 1 min Kaltstart | ungeeignet |
| Vercel Hobby | 0 EUR | nein, Funktionen ohne Zustand, externer Speicher nötig | extern | Connector darf keine Projekte anlegen (403), Aufwand höher |
| Supabase (Edge Function) | – | nein | ja | nur mit eigenem Testprojekt nach Backup (WP01-Blocker), Produktion tabu |
| Produktions-Worker `codex-programmierung` | – | – | – | **nicht verwenden**, liefert bei Merge auf `main` produktiv aus |

## Warum Cloudflare Durable Objects

- Ein Objekt je Raum entspricht der vorhandenen Raumsperre: alle Anfragen eines Raums laufen nacheinander, Räume sind voneinander getrennt.
- Der Zustand liegt im Objekt, nicht im Arbeitsspeicher eines zufälligen Servers.
- HTTPS und `*.workers.dev` inklusive, statische Dateien (33 MB) kosten keine Anfragen.
- Bei Überschreiten der Free-Grenzen schlagen Anfragen fehl, es wird nichts berechnet.

## Sicherheit (umgesetzt und getestet)

- Spiel anlegen nur mit Einladungsschlüssel (Secret, nicht im Repo, fail closed). Der Einladungslink enthält ihn nie.
- Strenge Eingabeprüfung, erlaubte Felder je Aktion, 16-KB-Limit, JSON-Pflicht, Methodenprüfung.
- Zugriffstoken je Spieler und Raum (32 Hex), Token eines Raums öffnen keinen anderen.
- Rate-Limit je Token (60 Anfragen / 5 s) und Anlage-Limit.
- Serverseitig abgelehnt: gefälschte Werte (price, cash, roll, xp, level …), `__proto__`, unbekannte Felder, falscher Zug oder falsche Phase, alte Revision, doppelte Action-ID.
- Aufräumen: Räume ohne Aktivität nach 24 h.
- Statische Auslieferung: Servercode, Doku und `play/index.html` (Build 9.2) sind nicht erreichbar (404 getestet), `noindex` und Sicherheitsheader gesetzt.

## Restrisiken

1. Der 6-stellige Raumcode ist erratbar (ca. 30 Bit). Beitritt nur in der Lobby möglich, WAF-Regel empfohlen.
2. `reactionMs` im Reaktions-Minispiel misst der Client. Für eine Party akzeptiert, nicht manipulationssicher.
3. Kein Host-Wechsel und kein Rauswerfen implementiert.
4. Hosting-Fakten (Limits, Preise) stammen aus der Recherche vom 17.12.2026 und sind vor dem Deploy zu prüfen.
5. Cloudflare-Deployment selbst ist von hier nicht möglich (kein Konto-Zugang). Alles wurde mit `wrangler dev` lokal geprüft, nicht gegen die echte Plattform.

## Messergebnisse (lokal, headless, kein Gerät)

- Regel- und Mehrspielertests: `test_club_rules` 8/8, `test_takeover` 38/38, `test_ayt_multiplayer` 11/11.
- `test_ayt_hardening` gegen den Node-Server 12/12, gegen `wrangler dev` (Worker + Durable Object) 11/11, inklusive echter Frist (erste Zeitüberschreitung nach 46 s bei 45 s Vorgabe) und 6 parallelen Spielen mit 2 bis 8 Spielern.
- Neustart des Durable-Object-Hosts innerhalb der Frist: gleicher Spielstand, Token weiter gültig.
- Browsertest mit 4 Handys gegen den Worker (`test_ayt_hosted_browser.mjs`): Host-Link, Einladung ohne Schlüssel, 3D auf allen 4 gleich dem Server, Panel nur mit `?perf=1`, Neuladen mit Wiedereinstieg, keine JS-Fehler.
- FPS und Ladezeiten in diesen Tests sind Software-Rendering und **nicht aussagekräftig**.
