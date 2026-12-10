// Rechenlogik für Finanzen – siehe SPEC.md, Abschnitt 7.10.
// Beträge in Euro (Zahlen mit Nachkommastellen), Monate als 'JJJJ-MM', Tage als 'JJJJ-MM-TT'.

import { tagSchluessel } from '../../core/ui.js';

export const KATEGORIEN = [
  { k: 'wohnen', t: 'Wohnen', f: '#2f5fe0' },
  { k: 'versicherungen', t: 'Versicherungen', f: '#5b6b8f' },
  { k: 'abos', t: 'Abos', f: '#9b5cff' },
  { k: 'gesundheit', t: 'Gesundheit', f: '#e0457b' },
  { k: 'auto', t: 'Auto', f: '#D85A30' },
  { k: 'lebensmittel', t: 'Lebensmittel', f: '#1f9d74' },
  { k: 'drogerie', t: 'Drogerie', f: '#2fb5c0' },
  { k: 'freizeit', t: 'Freizeit', f: '#c48a00' },
  { k: 'gastro', t: 'Gastro', f: '#ff8a3d' },
  { k: 'sparen', t: 'Sparen / Rücklagen', f: '#3c8dde' },
  { k: 'schulden', t: 'Schulden / Rückzahlungen', f: '#8a5a44' },
  { k: 'sonstiges', t: 'Sonstiges', f: '#7d7f95' },
  { k: 'einkommen', t: 'Einkommen', f: '#1f8a55' },
  { k: 'umbuchung', t: 'Umbuchung', f: '#9aa0b8' }
];
export const AUSGABE_KATEGORIEN = KATEGORIEN.filter(k => k.k !== 'einkommen' && k.k !== 'umbuchung');
export const kategorie = k => KATEGORIEN.find(x => x.k === k) || KATEGORIEN.find(x => x.k === 'sonstiges');

/** Kategorie aus Schlüssel oder Anzeigename („Sparen / Rücklagen“, „Gastro“ …). */
export function kategorieVon(x) {
  const s = String(x || '').trim().toLowerCase();
  if (!s) return 'sonstiges';
  const treffer = KATEGORIEN.find(k => k.k === s || k.t.toLowerCase() === s || k.t.toLowerCase().split(' / ')[0] === s);
  return treffer ? treffer.k : 'sonstiges';
}

export const GLAESER = [
  { k: 'blau', t: 'Blau', a: '#5b8cff', b: '#2f4fd8' },
  { k: 'pink', t: 'Pink', a: '#ff7cc3', b: '#d93d93' },
  { k: 'gold', t: 'Gold', a: '#ffd36a', b: '#d99a1e' },
  { k: 'gruen', t: 'Grün', a: '#62e0a6', b: '#1f9d6a' },
  { k: 'violett', t: 'Violett', a: '#b88cff', b: '#7c3fd6' },
  { k: 'orange', t: 'Orange', a: '#ffab6b', b: '#e5662a' },
  { k: 'tuerkis', t: 'Türkis', a: '#5fe3e0', b: '#16a3b0' },
  { k: 'mond', t: 'Mond', a: '#a993ff', b: '#5b3fc4', mond: true }
];
export const glas = k => GLAESER.find(g => g.k === k) || GLAESER[0];

export const leer = () => ({ einkommen: [], fixkosten: [], budgets: {}, buchungen: [], toepfe: [], schulden: [], hinweise: [] });
export const neueId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/* ---------- Zahlen und Daten ---------- */

const EURO = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });
const EURO_RUND = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
export const euro = x => EURO.format(Math.round((x || 0) * 100) / 100).replace(/ /g, ' ');
export const euroRund = x => EURO_RUND.format(Math.round(x || 0)).replace(/ /g, ' ');
export const runden = x => Math.round((x || 0) * 100) / 100;

