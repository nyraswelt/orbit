// Rechenlogik des Periodenmoduls – ohne Oberfläche, damit sie sich leicht testen lässt.
//
// Gespeichert wird nur eine Liste von Einträgen:
//   { id, typ: 'wechsel', t, groesse, binde }   – neuer Tampon eingesetzt um t
//   { id, typ: 'ende', t }                        – „Periode beendet“
//   { id, typ: 'schmier', t, mittel }             – nur Schmierblutung: 'slipeinlage' | 'binde'
//                                                   (ohne Tragedauer, zählt nicht zur Periode)
// `binde` am Wechsel beschreibt die Binde beim Herausnehmen des VORHERIGEN Tampons:
//   null (nicht angegeben) | 'sauber' | 'etwas' | 'deutlich'
// Alles andere (Perioden, Tragedauer, Stärke) wird daraus berechnet.

export const GROESSEN = [
  { k: 'mini', t: 'Mini', tropfen: 1 },
  { k: 'normal', t: 'Normal', tropfen: 2 },
  { k: 'super', t: 'Super', tropfen: 3 },
  { k: 'superplus', t: 'Super Plus', tropfen: 4 }
];
export const BINDE = [
  { k: 'sauber', t: 'sauber' },
  { k: 'etwas', t: 'etwas' },
  { k: 'deutlich', t: 'deutlich' }
];
export const STUFEN = ['leicht', 'mittel', 'stark', 'sehr stark'];
export const SCHMIER = [
  { k: 'slipeinlage', t: 'Slipeinlage' },
  { k: 'binde', t: 'Binde' }
];
export const SCHMIER_TAGE = 60;

export function schmierMittel(k) {
  return SCHMIER.find(m => m.k === k) || SCHMIER[0];
}

export const STUNDE = 36e5;
export const MAX_STUNDEN = 8;
export const BALD_STUNDEN = 6;
const NEUE_PERIODE_NACH = 72 * STUNDE;   // mehr als drei Tage Pause = neue Periode
const AKTIV_HOECHSTENS = 24 * STUNDE;    // länger als einen Tag nichts eingetragen = kein „aktueller Tampon“ mehr

export function groesse(k) {
  return GROESSEN.find(g => g.k === k) || GROESSEN[1];
}

/** Geschätzte Stärke als Stufen-Index (0 bis 3). */
export function staerke(tropfen, dauerMs, binde) {
  const stunden = Math.max(dauerMs / STUNDE, 0.5);
  const rate = tropfen / stunden;
  let i = rate < 0.5 ? 0 : rate < 1.2 ? 1 : rate < 2 ? 2 : 3;
  if (binde === 'etwas') i += 1;
  if (binde === 'deutlich') i += 2;
  return Math.min(i, STUFEN.length - 1);
}

/** Teilt die Einträge in Perioden auf und berechnet für jeden Tampon die Tragedauer. */
export function perioden(eintraege, jetzt = Date.now()) {
  const liste = [...eintraege].sort((a, b) => a.t - b.t);
  const ergebnis = [];
  let aktuell = null;
  let letzteZeit = -Infinity;

  for (const e of liste) {
    if (e.typ === 'wechsel') {
      if (!aktuell || aktuell.ende != null || e.t - letzteZeit > NEUE_PERIODE_NACH) {
        aktuell = { start: e.t, ende: null, wechsel: [] };
        ergebnis.push(aktuell);
      }
      aktuell.wechsel.push(e);
      letzteZeit = e.t;
    } else if (e.typ === 'ende' && aktuell && aktuell.ende == null) {
      aktuell.ende = e.t;
    }
  }

  for (const p of ergebnis) {
    const letzter = p.wechsel[p.wechsel.length - 1];
    p.laeuft = p.ende == null && jetzt - letzter.t < AKTIV_HOECHSTENS;
    p.tampons = p.wechsel.map((w, i) => {
      const naechster = p.wechsel[i + 1];
      const bis = naechster ? naechster.t : (p.ende != null ? p.ende : (p.laeuft ? jetzt : null));
      const fertig = !!naechster || p.ende != null;
      const dauer = bis == null ? null : Math.max(0, bis - w.t);
      const binde = naechster ? naechster.binde || null : null;
      const g = groesse(w.groesse);
      return {
        id: w.id, t: w.t, groesse: g, dauer, fertig, binde,
        stufe: dauer == null ? null : staerke(g.tropfen, dauer, binde)
      };
    });
    p.letzteZeit = p.ende != null ? p.ende : letzter.t;
  }
  return ergebnis;
}

/** Die laufende Periode oder null. */
export function laufendePeriode(liste) {
  const p = liste[liste.length - 1];
  return p && p.laeuft ? p : null;
}

/** Tag der Periode (1 = Tag des Beginns), nach Kalendertagen. */
export function periodenTag(p, jetzt = Date.now()) {
  return kalenderTage(p.start, jetzt) + 1;
}

export function kalenderTage(von, bis) {
  const a = new Date(von), b = new Date(bis);
  const ta = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const tb = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((tb - ta) / 864e5);
}

/** Stärkste geschätzte Stufe je Kalendertag der Periode. */
export function tagesVerlauf(p) {
  const tage = new Map();
  for (const tp of p.tampons) {
    if (tp.stufe == null) continue;
    const tag = kalenderTage(p.start, tp.t) + 1;
    tage.set(tag, Math.max(tage.get(tag) ?? -1, tp.stufe));
  }
  return [...tage.entries()].sort((a, b) => a[0] - b[0]).map(([tag, stufe]) => ({ tag, stufe }));
}

/** Soll der Hinweis „ärztlich abklären“ erscheinen? Nur fertige Tampons zählen. */
export function starkeBlutung(p) {
  const fertig = p.tampons.filter(t => t.fertig);
  const letzte3 = fertig.slice(-3);
  const grossUndSchnell = letzte3.length === 3 &&
    letzte3.every(t => t.groesse.tropfen >= 3 && t.dauer <= 2 * STUNDE);
  const letzte2 = fertig.slice(-2);
  const bindeDeutlich = letzte2.length === 2 &&
    letzte2.every(t => t.binde === 'deutlich' && t.dauer <= 3 * STUNDE);
  return grossUndSchnell || bindeDeutlich;
}

/** Übersicht früherer Perioden: Beginn, Dauer in Tagen, Abstand zum vorigen Beginn. */
export function uebersicht(liste) {
  return liste.map((p, i) => ({
    start: p.start,
    dauerTage: kalenderTage(p.start, p.letzteZeit) + 1,
    zyklusTage: i > 0 ? kalenderTage(liste[i - 1].start, p.start) : null,
    laeuft: p.laeuft
  }));
}

/** Schmierblutung der letzten Tage, nach Kalendertag gruppiert (neuester zuerst). */
export function schmierTage(eintraege, jetzt = Date.now(), tage = SCHMIER_TAGE) {
  const tageMap = new Map();
  for (const e of [...eintraege].filter(e => e.typ === 'schmier').sort((a, b) => b.t - a.t)) {
    if (kalenderTage(e.t, jetzt) >= tage) continue;
    const d = new Date(e.t);
    const k = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    if (!tageMap.has(k)) tageMap.set(k, { t: e.t, mittel: [] });
    tageMap.get(k).mittel.push(schmierMittel(e.mittel).t);
  }
  return [...tageMap.values()].map(x => ({ t: x.t, mittel: x.mittel.reverse() }));
}
