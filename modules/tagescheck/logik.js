// Rechenlogik des Tages-Checks – ohne Oberfläche, damit sie sich leicht testen lässt.
// Fragen, Auswahl und Regeln siehe SPEC.md, Abschnitt 8.1 (Stand 0.11).

export const SCHLAF = [
  { k: 1, e: '😫', t: 'sehr schlecht' },
  { k: 2, e: '😣', t: 'schlecht' },
  { k: 3, e: '😞', t: 'eher schlecht' },
  { k: 4, e: '😐', t: 'okay' },
  { k: 5, e: '🙂', t: 'eher gut' },
  { k: 6, e: '☺️', t: 'gut' },
  { k: 7, e: '😁', t: 'sehr gut' }
];
export const ENERGIE_MAX = 10;
export const ZEIT = [
  { k: 'keine', t: 'Keine' },
  { k: 'wenig', t: 'Wenig (unter 30 Min.)', kurz: 'Wenig' },
  { k: 'normal', t: 'Normal' },
  { k: 'viel', t: 'Viel' }
];
export const DAUER = [
  { k: 'u5', t: 'Unter 5 h' }, { k: '5-6', t: '5–6 h' }, { k: '6-7', t: '6–7 h' },
  { k: '7-8', t: '7–8 h' }, { k: 'u8', t: 'Über 8 h' }
];
export const GESTOERT = [
  { k: 'keine', t: 'Keine Störungen' },
  { k: 'einschlafen', t: 'Schwer eingeschlafen' },
  { k: 'aufgewacht', t: 'Oft aufgewacht' },
  { k: 'wiedereinschlafen', t: 'Lange zum Wiedereinschlafen' },
  { k: 'frueh', t: 'Zu früh wach' },
  { k: 'geraeusche', t: 'Umgebungsgeräusche' },
  { k: 'toilette', t: 'Toilettengang' },
  { k: 'schmerzen', t: 'Schmerzen' },
  { k: 'gedanken', t: 'Gedankenkarussell' },
  { k: 'albtraeume', t: 'Albträume' },
  { k: 'temperatur', t: 'Raumtemperatur' },
  { k: 'sonstiges', t: 'Sonstiges' }
];
export const STRESS = [{ k: 'niedrig', t: 'Niedrig' }, { k: 'mittel', t: 'Mittel' }, { k: 'hoch', t: 'Hoch' }];
export const LUST = [{ k: 'keine', t: 'Keine' }, { k: 'etwas', t: 'Etwas' }, { k: 'viel', t: 'Viel' }];
export const SONSTIGES = [
  { k: 'kraempfe', t: 'Krämpfe' },
  { k: 'krank', t: 'Erkältung oder krank' },
  { k: 'verspannt', t: 'Verspannt' },
  { k: 'kreislauf', t: 'Kreislauf' },
  { k: 'kopfschmerzen', t: 'Kopfschmerzen' },
  { k: 'niedergeschlagen', t: 'Niedergeschlagenheit' },
  { k: 'motiviert', t: 'Motiviert' },
  { k: 'unmotiviert', t: 'Unmotiviert' },
  { k: 'antriebslos', t: 'Antriebslos' },
  { k: 'gutgelaunt', t: 'Gut gelaunt' },
  { k: 'energiegeladen', t: 'Energie geladen' },
  { k: 'gut', t: 'Alles gut' }
];

/** Körperbereiche von oben nach unten; gleiche Liste für Muskelkater und Schmerzen. */
export const BEREICHE = [
  { id: 'kopf', t: 'Kopf' },
  { id: 'nacken', t: 'Nacken' },
  { id: 'schultern', t: 'Schultern' },
  { id: 'brust', t: 'Brust' },
  { id: 'arme', t: 'Arme', subs: [{ id: 'bizeps', t: 'Bizeps' }, { id: 'trizeps', t: 'Trizeps' }] },
  { id: 'ellbogen-handgelenke', t: 'Ellbogen / Handgelenke', subs: [{ id: 'ellbogen', t: 'Ellbogen' }, { id: 'handgelenke', t: 'Handgelenke' }] },
  { id: 'ruecken', t: 'Rücken', subs: [
    { id: 'oberer-ruecken', t: 'Oberer Rücken' }, { id: 'mittlerer-ruecken', t: 'Mittlerer Rücken' }, { id: 'unterer-ruecken', t: 'Unterer Rücken' }] },
  { id: 'bauch', t: 'Bauch' },
  { id: 'huefte', t: 'Hüfte' },
  { id: 'po', t: 'Po' },
  { id: 'beine', t: 'Beine', subs: [
    { id: 'oberschenkel-vorn', t: 'Oberschenkel Vorderseite' }, { id: 'oberschenkel-hinten', t: 'Oberschenkel Rückseite' }, { id: 'waden', t: 'Waden' }] },
  { id: 'knie', t: 'Knie' },
  { id: 'fuesse', t: 'Füße' }
];
export const STUFEN = ['leicht', 'mittel', 'stark'];

