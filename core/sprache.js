// Vorlesen (Sprachausgabe) und Vergleich zwischen Diktat und Zieltext.
// Wird von „Sprachen“ genutzt, später auch von anderen Modulen.

export const GESCHWINDIGKEITEN = { normal: 0.9, langsam: 0.65, sehrLangsam: 0.45 };

let schleife = null;

/** Liest einen Text vor. `sprache` z. B. 'pl-PL'. */
export function vorlesen(text, sprache, tempo = GESCHWINDIGKEITEN.normal) {
  return new Promise(resolve => {
    const s = window.speechSynthesis;
    if (!s || !window.SpeechSynthesisUtterance) { resolve(false); return; }
    s.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = sprache;
    const kurz = sprache.slice(0, 2).toLowerCase();
    const stimme = s.getVoices().find(v => (v.lang || '').toLowerCase().startsWith(kurz));
    if (stimme) u.voice = stimme;
    u.rate = tempo;
    u.onend = () => resolve(true);
    u.onerror = () => resolve(false);
    s.speak(u);
  });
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
  if (window.speechSynthesis) window.speechSynthesis.cancel();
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
