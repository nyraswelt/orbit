// Modul „Muskel-Ampel“ – noch geplant (siehe SPEC.md).
import { geplantesModul } from '../../core/geplant.js';

export default geplantesModul({
  id: "ampel",
  area: "fitness",
  title: "Muskel-Ampel",
  icon: "light",
  beschreibung: "Was kommt diese Woche zu kurz?",
  plan: [
    "Zählt die Sätze pro Muskelgruppe in der Woche",
    "Grün, Gelb, Rot gegen einen Zielwert",
    "Warnt schon beim Zusammenstellen eines Plans"
  ]
});