/** Alle Bereiche (Haupt- und Unterbereiche) in Anzeigereihenfolge. */
export const ALLE_BEREICHE = BEREICHE.flatMap(b => [b, ...(b.subs || [])]);

export const leer = () => ({ tage: {} });
export const leererTag = () => ({
  schlaf: null, energie: null, zeit: null, dauer: null, gestoert: [], stress: null, lust: null,
  kater: {}, schmerzen: {}, sonstiges: [], mond: null
});

/** Ist der schnelle Teil (Schlaf, Energie, Zeit) ausgefüllt? */
export const schnellFertig = t => !!t && t.schlaf != null && t.energie != null && t.zeit != null;

/** Nächste Stufe beim Antippen: aus → leicht → mittel → stark → aus. Gibt ein neues Objekt zurück. */
export function stufeWeiter(werte, id) {
  const neu = { ...werte };
  const i = STUFEN.indexOf(neu[id]);
  if (i === STUFEN.length - 1) delete neu[id];
  else neu[id] = STUFEN[i + 1];
  return neu;
}

/** Mehrfachauswahl mit einer Option, die alle anderen ausschließt („Keine Störungen“, „Alles gut“). */
export function exklusivWeiter(liste, k, exklusiv) {
  if (liste.includes(k)) return liste.filter(x => x !== k);
  if (k === exklusiv) return [exklusiv];
  return [...liste.filter(x => x !== exklusiv), k];
}

/** Wie viele Unterbereiche eines Hauptbereichs haben eine Stärke (ein alter Wert am Hauptbereich zählt mit)? */
export function anzahlGewaehlt(werte, bereich) {
  return (bereich.subs || []).filter(s => werte[s.id]).length + (bereich.subs && werte[bereich.id] ? 1 : 0);
}

const name = (liste, k) => (liste.find(x => x.k === k) || {}).t;

/**
 * Empfehlung für heute nach den Regeln aus SPEC 8.1.
 * `periodeStark`: läuft eine Periode mit Stärke „stark“ oder „sehr stark“?
 * Gibt { art, titel, saetze } zurück, oder null, solange der schnelle Teil fehlt.
 */
export function empfehlung(t, periodeStark = false) {
  if (!schnellFertig(t)) return null;
  const so = t.sonstiges || [];
  const kater = t.kater || {}, schmerzen = t.schmerzen || {};
  const zusatz = [];
  const mit = (werte, stufe) => ALLE_BEREICHE.filter(b => werte[b.id] === stufe).map(b => b.t);
  if (mit(kater, 'mittel').length) zusatz.push(`Muskelkater (${mit(kater, 'mittel').join(', ')}): dort weniger Gewicht.`);
  if (mit(kater, 'stark').length) zusatz.push(`Starker Muskelkater (${mit(kater, 'stark').join(', ')}): heute auslassen, den Rest darfst du trainieren.`);
  const schmerzOrte = ALLE_BEREICHE.filter(b => schmerzen[b.id]).map(b => b.t);
  if (schmerzOrte.length) zusatz.push(`Schmerzen (${schmerzOrte.join(', ')}): Übungen, die das belasten, durch schonende ersetzen.`);
  if (mit(schmerzen, 'stark').length) zusatz.push('Bei starken Schmerzen lieber pausieren.');

  if (so.includes('krank') || so.includes('kreislauf')) {
    return { art: 'ruhe', titel: 'Ruhetag', saetze: ['Dein Körper braucht heute Erholung. Höchstens ein ruhiger Spaziergang.'] };
  }
  if (t.zeit === 'keine') {
    return { art: 'ruhe', titel: 'Ruhetag', saetze: ['Heute ist keine Zeit, und das ist in Ordnung. Der Plan verschiebt sich einfach.'] };
  }

  const gruende = [];
  if (t.schlaf <= 3) gruende.push('wenig erholsamer Schlaf');
  if (t.energie <= 3) gruende.push('wenig Energie');
  if (so.includes('kraempfe')) gruende.push('Krämpfe');
  if (so.includes('kopfschmerzen')) gruende.push('Kopfschmerzen');
  if (periodeStark) gruende.push('starke Periode');
  if (t.stress === 'hoch') gruende.push('viel Stress');
  const wenigAntrieb = t.lust === 'keine' || ['niedergeschlagen', 'antriebslos', 'unmotiviert'].some(k => so.includes(k));

  let ergebnis;
  if (gruende.length) {
    ergebnis = {
      art: 'leicht', titel: 'Leichter Tag',
      saetze: [`Grund: ${gruende.join(', ')}. Wenn du trainierst, dann einen Satz weniger pro Übung und das Gewicht vom letzten Mal. Ausruhen ist auch völlig okay.`]
    };
  } else if (wenigAntrieb) {
    ergebnis = { art: 'einstieg', titel: 'Kleine Einstiegseinheit', saetze: ['Vielleicht nur 10 Minuten anfangen, ganz ohne Druck. Wenn es danach nicht geht, ist eine Pause genauso in Ordnung.'] };
  } else if (t.schlaf >= 5 && t.energie >= 8) {
    ergebnis = { art: 'stark', titel: 'Starker Tag', saetze: ['Gut geschlafen, viel Energie: Wenn sich die Sätze letztes Mal leicht angefühlt haben, darfst du steigern.'] };
  } else {
    ergebnis = { art: 'plan', titel: 'Wie geplant', saetze: ['Nichts spricht dagegen, so zu trainieren, wie du es vorhattest.'] };
  }
  if (t.zeit === 'wenig') {
    ergebnis.titel += ' · Kurzprogramm';
    ergebnis.saetze.push('Wenig Zeit: nur die wichtigsten Übungen.');
  }
  ergebnis.saetze.push(...zusatz);
  return ergebnis;
}

