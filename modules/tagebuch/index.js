// Modul „Tagebuch“ – noch geplant (siehe SPEC.md).
import { geplantesModul } from '../../core/geplant.js';

export default geplantesModul({
  id: "tagebuch",
  area: "fitness",
  title: "Tagebuch",
  icon: "book",
  beschreibung: "Gedanken notieren und kopieren",
  plan: [
    "Einträge mit Datum und Uhrzeit, durchsuchbar",
    "Knopf „Kopieren für Claude“ unter jedem Eintrag"
  ]
});
