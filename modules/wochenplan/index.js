// Modul „Wochenplan“ – noch geplant (siehe SPEC.md).
import { geplantesModul } from '../../core/geplant.js';

export default geplantesModul({
  id: "wochenplan",
  area: "fitness",
  title: "Wochenplan",
  icon: "week",
  beschreibung: "Kraft, Cardio, Ruhetage, Muskel-Ampel",
  plan: [
    "Verteilt Kraft, Cardio, Mobilität und Ruhetage auf die Woche",
    "Berücksichtigt Termine und Tages-Check",
    "Mit Muskel-Ampel: Was kommt diese Woche zu kurz?"
  ]
});
