// Rechenlogik von „Cardio & Sport“ – ohne Oberfläche, damit sie sich leicht testen lässt.
// Siehe SPEC.md, Abschnitt 8.3 (Stand 0.13).

export const FELDER = {
  strecke: { t: 'Strecke', einheit: 'km', dezimal: true },
  meter: { t: 'Strecke', einheit: 'm' },
  hoehenmeter: { t: 'Höhenmeter', einheit: 'm' },
  steigung: { t: 'Steigung', einheit: '%', dezimal: true },
  pace500: { t: 'Pace pro 500 m', einheit: 'min:sek', zeit: true },
  stufen: { t: 'Stufen', einheit: '' },
  stockwerke: { t: 'Stockwerke', einheit: '' },
  bahnen: { t: 'Bahnen', einheit: '' },
  bahnlaenge: { t: 'Bahnlänge', einheit: 'm' }
};

export const ORTE = { draussen: 'Draußen', laufband: 'Laufband', drinnen: 'Drinnen' };

export const SPORTARTEN = [
  { k: 'gehen', t: 'Spazieren', orte: ['draussen', 'laufband'], felder: { draussen: ['strecke', 'hoehenmeter'], laufband: ['strecke', 'steigung'] } },
  { k: 'fahrrad', t: 'Fahrrad', orte: ['draussen', 'drinnen'], felder: { draussen: ['strecke', 'hoehenmeter'], drinnen: ['strecke'] } },
  { k: 'crosstrainer', t: 'Crosstrainer', felder: ['strecke'] },
  { k: 'rudern', t: 'Rudergerät', felder: ['meter', 'pace500'] },
  { k: 'stairmaster', t: 'Stairmaster', felder: ['stufen', 'stockwerke'] },
  { k: 'schwimmen', t: 'Schwimmen', felder: ['bahnen', 'bahnlaenge'] },
  { k: 'badminton', t: 'Badminton', felder: [] }
];

export const ZONEN_GRENZEN = [0.6, 0.7, 0.8, 0.9];   // Anteil des Maximalpulses: Zone 1 < 60 % … Zone 5 ≥ 90 %

export const leer = () => ({ einheiten: [], eigene: [], einstellungen: { bahnlaenge: 25, maxPuls: null } });
export const neueId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/** Sportart (auch eigene) zu einem Schlüssel. */
export function sportart(k, eigene = []) {
  return SPORTARTEN.find(s => s.k === k) || eigene.find(s => s.k === k) || { k, t: 'Sport', felder: [] };
}

/** Welche Zusatzfelder hat eine Sportart (je nach Ort)? */
export function felderVon(sport, ort) {
  if (!sport.felder) return [];
  if (Array.isArray(sport.felder)) return sport.felder;
  return sport.felder[ort || sport.orte[0]] || [];
}

