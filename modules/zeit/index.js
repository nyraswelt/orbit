// Modul „Zeiterfassung“ – noch geplant (siehe SPEC.md).
import { geplantesModul } from '../../core/geplant.js';

export default geplantesModul({
  id: "zeit",
  area: "alltag",
  title: "Zeiterfassung",
  icon: "clock",
  beschreibung: "Stempeln, Überstunden, Urlaub",
  plan: [
    "Ein- und Ausstempeln mit einem Tipp",
    "Überstundenkonto mit Sollzeit und Gleitzeit-Saldo",
    "Urlaubskonto: Anspruch, genommen, Rest",
    "Wochen- und Monatssummen"
  ]
});
