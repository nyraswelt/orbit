// Zentrale Liste aller Module.
// Ein neues Modul = ein neuer Ordner unter modules/ plus eine Zeile hier.
// Die Reihenfolge der Kacheln steht in KACHELN (je Bereich, null = Lücke).

import sprachen from './sprachen/index.js';
import zeit from './zeit/index.js';
import kalender from './kalender/index.js';
import medikamente from './medikamente/index.js';
import vorrat from './vorrat/index.js';
import einkauf from './einkauf/index.js';
import dokumente from './dokumente/index.js';
import fristen from './fristen/index.js';
import finanzen from './finanzen/index.js';
// „Lernen“ ist zurückgestellt (SPEC 7.9). Zum Einblenden: Import und Zeile unten wieder aktivieren.
// import lernen from './lernen/index.js';
import tagescheck from './tagescheck/index.js';
import kraft from './kraft/index.js';
import cardio from './cardio/index.js';
import mobilitaet from './mobilitaet/index.js';
import wochenplan from './wochenplan/index.js';
// Muskel-Ampel ist seit 0.14 Teil des Wochenplans (SPEC 8.5).
import periode from './periode/index.js';
import koerper from './koerper/index.js';
import tagebuch from './tagebuch/index.js';

export const MODULE = [
  sprachen,
  zeit,
  kalender,
  medikamente,
  vorrat,
  einkauf,
  dokumente,
  fristen,
  finanzen,
  // lernen,
  tagescheck,
  kraft,
  cardio,
  mobilitaet,
  wochenplan,
  periode,
  koerper,
  tagebuch
];

/** Reihenfolge der Kacheln, je zwei nebeneinander (SPEC 9). null = freie Stelle. */
export const KACHELN = {
  alltag: ['kalender', 'zeit', 'finanzen', 'sprachen', 'medikamente', null, 'einkauf', 'vorrat', 'fristen', 'dokumente'],
  fitness: ['tagescheck', 'wochenplan', 'kraft', 'cardio', 'mobilitaet', 'koerper', 'periode', 'tagebuch']
};
