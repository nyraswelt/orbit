// Zählt Dateien und Zeilen im Projekt und schreibt das Ergebnis nach core/statistik.json.
// Aufruf im Projektordner: node tools/statistik.mjs
// Die App zeigt die Zahlen unter „Mehr → Über Orbit“ an.

import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, extname } from 'node:path';

const WURZEL = new URL('..', import.meta.url).pathname;
const ZIEL = 'core/statistik.json';
const ARTEN = [
  { art: 'Programmcode (JavaScript)', endungen: ['.js', '.mjs'] },
  { art: 'Gestaltung (CSS)', endungen: ['.css'] },
  { art: 'Seitengerüst (HTML, Manifest)', endungen: ['.html', '.webmanifest'] },
  { art: 'Inhalte (Polnisch und Lehrplan)', endungen: ['.json'] },
  { art: 'Spec und Anleitungen', endungen: ['.md'] },
  { art: 'Bilder und Symbole', endungen: ['.png', '.webp', '.jpg', '.svg'] }
];

function alleDateien(ordner) {
  const raus = [];
  for (const name of readdirSync(ordner)) {
    if (name.startsWith('.')) continue;
    const pfad = join(ordner, name);
    if (statSync(pfad).isDirectory()) raus.push(...alleDateien(pfad));
    else raus.push(pfad);
  }
  return raus;
}

const dateien = alleDateien(WURZEL).filter(p => !p.endsWith(ZIEL));
let bytes = 0;
const nachArt = ARTEN.map(a => ({ art: a.art, dateien: 0, zeilen: 0, bild: a.endungen.includes('.png') }));
for (const pfad of dateien) {
  const groesse = statSync(pfad).size;
  bytes += groesse;
  const i = ARTEN.findIndex(a => a.endungen.includes(extname(pfad).toLowerCase()));
  if (i < 0) continue;
  nachArt[i].dateien++;
  if (!nachArt[i].bild) nachArt[i].zeilen += readFileSync(pfad, 'utf8').split('\n').length;
}

const ergebnis = {
  stand: new Date().toISOString().slice(0, 10),
  dateien: dateien.length,
  zeilen: nachArt.reduce((s, a) => s + a.zeilen, 0),
  megabyte: Math.round(bytes / 1e5) / 10,
  nachArt: nachArt.filter(a => a.dateien).map(({ bild, ...a }) => bild ? { art: a.art, dateien: a.dateien } : a)
};
writeFileSync(join(WURZEL, ZIEL), JSON.stringify(ergebnis, null, 1) + '\n');
console.log(`${ergebnis.dateien} Dateien, ${ergebnis.zeilen} Zeilen, ${ergebnis.megabyte} MB`);
