// Dekorative Weltraum-Symbole für Tagebucheinträge (SVG, direkt im Code, funktioniert offline).
// Rein dekorativ: Jeder Eintrag bekommt beim Anlegen zufällig eines, das am Eintrag gespeichert wird.

const V = '#7c3fd6';      // Orbit-Lila
const H = '#b99af0';      // helles Lila
const G = '#f4d58d';      // Sternen-Gold

const funkeln = (x, y, r, farbe = G) =>
  `<path d="M${x} ${y - r}C${x + r * .12} ${y - r * .2} ${x + r * .2} ${y - r * .12} ${x + r} ${y}C${x + r * .2} ${y + r * .12} ${x + r * .12} ${y + r * .2} ${x} ${y + r}` +
  `C${x - r * .12} ${y + r * .2} ${x - r * .2} ${y + r * .12} ${x - r} ${y}C${x - r * .2} ${y - r * .12} ${x - r * .12} ${y - r * .2} ${x} ${y - r}Z" fill="${farbe}"/>`;

const sternbild = punkte =>
  `<polyline points="${punkte.map(p => p.join(',')).join(' ')}" fill="none" stroke="${H}" stroke-width="1.2" stroke-linejoin="round" opacity=".8"/>` +
  punkte.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 2 ? 1.6 : 2.1}" fill="${G}"/>`).join('');

export const SYMBOLE = {
  'planet-ring':
    `<ellipse cx="20" cy="21" rx="16" ry="5" fill="none" stroke="${H}" stroke-width="2" transform="rotate(-18 20 20)"/>` +
    `<circle cx="20" cy="20" r="9" fill="${V}"/>` +
    `<path d="M9.2 25.6C14 27.4 24 25.4 31.2 19.6" fill="none" stroke="${H}" stroke-width="2" stroke-linecap="round"/>` +
    funkeln(33, 8, 3),
  'planet-mond':
    `<circle cx="18" cy="22" r="11" fill="${V}"/><circle cx="14" cy="19" r="2.4" fill="${H}" opacity=".55"/>` +
    `<circle cx="21" cy="26" r="1.6" fill="${H}" opacity=".55"/><circle cx="32" cy="9" r="3.5" fill="${H}"/>` + funkeln(8, 8, 2.4),
  'planet-streifen':
    `<circle cx="20" cy="20" r="12" fill="${H}"/>` +
    `<path d="M8.6 16.5h22.8M8.2 22h23.6M10 27.2h20" stroke="${V}" stroke-width="2.2" stroke-linecap="round" opacity=".75"/>` +
    funkeln(34, 32, 2.6),
  'stern': funkeln(20, 20, 13) + `<circle cx="20" cy="20" r="2.2" fill="#fff" opacity=".7"/>`,
  'sterne': funkeln(15, 22, 10) + funkeln(30, 10, 5, H) + funkeln(32, 30, 3.2),
  'sternbild-w': sternbild([[5, 14], [12, 25], [20, 16], [28, 26], [35, 13]]),
  'sternbild-wagen': sternbild([[5, 28], [12, 25], [18, 24], [24, 20], [25, 12], [35, 11], [35, 20], [24, 20]]),
  'sternschnuppe':
    `<path d="M25 15L6 32" stroke="${H}" stroke-width="2.4" stroke-linecap="round"/>` +
    `<path d="M22 12L9 24M28 18L16 29" stroke="${H}" stroke-width="1.2" stroke-linecap="round" opacity=".5"/>` +
    funkeln(28, 12, 7)
};

export const SYMBOL_IDS = Object.keys(SYMBOLE);
export const zufallsSymbol = () => SYMBOL_IDS[Math.floor(Math.random() * SYMBOL_IDS.length)];

/** SVG für ein gespeichertes Symbol (unbekannte Namen fallen auf den Stern zurück). */
export function symbolSvg(name) {
  return `<svg viewBox="0 0 40 40" width="28" height="28" aria-hidden="true">${SYMBOLE[name] || SYMBOLE.stern}</svg>`;
}
