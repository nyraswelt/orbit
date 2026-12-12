# Hinweise für KI-Assistenten (Claude Code, Codex)

Dieses Projekt ist Orbit, eine persönliche Web-App für Alltag und Fitness, gebaut fürs iPhone.

1. **Lies zuerst `SPEC.md`.** Sie ist die verbindliche Beschreibung der App.
   Für den geplanten Umzug auf Swift lies danach `UEBERGABE.md` (Stand, Geräte, Reihenfolge).
2. **Spec vor Code:** Neue Wünsche oder Änderungen werden zuerst in `SPEC.md` eingetragen (Versionsnummer erhöhen), danach umgesetzt.
3. **Kleine Schritte:** ein Modul oder eine Funktion pro Schritt.
4. **Erklären:** Die Besitzerin programmiert nicht selbst. Erkläre jeden Schritt auf Deutsch in einfachen Worten: was gemacht wurde, warum, und wie man es ausprobiert.
5. **Daten schützen:** Nie vorhandene Nutzerdaten löschen. Jede Änderung an einer Datenstruktur braucht eine Migration (siehe SPEC.md, Abschnitt 5).
6. **Handy zuerst:** Jede Ansicht in iPhone-Breite prüfen.
7. **Nichts Privates ins Repository:** keine persönlichen Daten, Fotos, Sicherungsdateien, Passwörter oder Schlüssel. Das Repository ist öffentlich.
8. **Einfache Technik:** HTML, CSS und JavaScript (ES-Module), kein Build-Schritt, kein großes Framework. Das gilt für die Web-App. Die Swift-App kommt in den Ordner `ios/`, nur mit SwiftUI und Apple-Bordmitteln, ohne fremde Pakete.
