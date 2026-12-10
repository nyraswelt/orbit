// Rechenlogik des Medikamenten-Moduls – ohne Oberfläche, damit sie sich leicht testen lässt.
// Datenaufbau siehe SPEC.md, Abschnitt 7.4.

import { tagSchluessel } from '../../core/ui.js';

export const ARTEN = [
  { k: 'wichtig', t: 'Wichtiges Medikament' },
  { k: 'supplement', t: 'Ergänzungsmittel' },
  { k: 'bedarf', t: 'Bei Bedarf' }
];
export const STUNDE = 36e5;
export const OFFEN_ROT_NACH = 60 * 6e4;     // wichtige Mittel: eine Stunde nach der geplanten Zeit rot
export const BESTAND_KNAPP = 7;

export const leer = () => ({ mittel: [], regeln: [], einnahmen: [], hinweiseStand: null, vergessenGesehen: [] });
export const neueId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/** „09:00“ am Tag `tag` (JJJJ-MM-TT) als Zeitstempel. */
export function slotZeit(tag, slot) {
  const [j, m, d] = tag.split('-').map(Number);
  const [h, min] = slot.split(':').map(Number);
  return new Date(j, m - 1, d, h, min).getTime();
}

/** Zeiten aus einem Text wie „9:00, 21.30“ → ['09:00', '21:30'] (sortiert, ohne Doppelte). */
export function zeitenLesen(text) {
  const raus = new Set();
  for (const teil of String(text || '').split(/[,;\s]+/)) {
    const m = teil.match(/^(\d{1,2})(?:[:.](\d{2}))?$/);
    if (!m) continue;
    const h = +m[1], min = +(m[2] || 0);
    if (h > 23 || min > 59) continue;
    raus.add(`${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`);
  }
  return [...raus].sort();
}

export const mittelVon = (d, id) => d.mittel.find(m => m.id === id);

/** Samstag oder Sonntag? */
export const istWochenende = t => [0, 6].includes(new Date(t).getDay());

/** Text wie „400 mg, 600 mg“ → ['400 mg', '600 mg'] */
export const dosenLesen = text => String(text || '').split(/[,;]+/).map(x => x.trim()).filter(Boolean).slice(0, 6);

/** Alle festen Einnahmen eines Tages, nach Uhrzeit sortiert. */
export function tagesplan(d, jetzt = Date.now()) {
  const tag = tagSchluessel(new Date(jetzt));
  const wochenende = istWochenende(jetzt);
  const plan = [];
  for (const m of d.mittel) {
    if (m.art === 'bedarf') continue;
    for (const slot of m.zeiten || []) {
      const einnahme = d.einnahmen.find(e => e.mittel === m.id && e.tag === tag && e.slot === slot);
      const geplant = slotZeit(tag, slot);
      const flexibel = wochenende && !!m.wochenendeFlexibel;
      plan.push({
        mittel: m, slot, geplant, flexibel, einnahme: einnahme || null,
        rot: !einnahme && !flexibel && m.art === 'wichtig' && jetzt - geplant > OFFEN_ROT_NACH
      });
    }
  }
  const rang = { wichtig: 0, supplement: 1 };
  return plan.sort((a, b) => (b.flexibel - a.flexibel) || a.geplant - b.geplant || rang[a.mittel.art] - rang[b.mittel.art] || a.mittel.name.localeCompare(b.mittel.name));
}

const uhr = t => new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });

/**
 * Welche Hinweise gelten, wenn `mittelId` zum Zeitpunkt `t` genommen wird?
 * Gibt eine Liste kurzer Sätze zurück (leer = alles in Ordnung).
 */
export function pruefen(d, mittelId, t = Date.now()) {
  const tag = tagSchluessel(new Date(t));
  const saetze = [];
  const selbst = mittelVon(d, mittelId);
  if (selbst && selbst.einmalTaeglich) {
    const schon = d.einnahmen.find(e => e.mittel === mittelId && e.tag === tag);
    if (schon) saetze.push(`${selbst.name} hast du heute schon um ${uhr(schon.t)} genommen. Höchstens einmal am Tag.`);
  }
  for (const r of d.regeln) {
    if (r.a !== mittelId && r.b !== mittelId) continue;
    const anderesId = r.a === mittelId ? r.b : r.a;
    const anderes = mittelVon(d, anderesId);
    if (!anderes) continue;
    const zusatz = r.text ? ` ${r.text}` : '';
    if (r.typ === 'abstand') {
      const fenster = (r.stunden || 0) * STUNDE;
      const kurzVorher = d.einnahmen.find(e => e.mittel === anderesId && Math.abs(t - e.t) < fenster);
      if (kurzVorher) {
        saetze.push(`${anderes.name} hast du um ${uhr(kurzVorher.t)} genommen. Empfohlen sind ${r.stunden} Stunden Abstand.${zusatz}`);
        continue;
      }
      const flexibel = istWochenende(t) && anderes.wochenendeFlexibel;
      const bald = flexibel ? null : (anderes.zeiten || [])
        .filter(slot => !d.einnahmen.some(e => e.mittel === anderesId && e.tag === tag && e.slot === slot))
        .map(slot => slotZeit(tag, slot))
        .find(z => z > t && z - t < fenster);
      if (bald) saetze.push(`${anderes.name} ist um ${uhr(bald)} geplant. Empfohlen sind ${r.stunden} Stunden Abstand.${zusatz}`);
    } else if (r.typ === 'nicht_zusammen') {
      if (d.einnahmen.some(e => e.mittel === anderesId && e.tag === tag)) {
        saetze.push(`Heute hast du schon ${anderes.name} genommen. Hinweis: nicht zusammen.${zusatz}`);
      }
    }
  }
  return saetze;
}

