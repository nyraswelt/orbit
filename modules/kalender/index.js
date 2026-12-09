// Modul „Kalender“ – noch geplant (siehe SPEC.md).
import { geplantesModul } from '../../core/geplant.js';

export default geplantesModul({
  id: "kalender",
  area: "alltag",
  title: "Kalender",
  icon: "cal",
  beschreibung: "Termine und Wochenvorschau",
  plan: [
    "Termine per Kurzbefehl aus dem Apple-Kalender übernehmen",
    "Zeigt, an welchen Tagen wenig Zeit fürs Training bleibt",
    "Wochenübersicht zum Vorplanen am PC"
  ]
});
