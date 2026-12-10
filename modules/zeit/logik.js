// Rechenlogik der Zeiterfassung – siehe SPEC.md, Abschnitt 7.2.
// Alle Zeiten in Minuten. Tage als 'JJJJ-MM-TT' (lokale Zeit).

import { tagSchluessel } from '../../core/ui.js';

export const ARTEN = [
  { k: 'arbeit', t: 'Arbeit', kurz: '' },
  { k: 'urlaub', t: 'Urlaub', kurz: 'U' },
  { k: 'krank', t: 'Krank', kurz: 'K' },
  { k: 'frei', t: 'Bezahlt frei', kurz: 'F' },
  { k: 'abbau', t: 'Überstundenabbau', kurz: 'Ü' }
];
export const artText = k => (ARTEN.find(a => a.k === k) || ARTEN[0]).t;

export const leer = () => ({ start: null, tage: {}, abschluesse: [] });

/* ---------- Datum ---------- */

export const datum = tag => { const [j, m, d] = tag.split('-').map(Number); return new Date(j, m - 1, d); };
export const plusTage = (tag, n) => { const x = datum(tag); x.setDate(x.getDate() + n); return tagSchluessel(x); };
export const monatSchluessel = (j, m0) => `${j}-${String(m0 + 1).padStart(2, '0')}`;
export const tageImMonat = (j, m0) => new Date(j, m0 + 1, 0).getDate();
export function tageVonMonat(j, m0) {
  return Array.from({ length: tageImMonat(j, m0) }, (_, i) => tagSchluessel(new Date(j, m0, i + 1)));
}
export function naechsterMonat(monat, n = 1) {
  const [j, m] = monat.split('-').map(Number);
  const x = new Date(j, m - 1 + n, 1);
  return monatSchluessel(x.getFullYear(), x.getMonth());
}

/* ---------- Zeiten ---------- */

export function minuten(hhmm) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || '').trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}
/** 12:30 (ohne Vorzeichen bei positiven Werten, mit „−“ bei negativen). */
export function hm(min) {
  const v = Math.round(min || 0);
  const a = Math.abs(v);
  return `${v < 0 ? '−' : ''}${Math.floor(a / 60)}:${String(a % 60).padStart(2, '0')}`;
}
/** +0:35 / −1:10 / ±0:00 */
export const hmPlus = min => (Math.round(min) > 0 ? '+' : Math.round(min) === 0 ? '±' : '') + hm(min);
/** Eingabe wie „12:30“, „-3:15“, „170“ oder „170,5“ in Minuten. */
export function stundenLesen(text) {
  const s = String(text ?? '').trim().replace('−', '-');
  if (!s) return null;
  const neg = s.startsWith('-');
  const r = s.replace(/^[-+]/, '');
  let v = null;
  if (/^\d+:\d{1,2}$/.test(r)) { const [h, m] = r.split(':').map(Number); v = h * 60 + m; }
  else if (/^\d+([.,]\d+)?$/.test(r)) v = Math.round(Number(r.replace(',', '.')) * 60);
  return v == null ? null : neg ? -v : v;
}

/* ---------- Feiertage ---------- */

/** Ostersonntag (gregorianisch, Algorithmus nach Gauß/Meeus). */
export function ostern(j) {
  const a = j % 19, b = Math.floor(j / 100), c = j % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const monat = Math.floor((h + l - 7 * m + 114) / 31), tag = ((h + l - 7 * m + 114) % 31) + 1;
  return tagSchluessel(new Date(j, monat - 1, tag));
}

const feiertagCache = new Map();
/** Feiertage eines Jahres als { 'JJJJ-MM-TT': Name } (zurzeit NRW). */
export function feiertage(j, land = 'NW') {
  const schluessel = `${j}-${land}`;
  if (feiertagCache.has(schluessel)) return feiertagCache.get(schluessel);
  const o = ostern(j);
  const f = {
    [`${j}-01-01`]: 'Neujahr',
    [plusTage(o, -2)]: 'Karfreitag',
    [plusTage(o, 1)]: 'Ostermontag',
    [`${j}-05-01`]: 'Tag der Arbeit',
    [plusTage(o, 39)]: 'Christi Himmelfahrt',
    [plusTage(o, 50)]: 'Pfingstmontag',
    [`${j}-10-03`]: 'Tag der Deutschen Einheit',
    [`${j}-12-25`]: '1. Weihnachtstag',
    [`${j}-12-26`]: '2. Weihnachtstag'
  };
  if (land === 'NW') {
    f[plusTage(o, 60)] = 'Fronleichnam';
    f[`${j}-11-01`] = 'Allerheiligen';
  }
  feiertagCache.set(schluessel, f);
  return f;
}
export const feiertagVon = (tag, land = 'NW') => feiertage(Number(tag.slice(0, 4)), land)[tag] || null;

/* ---------- Soll und Ist ---------- */

/** Soll eines Tages in Minuten (0 an freien Wochentagen und Feiertagen). */
export function sollTag(tag, arbeit) {
  const wt = datum(tag).getDay() || 7;            // 1 = Mo … 7 = So
  if (!(arbeit.tage || [1, 2, 3, 4, 5]).includes(wt)) return 0;
  if (feiertagVon(tag, arbeit.bundesland)) return 0;
  return Math.round((arbeit.soll ?? 8) * 60);
}

