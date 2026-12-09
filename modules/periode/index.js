// Modul „Periode“ – noch geplant (siehe SPEC.md).
import { geplantesModul } from '../../core/geplant.js';

export default geplantesModul({
  id: "periode",
  area: "fitness",
  title: "Periode",
  icon: "drop",
  beschreibung: "Wechsel antippen, Stärke wird geschätzt",
  plan: [
    "Tampongröße antippen, Uhrzeit trägt die App ein",
    "Stärke aus Größe und Tragedauer geschätzt",
    "Hinweis nach spätestens 8 Stunden",
    "Hinweis bei sehr starker Blutung"
  ]
});
