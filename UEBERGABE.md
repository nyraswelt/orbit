# Übergabe: Umzug von Orbit auf Swift

Stand: 12.12.2026 · gehört zu `SPEC.md` Version 0.15

Diese Notiz ist für Claude Code auf dem MacBook der Besitzerin. Bis Version 0.8.0 wurde Orbit in Claude-Chats in einer Cloud-Umgebung gebaut. Was dort besprochen wurde, steht hier und in `SPEC.md`. Bitte beide zuerst lesen.

## 1. Wo das Projekt steht

- **Web-App 0.8.0** ist fertig und läuft auf dem iPhone (GitHub Pages, `https://nyraswelt.github.io/orbit/`). Module und Regeln: `SPEC.md`, Abschnitte 6 bis 9.
- **Zuletzt neu in 0.8.0:** Zeiterfassung, Finanzen, Profil, Einnahme-Kalender bei Medikamenten, Papierkorb im Tagebuch.
- **Noch nicht gebaut, aber beschlossen:** die Finanzen-Erweiterung aus `SPEC.md` 7.10, Abschnitt „Geplant (0.15)“: Umbuchungen von/nach, „Geld kam aus Topf“, Fixkosten mit Topf oder Schuld verknüpfen, Sonderzahlungen, Raketenreise. Erst bauen, wenn die Besitzerin es freigibt. Ob das noch in der Web-App oder gleich in Swift passiert, entscheidet sie.

## 2. Warum Swift

Die Besitzerin möchte Puls, Schlaf und Workouts automatisch aus Apple Health bekommen, ohne etwas einzutippen. Außerdem soll Orbit auch auf der Apple Watch laufen (Training). Mit einer Web-App geht beides nicht. Weitere Gewinne: zuverlässige Erinnerungen (lokale Mitteilungen) und Ton im Stummmodus (Audio-Session „playback“).

## 3. Geräte und Werkzeuge

| Was | Stand |
|---|---|
| Mac | MacBook Pro 2019 (Intel), macOS Tahoe 26.7.3, rund 150 GB frei |
| Xcode | 26.5, mit iOS- und watchOS-Komponenten |
| iPhone | iOS 27.0.1, wenig freier Speicher, Update auf 27.2.1 vorerst nicht möglich |
| Apple Watch | watchOS 27.0 |
| Apple-Account | kostenlos (Personal Team): Installation gilt 7 Tage, höchstens 3 eigene Apps |

**Achtung Xcode-Version:** Laut Apple-Forum unterstützt Xcode 26 iOS 27 offiziell nicht. Manchmal klappt es trotzdem. Deshalb zuerst testen (Schritt 1 unten). Falls es nicht klappt:
1. Xcode 27.2 von `developer.apple.com/download/all` holen. Laut Apples Tabelle braucht es macOS Tahoe 26.6 oder neuer. Ob es auf dem Intel-Mac startet, ist noch offen, denn der App Store hat nur 26.5 angeboten.
2. Sonst Xcode 26.6 als Notlösung.

## 4. Reihenfolge

1. **Mini-Test-App** in `ios/`: zeigt nur den letzten Puls und die letzte Nacht aus Apple Health. Prüft vier Dinge auf einmal:
   - ob Xcode 26.5 auf iOS 27 installieren kann,
   - ob HealthKit mit dem kostenlosen Account geht,
   - ob die Signierung klappt,
   - wie das Vertrauen auf dem iPhone funktioniert (Einstellungen → Allgemein → VPN & Geräteverwaltung).

   Erst wenn das läuft, geht es weiter.
2. **Grundgerüst** der Swift-App: Tabs Heute, Alltag, Fitness, Mehr, Kachel-Reihenfolge wie in `modules/index.js` (`KACHELN`), Profil, Sicherung und Import.
3. **Datenimport:** Die Sicherungsdatei der Web-App (aus „Mehr → Sicherung“) einlesen. Das Format ist der Export von `core/speicher.js` (`allesExportieren`). Jede Modul-Struktur steht in `SPEC.md`.
4. **Module einzeln** übertragen, eins pro Schritt und jeweils mit Pull Request. Vorschlag: zuerst, was Health nutzt (Tages-Check, Cardio, Körper), dann der Rest.
5. **Apple Watch** erst, wenn die iPhone-App stabil läuft.
6. **Erst wenn alles da ist:** Web-App abschalten. Danach darf das Repository privat werden.

## 5. Arbeitsweise (wie bisher)

- Auf Deutsch, in einfachen Worten. Die Besitzerin programmiert nicht selbst. Jeder Schritt wird erklärt: was, warum, wie man es ausprobiert.
- **Erst die Spec, dann der Code.** Neue Wünsche zuerst in `SPEC.md` eintragen und die Version erhöhen.
- Jede Änderung als Branch und Pull Request. **Die Besitzerin übernimmt die Pull Requests selbst.** Nicht selbst mergen, außer sie sagt es ausdrücklich für einen bestimmten Pull Request.
- Daten nie löschen. Jede Strukturänderung braucht eine Migration.
- Bei Ideen erst gemeinsam überlegen. Wenn sie „noch nicht bauen“ sagt, nur besprechen.
- Ton der App: ruhig, nie mahnend. Körperwerte freiwillig und ausblendbar (`SPEC.md`, Abschnitt 2).

## 6. Privat bleibt privat

- Das Repository ist öffentlich. Hinein kommen keine persönlichen Daten, Sicherungen, Fotos, Passwörter, Schlüssel oder echten Zahlen der Besitzerin.
- Ihre privaten JSON-Dateien liegen auf dem Mac in einem eigenen Ordner außerhalb des Projekts, z. B. `~/Orbit-privat`:
  - Startdatei Zeiterfassung
  - Startdatei Finanzen
  - Medikamenten-Hinweise

  Diese Dateien nie ins Repository kopieren.
- Am 11.12.2026 wurde das Repository kurz auf privat gestellt. Daraufhin hat GitHub Pages die Web-App abgeschaltet (404-Fehler), und nach dem Zurückstellen musste Pages unter Settings → Pages neu eingeschaltet werden. Deshalb bleibt es öffentlich, bis die Web-App nicht mehr gebraucht wird.

## 7. Noch offen

- Resturlaub ins neue Jahr übertragen? Bis dahin gibt es keine Übertragung.
- Ob der Medien-Ton in der Web-App im Stummmodus hilft, ist noch nicht bestätigt.
- Welche Xcode-Version am Ende genutzt wird (siehe 3).
- Die Browser-Tests (Playwright) aus der Cloud-Umgebung liegen nicht im Repository. Für Swift braucht es eigene Tests.
