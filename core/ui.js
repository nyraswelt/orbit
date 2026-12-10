// Gemeinsame Bausteine für die Oberfläche: Symbole und kleine Helfer.

const ICONS = {
  heute: 'M12 3l9 8h-3v9h-5v-6h-2v6H6v-9H3z',
  alltag: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  fitness: 'M20.6 14.9l1.4-1.4-1.4-1.4-3.6 3.6-8.5-8.5 3.6-3.6-1.4-1.4-1.4 1.4-1.4-1.4-2.1 2.1-1.4-1.4-1.4 1.4 1.4 1.4-2.1 2.1 1.4 1.4-1.4 1.4 1.4 1.4 3.6-3.6 8.5 8.5-3.6 3.6 1.4 1.4 1.4-1.4 1.4 1.4 2.1-2.1 1.4 1.4 1.4-1.4-1.4-1.4 2.1-2.1z',
  mehr: 'M6 10a2 2 0 100 4 2 2 0 000-4zm6 0a2 2 0 100 4 2 2 0 000-4zm6 0a2 2 0 100 4 2 2 0 000-4z',
  speech: 'M4 3h16a1 1 0 011 1v12a1 1 0 01-1 1H8l-5 4V4a1 1 0 011-1z',
  laut: 'M3 9v6h4l5 4V5L7 9H3zm13.5 3a4.5 4.5 0 00-2.5-4v8a4.5 4.5 0 002.5-4zM14 3.2v2.1a7 7 0 010 13.4v2.1a9 9 0 000-17.6z',
  clock: 'M12 2a10 10 0 100 20 10 10 0 000-20zm1 5h-2v6l5 3 1-1.7-4-2.3z',
  cal: 'M7 2v2H5a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2V6a2 2 0 00-2-2h-2V2h-2v2H9V2zM5 9h14v11H5z',
  pill: 'M4.2 12.2l8-8a4.2 4.2 0 016 6l-8 8a4.2 4.2 0 01-6-6zm2.8-.4l5.2 5.2 4.6-4.6-5.2-5.2z',
  box: 'M3 7l9-4 9 4v10l-9 4-9-4zm9 2l6-2.7-6-2.6-6 2.6z',
  cart: 'M7 18a2 2 0 100 4 2 2 0 000-4zm10 0a2 2 0 100 4 2 2 0 000-4zM3 2h3l3.6 9.6-1.4 2.4H19v2H5l2.2-4L4 4H3z',
  doc: 'M6 2h8l6 6v14H6zm7 1.5V9h5.5z',
  bell: 'M12 22a2 2 0 002-2h-4a2 2 0 002 2zm6-6v-5a6 6 0 00-5-5.9V4h-2v1.1A6 6 0 006 11v5l-2 2v1h16v-1z',
  cap: 'M12 3L1 9l11 6 9-4.9V17h2V9zM5 13.2v4L12 21l7-3.8v-4L12 17z',
  heart: 'M12 21l-1.5-1.3C5 15 2 12.2 2 8.5 2 5.4 4.4 3 7.5 3c1.7 0 3.4.8 4.5 2.1C13.1 3.8 14.8 3 16.5 3 19.6 3 22 5.4 22 8.5c0 3.7-3 6.5-8.5 11.2z',
  person: 'M12 2a2.2 2.2 0 110 4.4A2.2 2.2 0 0112 2zM4 8h16v2h-5.5v12h-2v-6h-1v6h-2V10H4z',
  week: 'M3 4h18v2H3zm0 5h18v2H3zm0 5h12v2H3zm0 5h8v2H3z',
  light: 'M8 2h8v20H8zm4 2.5a2 2 0 100 4 2 2 0 000-4zm0 5.5a2 2 0 100 4 2 2 0 000-4zm0 5.5a2 2 0 100 4 2 2 0 000-4z',
  drop: 'M12 2s7 7.6 7 12.5A7 7 0 015 14.5C5 9.6 12 2 12 2z',
  scale: 'M4 3h16a1 1 0 011 1v16a1 1 0 01-1 1H4a1 1 0 01-1-1V4a1 1 0 011-1zm8 3a5 5 0 00-5 5h2.2l1.8-2.5.9.6L11.4 11H17a5 5 0 00-5-5z',
  check: 'M12 2a10 10 0 100 20 10 10 0 000-20zm-1.4 14.6L6.2 12.2l1.4-1.4 3 3 6-6 1.4 1.4z',
  wallet: 'M4 5a2 2 0 012-2h12v3H6v12h14v-4h-5a3 3 0 010-6h5V6h1a1 1 0 011 1v12a2 2 0 01-2 2H6a2 2 0 01-2-2zm11 6a1 1 0 100 2 1 1 0 000-2z',
  trash: 'M9 3h6l1 2h4v2H4V5h4zm-3 5h12l-1 13H7zm4 2v9h1.5v-9zm3.5 0v9H16v-9z',
  stift: 'M14.7 3.3a2 2 0 012.8 0l3.2 3.2a2 2 0 010 2.8L9 21H3v-6zM13 7l4 4 1.6-1.6-4-4z',
  zurueck: 'M12 4a8 8 0 11-7.7 10h2.1A6 6 0 1012 6V9L7 5l5-4z',
  book: 'M6 2h13v16H7a1 1 0 000 2h12v2H6a3 3 0 01-3-3V5a3 3 0 013-3z'
};

/** Gibt ein Symbol als SVG-Text zurück. */
export function icon(name) {
  const d = ICONS[name] || ICONS.alltag;
  return `<svg viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd" aria-hidden="true"><path d="${d}"/></svg>`;
}

/** Macht Text sicher, bevor er in HTML eingesetzt wird. */
export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}

/** Datum als Schlüssel im Format JJJJ-MM-TT, in lokaler Zeit. */
export function tagSchluessel(d = new Date()) {
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export const STATUS_TEXT = { fertig: 'Fertig', probe: 'Zum Ausprobieren', geplant: 'Geplant' };