/** Text wie „12,5“ oder „12.5“ → Zahl, leer → null. */
export function zahl(text) {
  if (text == null || String(text).trim() === '') return null;
  const n = Number(String(text).trim().replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/** „2:05“ → 125 Sekunden, leer/ungültig → null. */
export function minSek(text) {
  const m = String(text || '').trim().match(/^(\d{1,2})[:.,](\d{2})$/);
  if (!m) return null;
  const s = +m[1] * 60 + +m[2];
  return +m[2] < 60 && s > 0 ? s : null;
}

/** 125 → „2:05“ */
export function zeitText(sek) {
  if (sek == null || !Number.isFinite(sek)) return '';
  const r = Math.round(sek);
  return `${Math.floor(r / 60)}:${String(r % 60).padStart(2, '0')}`;
}

/** Strecke einer Einheit in km (auch aus Bahnen oder Rudermetern), sonst null. */
export function streckeKm(e) {
  if (e.sport === 'schwimmen') return e.bahnen && e.bahnlaenge ? e.bahnen * e.bahnlaenge / 1000 : null;
  if (e.sport === 'rudern') {
    const m = ruderMeter(e);
    return m ? m / 1000 : null;
  }
  return e.strecke || null;
}

/** Rudern: Meter direkt oder aus Pace und Dauer. */
export function ruderMeter(e) {
  if (e.meter) return e.meter;
  if (e.pace500 && e.dauer) return Math.round(e.dauer * 60 / e.pace500 * 500);
  return null;
}
/** Rudern: Pace pro 500 m direkt oder aus Meter und Dauer (Sekunden). */
export function ruderPace(e) {
  if (e.pace500) return e.pace500;
  if (e.meter && e.dauer) return e.dauer * 60 / e.meter * 500;
  return null;
}

/** Wichtigste berechnete Werte als kurze Texte (für Liste und Vorschau). */
export function kennzahlen(e) {
  const raus = [];
  const km = streckeKm(e);
  const komma = n => String(Math.round(n * 100) / 100).replace('.', ',');
  if (e.sport === 'gehen' && km && e.dauer) raus.push(`${zeitText(e.dauer * 60 / km)} min/km`);
  if (e.sport === 'fahrrad' && km && e.dauer) raus.push(`${komma(km / (e.dauer / 60))} km/h`);
  if (e.sport === 'schwimmen' && km) {
    raus.push(`${Math.round(km * 1000)} m`);
    if (e.dauer) raus.push(`${zeitText(e.dauer * 60 / (km * 10))} /100 m`);
  } else if (e.sport === 'rudern') {
    const m = ruderMeter(e), p = ruderPace(e);
    if (m) raus.push(`${m} m`);
    if (p) raus.push(`${zeitText(p)} /500 m`);
  } else if (km) raus.unshift(`${komma(km)} km`);
  if (e.hoehenmeter) raus.push(`${e.hoehenmeter} Hm`);
  if (e.steigung) raus.push(`${String(e.steigung).replace('.', ',')} % Steigung`);
  if (e.stufen) raus.push(`${e.stufen} Stufen`);
  if (e.stockwerke) raus.push(`${e.stockwerke} Stockwerke`);
  return raus;
}

/** Zone (1–5) aus Ø-Puls und Maximalpuls, sonst null. */
export function zoneAusPuls(puls, maxPuls) {
  if (!puls || !maxPuls) return null;
  const anteil = puls / maxPuls;
  return ZONEN_GRENZEN.filter(g => anteil >= g).length + 1;
}

/** Minuten je Zone für eine Einheit: übertragene Zonen, sonst geschätzt. */
export function zonenVon(e, maxPuls) {
  if (Array.isArray(e.zonen) && e.zonen.some(z => z)) return { minuten: e.zonen.map(z => z || 0), geschaetzt: false };
  const z = zoneAusPuls(e.puls, maxPuls);
  if (!z || !e.dauer) return null;
  const minuten = [0, 0, 0, 0, 0];
  minuten[z - 1] = e.dauer;
  return { minuten, geschaetzt: true };
}

/** Montag 0:00 der Woche, in der t liegt. */
export function wochenStart(t) {
  const d = new Date(t);
  const tag = (d.getDay() + 6) % 7;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - tag).getTime();
}

/** Zusammenfassung einer Woche (Montag bis Sonntag). */
export function woche(einheiten, start, maxPuls) {
  const ende = new Date(start); ende.setDate(ende.getDate() + 7);
  const liste = einheiten.filter(e => e.t >= start && e.t < ende.getTime());
  const zonen = [0, 0, 0, 0, 0];
  let geschaetzt = false, mitZonen = 0;
  for (const e of liste) {
    const z = zonenVon(e, maxPuls);
    if (!z) continue;
    mitZonen++;
    if (z.geschaetzt) geschaetzt = true;
    z.minuten.forEach((m, i) => { zonen[i] += m; });
  }
  const anstr = liste.filter(e => e.anstrengung);
  return {
    start, einheiten: liste.length,
    minuten: liste.reduce((s, e) => s + (e.dauer || 0), 0),
    km: liste.reduce((s, e) => s + (streckeKm(e) || 0), 0),
    anstrengung: anstr.length ? anstr.reduce((s, e) => s + e.anstrengung, 0) / anstr.length : null,
    zonen, geschaetzt, mitZonen
  };
}

/** Minuten der letzten n Wochen (älteste zuerst, aktuelle Woche zuletzt). */
export function letzteWochen(einheiten, n = 6, jetzt = Date.now()) {
  const raus = [];
  const s = new Date(wochenStart(jetzt));
  for (let i = n - 1; i >= 0; i--) {
    const start = new Date(s); start.setDate(start.getDate() - 7 * i);
    const w = woche(einheiten, start.getTime(), null);
    raus.push({ start: start.getTime(), minuten: w.minuten });
  }
  return raus;
}

/** Spazieren mit Strecke und Puls: Pace und Ø-Puls der letzten Einheiten (neueste zuerst). */
export function gehTrend(einheiten, n = 8) {
  return einheiten
    .filter(e => e.sport === 'gehen' && streckeKm(e) && e.dauer && e.puls)
    .sort((a, b) => b.t - a.t).slice(0, n)
    .map(e => ({ t: e.t, ort: e.ort || 'draussen', pace: e.dauer * 60 / streckeKm(e), puls: e.puls }));
}
