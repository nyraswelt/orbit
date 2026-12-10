// Prüft alle polnischen Lektionsdateien auf Vollständigkeit.
// Aufruf im Projektordner: node tools/inhalte-pruefen.mjs
import { readFileSync, readdirSync } from 'fs';
import { antwortPasst } from '../modules/sprachen/daten.js';
const dir = new URL('../content/sprachen/pl/', import.meta.url).pathname;
const plan = JSON.parse(readFileSync(dir + 'lehrplan.json'));
let fehler = 0, karten = 0, schritte = 0;
const f = m => { fehler++; console.log('FEHLER:', m); };
for (const n of plan.niveaus) for (const m of n.module) {
  if (!m.inhalt) continue;
  const inh = JSON.parse(readFileSync(dir + m.id + '.json'));
  if (inh.lektionen.length !== m.lektionen.length) f(`${m.id}: ${inh.lektionen.length} Lektionen statt ${m.lektionen.length}`);
  inh.lektionen.forEach((l, i) => {
    if (!l.intro) f(`${m.id} L${i + 1}: Einleitung fehlt`);
    const gesehen = new Set();
    for (const k of l.karten) {
      karten++;
      for (const feld of ['pl', 'lt', 'ipa', 'de']) if (!k[feld]) f(`${m.id} L${i + 1}: Feld ${feld} fehlt bei ${k.pl}`);
      if (!/^\[.*\]$/.test(k.ipa)) f(`${m.id}: IPA ohne Klammern bei ${k.pl}`);
      if (gesehen.has(k.pl)) f(`${m.id} L${i + 1}: doppelte Karte ${k.pl}`);
      gesehen.add(k.pl);
    }
    for (const d of l.dialog || []) if (!d.pl || !d.lt || !d.de || !['A', 'du'].includes(d.wer)) f(`${m.id} L${i + 1}: Dialogzeile unvollständig`);
  });
  const p = inh.probe;
  if (p.art === 'gespraech') for (const s of p.schritte) {
    schritte++;
    if (!antwortPasst(s.beispiel, s.schluessel)) f(`${m.id}: Beispiel „${s.beispiel}“ passt nicht zu den eigenen Schlüsselwörtern`);
    if (!s.aufgabe || !s.lt) f(`${m.id}: Aufgabe oder Lautschrift fehlt bei „${s.pl}“`);
  }
}
console.log(`${karten} Karten, ${schritte} Gesprächsschritte geprüft, ${fehler} Fehler`);
