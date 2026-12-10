// Modul „Tagebuch“ – siehe SPEC.md, Abschnitt 8.10 (Stand 0.11).

import { esc, icon, tagSchluessel } from '../../core/ui.js';
import { mondphase, mondBild } from '../../core/mond.js';
import { kopierZeilen } from '../tagescheck/logik.js';
import { symbolSvg, zufallsSymbol } from './symbole.js';

const ID = 'tagebuch';
const SCHEMA = 2;
const leer = () => ({ eintraege: [], entwurf: '', mitCheck: true });
const neueId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

let bearbeite = null;      // id des Eintrags, der gerade bearbeitet wird
let loeschFrage = null;    // id des Eintrags mit „Wirklich löschen?“
let menue = null;          // id des Eintrags, dessen „⋯“-Menü offen ist
let kopiert = null;        // id des Eintrags, der gerade kopiert wurde (kurze Bestätigung)
const aufgeklappt = new Set();
let suche = '';
let entwurfUhr = null;

async function laden(speicher) {
  const d = await speicher.lesen(ID, null);
  return d ? { ...leer(), ...d } : leer();
}

const datumLang = t => new Date(t).toLocaleString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const nurDatum = t => new Date(t).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const datumKurz = t => new Date(t).toLocaleString('de-DE', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** Text für „Kopieren“. Exportiert, damit er sich testen lässt. */
export function kopierText(eintrag, check) {
  const teile = ['TAGEBUCHEINTRAG', `${datumLang(eintrag.t)} Uhr`, '', eintrag.text];
  const zeilen = kopierZeilen(check);
  if (zeilen.length) teile.push('', 'TAGES-CHECK', nurDatum(eintrag.t), '', ...zeilen);
  return teile.join('\n');
}

async function kopieren(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
    return ok;
  }
}

const treffer = e => !suche || e.text.toLowerCase().includes(suche.toLowerCase());

function karteHtml(e) {
  const mond = mondphase(new Date(e.t));
  const auf = aufgeklappt.has(e.id);
  return `<article class="tb-karte${menue === e.id ? ' menue-offen' : ''}" data-id="${e.id}">
    <div class="tb-kopfzeile">
      <span class="tb-symbol">${symbolSvg(e.symbol)}</span>
      <span class="tb-datum">${esc(datumKurz(e.t))}${e.geaendert ? ' · bearbeitet' : ''}</span>
      <span class="tb-mond" title="${esc(mond.name)}" aria-label="Mondphase: ${esc(mond.name)}">${mondBild(mond.anteil)}</span>
      <button class="tb-menue-knopf" data-menue="${e.id}" aria-label="Aktionen" aria-expanded="${menue === e.id}">⋯</button>
    </div>
    ${menue === e.id ? `<div class="tb-menue" role="menu">
      <button role="menuitem" data-kopieren="${e.id}">Kopieren</button>
      <button role="menuitem" data-bearbeiten="${e.id}">Bearbeiten</button>
      ${loeschFrage === e.id
        ? `<button role="menuitem" class="gefahr" data-loeschen="${e.id}" data-sicher="1">Wirklich löschen?</button>`
        : `<button role="menuitem" data-loeschen="${e.id}">Löschen</button>`}
    </div>` : ''}
    ${kopiert === e.id ? '<div class="tb-kopiert">Kopiert ✓</div>' : ''}${kopiert === 'fehler:' + e.id ? '<div class="tb-kopiert fehler">Kopieren ging nicht</div>' : ''}
    <div class="tb-text${auf ? ' auf' : ''}">${esc(e.text)}</div>
    <button class="tb-weiter" data-weiter="${e.id}" hidden>${auf ? 'Weniger anzeigen ▴' : 'Weiterlesen ▾'}</button>
  </article>`;
}

