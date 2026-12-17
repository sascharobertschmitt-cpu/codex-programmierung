# AFTERHOURS Teststand (WP03)

Isolierte Multiplayer-Testumgebung für 2 bis 8 echte Smartphones. **Nichts hiervon ist deployt.** Freigabe der Hosting-Lösung steht aus.

Eigener Cloudflare-Worker `afterhours-test` mit einem SQLite-Durable-Object je Raum. Er nutzt `ayt-room.js` und den Batch-A-Reducer unverändert, nur die Ablage ist ausgetauscht (Datei je Raum lokal, Durable Object im Hosting). Er hat nichts mit dem Produktions-Worker `codex-programmierung`, `main`, Build 9.2 oder Supabase zu tun. Dieser Ordner liegt bewusst außerhalb von `aal-you-ready/`, weil dessen Inhalt bei einem Merge auf `main` produktiv ausgeliefert wird.

## Was der Owner freigeben bzw. bereitstellen muss

1. **Freigabe der Hosting-Lösung** (Cloudflare Workers Free + Durable Objects, 0 EUR). Siehe `HOSTING_ENTSCHEIDUNG.md`.
2. **Cloudflare-Konto** (Free reicht, keine Karte nötig) und einen Zugang für das Deployment, entweder
   - selbst auf dem eigenen Rechner ausführen (Schritte unten), oder
   - einen API-Token mit nur den Rechten *Workers Scripts: Edit* und *Account Settings: Read* für dieses Konto erstellen. Den Token nie in Chat oder Repo einfügen.
3. **Einladungsschlüssel** selbst wählen (mindestens 12 Zeichen), nur als Secret setzen.
4. Danach Echtgeräte-Test mit vier Handys (`TESTABLAUF_4_HANDYS.md`).

## Deployment (auf dem Rechner des Owners)

```bash
git checkout feature/ayr-integration && git pull
cd deploy/ayt-test
npm i -D wrangler            # oder: npx wrangler
# Babylon.js 7.54.3 lokal bereitstellen (wird mit ausgeliefert, kein CDN nötig):
mkdir -p /tmp/bb && cd /tmp/bb && npm i babylonjs@7.54.3 babylonjs-loaders@7.54.3 && cd -
BABYLON_NM=/tmp/bb/node_modules node build-public.mjs     # baut ./public (112 Dateien, ca. 33 MB, gitignoriert)
npx wrangler login
npx wrangler secret put AYT_CREATE_KEY                   # Einladungsschlüssel eingeben
npx wrangler deploy
```

Ergebnis: `https://afterhours-test.<konto>.workers.dev` (HTTPS automatisch). Ohne gesetztes Secret kann niemand ein Spiel anlegen (fail closed).

## Links

- **Host-Link** (nur für dich, legt das Spiel an): `https://afterhours-test.<konto>.workers.dev/play/ayt/?key=<SCHLÜSSEL>`
- **Mit Messpanel**: zusätzlich `&perf=1`
- **Einladungslink** (enthält nie den Schlüssel): `https://afterhours-test.<konto>.workers.dev/play/ayt/?code=<CODE>`. Die App zeigt ihn in der Lobby. Die Adresse wird nach dem Beitritt von `key` und `code` bereinigt.
- Gäste können mit dem Code auch ohne Schlüssel beitreten, aber kein Spiel anlegen.

## Nach dem Test

- Secret rotieren oder löschen: `npx wrangler secret delete AYT_CREATE_KEY` (danach ist die Raumanlage gesperrt).
- Räume ohne Aktivität löscht der Worker nach 24 Stunden selbst. Alles entfernen: `npx wrangler delete`.
- Optional (Dashboard): WAF/Rate-Limiting-Regel auf `/api/ayt/join`, um Code-Raten zu bremsen.

## Grenzen im Free-Tarif (Stand der Recherche vom 17.12.2026, vor dem Deploy erneut prüfen)

- Worker-Anfragen: 100.000 pro Tag, 10 ms CPU je Anfrage. Statische Dateien zählen nicht.
- Ein Handy fragt etwa alle 1,8 s ab, rund 2.000 Anfragen je Handy und Stunde. Vier Handys über 90 Minuten liegen deutlich unter dem Tageslimit. Bei Überschreitung schlagen Anfragen fehl, es wird nichts berechnet.
- SQLite-Durable-Objects sind im Free-Tarif enthalten (Speicher und Laufzeit mit eigenen Tageslimits, hier weit unterschritten: größter Raum rund 70 KiB).

## Dateien

- `wrangler.jsonc`: Worker, Assets, Durable-Object-Bindung
- `src/worker.js`: Eingang, Prüfung, Weiterleitung an den Raum
- `src/room-do.js`: ein Durable Object je Raum (Serialisierung, Persistenz, 24-h-Aufräumen)
- `build-public.mjs`: baut `public/` aus dem Repo, rührt keine Quelldateien an