/** Kurzzeile für „Heute“: Schlaf, Energie, Zeit. */
export function kurzfassung(t) {
  if (!t) return '';
  const s = SCHLAF.find(x => x.k === t.schlaf);
  const z = ZEIT.find(x => x.k === t.zeit);
  return [s && `Schlaf ${s.e}`, t.energie != null && `Energie ${t.energie}/${ENERGIE_MAX}`, z && `Zeit ${z.kurz || z.t}`].filter(Boolean).join(' · ');
}

const bereichListe = werte => ALLE_BEREICHE.filter(b => werte && werte[b.id]).map(b => `${b.t} (${werte[b.id]})`).join(', ');

/** Zeilen für „Kopieren“: nur ausgefüllte Felder, in fester Reihenfolge, ohne Mondphase. */
export function kopierZeilen(t) {
  if (!t) return [];
  const z = [];
  const s = SCHLAF.find(x => x.k === t.schlaf);
  if (s) z.push(`Schlafgefühl: ${s.e}`);
  if (t.energie != null) z.push(`Energie: ${t.energie}/${ENERGIE_MAX}`);
  if (t.zeit) z.push(`Trainingszeit: ${name(ZEIT, t.zeit)}`);
  if (t.dauer) z.push(`Schlafdauer: ${name(DAUER, t.dauer)}`);
  if (t.gestoert?.length) z.push(`Schlafstörungen: ${t.gestoert.map(k => name(GESTOERT, k)).filter(Boolean).join(', ')}`);
  if (t.stress) z.push(`Stress: ${name(STRESS, t.stress)}`);
  if (t.lust) z.push(`Lust aufs Training: ${name(LUST, t.lust)}`);
  if (bereichListe(t.kater)) z.push(`Muskelkater: ${bereichListe(t.kater)}`);
  if (bereichListe(t.schmerzen)) z.push(`Schmerzen: ${bereichListe(t.schmerzen)}`);
  if (t.sonstiges?.length) z.push(`Sonstiges: ${t.sonstiges.map(k => name(SONSTIGES, k)).filter(Boolean).join(', ')}`);
  return z;
}

/* ---------- Migration 1 → 2 ---------- */

const ALTE_ORTE = {
  Kopf: 'kopf', Nacken: 'nacken', Schulter: 'schultern', Schultern: 'schultern', Brust: 'brust',
  Arme: 'arme', 'Rücken': 'ruecken', Bauch: 'bauch', 'Hüfte': 'huefte', Po: 'po', Beine: 'beine',
  Knie: 'knie', Handgelenk: 'handgelenke'
};

function orteUmziehen(liste) {
  if (!Array.isArray(liste)) return liste && typeof liste === 'object' ? liste : {};
  const raus = {};
  for (const x of liste) {
    const id = ALTE_ORTE[x.ort];
    if (id) raus[id] = STUFEN.includes(x.stufe) ? x.stufe : 'leicht';
  }
  return raus;
}

/** Bringt Daten von schemaVersion 1 auf 2. Nichts geht verloren. */
export function migriere(daten, von = 1) {
  if (!daten || !daten.tage || von >= 2) return daten;
  const tage = {};
  for (const [k, t] of Object.entries(daten.tage)) {
    tage[k] = {
      ...t,
      schlaf: typeof t.schlaf === 'number' && t.schlaf <= 5 ? t.schlaf + 1 : t.schlaf,
      energie: typeof t.energie === 'number' && t.energie <= 5 ? t.energie * 2 : t.energie,
      kater: orteUmziehen(t.kater),
      schmerzen: orteUmziehen(t.schmerzen),
      gestoert: t.gestoert || [],
      sonstiges: t.sonstiges || []
    };
  }
  return { ...daten, tage };
}