/** „17,99“, „1.200“, „1.200,50 €“, „-20“ → Zahl (oder null). */
export function betragLesen(x) {
  if (typeof x === 'number') return Number.isFinite(x) ? x : null;
  let s = String(x ?? '').replace(/[€\s]/g, '').replace('−', '-');
  if (!s) return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export const monatVon = tag => tag.slice(0, 7);
export const monatJetzt = () => tagSchluessel().slice(0, 7);
export function monatPlus(monat, n) {
  const [j, m] = monat.split('-').map(Number);
  const x = new Date(j, m - 1 + n, 1);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`;
}
export function monateZwischen(von, bis) {
  const [j1, m1] = von.split('-').map(Number), [j2, m2] = bis.split('-').map(Number);
  return (j2 - j1) * 12 + (m2 - m1);
}
const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
export const monatName = monat => { const [j, m] = monat.split('-').map(Number); return `${MONATE[m - 1]} ${j}`; };
export const monatKurz = monat => { const [j, m] = monat.split('-').map(Number); return `${MONATE[m - 1].slice(0, 3)}. ${j}`; };
function buchungstag(monat, tag) {
  const [j, m] = monat.split('-').map(Number);
  const letzter = new Date(j, m, 0).getDate();
  return `${monat}-${String(Math.min(Math.max(1, tag || 1), letzter)).padStart(2, '0')}`;
}

/* ---------- Fixkosten ---------- */

/** Läuft die Fixkosten-Position in diesem Monat? („ab“ ist ein Monat, „bis“ ein Datum oder Monat.) */
export function fixAktiv(f, monat) {
  if (f.ab && monat < f.ab.slice(0, 7)) return false;
  if (f.bis) {
    const bis = f.bis.length === 7 ? `${f.bis}-31` : f.bis;
    if (buchungstag(monat, f.tag) > bis) return false;
  }
  return true;
}
export const fixImMonat = (d, monat) => d.fixkosten.filter(f => fixAktiv(f, monat));

/* ---------- Monatsübersicht ---------- */

export function buchungenImMonat(d, monat) {
  return d.buchungen.filter(b => monatVon(b.datum) === monat).sort((a, b) => b.datum.localeCompare(a.datum) || (b.t || 0) - (a.t || 0));
}

export function monatUebersicht(d, monat) {
  const einkommenListe = d.einkommen.filter(e => e.monat === monat);
  const buchungen = buchungenImMonat(d, monat);
  const einnahmenGebucht = buchungen.filter(b => b.art === 'einnahme').reduce((a, b) => a + b.betrag, 0);
  const einkommen = einkommenListe.reduce((a, e) => a + e.betrag, 0) + einnahmenGebucht;
  const fix = fixImMonat(d, monat);
  const fixSumme = fix.reduce((a, f) => a + f.betrag, 0);
  // Variable Ausgaben: Ausgabe-Buchungen, die nicht schon als Fixkosten zählen
  const variabel = buchungen.filter(b => b.art === 'ausgabe' && !b.fix);
  const variabelSumme = variabel.reduce((a, b) => a + b.betrag, 0);
  const spontan = variabel.reduce((a, b) => a + (b.spontan || 0), 0);
  const nachKategorie = {};
  for (const f of fix) nachKategorie[f.kategorie] = (nachKategorie[f.kategorie] || 0) + f.betrag;
  for (const b of variabel) nachKategorie[b.kategorie] = (nachKategorie[b.kategorie] || 0) + b.betrag;
  const variabelNachKategorie = {};
  for (const b of variabel) variabelNachKategorie[b.kategorie] = (variabelNachKategorie[b.kategorie] || 0) + b.betrag;
  return {
    einkommen: runden(einkommen), einkommenListe, fixSumme: runden(fixSumme), frei: runden(einkommen - fixSumme),
    variabelSumme: runden(variabelSumme), rest: runden(einkommen - fixSumme - variabelSumme), spontan: runden(spontan),
    nachKategorie, variabelNachKategorie, anzahl: buchungen.length
  };
}

/** Budgets: geplant und ausgegeben (variable Ausgaben + Fixkosten derselben Kategorie zählen nicht doppelt). */
export function budgetStand(d, monat) {
  const u = monatUebersicht(d, monat);
  return Object.entries(d.budgets || {}).filter(([, v]) => v > 0).map(([k, geplant]) => {
    const aus = runden(u.variabelNachKategorie[k] || 0);
    return { k, geplant, ausgegeben: aus, rest: runden(geplant - aus), anteil: geplant ? aus / geplant : 0 };
  });
}

/* ---------- Schulden ---------- */

/** Erster Monat, in dem eine Rate abgeht. */
function ersteRate(s) {
  if (s.ab) return s.ab.slice(0, 7);
  return monatPlus(s.stichmonat || monatJetzt(), 1);
}

/** Stand einer Schuld heute: Rest, gezahlte Raten seit Stichmonat, letzter Monat. */
export function schuldStand(s, heute = tagSchluessel()) {
  const rate = s.rate || 0;
  if (!rate) return { rest: runden(s.rest), raten: 0, fertig: null, offeneRaten: null, naechste: null };
  const start = ersteRate(s);
  let raten = 0;
  let m = start;
  while (raten * rate < s.rest && buchungstag(m, s.tag) <= heute) { raten++; m = monatPlus(m, 1); }
  const rest = Math.max(0, runden(s.rest - raten * rate));
  const offeneRaten = Math.ceil(rest / rate - 1e-9);
  const fertig = offeneRaten ? monatPlus(m, offeneRaten - 1) : null;
  return { rest, raten, fertig, offeneRaten, naechste: offeneRaten ? buchungstag(m, s.tag) : null };
}

/* ---------- Töpfe ---------- */

export function topfAnteil(t) {
  if (t.ziel > 0) return Math.max(0, Math.min(1, (t.stand || 0) / t.ziel));
  return null;
}

/* ---------- Datei einspielen ---------- */

export function dateiPruefen(x) {
  if (!x || x.orbit !== 'finanzen') return 'Das ist keine Finanzen-Datei für Orbit.';
  return null;
}

const nameGleich = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
const datumOk = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
const monatOk = s => /^\d{4}-\d{2}$/.test(String(s || ''));

/** Datei übernehmen. Gibt eine Zusammenfassung zurück. */
export function dateiEinspielen(d, x) {
  const z = { einkommen: 0, fixkosten: 0, budgets: 0, buchungen: 0, doppelt: 0, toepfe: 0, schulden: 0, hinweise: 0 };

  for (const e of x.einkommen || []) {
    const betrag = betragLesen(e.betrag);
    if (betrag == null || !monatOk(e.monat)) continue;
    const art = ['pauschale', 'rest', 'sonstig'].includes(e.art) ? e.art : 'sonstig';
    const text = String(e.text || '').trim();
    const da = d.einkommen.find(y => y.monat === e.monat && y.art === art && nameGleich(y.text, text));
    if (da) da.betrag = betrag;
    else d.einkommen.push({ id: neueId(), monat: e.monat, art, betrag, text });
    z.einkommen++;
  }

  for (const f of x.fixkosten || []) {
    const betrag = betragLesen(f.betrag);
    if (betrag == null || !f.name) continue;
    const neu = {
      name: String(f.name).trim(), betrag, tag: Number(f.tag) || 1, kategorie: kategorieVon(f.kategorie),
      ab: f.ab || null, bis: f.bis || null, notiz: f.notiz || ''
    };
    const da = d.fixkosten.find(y => nameGleich(y.name, neu.name));
    if (da) Object.assign(da, neu); else d.fixkosten.push({ id: neueId(), ...neu });
    z.fixkosten++;
  }

  for (const [k, v] of Object.entries(x.budgets || {})) {
    const betrag = betragLesen(v);
    if (betrag == null) continue;
    d.budgets[kategorieVon(k)] = betrag;
    z.budgets++;
  }

  for (const b of x.buchungen || []) {
    const betrag = betragLesen(b.betrag);
    if (betrag == null || !datumOk(b.datum)) continue;
    const art = ['ausgabe', 'einnahme', 'umbuchung'].includes(b.art) ? b.art
      : kategorieVon(b.kategorie) === 'einkommen' ? 'einnahme' : kategorieVon(b.kategorie) === 'umbuchung' ? 'umbuchung' : 'ausgabe';
    const text = String(b.text || '').trim();
    const neu = {
      datum: b.datum, betrag: Math.abs(betrag), text, art,
      kategorie: art === 'einnahme' ? 'einkommen' : art === 'umbuchung' ? 'umbuchung' : kategorieVon(b.kategorie),
      spontan: betragLesen(b.spontan) || 0, fix: b.fix || null
    };
    if (d.buchungen.some(y => y.datum === neu.datum && Math.abs(y.betrag - neu.betrag) < 0.005 && nameGleich(y.text, neu.text))) { z.doppelt++; continue; }
    d.buchungen.push({ id: neueId(), t: Date.now(), ...neu });
    z.buchungen++;
  }

  for (const t of x.toepfe || []) {
    if (!t.name) continue;
    const neu = {
      name: String(t.name).trim(), stand: betragLesen(t.stand) ?? 0, ziel: betragLesen(t.ziel) || null,
      glas: GLAESER.some(g => g.k === t.glas) ? t.glas : null, stichtag: datumOk(t.stichtag) ? t.stichtag : tagSchluessel(),
      notiz: t.notiz || '', tabu: !!t.tabu
    };
    const da = d.toepfe.find(y => nameGleich(y.name, neu.name));
    if (da) Object.assign(da, { ...neu, glas: neu.glas || da.glas });
    else d.toepfe.push({ id: neueId(), ...neu, glas: neu.glas || GLAESER[d.toepfe.length % GLAESER.length].k });
    z.toepfe++;
  }

  for (const s of x.schulden || []) {
    const rest = betragLesen(s.rest);
    if (rest == null || !s.name) continue;
    const neu = {
      name: String(s.name).trim(), rest, stichmonat: monatOk(s.stichmonat) ? s.stichmonat : monatJetzt(),
      rate: betragLesen(s.rate) || 0, ab: monatOk(s.ab) ? s.ab : null, tag: Number(s.tag) || 1, notiz: s.notiz || ''
    };
    const da = d.schulden.find(y => nameGleich(y.name, neu.name));
    if (da) Object.assign(da, neu); else d.schulden.push({ id: neueId(), ...neu });
    z.schulden++;
  }

  for (const h of x.hinweise || []) {
    const text = String(h || '').trim();
    if (!text || d.hinweise.some(y => y.text === text)) continue;
    d.hinweise.push({ id: neueId(), text });
    z.hinweise++;
  }
  return z;
}
