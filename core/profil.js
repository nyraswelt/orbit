// Profil: Angaben, die sich kaum ändern (siehe SPEC.md, Abschnitt 9).
// Andere Module lesen daraus (Größe, Alter, Arbeitszeit). Gespeichert unter 'profil'.

export const PROFIL_ID = 'profil';
export const BUNDESLAENDER = [{ k: 'NW', t: 'Nordrhein-Westfalen' }];

export const vorgabe = () => ({
  name: '',
  geburt: null,              // 'JJJJ-MM-TT'
  groesse: null,             // cm
  begruessung: 'wechselnd',  // 'wechselnd' | 'hey'
  arbeit: { soll: 8, tage: [1, 2, 3, 4, 5], pause: 30, kommen: '07:00', gehen: '16:05', urlaub: 20, bundesland: 'NW' }
});

export async function profilLaden(speicher) {
  const d = await speicher.lesen(PROFIL_ID, null);
  const v = vorgabe();
  return d ? { ...v, ...d, arbeit: { ...v.arbeit, ...(d.arbeit || {}) } } : v;
}

export const profilSpeichern = (speicher, p) => speicher.schreiben(PROFIL_ID, p, 1);

/** Alter in Jahren aus dem Geburtsdatum, sonst null. */
export function alterVon(geburt, heute = new Date()) {
  if (!geburt) return null;
  const [j, m, t] = geburt.split('-').map(Number);
  if (!j || !m || !t) return null;
  let a = heute.getFullYear() - j;
  if (heute.getMonth() + 1 < m || (heute.getMonth() + 1 === m && heute.getDate() < t)) a--;
  return a >= 0 && a < 130 ? a : null;
}

/** Begrüßung für „Heute“. */
export function gruss(p, jetzt = new Date()) {
  const h = jetzt.getHours();
  const wort = p.begruessung === 'hey' ? 'Hey' : h < 11 ? 'Guten Morgen' : h < 18 ? 'Hey' : 'Guten Abend';
  return p.name ? `${wort}, ${p.name}` : wort;
}
