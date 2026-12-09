// Wiederholungs-Technik für Lernkarten (genutzt von „Sprachen“ und „Lernen“).
//
// Jede Karte hat einen Stand { stufe, faellig, serie }:
//   stufe   – 0 bis 5, je höher, desto sicherer sitzt die Karte
//   faellig – Datum (JJJJ-MM-TT), ab dem sie wieder abgefragt wird
//   serie   – wie oft hintereinander richtig
// Richtig → eine Stufe höher und längerer Abstand. Falsch → zurück auf Stufe 0, morgen wieder.

import { tagSchluessel } from './ui.js';

/** Abstand in Tagen je Stufe. */
export const ABSTAENDE = [1, 3, 7, 14, 30, 60];

export function neuerStand() {
  return { stufe: 0, faellig: tagSchluessel(), serie: 0 };
}

function plusTage(tage, ab = new Date()) {
  const d = new Date(ab.getFullYear(), ab.getMonth(), ab.getDate() + tage);
  return tagSchluessel(d);
}

/** Neuer Stand nach einer Antwort. */
export function beantworten(stand, richtig, heute = new Date()) {
  const s = stand || neuerStand();
  if (!richtig) return { stufe: 0, faellig: plusTage(1, heute), serie: 0 };
  const stufe = Math.min(s.stufe + 1, ABSTAENDE.length - 1);
  return { stufe, faellig: plusTage(ABSTAENDE[stufe], heute), serie: (s.serie || 0) + 1 };
}

/** Ist die Karte heute (oder früher) fällig? */
export function istFaellig(stand, heute = new Date()) {
  return !stand || stand.faellig <= tagSchluessel(heute);
}

/** Gilt die Karte als sicher? Laut Spec: zweimal in Folge richtig. */
export function sitzt(stand) {
  return !!stand && (stand.serie || 0) >= 2;
}