function listeHtml(d) {
  const liste = [...d.eintraege].sort((a, b) => b.t - a.t).filter(treffer);
  if (!d.eintraege.length) return '<p class="note">Noch keine Einträge.</p>';
  if (!liste.length) return '<p class="note">Nichts gefunden.</p>';
  return liste.map(karteHtml).join('');
}

/** Nach dem Zeichnen: Texte über drei Zeilen bekommen Ausblenden und „Weiterlesen“. */
function laengenPruefen(root) {
  root.querySelectorAll('.tb-karte').forEach(k => {
    const text = k.querySelector('.tb-text');
    const knopf = k.querySelector('.tb-weiter');
    const auf = text.classList.contains('auf');
    text.classList.remove('auf');
    const lang = text.scrollHeight > text.clientHeight + 2;
    if (auf) text.classList.add('auf');
    text.classList.toggle('lang', lang && !auf);
    knopf.hidden = !lang;
  });
}

function listeNeu(container, d) {
  const liste = container.querySelector('#tbListe');
  liste.innerHTML = listeHtml(d);
  laengenPruefen(liste);
}

async function zeichnen(container, ctx) {
  const d = await laden(ctx.speicher);
  const alt = bearbeite && d.eintraege.find(e => e.id === bearbeite);
  container.innerHTML = `
    <section class="card">
      <h2>${alt ? 'Eintrag bearbeiten' : 'Neuer Eintrag'} <small>${esc(datumKurz(alt ? alt.t : Date.now()))}</small></h2>
      <textarea class="eingabe tb-feld" id="tbText" rows="6" placeholder="Was geht dir durch den Kopf?">${esc(alt ? alt.text : d.entwurf)}</textarea>
      <div class="btns">
        <button class="btn pri" data-aktion="speichern">${alt ? 'Änderung speichern' : 'Speichern'}</button>
        ${alt ? '<button class="btn" data-aktion="abbrechen">Abbrechen</button>' : ''}
      </div>
      ${alt ? '' : '<p class="note">Was du tippst, wird als Entwurf gemerkt, auch wenn du zwischendurch woanders hingehst.</p>'}
    </section>
    <div class="tb-kopf">
      <h2>Meine Einträge</h2><span class="tb-zahl">${d.eintraege.length}</span>
    </div>
    ${d.eintraege.length > 2 ? `<input class="eingabe tb-suche" id="tbSuche" type="search" placeholder="Suchen …" value="${esc(suche)}">` : ''}
    <label class="schalter"><input type="checkbox" id="tbMitCheck" ${d.mitCheck ? 'checked' : ''}><span class="schalter-bahn" aria-hidden="true"></span> Tages-Check mitkopieren</label>
    <div id="tbListe"></div>`;
  listeNeu(container, d);
}