/** Ist eines Eintrags in Minuten. */
export function istTag(eintrag, tag, arbeit) {
  if (!eintrag) return 0;
  if (eintrag.art === 'arbeit') {
    const k = minuten(eintrag.kommen), g = minuten(eintrag.gehen);
    if (k == null || g == null || g <= k) return 0;
    return Math.max(0, g - k - (Number(eintrag.pause) || 0));
  }
  if (eintrag.art === 'abbau') return 0;
  // Urlaub, Krank, bezahlte Freizeit: zählen mit dem Tagessoll
  return sollTag(tag, arbeit);
}

/** Summen für einen Monat. bis: letzter Tag, der mitzählt (für „bis heute“). */
export function monatSummen(d, arbeit, j, m0, bis = null) {
  let soll = 0, ist = 0, fehlt = 0;
  for (const tag of tageVonMonat(j, m0)) {
    if (bis && tag > bis) break;
    const s = sollTag(tag, arbeit);
    soll += s;
    const e = d.tage[tag];
    ist += istTag(e, tag, arbeit);
    if (s && !e) fehlt++;
  }
  return { soll, ist, saldo: ist - soll, fehlt };
}

/** Saldo des laufenden Monats: Soll zählt bis gestern, heute nur wenn schon eingetragen. */
export function monatBisHeute(d, arbeit, heute = tagSchluessel()) {
  const [j, m] = heute.split('-').map(Number);
  const bis = d.tage[heute] ? heute : plusTage(heute, -1);
  if (bis.slice(0, 7) !== heute.slice(0, 7)) return { soll: 0, ist: 0, saldo: 0, fehlt: 0 };
  return monatSummen(d, arbeit, j, m - 1, bis);
}

/** Mo–So der Woche, in der „tag“ liegt. */
export function wocheVon(tag) {
  const wt = datum(tag).getDay() || 7;
  const mo = plusTage(tag, 1 - wt);
  return Array.from({ length: 7 }, (_, i) => plusTage(mo, i));
}

/* ---------- Konto und Urlaub ---------- */

export function konto(d) {
  if (d.abschluesse.length) return d.abschluesse[d.abschluesse.length - 1].nachher;
  return d.start?.konto ?? 0;
}

/** Nächster Monat, der abgeschlossen werden kann (oder null, wenn noch kein Startwert da ist). */
export function naechsterAbschluss(d) {
  if (d.abschluesse.length) return naechsterMonat(d.abschluesse[d.abschluesse.length - 1].monat);
  if (d.start?.stichtag) return naechsterMonat(d.start.stichtag.slice(0, 7));
  // ohne Startwerte: ab dem ersten eingetragenen Monat
  const erster = Object.keys(d.tage).sort()[0];
  return erster ? erster.slice(0, 7) : null;
}

/** Darf der Monat jetzt abgeschlossen werden? (ab seinem letzten Tag) */
export function abschlussMoeglich(d, monat, heute = tagSchluessel()) {
  if (monat !== naechsterAbschluss(d)) return false;
  const [j, m] = monat.split('-').map(Number);
  return heute >= tagSchluessel(new Date(j, m - 1, tageImMonat(j, m - 1)));
}

export function abschliessen(d, arbeit, monat, ausgezahlt, t = Date.now()) {
  const [j, m] = monat.split('-').map(Number);
  const s = monatSummen(d, arbeit, j, m - 1);
  const vorher = konto(d);
  const eintrag = { monat, ist: s.ist, soll: s.soll, ausgezahlt, vorher, nachher: vorher + s.ist - ausgezahlt, t };
  d.abschluesse.push(eintrag);
  return eintrag;
}

/** Urlaub im Jahr: Anspruch, genommen (ab Stichtag), übrig. */
export function urlaub(d, arbeit, jahr) {
  const startJahr = d.start?.urlaubRest?.jahr;
  const ab = startJahr === jahr && d.start?.stichtag ? d.start.stichtag : `${jahr}-01-00`;
  const genommen = Object.entries(d.tage)
    .filter(([tag, e]) => e.art === 'urlaub' && tag.startsWith(`${jahr}-`) && tag > ab && sollTag(tag, arbeit) > 0).length;
  const anspruch = startJahr === jahr ? d.start.urlaubRest.tage : (arbeit.urlaub ?? 20);
  return { anspruch, genommen, rest: anspruch - genommen, abStichtag: startJahr === jahr };
}

/* ---------- Startdatei ---------- */

export function startdateiPruefen(x) {
  if (!x || x.orbit !== 'zeit') return 'Das ist keine Zeiterfassungs-Datei für Orbit.';
  if (x.tage && typeof x.tage !== 'object') return 'Die Tage in der Datei sind nicht lesbar.';
  return null;
}

/** Startdatei übernehmen: Startwerte setzen, Tage mit gleichem Datum überschreiben. */
export function startdateiEinspielen(d, x) {
  let tage = 0;
  if (x.start) {
    const kontoMin = typeof x.start.konto === 'number' ? x.start.konto : stundenLesen(x.start.konto);
    d.start = {
      konto: kontoMin ?? 0,
      stichtag: x.start.stichtag || null,
      urlaubRest: x.start.urlaubRest ? { jahr: Number(x.start.urlaubRest.jahr), tage: Number(x.start.urlaubRest.tage) } : null
    };
  }
  for (const [tag, e] of Object.entries(x.tage || {})) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tag) || !e) continue;
    const art = ARTEN.some(a => a.k === e.art) ? e.art : 'arbeit';
    d.tage[tag] = art === 'arbeit'
      ? { art, kommen: e.kommen || null, gehen: e.gehen || null, pause: Number(e.pause ?? 30) }
      : { art };
    tage++;
  }
  return tage;
}
