// Modul „Tages-Check“ – siehe SPEC.md, Abschnitt 8.1 (Stand 0.11).

import { esc, icon, tagSchluessel } from '../../core/ui.js';
import { mondphase } from '../../core/mond.js';
import {
  SCHLAF, ENERGIE_MAX, ZEIT, DAUER, GESTOERT, STRESS, LUST, SONSTIGES, BEREICHE,
  leer, leererTag, schnellFertig, stufeWeiter, exklusivWeiter, anzahlGewaehlt, empfehlung, kurzfassung, migriere
} from './logik.js';
import { perioden, laufendePeriode, periodenTag, tagesVerlauf } from '../periode/logik.js';

const ID = 'tagescheck';
const SCHEMA = 2;
const VERLAUF_TAGE = 14;

// Welche Hauptbereiche aufgeklappt sind (nur Anzeige, wird nicht gespeichert). Schlüssel: 'kater:ruecken'
const aufgeklappt = new Map();

async function laden(speicher) {
  const d = await speicher.lesen(ID, null);
  return d ? { ...leer(), ...d } : leer();
}
const heuteVon = d => ({ ...leererTag(), ...(d.tage[tagSchluessel()] || {}) });

/** Periode heute (aus dem Periodenmodul, nur lesen). Fehlt das Modul oder sind keine Daten da: null. */
async function periodeHeute(speicher) {
  try {
    const d = await speicher.lesen('periode', null);
    if (!d || !d.eintraege) return null;
    const p = laufendePeriode(perioden(d.eintraege));
    if (!p) return null;
    const tag = periodenTag(p);
    const heute = tagesVerlauf(p).find(v => v.tag === tag);
    return { tag, stark: !!heute && heute.stufe >= 2 };
  } catch { return null; }
}

/* ---------- Bausteine ---------- */

function schlafReihe(wert) {
  return `<div class="tc-reihe">${SCHLAF.map(o => `
    <button class="tc-seg" data-feld="schlaf" data-wert="${o.k}" aria-pressed="${wert === o.k}" aria-label="Schlaf ${o.t}"><span class="tc-emoji">${o.e}</span></button>`).join('')}</div>`;
}
function energieLeiste(wert) {
  let html = '';
  for (let i = 1; i <= ENERGIE_MAX; i++) html += `<button class="tc-seg" data-feld="energie" data-wert="${i}" aria-pressed="${wert === i}">${i}</button>`;
  return `<div class="tc-leiste">${html}</div><div class="tc-enden"><span>völlig erschöpft</span><span>voller Energie</span></div>`;
}
function chips(feld, liste, wert, kurz = false) {
  return `<div class="chips">${liste.map(o => `
    <button class="chip" data-feld="${feld}" data-wert="${o.k}" aria-pressed="${wert === o.k}">${esc(kurz && o.kurz ? o.kurz : o.t)}</button>`).join('')}</div>`;
}
function mehrfach(feld, liste, werte) {
  return `<div class="chips">${liste.map(o => `
    <button class="chip" data-feld="${feld}" data-wert="${o.k}" aria-pressed="${werte.includes(o.k)}">${esc(o.t)}</button>`).join('')}</div>`;
}
function stufenPill(feld, id, t, werte) {
  const s = werte[id];
  return `<button class="chip ${s ? 'tc-' + s : ''}" data-feld="${feld}" data-wert="${id}" aria-pressed="${!!s}">${esc(t)}${s ? ` · ${s}` : ''}</button>`;
}
function bereiche(feld, werte) {
  let html = '';
  for (const b of BEREICHE) {
    if (!b.subs) { html += stufenPill(feld, b.id, b.t, werte); continue; }
    const n = anzahlGewaehlt(werte, b);
    const key = `${feld}:${b.id}`;
    const offen = aufgeklappt.has(key) ? aufgeklappt.get(key) : n > 0;
    html += `<button class="chip tc-haupt${offen ? ' offen' : ''}" data-klappen="${key}" aria-expanded="${offen}">${esc(b.t)}${n ? ` · ${n}` : ''} <span aria-hidden="true">${offen ? '▴' : '▾'}</span></button>`;
    if (offen) {
      html += `<div class="tc-subs">${b.subs.map(s => stufenPill(feld, s.id, s.t, werte)).join('')}${
        werte[b.id] ? stufenPill(feld, b.id, `${b.t} allgemein`, werte) : ''}</div>`;
    }
  }
  return `<div class="chips tc-bereiche">${html}</div>`;
}

function schnellTeil(t, kurz) {
  return `
    <div class="lbl">Wie hast du geschlafen?</div>${schlafReihe(t.schlaf)}
    <div class="lbl">Energie</div>${energieLeiste(t.energie)}
    <div class="lbl">Zeit fürs Training heute</div>${chips('zeit', ZEIT, t.zeit, kurz)}`;
}

function empfehlungHtml(e) {
  if (!e) return '';
  return `<div class="tc-empf tc-${e.art}"><b>${esc(e.titel)}</b>${e.saetze.map(s => `<p>${esc(s)}</p>`).join('')}</div>`;
}

function detailsOffen(t) {
  return !!(t.dauer || t.stress || t.lust || t.gestoert.length || t.sonstiges.length ||
    Object.keys(t.kater).length || Object.keys(t.schmerzen).length);
}

