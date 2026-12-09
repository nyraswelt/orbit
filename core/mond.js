// Mondphase aus dem Datum berechnen (keine Daten aus dem Internet nötig).
// Grundlage: bekannter Neumond am 6.1.2000, 18:14 UTC, und die mittlere Länge eines Mondzyklus.

const ZYKLUS = 29.530588853;
const REFERENZ_NEUMOND = Date.UTC(2000, 0, 6, 18, 14);

const NAMEN = [
  [1.84, 'Neumond'], [5.53, 'Zunehmende Sichel'], [9.22, 'Erstes Viertel'],
  [12.91, 'Zunehmender Mond'], [16.61, 'Vollmond'], [20.3, 'Abnehmender Mond'],
  [23.99, 'Letztes Viertel'], [27.68, 'Abnehmende Sichel'], [99, 'Neumond']
];

export function mondphase(datum = new Date()) {
  const alter = (((datum - REFERENZ_NEUMOND) / 864e5) % ZYKLUS + ZYKLUS) % ZYKLUS;
  const anteil = alter / ZYKLUS;
  const beleuchtet = Math.round((1 - Math.cos(2 * Math.PI * anteil)) / 2 * 100);
  const name = NAMEN.find(n => alter < n[0])[1];
  return { name, beleuchtet, tag: Math.floor(alter) + 1, anteil };
}

/** Kleines Bild der Mondphase als SVG-Text. */
export function mondBild(anteil) {
  const r = 24;
  const rx = Math.abs(Math.cos(2 * Math.PI * anteil)) * r;
  const aussen = anteil < 0.5 ? 1 : 0;
  const grenze = (anteil % 0.5) < 0.25 ? 0 : 1;
  return `<svg class="mond" viewBox="0 0 56 56" aria-hidden="true"><circle cx="28" cy="28" r="24" fill="var(--line)"/>` +
    `<path d="M28 4A24 24 0 0 ${aussen} 28 52A${rx.toFixed(2)} 24 0 0 ${grenze} 28 4z" fill="#f4d58d"/></svg>`;
}
