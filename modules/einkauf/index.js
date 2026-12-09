// Modul „Einkaufsliste“ – noch geplant (siehe SPEC.md).
import { geplantesModul } from '../../core/geplant.js';

export default geplantesModul({
  id: "einkauf",
  area: "alltag",
  title: "Einkaufsliste",
  icon: "cart",
  beschreibung: "Füllt sich aus dem Vorrat",
  plan: [
    "Wird aus dem Vorrat befüllt",
    "Eigene Einträge möglich",
    "Im Laden mit einem Tipp abhaken"
  ]
});
