// Rechenlogik des Tages-Checks – ohne Oberfläche, damit sie sich leicht testen lässt.
// Fragen und Regeln siehe SPEC.md, Abschnitt 8.1.

export const SCHLAF = [
  { k: 1, t: 'sehr schlecht', e: '😣' },
  { k: 2, t: 'schlecht', e: '😕' },
  { k: 3, t: 'okay', e: '😐' },
  { k: 4, t: 'gut', e: '🙂' },
  { k: 5, t: 'sehr gut', e: '😊' }
];
export const ENERGIE = [1, 2, 3, 4, 5].map(k => ({ k, t: String(k) }));
export const ZEIT = [
  { k: 'keine', t: 'keine' },
  { k: 'wenig', t: 'wenig', lang: 'wenig (unter 30 Min.)' },
  { k: 'normal', t: 'normal' },
  { k: 'viel', t: 'viel' }
];
export const DAUER = [
  { k: 'u5', t: 'unter 5 h' }, { k: '5-6', t: '5–6 h' }, { k: '6-7', t: '6–7 h' },
  { k: '7-8', t: '7–8 h' }, { k: 'u8', t: 'über 8 h' }
];
export const GESTOERT = [
  { k: 'einschlafen', t: 'schwer eingeschlafen' },
  { k: 'aufgewacht', t: 'oft aufgewacht' },
  { k: 'frueh', t: 'zu früh wach' }
];
export const STRESS = [{ k: 'niedrig', t: 'niedrig' }, { k: 'mittel', t: 'mittel' }, { k: 'hoch', t: 'hoch' }];
export const LUST = [{ k: 'keine', t: 'keine' }, { k: 'etwas', t: 'etwas' }, { k: 'viel', t: 'viel' }];
export const KATER_ORTE = ['Beine', 'Po', 'Rücken', 'Brust', 'Schultern', 'Arme', 'Bauch'];
export const SCHMERZ_ORTE = ['Kopf', 'Nacken', 'Schulter', 'Rücken', 'Knie', 'Hüfte', 'Handgelenk', 'Bauch'];
export const SONSTIGES = [
  { k: 'kraempfe', t: 'Krämpfe' },
  { k: 'krank', t: 'Erkältung oder krank' },
  { k: 'verspannt', t: 'verspannt' },
  { k: 'kreislauf', t: 'Kreislauf schwach' },
  { k: 'gut', t: 'alles gut' }
];

export const leer = () => ({ tage: {} });
export const leererTag = () => ({
  schlaf: null, energie: null, zeit: null, dauer: null, gestoert: [], stress: null, lust: null,
  kater: [], schmerzen: [], sonstiges: [], mond: null
});

/** Ist der schnelle Teil (Schlaf, Energie, Zeit) ausgefüllt? */
export const schnellFertig = t => !!t && t.schlaf != null && t.energie != null && t.zeit != null;

/** Nächste Stufe beim Antippen eines Orts: aus → leicht → stark → aus. */
export function ortWeiter(liste, ort) {
  const i = liste.findIndex(x => x.ort === ort);
  if (i < 0) return [...liste, { ort, stufe: 'leicht' }];
  if (liste[i].stufe === 'leicht') return liste.map((x, j) => j === i ? { ort, stufe: 'stark' } : x);
  return liste.filter((_, j) => j !== i);
}

