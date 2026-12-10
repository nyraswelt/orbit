// Rechenlogik des Periodenmoduls – ohne Oberfläche, damit sie sich leicht testen lässt.
// Siehe SPEC.md, Abschnitt 8.7 (Stand 0.13).
//
// Gespeichert wird nur eine Liste von Einträgen (schemaVersion 2):
//   { id, typ: 'wechsel', t, groesse, fuell, auslauf }  – Tampon eingesetzt um t
//        fuell   = wie voll er beim Herausnehmen war: 'kaum' | 'halb' | 'voll' | 'durch' | null
//        auslauf = Binde/Slipeinlage beim Herausnehmen: 'sauber' | 'etwas' | 'deutlich' | null
//   { id, typ: 'schutz', t, mittel }   – Binde oder Slipeinlage eingesetzt ('binde' | 'slipeinlage')
//   { id, typ: 'raus', t }             – Tampon raus, kein neuer
//   { id, typ: 'ende', t }             – „Periode beendet“
// Alles andere (Perioden, Tragedauer, Stärke) wird daraus berechnet.

export const GROESSEN = [
  { k: 'mini', t: 'Mini', tropfen: 1 },
  { k: 'normal', t: 'Normal', tropfen: 2 },
  { k: 'super', t: 'Super', tropfen: 3 },
  { k: 'superplus', t: 'Super Plus', tropfen: 4 }
];
export const AUSLAUF = [
  { k: 'sauber', t: 'sauber' },
  { k: 'etwas', t: 'etwas' },
  { k: 'deutlich', t: 'deutlich' }
];
export const FUELL = [
  { k: 'kaum', t: 'kaum', faktor: 0.25 },
  { k: 'halb', t: 'halb', faktor: 0.5 },
  { k: 'voll', t: 'voll', faktor: 1 },
  { k: 'durch', t: 'durchgesickert', faktor: 1 }
];
export const SCHUTZ = [
  { k: 'binde', t: 'Binde' },
  { k: 'slipeinlage', t: 'Slipeinlage' }
];
export const STUFEN = ['leicht', 'mittel', 'stark', 'sehr stark'];

export const STUNDE = 36e5;
export const MAX_STUNDEN = 8;
export const BALD_STUNDEN = 6;
const NEUE_PERIODE_NACH = 72 * STUNDE;   // mehr als drei Tage Pause = neue Periode
const AKTIV_HOECHSTENS = 24 * STUNDE;    // länger als einen Tag nichts eingetragen = Periode läuft nicht mehr

export const groesse = k => GROESSEN.find(g => g.k === k) || GROESSEN[1];
export const schutzMittel = k => SCHUTZ.find(m => m.k === k) || SCHUTZ[0];
export const fuellText = k => (FUELL.find(f => f.k === k) || {}).t || '';

/** Geschätzte Stärke als Stufen-Index (0 bis 3). */
export function staerke(tropfen, dauerMs, auslauf, fuell) {
  const stunden = Math.max(dauerMs / STUNDE, 0.5);
  const f = FUELL.find(x => x.k === fuell);
  const rate = tropfen * (f ? f.faktor : 1) / stunden;
  let i = rate < 0.5 ? 0 : rate < 1.2 ? 1 : rate < 2 ? 2 : 3;
  if (fuell === 'durch') i += 1;
  if (auslauf === 'etwas') i += 1;
  if (auslauf === 'deutlich') i += 2;
  return Math.min(i, STUFEN.length - 1);
}

const zaehltZurPeriode = e => e.typ === 'wechsel' || e.typ === 'schutz' || e.typ === 'raus';

/** Teilt die Einträge in Perioden auf und berechnet für jeden Tampon die Tragedauer. */
export function perioden(eintraege, jetzt = Date.now()) {
  const liste = [...eintraege].sort((a, b) => a.t - b.t);
  const ergebnis = [];
  let aktuell = null;
  let letzteZeit = -Infinity;

  for (const e of liste) {
    if (e.typ === 'wechsel' || e.typ === 'schutz') {
      if (!aktuell || aktuell.ende != null || e.t - letzteZeit > NEUE_PERIODE_NACH) {
        aktuell = { start: e.t, ende: null, eintraege: [] };
        ergebnis.push(aktuell);
      }
      aktuell.eintraege.push(e);
      letzteZeit = e.t;
    } else if (e.typ === 'raus' && aktuell && aktuell.ende == null) {
      aktuell.eintraege.push(e);
      letzteZeit = e.t;
    } else if (e.typ === 'ende' && aktuell && aktuell.ende == null) {
      aktuell.ende = e.t;
    }
  }

  for (const p of ergebnis) {
    const letzter = p.eintraege[p.eintraege.length - 1];
    p.laeuft = p.ende == null && jetzt - letzter.t < AKTIV_HOECHSTENS;
    p.letzteZeit = p.ende != null ? p.ende : letzter.t;
    p.tampons = [];
    p.eintraege.forEach((w, i) => {
      if (w.typ !== 'wechsel') return;
      // Ein Tampon endet beim nächsten Tampon, bei „Tampon raus“ oder bei „Periode beendet“.
      const naechster = p.eintraege.slice(i + 1).find(x => x.typ === 'wechsel' || x.typ === 'raus');
      const bis = naechster ? naechster.t : (p.ende != null ? p.ende : (p.laeuft ? jetzt : null));
      const fertig = !!naechster || p.ende != null;
      const dauer = bis == null ? null : Math.max(0, bis - w.t);
      const g = groesse(w.groesse);
      p.tampons.push({
        id: w.id, t: w.t, groesse: g, dauer, fertig, auslauf: w.auslauf || null, fuell: w.fuell || null,
        stufe: dauer == null ? null : staerke(g.tropfen, dauer, w.auslauf, w.fuell)
      });
    });
    const letzterTampon = p.tampons[p.tampons.length - 1];
    p.aktuellerTampon = letzterTampon && !letzterTampon.fertig && p.laeuft ? letzterTampon : null;
    p.letzterSchutz = [...p.eintraege].reverse().find(x => x.typ === 'schutz') || null;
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
    letzte3.every(t => t.groesse.tropfen >= 3 && t.dauer <= 2 * STUNDE && !['kaum', 'halb'].includes(t.fuell));
  const letzte2 = fertig.slice(-2);
  const auslaufDeutlich = letzte2.length === 2 &&
    letzte2.every(t => t.auslauf === 'deutlich' && t.dauer <= 3 * STUNDE);
  return grossUndSchnell || auslaufDeutlich;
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

/** Migration 1 → 2: Binden-Angabe an den Tampon, den sie beschreibt; Schmierblutung → Binde/Slipeinlage. */
export function migriere(daten, von = 1) {
  if (!daten || !Array.isArray(daten.eintraege) || von >= 2) return daten;
  const sortiert = [...daten.eintraege].sort((a, b) => a.t - b.t);
  const neu = sortiert.map(e => ({ ...e }));
  neu.forEach((e, i) => {
    if (e.typ === 'wechsel') {
      if (e.binde) {
        const vorher = neu.slice(0, i).reverse().find(x => x.typ === 'wechsel');
        if (vorher && !vorher.auslauf) vorher.auslauf = e.binde;
      }
      delete e.binde;
      if (e.auslauf === undefined) e.auslauf = null;
      if (e.fuell === undefined) e.fuell = null;
    } else if (e.typ === 'schmier') {
      e.typ = 'schutz';
      e.mittel = e.mittel === 'binde' ? 'binde' : 'slipeinlage';
    }
  });
  return { ...daten, eintraege: neu };
}
