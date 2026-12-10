// Rechenlogik von „Körper & Fortschritt“ – ohne Oberfläche, damit sie sich leicht testen lässt.
// Siehe SPEC.md, Abschnitt 8.8 (Stand 0.13).

export const WAAGE = [
  { k: 'gewicht', t: 'Gewicht', e: 'kg', ziel: true },
  { k: 'wasser', t: 'Wasser', e: '%' },
  { k: 'fett', t: 'Fett', e: '%', ziel: true },
  { k: 'muskeln', t: 'Muskeln', e: '%', ziel: true },
  { k: 'bmi', t: 'BMI', e: '' }
];
export const UMFAENGE = [
  { k: 'hals', t: 'Hals', h: 'knapp unter dem Kehlkopf' },
  { k: 'oberarmL', t: 'Oberarm links', h: 'dickste Stelle, Arm locker hängend' },
  { k: 'oberarmR', t: 'Oberarm rechts', h: 'dickste Stelle, Arm locker hängend' },
  { k: 'brust', t: 'Brust', h: 'dickste Stelle, im normalen BH' },
  { k: 'unterbrust', t: 'Unterbrust', h: 'direkt unter der Brust' },
  { k: 'taille', t: 'Taille', h: 'schmalste Stelle' },
  { k: 'bauch', t: 'Bauch', h: 'auf Höhe des Bauchnabels' },
  { k: 'huefte', t: 'Hüfte', h: 'auf Höhe der Hüftknochen' },
  { k: 'po', t: 'Po', h: 'dickste Stelle' },
  { k: 'oberschenkelL', t: 'Oberschenkel links', h: 'dickste Stelle, kurz unter dem Po' },
  { k: 'oberschenkelR', t: 'Oberschenkel rechts', h: 'dickste Stelle, kurz unter dem Po' },
  { k: 'wadeL', t: 'Wade links', h: 'dickste Stelle' },
  { k: 'wadeR', t: 'Wade rechts', h: 'dickste Stelle' }
];
export const UMSTAENDE = [
  { k: 'salzig', t: 'Salzig gegessen', wasser: true },
  { k: 'kohlenhydrate', t: 'Viele Kohlenhydrate gestern', wasser: true },
  { k: 'spaet', t: 'Spät oder viel gegessen', wasser: true },
  { k: 'wenigGetrunken', t: 'Wenig getrunken', wasser: true },
  { k: 'keineToilette', t: 'Kein Toilettengang', wasser: true },
  { k: 'nurPipi', t: 'Nur Pipi', wasser: true },
  { k: 'training', t: 'Hartes Training gestern', wasser: true },
  { k: 'schlaf', t: 'Schlecht geschlafen', wasser: true },
  { k: 'uhrzeit', t: 'Andere Uhrzeit als sonst', wasser: true },
  { k: 'periode', t: 'Periode', wasser: true }
];
export const ZIEL_WERTE = WAAGE.filter(w => w.ziel).map(w => w.k);

export const leer = () => ({ einstellungen: { groesse: null, zahlenAus: false }, zeitraeume: [], aktiv: null, messungen: [] });
export const neueId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/** Text wie „126,8“ → Zahl, leer → null. */
export function zahl(text) {
  if (text == null || String(text).trim() === '') return null;
  const n = Number(String(text).trim().replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** BMI aus Gewicht (kg) und Größe (cm). */
export function bmi(gewicht, groesseCm) {
  if (!gewicht || !groesseCm) return null;
  const m = groesseCm / 100;
  return Math.round(gewicht / (m * m) * 10) / 10;
}

/** Wert einer Messung; BMI wird berechnet, wenn er fehlt und die Größe bekannt ist. */
export function wert(m, k, groesseCm) {
  if (UMFAENGE.some(u => u.k === k)) return m.umfaenge?.[k] ?? null;
  const w = m.waage?.[k] ?? null;
  if (k === 'bmi' && w == null) return bmi(m.waage?.gewicht, groesseCm);
  return w;
}
export const bmiBerechnet = (m, groesseCm) => m.waage?.bmi == null && bmi(m.waage?.gewicht, groesseCm) != null;

/** Messungen eines Zeitraums, älteste zuerst. */
export function imZeitraum(d, zeitraumId) {
  return d.messungen.filter(m => m.zeitraum === zeitraumId).sort((a, b) => a.t - b.t);
}

/**
 * Vergleich für einen Wert einer Messung: zum Start (erste Messung im Zeitraum mit diesem Wert)
 * und zum letzten Mal (die vorige Messung mit diesem Wert). Nur innerhalb des Zeitraums.
 */
export function vergleich(d, messung, k) {
  const g = d.einstellungen?.groesse;
  const liste = imZeitraum(d, messung.zeitraum).filter(m => wert(m, k, g) != null);
  const jetzt = wert(messung, k, g);
  if (jetzt == null) return null;
  const i = liste.findIndex(m => m.id === messung.id);
  const start = liste[0];
  const vorher = i > 0 ? liste[i - 1] : null;
  const runde = x => Math.round(x * 10) / 10;
  return {
    wert: jetzt,
    istStart: start && start.id === messung.id,
    seitStart: start && start.id !== messung.id ? runde(jetzt - wert(start, k, g)) : null,
    seitLetztem: vorher ? runde(jetzt - wert(vorher, k, g)) : null,
    vorher: vorher ? wert(vorher, k, g) : null,
    start: start ? wert(start, k, g) : null
  };
}

/** Bewegt sich der Wert (von alt nach neu) auf das Ziel zu? */
export function richtungZiel(alt, neu, ziel) {
  if (ziel == null || alt == null || neu == null || alt === neu) return false;
  return Math.abs(ziel - neu) < Math.abs(ziel - alt);
}

/** Pfeil für eine Veränderung. */
export const pfeil = diff => diff == null ? '' : Math.abs(diff) < 0.05 ? '→' : diff > 0 ? '↑' : '↓';

/** Ruhiger Hinweis zum Gewicht im Vergleich zur vorigen Messung, oder null. */
export function hinweis(d, messung) {
  const v = vergleich(d, messung, 'gewicht');
  if (!v || v.seitLetztem == null || v.seitLetztem <= 0) return null;
  const gruende = (messung.umstaende || []).map(k => UMSTAENDE.find(u => u.k === k)).filter(u => u && u.wasser);
  if (gruende.length) {
    return `Wahrscheinlich Wasser. Angetippt: ${gruende.map(u => u.t).join(', ')}. Das gleicht sich meist in ein paar Tagen aus. Dein Trend zählt, nicht der einzelne Tag.`;
  }
  const liste = imZeitraum(d, messung.zeitraum).filter(m => m.waage?.gewicht != null);
  const i = liste.findIndex(m => m.id === messung.id);
  const vorher = i > 0 ? liste[i - 1] : null;
  if (v.seitLetztem > 1 && vorher && messung.t - vorher.t < 7 * 864e5) {
    return 'Schwankungen von 1 bis 2 kg innerhalb weniger Tage sind meist Wasser. Dein Trend zählt, nicht der einzelne Tag.';
  }
  return null;
}