export default {
  id: ID,
  area: 'fitness',
  title: 'Tagebuch',
  icon: 'book',
  beschreibung: 'Gedanken notieren und kopieren',
  status: 'probe',
  schemaVersion: SCHEMA,
  heuteRang: 60,

  migrate(daten, von = 1) {
    if (!daten || von >= 2) return daten;
    return { ...daten, eintraege: (daten.eintraege || []).map(e => e.symbol ? e : { ...e, symbol: zufallsSymbol() }) };
  },

  async render(container, ctx) {
    bearbeite = null; loeschFrage = null; menue = null; kopiert = null; suche = '';
    aufgeklappt.clear();
    const speichern = d => ctx.speicher.schreiben(ID, d, SCHEMA);

    container.onclick = async e => {
      const el = e.target.closest('[data-aktion],[data-kopieren],[data-bearbeiten],[data-loeschen],[data-menue],[data-weiter]');
      if (!el) {
        if (menue && !e.target.closest('.tb-menue')) { menue = null; loeschFrage = null; listeNeu(container, await laden(ctx.speicher)); }
        return;
      }
      const d = await laden(ctx.speicher);
      if (el.dataset.menue) {
        menue = menue === el.dataset.menue ? null : el.dataset.menue;
        loeschFrage = null;
        listeNeu(container, d);
        return;
      }
      if (el.dataset.weiter) {
        const id = el.dataset.weiter;
        if (aufgeklappt.has(id)) aufgeklappt.delete(id); else aufgeklappt.add(id);
        listeNeu(container, d);
        return;
      }
      if (el.dataset.kopieren) {
        const eintrag = d.eintraege.find(x => x.id === el.dataset.kopieren);
        if (!eintrag) return;
        let check = null;
        if (d.mitCheck) {
          const tc = await ctx.speicher.lesen('tagescheck', null);
          check = tc && tc.tage ? tc.tage[tagSchluessel(new Date(eintrag.t))] : null;
        }
        const ok = await kopieren(kopierText(eintrag, check));
        menue = null;
        kopiert = ok ? eintrag.id : 'fehler:' + eintrag.id;
        listeNeu(container, d);
        setTimeout(() => { if (kopiert && kopiert.endsWith(eintrag.id)) { kopiert = null; const box = container.querySelector(`[data-id="${eintrag.id}"] .tb-kopiert`); if (box) box.remove(); } }, 2000);
        return;
      }
      if (el.dataset.aktion === 'speichern') {
        const text = container.querySelector('#tbText').value.trim();
        if (!text) return;
        clearTimeout(entwurfUhr);
        if (bearbeite) {
          const alt = d.eintraege.find(x => x.id === bearbeite);
          if (alt) { alt.text = text; alt.geaendert = Date.now(); }
          bearbeite = null;
        } else {
          d.eintraege.push({ id: neueId(), t: Date.now(), text, symbol: zufallsSymbol() });
          d.entwurf = '';
        }
      } else if (el.dataset.aktion === 'abbrechen') {
        bearbeite = null;
      } else if (el.dataset.bearbeiten) {
        bearbeite = el.dataset.bearbeiten; loeschFrage = null; menue = null;
        await zeichnen(container, ctx);
        window.scrollTo(0, 0);
        return;
      } else if (el.dataset.loeschen) {
        if (!el.dataset.sicher) { loeschFrage = el.dataset.loeschen; listeNeu(container, d); return; }
        d.eintraege = d.eintraege.filter(x => x.id !== el.dataset.loeschen);
        loeschFrage = null; menue = null;
      }
      await speichern(d);
      await zeichnen(container, ctx);
    };

    container.oninput = async e => {
      if (e.target.id === 'tbSuche') {
        suche = e.target.value;
        listeNeu(container, await laden(ctx.speicher));
      } else if (e.target.id === 'tbText' && !bearbeite) {
        const text = e.target.value;
        clearTimeout(entwurfUhr);
        entwurfUhr = setTimeout(async () => {
          const d = await laden(ctx.speicher);
          d.entwurf = text;
          await speichern(d);
        }, 400);
      }
    };

    container.onchange = async e => {
      if (e.target.id !== 'tbMitCheck') return;
      const d = await laden(ctx.speicher);
      d.mitCheck = e.target.checked;
      await speichern(d);
    };

    await zeichnen(container, ctx);
  },

  async today(ctx) {
    const d = await laden(ctx.speicher);
    const heute = tagSchluessel();
    const anzahl = d.eintraege.filter(e => tagSchluessel(new Date(e.t)) === heute).length;
    return `<section class="card">
      <div class="row" style="justify-content:space-between">
        <div class="row"><span class="ic fitness">${icon('book')}</span>
          <div><b>Tagebuch</b><div class="note" style="margin:0">${anzahl ? `Heute ${anzahl} ${anzahl === 1 ? 'Eintrag' : 'Einträge'}` : d.entwurf ? 'Entwurf wartet' : 'Was geht dir durch den Kopf?'}</div></div>
        </div>
        <a class="btn" href="#modul-${ID}" style="display:grid;place-items:center;text-decoration:none">Schreiben</a>
      </div>
    </section>`;
  }
};
