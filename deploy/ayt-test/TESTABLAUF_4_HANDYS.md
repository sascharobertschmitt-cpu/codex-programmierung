# Testablauf: vier echte Smartphones

Voraussetzung: Teststand ist deployt (`README.md`), Adresse `BASIS`, Einladungsschlüssel `SCHLÜSSEL`. Dauer etwa 60 bis 90 Minuten.

## Vorbereitung

- 4 Handys, möglichst gemischt: mindestens 1 iPhone (Safari) und 1 Android (Chrome), davon ein älteres Gerät. Bildschirm bleibt an, Energiesparmodus aus, Hochformat.
- Mix aus WLAN und Mobilfunk (mindestens ein Handy im Mobilnetz).
- Ein Gerät ist Host (Tester A). Notiere je Gerät: Modell, OS, Browser, Netz.

## Ablauf

1. **Host** öffnet `BASIS/play/ayt/?key=SCHLÜSSEL&perf=1`, wählt Namen, legt das Spiel an. Prüfe: Seite lädt über HTTPS, Schloss sichtbar.
2. **Gäste B, C, D** öffnen den Einladungslink aus der Lobby (`BASIS/play/ayt/?code=CODE`). Optional C und D mit `&perf=1`. Prüfe: Lobby zeigt alle vier, Link enthält keinen Schlüssel.
3. **Ladevorgang**: Zeit bis zur 3D-Szene je Handy notieren. Bei Fehler Umschalter 2D testen.
4. **Spielen**: mindestens 10 Runden bis zum Ende. Dabei bewusst auslösen: Würfeln, Kaufen, Ausbau, Gebühr, ein Duell, ein Minispiel, Level-Verteilung.
5. **Synchronität**: nach Runde 3, 6 und am Ende auf allen vier Handys prüfen, ob Besitzer, Stufen, Kontostand und Aktiver gleich sind.
6. **Zeitlimit**: ein Handy lässt einmal die Frist ablaufen (würfeln nicht antippen). Erwartet: Zug läuft automatisch weiter, alle sehen dasselbe.
7. **Reconnect**: Gast C schließt den Browser komplett, wartet 30 s, öffnet denselben Link neu. Erwartet: gleicher Platz, Spielstand stimmt. Danach Gast D: Flugmodus 20 s an und aus.
8. **Wechsel der App**: ein Handy 60 s in den Hintergrund legen, zurückkehren.
9. **Panel** (Handys mit `perf=1`): Verlauf FPS, Median, 95. Perzentil, Speicher, API-Zeit (Median, p95), Verbindungsstatus. Am Ende „Gesamtbericht kopieren“ und einfügen.
10. **Ende**: Siegerbildschirm auf allen vier gleich? Neues Spiel anlegen geht? 

## Erfassen und Berichten

Pro Handy: Modell/OS/Browser/Netz, Ladezeit bis 3D, FPS-Median und p95, API-Median/p95, auffällige Ruckler, Abstürze, Erwärmung, Akku-Verbrauch in Prozent, Ergebnis Reconnect, Fehlermeldungen (Screenshot).
Gesamt: Spieldauer, Rundenzahl, Synchronitätsabweichungen (ja/nein mit Screenshots), subjektive Wartezeit nach Aktionen, offene Fehler.

## Abbruchkriterien

Bei Abstürzen, dauerhaft abweichendem Spielstand oder mehr als 5 s Wartezeit nach jeder Aktion: Test stoppen, Bericht senden. Kein Fix auf Verdacht.

## Aufräumen

Nach dem Test Secret löschen oder rotieren (`README.md`).
