// Modul „Vorrat“ – noch geplant (siehe SPEC.md).
import { geplantesModul } from '../../core/geplant.js';

export default geplantesModul({
  id: "vorrat",
  area: "alltag",
  title: "Vorrat",
  icon: "box",
  beschreibung: "Was ist da, was läuft ab",
  plan: [
    "Was ist da, wie viel, bis wann haltbar",
    "Hinweis, bevor etwas abläuft",
    "Was leer ist, landet automatisch auf der Einkaufsliste"
  ]
});
