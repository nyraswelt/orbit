// Vorlesen (Sprachausgabe) und Vergleich zwischen Diktat und Zieltext.
// Wird von „Sprachen“ genutzt, später auch von anderen Modulen.

export const GESCHWINDIGKEITEN = { normal: 0.9, langsam: 0.6, sehrLangsam: 0.5 };
const WORT_PAUSE_MS = 450;     // „sehr langsam“: Pause zwischen den Wörtern

let schleife = null;
let lauf = 0;                  // zählt Vorlese-Aufträge, damit ein neuer den alten ablöst
let abgebrochenUm = 0;         // Zeitpunkt des letzten cancel()

/** Dem iPhone sagen: Das ist Medienwiedergabe (dann auch im Lautlos-Modus hörbar, wo unterstützt). */
function alsMedienwiedergabe() {
  try { if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'; } catch { /* nicht unterstützt */ }
}

function einmalSprechen(text, sprache, tempo) {
  return new Promise(resolve => {
    const s = window.speechSynthesis;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = sprache;
    u.rate = tempo;
    const kurz = sprache.slice(0, 2).toLowerCase();
    const stimme = s.getVoices().find(v => (v.lang || '').toLowerCase().startsWith(kurz));
    if (stimme) u.voice = stimme;
    u.rate = tempo;              // nach der Stimme noch einmal setzen; manche iOS-Stimmen übernehmen es sonst nicht
    u.onend = () => resolve(true);
    u.onerror = () => resolve(false);
    s.speak(u);
  });
}

/**
 * Liest einen Text vor. `sprache` z. B. 'pl-PL'.
 * Bei „sehr langsam“ Wort für Wort mit kurzen Pausen.
 * Ergebnis: true (gesprochen) oder false (nicht möglich oder Fehler).
 */
export async function vorlesen(text, sprache, tempo = GESCHWINDIGKEITEN.normal) {
  const s = window.speechSynthesis;
  if (!s || !window.SpeechSynthesisUtterance) return false;
  const nr = ++lauf;
  alsMedienwiedergabe();
  // Nur abbrechen, wenn wirklich etwas läuft, und kurz warten: Auf dem iPhone wird ein Satz
  // sonst manchmal verschluckt, wenn er direkt nach cancel() startet.
  if (s.speaking || s.pending) { s.cancel(); abgebrochenUm = Date.now(); }
  const seitAbbruch = Date.now() - abgebrochenUm;
  if (seitAbbruch < 100) await new Promise(r => setTimeout(r, 100 - seitAbbruch));
  if (nr !== lauf) return true;
  if (tempo === GESCHWINDIGKEITEN.sehrLangsam) {
    const woerter = String(text).split(/\s+/).filter(Boolean);
    let ok = true;
    for (let i = 0; i < woerter.length; i++) {
      if (nr !== lauf) return ok;
      ok = (await einmalSprechen(woerter[i], sprache, GESCHWINDIGKEITEN.sehrLangsam)) && ok;
      if (i < woerter.length - 1) await new Promise(r => setTimeout(r, WORT_PAUSE_MS));
    }
    return ok;
  }
  return einmalSprechen(text, sprache, tempo);
}

/** Wiederholt einen Text mit kurzer Pause, bis stoppen() aufgerufen wird. */
export function inSchleife(text, sprache, tempo, pauseMs = 1200) {
  stoppen();
  const id = {};
  schleife = id;
  (async function lauf() {
    while (schleife === id) {
      await vorlesen(text, sprache, tempo);
      if (schleife !== id) break;
      await new Promise(r => setTimeout(r, pauseMs));
    }
  })();
}

export function stoppen() {
  schleife = null;
  lauf++;
  const s = window.speechSynthesis;
  if (s && (s.speaking || s.pending)) { s.cancel(); abgebrochenUm = Date.now(); }
}

/** Gibt es eine Stimme für diese Sprache auf dem Gerät? */
export function stimmeVorhanden(sprache) {
  const s = window.speechSynthesis;
  if (!s) return false;
  const kurz = sprache.slice(0, 2).toLowerCase();
  return s.getVoices().some(v => (v.lang || '').toLowerCase().startsWith(kurz));
}

const normalisieren = t => String(t).toLowerCase()
  .replace(/[.,!?;:„“"'()…–\-¿¡]/g, ' ').replace(/\s+/g, ' ').trim();
const ohneSonderzeichen = t => t.replace(/ł/g, 'l').normalize('NFD').replace(/[̀-ͯ]/g, '');

function levenshtein(a, b) {
  const d = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let vorher = d[0]; d[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const t = d[j];
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, vorher + (a[i - 1] === b[j - 1] ? 0 : 1));
      vorher = t;
    }
  }
  return d[b.length];
}

/**
 * Vergleicht, was erkannt wurde, mit dem Zieltext.
 * Ergebnis: 'super' | 'fast' (nur Sonderzeichen falsch) | 'nah' (ab 75 % ähnlich) | 'nochmal' | 'leer'
 */
export function vergleichen(erkannt, ziel) {
  const e = normalisieren(erkannt), z = normalisieren(ziel);
  if (!e) return 'leer';
  if (e === z || (` ${e} `).includes(` ${z} `)) return 'super';
  if (ohneSonderzeichen(e) === ohneSonderzeichen(z)) return 'fast';
  const aehnlich = 1 - levenshtein(e, z) / Math.max(e.length, z.length);
  return aehnlich >= 0.75 ? 'nah' : 'nochmal';
}
