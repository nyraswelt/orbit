// Modul „Medikamente“ – noch geplant (siehe SPEC.md).
import { geplantesModul } from '../../core/geplant.js';

export default geplantesModul({
  id: "medikamente",
  area: "alltag",
  title: "Medikamente",
  icon: "pill",
  beschreibung: "Einnahme abhaken",
  plan: [
    "Einnahmezeiten hinterlegen",
    "Abhaken direkt auf „Heute“",
    "Hinweis, wenn eine Packung zur Neige geht"
  ]
});