/** Trägt eine Einnahme ein und zieht den Bestand ab. Gibt die neue Einnahme zurück. */
export function einnehmen(d, mittelId, { t = Date.now(), slot = null, dosis } = {}) {
  const m = mittelVon(d, mittelId);
  if (!m) return null;
  const e = { id: neueId(), mittel: mittelId, t, tag: tagSchluessel(new Date(t)), slot, dosis: dosis ?? m.dosis ?? '' };
  d.einnahmen.push(e);
  if (typeof m.bestand === 'number') m.bestand = Math.max(0, m.bestand - 1);
  return e;
}

/** Nimmt eine Einnahme zurück und gibt den Bestand wieder dazu. */
export function zuruecknehmen(d, einnahmeId) {
  const e = d.einnahmen.find(x => x.id === einnahmeId);
  if (!e) return;
  d.einnahmen = d.einnahmen.filter(x => x.id !== einnahmeId);
  const m = mittelVon(d, e.mittel);
  if (m && typeof m.bestand === 'number') m.bestand += 1;
}

/** Einnahmen „bei Bedarf“ von heute, neueste zuerst. */
export function bedarfHeute(d, jetzt = Date.now()) {
  const tag = tagSchluessel(new Date(jetzt));
  return d.einnahmen
    .filter(e => e.tag === tag && !e.slot && mittelVon(d, e.mittel))
    .sort((a, b) => b.t - a.t);
}

/** Liest eine Hinweis-Datei ein (siehe SPEC 7.4). Wirft einen Fehler mit verständlichem Text. */
export function hinweiseEinspielen(d, datei) {
  if (!datei || datei.orbit !== 'medikamente-hinweise' || !Array.isArray(datei.mittel)) {
    throw new Error('Das ist keine Orbit-Hinweis-Datei für Medikamente.');
  }
  const schluessel = n => String(n || '').trim().toLowerCase();
  const idMap = new Map();          // id in der Datei → id in der App
  let neu = 0, aktualisiert = 0;
  for (const fm of datei.mittel) {
    if (!fm.name) continue;
    const vorhanden = d.mittel.find(m => schluessel(m.name) === schluessel(fm.name));
    if (vorhanden) {
      if (ARTEN.some(a => a.k === fm.art)) vorhanden.art = fm.art;
      if (fm.dosis != null) vorhanden.dosis = fm.dosis;
      if (Array.isArray(fm.dosen)) vorhanden.dosen = fm.dosen.map(String).slice(0, 6);
      if (Array.isArray(fm.zeiten)) vorhanden.zeiten = zeitenLesen(fm.zeiten.join(','));
      if (fm.wochenendeFlexibel != null) vorhanden.wochenendeFlexibel = !!fm.wochenendeFlexibel;
      if (fm.einmalTaeglich != null) vorhanden.einmalTaeglich = !!fm.einmalTaeglich;
      if (fm.hinweis != null) vorhanden.hinweis = fm.hinweis;
      idMap.set(fm.id, vorhanden.id);
      aktualisiert++;
    } else {
      const m = {
        id: neueId(), name: String(fm.name), art: ARTEN.some(a => a.k === fm.art) ? fm.art : 'supplement',
        dosis: fm.dosis || '', dosen: Array.isArray(fm.dosen) ? fm.dosen.map(String).slice(0, 6) : [],
        zeiten: zeitenLesen((fm.zeiten || []).join(',')), hinweis: fm.hinweis || '',
        wochenendeFlexibel: !!fm.wochenendeFlexibel, einmalTaeglich: !!fm.einmalTaeglich, angelegt: tagSchluessel(),
        bestand: typeof fm.bestand === 'number' ? fm.bestand : null
      };
      d.mittel.push(m);
      idMap.set(fm.id, m.id);
      neu++;
    }
  }
  d.regeln = d.regeln.filter(r => r.quelle !== 'claude');
  let regeln = 0;
  for (const fr of datei.regeln || []) {
    const a = idMap.get(fr.a), b = idMap.get(fr.b);
    if (!a || !b || a === b || !['abstand', 'nicht_zusammen'].includes(fr.typ)) continue;
    d.regeln.push({ id: neueId(), typ: fr.typ, a, b, stunden: +fr.stunden || 0, text: fr.text || '', quelle: 'claude' });
    regeln++;
  }
  d.hinweiseStand = datei.stand || tagSchluessel();
  return { neu, aktualisiert, regeln };
}

