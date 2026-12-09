// Laden der Kursinhalte und Verwalten des Lernstands.
//
// Gespeichert (Speicher-Bereich „sprachen“):
// {
//   einstellungen: { lautschrift: true, ipa: true },
//   kurse: { pl: { erledigt: { lektionId: Zeit }, karten: { schlüssel: Wiederholungsstand }, probe: { modulId: { zeit, richtig, gesamt } } } }
// }

import { istFaellig, sitzt } from '../../core/wiederholung.js';
import { tagSchluessel } from '../../core/ui.js';

const cache = new Map();

function json(pfad) {
  if (!cache.has(pfad)) {
    cache.set(pfad, fetch(pfad).then(r => (r.ok ? r.json() : null)).catch(() => null));
  }
  return cache.get(pfad);
}

export const lehrplan = code => json(`content/sprachen/${code}/lehrplan.json`);
export const modulInhalt = (code, modulId) => json(`content/sprachen/${code}/${modulId}.json`);

export const VORGABE = { einstellungen: { lautschrift: true, ipa: true }, kurse: {} };

export function kursStand(daten, code) {
  if (!daten.kurse[code]) daten.kurse[code] = { erledigt: {}, karten: {}, probe: {} };
  return daten.kurse[code];
}

/** Eindeutiger Schlüssel einer Karte für die Wiederholung. */
export const kartenSchluessel = (lektionId, karte) => `${lektionId}|${karte.pl}`;

/** Alle Module eines Lehrplans in Reihenfolge, mit Niveau. */
export function alleModule(plan) {
  return plan.niveaus.flatMap(n => n.module.map(m => ({ ...m, niveau: n.code })));
}

/** Findet Modul und Lektion zu einer Lektions-ID. */
export function findeLektion(plan, lektionId) {
  for (const m of alleModule(plan)) {
    const i = m.lektionen.findIndex(l => l.id === lektionId);
    if (i >= 0) return { modul: m, index: i, lektion: m.lektionen[i] };
  }
  return null;
}

/** Nächste noch nicht erledigte Lektion, für die es schon Inhalte gibt. */
export function naechsteLektion(plan, stand) {
  for (const m of alleModule(plan)) {
    if (!m.inhalt) continue;
    for (const l of m.lektionen) if (!stand.erledigt[l.id]) return { modul: m, lektion: l };
  }
  return null;
}

/** Schlüssel aller Karten, die heute zur Wiederholung fällig sind. */
export function faelligeSchluessel(stand, heute = new Date()) {
  return Object.entries(stand.karten).filter(([, s]) => istFaellig(s, heute)).map(([k]) => k);
}

/** Lädt die Karten zu einer Liste von Schlüsseln (für die Wiederholung). */
export async function kartenZuSchluesseln(code, plan, schluessel) {
  const ergebnis = [];
  const nachModul = new Map();
  for (const s of schluessel) {
    const lektionId = s.split('|')[0];
    const f = findeLektion(plan, lektionId);
    if (!f) continue;
    if (!nachModul.has(f.modul.id)) nachModul.set(f.modul.id, await modulInhalt(code, f.modul.id));
    const inhalt = nachModul.get(f.modul.id);
    const lektion = inhalt && inhalt.lektionen[f.index];
    const karte = lektion && lektion.karten.find(k => kartenSchluessel(lektionId, k) === s);
    if (karte) ergebnis.push({ schluessel: s, karte, lektionId });
  }
  return ergebnis;
}

/** Nimmt die Karten einer Lektion in die Wiederholung auf (ohne bestehende Stände zu überschreiben). */
// Neue Karten kommen frühestens morgen in die Wiederholung, nicht direkt nach der Lektion.
export function lektionAufnehmen(stand, lektionId, karten) {
  const jetzt = new Date();
  const morgen = tagSchluessel(new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate() + 1));
  for (const k of karten) {
    const s = kartenSchluessel(lektionId, k);
    if (!stand.karten[s]) stand.karten[s] = { stufe: 0, faellig: morgen, serie: 0 };
  }
}

/** Kleine Statistik für die Übersicht. */
export function statistik(plan, stand) {
  const lektionen = alleModule(plan).reduce((n, m) => n + m.lektionen.length, 0);
  const erledigt = Object.keys(stand.erledigt).length;
  const karten = Object.values(stand.karten);
  return { lektionen, erledigt, karten: karten.length, sicher: karten.filter(sitzt).length };
}

/** Text vereinfachen, um Schlüsselwörter tolerant zu vergleichen. */
export function vereinfachen(text) {
  return String(text).toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[.,!?;:„“"'()…–\-]/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Prüft eine freie Antwort: Jede Gruppe muss mit mindestens einer Variante vorkommen. */
export function antwortPasst(antwort, gruppen) {
  const a = ' ' + vereinfachen(antwort) + ' ';
  return gruppen.every(g => g.some(v => a.includes(vereinfachen(v))));
}
