// Leuchtende Planetengläser für die Spartöpfe (reines SVG, keine Bilddateien).
// Angelehnt an die Bilder der Nutzerin: Deckel, Anhänger mit Stern (beim Mond-Glas eine Sichel),
// ein Planet mit Ring bzw. Mond, Sterne und Nebelwolken, die das Glas bis zum erreichten Anteil füllen.

import { glas as glasVon } from './logik.js';

let zaehler = 0;

/** Kleiner Vierzackstern um (x, y). */
const stern = (x, y, r, farbe = '#fff', o = 1) =>
  `<path d="M${x} ${y - r}Q${x + r * .18} ${y - r * .18} ${x + r} ${y}Q${x + r * .18} ${y + r * .18} ${x} ${y + r}Q${x - r * .18} ${y + r * .18} ${x - r} ${y}Q${x - r * .18} ${y - r * .18} ${x} ${y - r}Z" fill="${farbe}" opacity="${o}"/>`;

/**
 * @param {string} art     Glasfarbe (blau, pink, gold, gruen, violett, orange, tuerkis, mond)
 * @param {number|null} anteil  0…1 erreichter Anteil am Ziel; null = ohne Ziel (dekorativ halb voll)
 */
export function glasSvg(art, anteil) {
  const g = glasVon(art);
  const id = `gl${++zaehler}`;
  const voll = anteil == null ? .5 : Math.max(0, Math.min(1, anteil));
  // Glaskörper: y 30 … 124 (Höhe 94); Füllung von unten
  const oben = 124 - 90 * voll;
  const sterne = [[30, 52, 2.2], [70, 46, 1.6], [26, 92, 1.4], [76, 98, 2], [62, 112, 1.3], [38, 110, 1.8], [52, 40, 1.2]];
  return `<svg class="glas" viewBox="0 0 100 132" role="img" aria-hidden="true">
  <defs>
    <linearGradient id="${id}k" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#fff" stop-opacity=".30"/><stop offset=".22" stop-color="#fff" stop-opacity=".06"/>
      <stop offset=".8" stop-color="#fff" stop-opacity=".04"/><stop offset="1" stop-color="#fff" stop-opacity=".22"/>
    </linearGradient>
    <linearGradient id="${id}n" x1="0" y1="1" x2="0" y2="0">
      <stop offset="0" stop-color="${g.b}"/><stop offset=".6" stop-color="${g.a}"/><stop offset="1" stop-color="${g.a}" stop-opacity=".55"/>
    </linearGradient>
    <radialGradient id="${id}p" cx=".35" cy=".35" r=".75">
      <stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".35" stop-color="${g.a}"/><stop offset="1" stop-color="${g.b}"/>
    </radialGradient>
    <linearGradient id="${id}d" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${g.a}"/><stop offset="1" stop-color="${g.b}"/>
    </linearGradient>
    <clipPath id="${id}c"><rect x="17" y="30" width="66" height="94" rx="20"/></clipPath>
    <filter id="${id}b" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="4"/></filter>
  </defs>
  <!-- Leuchten -->
  <rect x="12" y="26" width="76" height="102" rx="24" fill="${g.a}" opacity=".28" filter="url(#${id}b)"/>
  <!-- Glaskörper -->
  <rect x="17" y="30" width="66" height="94" rx="20" fill="#0d0a26" fill-opacity=".45"/>
  <g clip-path="url(#${id}c)">
    <rect x="10" y="${oben}" width="80" height="${124 - oben + 2}" fill="url(#${id}n)" opacity=".85"/>
    ${voll > 0 ? `<ellipse cx="34" cy="${oben + 4}" rx="22" ry="7" fill="${g.a}" opacity=".7" filter="url(#${id}b)"/>
    <ellipse cx="68" cy="${oben + 8}" rx="20" ry="8" fill="#fff" opacity=".22" filter="url(#${id}b)"/>
    <ellipse cx="50" cy="120" rx="34" ry="10" fill="${g.b}" opacity=".9" filter="url(#${id}b)"/>` : ''}
    ${sterne.map(([x, y, r], i) => stern(x, y, r, '#fff', y > oben ? .95 : .55 - i * .04)).join('')}
    ${g.mond
      ? `<circle cx="50" cy="70" r="13" fill="url(#${id}p)"/><circle cx="56" cy="65" r="11.5" fill="#1a1440" fill-opacity=".85"/>
         <circle cx="68" cy="56" r="3.2" fill="#e9e3ff"/>`
      : `<ellipse cx="50" cy="72" rx="23" ry="6" fill="none" stroke="${g.a}" stroke-width="2.2" opacity=".55" transform="rotate(-14 50 72)"/>
         <circle cx="50" cy="70" r="12" fill="url(#${id}p)"/>
         <path d="M27.7 77.6A23 6 -14 0 0 72.3 66.4" fill="none" stroke="#fff" stroke-width="2.2" opacity=".85" transform="rotate(0)"/>`}
  </g>
  <rect x="17" y="30" width="66" height="94" rx="20" fill="url(#${id}k)" stroke="${g.a}" stroke-opacity=".9" stroke-width="2"/>
  <path d="M24 46q0-8 8-10" stroke="#fff" stroke-opacity=".6" stroke-width="2.5" fill="none" stroke-linecap="round"/>
  <!-- Hals und Deckel -->
  <rect x="25" y="22" width="50" height="10" rx="4" fill="${g.b}" stroke="${g.a}" stroke-width="1.5"/>
  <rect x="22" y="10" width="56" height="14" rx="6" fill="url(#${id}d)"/>
  <rect x="26" y="12.5" width="48" height="3" rx="1.5" fill="#fff" opacity=".35"/>
  <!-- Anhänger -->
  <path d="M70 30 Q78 34 80 44" stroke="${g.a}" stroke-width="1.2" fill="none"/>
  <g transform="rotate(10 82 52)">
    <rect x="73" y="43" width="18" height="18" rx="4" fill="#fbf6ea" stroke="${g.b}" stroke-width="1.2"/>
    <circle cx="82" cy="46.5" r="1.3" fill="${g.b}"/>
    ${g.mond ? `<path d="M85 51a5 5 0 1 0 0 8a4 4 0 1 1 0-8z" fill="${g.b}"/>` : stern(82, 54.5, 5, g.b)}
  </g>
  ${stern(14, 18, 3, g.a, .9)}${stern(88, 118, 2.4, g.a, .8)}
</svg>`;
}