/* ---------- Einnahme-Kalender (Stand 0.14) ---------- */

const tagVon = t => tagSchluessel(new Date(t));
const tagPlus = (tag, n) => { const [j, m, d] = tag.split('-').map(Number); return tagVon(new Date(j, m - 1, d + n).getTime()); };

/** Wichtige Mittel mit Uhrzeit, die an diesem Tag schon angelegt waren. */
function wichtigeAm(d, tag) {
  return d.mittel.filter(m => m.art === 'wichtig' && (m.zeiten || []).length && m.angelegt && m.angelegt <= tag);
}

/**
 * Status eines Kalendertags für wichtige Medikamente:
 * 'ok' (alles genommen) | 'teil' | 'vergessen' | 'offen' (heute, noch nicht alles) | null (nichts zu zählen).
 */
export function tagStatus(d, tag, heute = tagVon(Date.now())) {
  if (tag > heute) return null;
  const mittel = wichtigeAm(d, tag);
  if (!mittel.length) return null;
  let soll = 0, genommen = 0;
  for (const m of mittel) {
    for (const slot of m.zeiten) {
      soll++;
      if (d.einnahmen.some(e => e.mittel === m.id && e.tag === tag && e.slot === slot)) genommen++;
    }
  }
  if (genommen === soll) return 'ok';
  if (tag === heute) return 'offen';
  return genommen === 0 ? 'vergessen' : 'teil';
}

/** Was an einem Tag fällig war und ob es genommen wurde (für die Tagesdetails). */
export function tagDetails(d, tag) {
  const raus = [];
  for (const m of wichtigeAm(d, tag)) {
    for (const slot of m.zeiten) {
      const e = d.einnahmen.find(x => x.mittel === m.id && x.tag === tag && x.slot === slot) || null;
      raus.push({ mittel: m, slot, einnahme: e });
    }
  }
  return raus;
}

/** Zusammenfassung eines Monats: an wie vielen gezählten Tagen alles genommen wurde. */
export function monatZusammenfassung(d, jahr, monat0, heute = tagVon(Date.now())) {
  const tage = new Date(jahr, monat0 + 1, 0).getDate();
  let gezaehlt = 0, ok = 0;
  for (let i = 1; i <= tage; i++) {
    const tag = tagVon(new Date(jahr, monat0, i).getTime());
    const s = tagStatus(d, tag, heute);
    if (!s || s === 'offen') continue;
    gezaehlt++;
    if (s === 'ok') ok++;
  }
  return { gezaehlt, ok };
}

/** Gestern offen gebliebene wichtige Einnahmen (für den Hinweis auf „Heute“). */
export function gesternOffen(d, jetzt = Date.now()) {
  const gestern = tagPlus(tagVon(jetzt), -1);
  if ((d.vergessenGesehen || []).includes(gestern)) return { tag: gestern, offen: [] };
  return { tag: gestern, offen: tagDetails(d, gestern).filter(x => !x.einnahme) };
}

/** Eine Einnahme für einen vergangenen Tag nachtragen (Uhrzeit 'HH:MM'). */
export function nachtragen(d, mittelId, tag, slot, uhrzeit) {
  const [h, min] = (uhrzeit || slot).split(':').map(Number);
  const t = slotZeit(tag, `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`);
  if (d.einnahmen.some(e => e.mittel === mittelId && e.tag === tag && e.slot === slot)) return null;
  return einnehmen(d, mittelId, { t, slot });
}

/** Migration 1 → 2: jedes Mittel bekommt ein Anlegedatum (erste Einnahme, sonst heute). */
export function migriere(daten, von = 1) {
  if (!daten || von >= 2) return daten;
  const heute = tagVon(Date.now());
  const mittel = (daten.mittel || []).map(m => {
    if (m.angelegt) return m;
    const erste = (daten.einnahmen || []).filter(e => e.mittel === m.id).map(e => e.tag).sort()[0];
    return { ...m, angelegt: erste || heute };
  });
  return { ...daten, mittel, vergessenGesehen: daten.vergessenGesehen || [] };
}
