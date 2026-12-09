// Modul „Körper & Fortschritt“ – noch geplant (siehe SPEC.md).
import { geplantesModul } from '../../core/geplant.js';

export default geplantesModul({
  id: "koerper",
  area: "fitness",
  title: "Körper & Fortschritt",
  icon: "scale",
  beschreibung: "Trend statt Tageswert",
  plan: [
    "Waagenwerte, Umfänge und Fotos, nur auf deinem Handy",
    "Zahlen ausblendbar, Standard ist die Trendrichtung",
    "Ruhige Hinweise bei Ausreißern",
    "Kein Kalorienzähler"
  ]
});