/** Mehrfachauswahl umschalten; „alles gut“ schließt die anderen aus. */
export function sonstigesWeiter(liste, k) {
  if (liste.includes(k)) return liste.filter(x => x !== k);
  if (k === 'gut') return ['gut'];
  return [...liste.filter(x => x !== 'gut'), k];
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
  const saetze = [];
  const starkeSchmerzen = (t.schmerzen || []).filter(s => s.stufe === 'stark');
  const zusatz = () => {
    const kater = (t.kater || []).filter(k => k.stufe === 'stark').map(k => k.ort);
    if (kater.length) saetze.push(`Starker Muskelkater: ${kater.join(', ')} heute auslassen, den Rest darfst du trainieren.`);
    const schmerz = (t.schmerzen || []).map(s => s.ort);
    if (schmerz.length) saetze.push(`Schmerzen (${schmerz.join(', ')}): Übungen, die das belasten, durch schonende ersetzen.`);
    if (starkeSchmerzen.length) saetze.push('Bei starken Schmerzen lieber pausieren.');
  };

  if (so.includes('krank') || so.includes('kreislauf')) {
    return { art: 'ruhe', titel: 'Ruhetag', saetze: ['Dein Körper braucht heute Erholung. Höchstens ein ruhiger Spaziergang.'] };
  }
  if (t.zeit === 'keine') {
    return { art: 'ruhe', titel: 'Ruhetag', saetze: ['Heute ist keine Zeit, und das ist in Ordnung. Der Plan verschiebt sich einfach.'] };
  }

  const gruende = [];
  if (t.schlaf <= 2) gruende.push('wenig erholsamer Schlaf');
  if (t.energie <= 2) gruende.push('wenig Energie');
  if (so.includes('kraempfe')) gruende.push('Krämpfe');
  if (periodeStark) gruende.push('starke Periode');
  if (t.stress === 'hoch') gruende.push('viel Stress');

  let ergebnis;
  if (gruende.length) {
    ergebnis = {
      art: 'leicht', titel: 'Leichter Tag',
      saetze: [`Grund: ${gruende.join(', ')}. Wenn du trainierst, dann einen Satz weniger pro Übung und das Gewicht vom letzten Mal. Ausruhen ist auch völlig okay.`]
    };
  } else if (t.lust === 'keine') {
    ergebnis = { art: 'einstieg', titel: 'Kleine Einstiegseinheit', saetze: ['Sonst passt alles. Vielleicht nur 10 Minuten anfangen, ganz ohne Druck. Wenn es danach nicht geht, ist das auch okay.'] };
  } else if (t.schlaf >= 4 && t.energie >= 4) {
    ergebnis = { art: 'stark', titel: 'Starker Tag', saetze: ['Gut geschlafen, viel Energie: Wenn sich die Sätze letztes Mal leicht angefühlt haben, darfst du steigern.'] };
  } else {
    ergebnis = { art: 'plan', titel: 'Wie geplant', saetze: ['Nichts spricht dagegen, so zu trainieren, wie du es vorhattest.'] };
  }
  if (t.zeit === 'wenig') {
    ergebnis.titel += ' · Kurzprogramm';
    ergebnis.saetze.push('Wenig Zeit: nur die wichtigsten Übungen.');
  }
  zusatz();
  ergebnis.saetze.push(...saetze);
  return ergebnis;
}

/** Kurzer Text für „Kopieren für Claude“ und den Verlauf. */
export function zusammenfassung(t) {
  if (!t) return '';
  const teile = [];
  if (t.schlaf != null) teile.push(`Schlaf ${name(SCHLAF, t.schlaf)}`);
  if (t.dauer) teile.push(`Schlafdauer ${name(DAUER, t.dauer)}`);
  if (t.gestoert?.length) teile.push(t.gestoert.map(k => name(GESTOERT, k)).join(', '));
  if (t.energie != null) teile.push(`Energie ${t.energie}/5`);
  if (t.zeit) teile.push(`Zeit fürs Training ${name(ZEIT, t.zeit)}`);
  if (t.stress) teile.push(`Stress ${t.stress}`);
  if (t.lust) teile.push(`Lust aufs Training ${t.lust}`);
  if (t.kater?.length) teile.push(`Muskelkater: ${t.kater.map(k => `${k.ort} ${k.stufe}`).join(', ')}`);
  if (t.schmerzen?.length) teile.push(`Schmerzen: ${t.schmerzen.map(k => `${k.ort} ${k.stufe}`).join(', ')}`);
  if (t.sonstiges?.length) teile.push(t.sonstiges.map(k => name(SONSTIGES, k)).join(', '));
  if (t.mond) teile.push(`Mond: ${t.mond}`);
  return teile.join(' · ');
}