async function zeichnen(container, ctx, detailsAuf) {
  const d = await laden(ctx.speicher);
  const key = tagSchluessel();
  const t = heuteVon(d);
  const per = await periodeHeute(ctx.speicher);
  const e = empfehlung(t, per && per.stark);
  const verlauf = Object.keys(d.tage).sort().reverse().filter(k => k !== key).slice(0, VERLAUF_TAGE);

  container.innerHTML = `
    <section class="card">
      <h2>Heute <small>${new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}</small></h2>
      ${schnellTeil(t, false)}
      ${empfehlungHtml(e)}
      ${per ? `<p class="note">Periode Tag ${per.tag}${per.stark ? ', heute stark' : ''} (aus dem Periodenmodul).</p>` : ''}
    </section>
    <details class="card" ${detailsAuf ?? detailsOffen(t) ? 'open' : ''}>
      <summary><b>Mehr Details</b> <span class="note-i">(freiwillig)</span></summary>
      <div class="lbl">Schlafdauer</div>${chips('dauer', DAUER, t.dauer)}
      <div class="lbl">Schlafstörungen</div>${mehrfach('gestoert', GESTOERT, t.gestoert)}
      <div class="lbl">Stress</div>${chips('stress', STRESS, t.stress)}
      <div class="lbl">Lust aufs Training</div>${chips('lust', LUST, t.lust)}
      <div class="lbl">Muskelkater <span class="note-i">· antippen: leicht → mittel → stark → aus</span></div>${bereiche('kater', t.kater)}
      <div class="lbl">Schmerzen <span class="note-i">· antippen: leicht → mittel → stark → aus</span></div>${bereiche('schmerzen', t.schmerzen)}
      <div class="lbl">Sonstiges</div>${mehrfach('sonstiges', SONSTIGES, t.sonstiges)}
    </details>
    ${verlauf.length ? `<section class="card">
      <h2>Verlauf <small>letzte ${VERLAUF_TAGE} Einträge</small></h2>
      <ul class="list">${verlauf.map(k => {
        const v = d.tage[k];
        const [j, m, tg] = k.split('-').map(Number);
        const s = SCHLAF.find(x => x.k === v.schlaf);
        return `<li><span>${new Date(j, m - 1, tg).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' })}</span>
          <span class="r">${s ? s.e : '–'} · Energie ${v.energie ?? '–'}${v.mond ? ` · ${esc(v.mond)}` : ''}</span></li>`;
      }).join('')}</ul>
      <p class="note">Die Mondphase wird mitgespeichert, damit du selbst sehen kannst, ob es bei dir ein Muster gibt.</p>
    </section>` : ''}`;
}

/** Wert setzen oder umschalten. Gibt die geänderten Daten zurück. */
function setzen(d, feld, wert) {
  const key = tagSchluessel();
  const t = { ...leererTag(), ...(d.tage[key] || {}) };
  if (feld === 'schlaf' || feld === 'energie') wert = Number(wert);
  if (['schlaf', 'energie', 'zeit', 'dauer', 'stress', 'lust'].includes(feld)) t[feld] = t[feld] === wert ? null : wert;
  else if (feld === 'gestoert') t.gestoert = exklusivWeiter(t.gestoert, wert, 'keine');
  else if (feld === 'sonstiges') t.sonstiges = exklusivWeiter(t.sonstiges, wert, 'gut');
  else if (feld === 'kater' || feld === 'schmerzen') t[feld] = stufeWeiter(t[feld], wert);
  t.mond = mondphase(new Date()).name;
  d.tage[key] = t;
  return d;
}

export default {
  id: ID,
  area: 'fitness',
  title: 'Tages-Check',
  icon: 'check',
  beschreibung: 'Schlaf, Energie, Zeit – und was heute passt',
  status: 'probe',
  schemaVersion: SCHEMA,
  heuteRang: 10,

  migrate(daten, von) { return migriere(daten, von); },

  async render(container, ctx) {
    aufgeklappt.clear();
    container.onclick = async e => {
      const el = e.target.closest('[data-feld],[data-klappen]');
      if (!el) return;
      const details = container.querySelector('details');
      const auf = details ? details.open : undefined;
      const y = window.scrollY;
      if (el.dataset.klappen) {
        const key = el.dataset.klappen;
        const jetztOffen = el.getAttribute('aria-expanded') === 'true';
        aufgeklappt.set(key, !jetztOffen);
      } else {
        const d = setzen(await laden(ctx.speicher), el.dataset.feld, el.dataset.wert);
        await ctx.speicher.schreiben(ID, d, SCHEMA);
      }
      await zeichnen(container, ctx, auf);
      window.scrollTo(0, y);
    };
    await zeichnen(container, ctx);
  },

  async today(ctx) {
    const d = await laden(ctx.speicher);
    const t = heuteVon(d);
    const fertig = schnellFertig(t);
    const per = await periodeHeute(ctx.speicher);
    const e = empfehlung(t, per && per.stark);
    return `<section class="card" data-heute="${ID}">
      <div class="row" style="justify-content:space-between">
        <div class="row"><span class="ic fitness">${icon('check')}</span>
          <div><b>Tages-Check</b><div class="note" style="margin:0">${fertig ? esc(kurzfassung(t)) : 'Drei kurze Fragen, je ein Tipp'}</div></div>
        </div>
        ${fertig ? `<a class="btn" href="#modul-${ID}" style="display:grid;place-items:center;text-decoration:none">Ändern</a>` : ''}
      </div>
      ${fertig ? empfehlungHtml(e) : schnellTeil(t, true)}
      ${fertig ? '' : `<a class="tc-mehr" href="#modul-${ID}">Mehr Details</a>`}
    </section>`;
  },

  async todayClick(e, ctx) {
    const el = e.target.closest('[data-feld]');
    if (!el) return false;
    const d = setzen(await laden(ctx.speicher), el.dataset.feld, el.dataset.wert);
    await ctx.speicher.schreiben(ID, d, SCHEMA);
    return true;
  }
};
