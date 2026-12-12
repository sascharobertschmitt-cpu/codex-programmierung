# Statusbericht Hochzeitsapp-S-L (Stand 12.12.2026)

Repo: `sascharobertschmitt-cpu/Hochzeitsapp-S-L`. Stack: Next.js 16, Postgres (Neon, Schema `wedding_app`), Vercel, Google-OAuth-Admin-Login. Einzelner Mandant `sascha-und-luna`. Cateringstichtag bleibt leer (Eintrag manuell durch Sascha).

## 1. Produktiv (main = `abd0970`, Deployment `dpl_EwBaTZGTU48iVNG1fq1bm3t23Db8`, READY, keine Runtime-Fehler)
- **WP-06 Raumplanung** (ROOM-01..05): Maßstab, Druck, Varianten, Warnungen, Katalog. Migrationen 020/021. Commit `62cd9a8`.
- **WP-07** (CAT-01 Catering-CSV mit Einwilligungsprüfung und Audit, CAT-02 Cateringstichtag, SCH-01 Ablauf über Mitternacht und benannte Helfer, SCH-02 Helferdruck, Telefon standardmäßig aus). Migration 022 produktiv, Daten unverändert (30 Haushalte, 0 Gäste, Stichtag NULL).
- Produktion hat 0 Gäste, 0 Aufgaben, 0 Ablaufpunkte. Die inhaltlichen Funktionen sind dort noch nie mit Daten benutzt worden.

## 2. Nicht produktiv: Branch `feature/security-hardening` (`7078f16`)
- Schutz-Header (CSP `frame-ancestors 'none'`, X-Frame-Options, nosniff, Referrer-, Permissions-Policy, COOP).
- `APP_ORIGIN` konfigurierbar (nur reiner https-Origin, sonst Fallback Produktion). Damit Preview-Login möglich.
- Abgelaufene Admin-Sessions werden beim Logout und Login gelöscht. Audit-Eintrag der Druckseiten entprellt (60 s).
- `npm audit fix`: 0 bekannte Lücken (prod).
- `m2-audit` repariert: 32/32 PASS (vorher 24 PASS, 5 GAP, 3 FAIL durch veraltete Selektoren). Baseline-Datei unverändert.
- Lokal alles grün: m1 36/36, wp03b/04/04b je 13/13, wp05 19/19, wp06 20/20, wp07 32/32, security 5/5, Unit-Tests, tsc, Build.

## 3. Neon (Projekt `nameless-moon-96470016`, 10 Branches, Limit voll)
- Gelöscht (jeweils freigegeben): `restore-test-wp03b`, `admin-dashboard-abnahme`, `gaeste-abnahme-test`.
- Backups: `backup-pre-wp07-20261211`, `backup-pre-wp06-20261211` (bleibt bis WP-06-Live-Abnahme), wp05, wp04b, wp04, wp03b, m1-wp02. Dazu `wurstwasser-test` (anderes Projekt, nicht anfassen).
- Neuer Testbranch `abnahme-wp07-20261211` mit synthetischen ZZ-TEST-Daten. Eigene Rolle `preview_app`: kein Superuser, nur DML auf `wedding_app`, `CREATE TABLE` abgelehnt (geprüft). Produktions-Zugangsdaten betroffen: nein.

## 4. Vercel
- Preview-Variablen nur für Branch `feature/security-hardening`: `DATABASE_URL` (sensitive, Testbranch), `APP_ORIGIN` (Branch-Alias-URL). Google-Variablen von Sascha gesetzt. Preview `dpl_6kcDVnJCMhLjJkP3cSDi1ExM3XEV` READY. Geprüft: Health 200, Header vorhanden, CSV ohne Login 403.
- Stufe A (freigegeben, von Sascha erledigt): `MEDIA_UPLOAD_SECRET` und die Preview-`DATABASE_URL` für `docs/project-foundation` und `claude/admin-produktionsreif` sind nicht mehr vorhanden.
- Noch vorhanden: Preview-`DATABASE_URL` für `claude/gaeste-produktionsreif` (zeigt auf den gelöschten Branch, wirkungslos, nicht Teil von Stufe A, zum Löschen empfohlen).
- Auffällig: `GOOGLE_CLIENT_ID/SECRET` existieren zusätzlich ohne Branch-Bindung für alle Previews. Sinnvoll wäre die Beschränkung auf `feature/security-hardening`.
- Stufe B (DB-Passwort-Rotation) nicht freigegeben. Entfällt voraussichtlich, falls der gelöschte `docs/project-foundation`-Wert nicht auf `ep-little-night-bg54s6s5` zeigte (nicht mehr prüfbar, ob er es tat; Sascha hat ihn vor dem Löschen angesehen).

## 5. Nächste Schritte
1. **Preview-Abnahme (Sascha, eingeloggt)** mit `docs/WP07_LIVE_ACCEPTANCE.md` und `docs/PREVIEW_SETUP_MANUAL.md`: CSV mit Einwilligung/Widerruf, Mitternachtsablauf, Helferkonflikt, Helferdruck mit/ohne Telefon, mobil, Audit-Einträge. Zusätzlich Google-Login auf der Preview.
2. Bei Erfolg: Freigabe für Merge `feature/security-hardening` nach `main` und Produktiv-Deployment. Danach Header auf Produktion prüfen.
3. Live-Abnahme WP-06 und WP-07 auf Produktion (nur lesend, keine künstlichen Daten). Danach `backup-pre-wp06` freigeben.
4. Aufräumen nach Abnahme: Preview-Variablen, Google-Test-Client und Redirect-URI, Neon-Rolle `preview_app`, Branch `abnahme-wp07-20261211` (nur mit Freigabe).
5. Echte Daten pflegen: Stichtag, Gäste, Raummaße.

## 6. Nicht getestet
Google-Callback, Preview mit Login und Daten, echte Geräte, Papier/PDF-Druck, CSV in Excel, Barrierefreiheit, Neon-Restore.

## 7. Rollback
App: Vercel-Rollback auf `dpl_zUraVCyxFcUGk1rWuKt3uzPcgnv2` (WP-06). Schema 022: verlustfrei zurückbaubar, solange keine Helfer oder Folgetag-Ablaufpunkte existieren. Daten: Neon-Restore aus `backup-pre-wp07-20261211` (ungetestet).

## 8. Offene Entscheidungen
Stufe B nein/ja. Merge und Deployment nach Preview-Abnahme. Welche alten Backup-Branches für künftige Slots weichen dürfen (Empfehlung: `backup-pre-m1-wp02-20261211`).
