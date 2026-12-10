// Modul „Tages-Check“ – siehe SPEC.md, Abschnitt 8.1.

import { esc, icon, tagSchluessel } from '../../core/ui.js';
import { mondphase } from '../../core/mond.js';
import {
  SCHLAF, ENERGIE, ZEIT, DAUER, GESTOERT, STRESS, LUST, KATER_ORTE, SCHMERZ_ORTE, SONSTIGES,
  leer, leererTag, schnellFertig, ortWeiter, sonstigesWeiter, empfehlung, zusammenfassung
} from './logik.js';
import { perioden, laufendePeriode, periodenTag, tagesVerlauf } from '../periode/logik.js';

const ID = 'tagescheck';
const SCHEMA = 1;
const VERLAUF_TAGE = 14;

async function laden(speicher) {
  const d = await speicher.lesen(ID, null);
  return d ? { ...leer(), ...d } : leer();
}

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

function chips(feld, liste, wert, { emoji = false, klein = false } = {}) {
  return `<div class="chips${klein ? ' tc-klein' : ''}">${liste.map(o => `
    <button class="chip" data-feld="${feld}" data-wert="${o.k}" aria-pressed="${wert === o.k}" ${emoji ? `aria-label="${o.t}"` : ''}>
      ${emoji ? `<span class="tc-emoji">${o.e}</span>` : esc(o.lang && !klein ? o.lang : o.t)}</button>`).join('')}</div>`;
}
function mehrfach(feld, liste, werte) {
  return `<div class="chips">${liste.map(o => `
    <button class="chip" data-feld="${feld}" data-wert="${o.k}" aria-pressed="${werte.includes(o.k)}">${esc(o.t)}</button>`).join('')}</div>`;
}
function orte(feld, liste, werte) {
  return `<div class="chips">${liste.map(ort => {
    const w = werte.find(x => x.ort === ort);
    return `<button class="chip ${w ? 'tc-' + w.stufe : ''}" data-feld="${feld}" data-wert="${esc(ort)}" aria-pressed="${!!w}">
      ${esc(ort)}${w ? ` · ${w.stufe}` : ''}</button>`;
  }).join('')}</div>`;
}

function schnellTeil(t, klein) {
  return `
    <div class="lbl">Wie hast du geschlafen?</div>${chips('schlaf', SCHLAF, t.schlaf, { emoji: true })}
    <div class="lbl">Energie (1 = leer, 5 = voll)</div>${chips('energie', ENERGIE, t.energie)}
    <div class="lbl">Zeit fürs Training heute</div>${chips('zeit', ZEIT, t.zeit, { klein })}`;
}

function empfehlungHtml(e) {
  if (!e) return '';
  return `<div class="tc-empf tc-${e.art}"><b>${esc(e.titel)}</b>${e.saetze.map(s => `<p>${esc(s)}</p>`).join('')}</div>`;
}

async function zeichnen(container, ctx) {
  const d = await laden(ctx.speicher);
  const key = tagSchluessel();
  const t = { ...leererTag(), ...(d.tage[key] || {}) };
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
    <details class="card" ${t.dauer || t.stress || t.lust || t.gestoert.length || t.kater.length || t.schmerzen.length || t.sonstiges.length ? 'open' : ''}>
      <summary><b>Mehr Details</b> <span class="note-i">(freiwillig)</span></summary>
      <div class="lbl">Schlafdauer</div>${chips('dauer', DAUER, t.dauer)}
      <div class="lbl">Schlaf gestört</div>${mehrfach('gestoert', GESTOERT, t.gestoert)}
      <div class="lbl">Stress</div>${chips('stress', STRESS, t.stress)}
      <div class="lbl">Lust aufs Training</div>${chips('lust', LUST, t.lust)}
      <div class="lbl">Muskelkater (antippen: leicht → stark → aus)</div>${orte('kater', KATER_ORTE, t.kater)}
      <div class="lbl">Schmerzen (antippen: leicht → stark → aus)</div>${orte('schmerzen', SCHMERZ_ORTE, t.schmerzen)}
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
  if (['schlaf', 'energie'].includes(feld)) wert = Number(wert);
  if (['schlaf', 'energie', 'zeit', 'dauer', 'stress', 'lust'].includes(feld)) t[feld] = t[feld] === wert ? null : wert;
  else if (feld === 'gestoert') t.gestoert = t.gestoert.includes(wert) ? t.gestoert.filter(x => x !== wert) : [...t.gestoert, wert];
  else if (feld === 'sonstiges') t.sonstiges = sonstigesWeiter(t.sonstiges, wert);
  else if (feld === 'kater' || feld === 'schmerzen') t[feld] = ortWeiter(t[feld], wert);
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

  migrate(daten) { return daten; },

  async render(container, ctx) {
    container.onclick = async e => {
      const el = e.target.closest('[data-feld]');
      if (!el) return;
      const offen = [...container.querySelectorAll('details')].map(x => x.open);
      const y = window.scrollY;
      const d = setzen(await laden(ctx.speicher), el.dataset.feld, el.dataset.wert);
      await ctx.speicher.schreiben(ID, d, SCHEMA);
      await zeichnen(container, ctx);
      container.querySelectorAll('details').forEach((x, i) => { if (offen[i]) x.open = true; });
      window.scrollTo(0, y);
    };
    await zeichnen(container, ctx);
  },

  async today(ctx) {
    const d = await laden(ctx.speicher);
    const t = { ...leererTag(), ...(d.tage[tagSchluessel()] || {}) };
    const fertig = schnellFertig(t);
    const per = await periodeHeute(ctx.speicher);
    const e = empfehlung(t, per && per.stark);
    return `<section class="card" data-heute="${ID}">
      <div class="row" style="justify-content:space-between">
        <div class="row"><span class="ic fitness">${icon('check')}</span>
          <div><b>Tages-Check</b><div class="note" style="margin:0">${fertig ? esc(zusammenfassung({ schlaf: t.schlaf, energie: t.energie, zeit: t.zeit })) : 'Drei kurze Fragen, je ein Tipp'}</div></div>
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

export { laden as tagescheckLaden };
