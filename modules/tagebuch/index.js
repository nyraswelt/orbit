// Modul „Tagebuch“ – siehe SPEC.md, Abschnitt 8.10 (Stand 0.11).

import { esc, icon, tagSchluessel } from '../../core/ui.js';

const PAPIERKORB_TAGE = 30;
import { mondphase, mondBild } from '../../core/mond.js';
import { kopierZeilen } from '../tagescheck/logik.js';
import { symbolSvg, zufallsSymbol } from './symbole.js';

const ID = 'tagebuch';
const SCHEMA = 2;
const leer = () => ({ eintraege: [], entwurf: '', mitCheck: true, papierkorb: [] });
const neueId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

let bearbeite = null;      // id des Eintrags, der gerade bearbeitet wird
let loeschFrage = null;    // id des Eintrags mit „Wirklich löschen?“
let offen = null;          // id des Eintrags, der gerade in der eigenen Ansicht geöffnet ist
let kopiert = null;        // 'ok' | 'fehler' | null – kurze Rückmeldung nach dem Kopieren
let suche = '';
let entwurfUhr = null;

async function laden(speicher) {
  const d = await speicher.lesen(ID, null);
  const x = d ? { ...leer(), ...d } : leer();
  // Papierkorb: nach 30 Tagen endgültig weg (wird beim nächsten Speichern übernommen).
  x.papierkorb = (x.papierkorb || []).filter(e => Date.now() - e.geloescht < PAPIERKORB_TAGE * 864e5);
  return x;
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

function kopfzeile(e) {
  const mond = mondphase(new Date(e.t));
  return `<span class="tb-symbol">${symbolSvg(e.symbol)}</span>
      <span class="tb-datum">${esc(datumKurz(e.t))}${e.geaendert ? ' · bearbeitet' : ''}</span>
      <span class="tb-mond" title="${esc(mond.name)}" aria-label="Mondphase: ${esc(mond.name)}">${mondBild(mond.anteil)}</span>`;
}

function karteHtml(e) {
  return `<article class="tb-karte" data-oeffnen="${e.id}" tabindex="0" role="button" aria-label="Eintrag öffnen">
    <div class="tb-kopfzeile">${kopfzeile(e)}</div>
    <div class="tb-text">${esc(e.text)}</div>
    <span class="tb-weiter" hidden>Weiterlesen ▾</span>
  </article>`;
}

/** Tages-Check eines Tages, nur zum Anschauen. */
function checkHtml(e, check) {
  const zeilen = kopierZeilen(check);
  return `<div class="tb-check">
    <h3>Tages-Check vom ${esc(new Date(e.t).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }))}</h3>
    ${zeilen.length
      ? `<ul class="list">${zeilen.map(z => { const i = z.indexOf(': '); return `<li><span>${esc(z.slice(0, i))}</span><span class="r">${esc(z.slice(i + 2))}</span></li>`; }).join('')}</ul>`
      : '<p class="note" style="margin:0">Für diesen Tag gibt es keinen Tages-Check.</p>'}
  </div>`;
}

function ansichtHtml(e, d, check) {
  return `<div class="tb-ansicht" role="dialog" aria-modal="true" aria-label="Tagebucheintrag">
    <div class="tb-ansicht-kopf">
      <button class="tb-rund" data-aktion="schliessen" aria-label="Schließen">✕</button>
      <span class="tb-ansicht-titel">Tagebuch</span>
      <button class="tb-rund" data-bearbeiten="${e.id}" aria-label="Bearbeiten">${icon('stift')}</button>
      <button class="tb-rund" data-loeschen="${e.id}" aria-label="Löschen">${icon('trash')}</button>
    </div>
    ${loeschFrage === e.id ? `<div class="tb-frage" role="alertdialog" aria-label="Löschen bestätigen">
      <span>Eintrag in den Papierkorb legen? Dort kannst du ihn ${PAPIERKORB_TAGE} Tage lang wiederherstellen.</span>
      <div class="btns"><button class="btn" data-aktion="nicht-loeschen">Abbrechen</button>
      <button class="btn gefahr-btn" data-loeschen="${e.id}" data-sicher="1">Löschen</button></div>
    </div>` : ''}
    <div class="tb-ansicht-inhalt">
      <article class="tb-karte tb-gross">
        <div class="tb-kopfzeile">${kopfzeile(e)}</div>
        <div class="tb-text auf">${esc(e.text)}</div>
        <label class="schalter"><input type="checkbox" id="tbMitCheck" ${d.mitCheck ? 'checked' : ''}><span class="schalter-bahn" aria-hidden="true"></span> Tages-Check mitkopieren</label>
        <button class="btn pri voll" data-kopieren="${e.id}">Kopieren</button>
        ${kopiert ? `<div class="tb-kopiert${kopiert === 'fehler' ? ' fehler' : ''}">${kopiert === 'fehler' ? 'Kopieren ging nicht' : 'Kopiert ✓'}</div>` : ''}
      </article>
      ${checkHtml(e, check)}
    </div>
  </div>`;
}

function papierkorbHtml(d) {
  if (!d.papierkorb.length) return '';
  const liste = [...d.papierkorb].sort((a, b) => b.geloescht - a.geloescht);
  return `<details class="card tb-papierkorb" data-auf="papierkorb">
    <summary><b>Papierkorb</b> <span class="note-i">(${liste.length})</span></summary>
    <ul class="list">${liste.map(e => {
      const weg = new Date(e.geloescht + PAPIERKORB_TAGE * 864e5).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' });
      return `<li class="tb-pk">
        <span>${esc(datumKurz(e.t))}<small class="pe-details">${esc(e.text.slice(0, 80))}${e.text.length > 80 ? ' …' : ''}</small><small class="pe-details">endgültig weg am ${weg}</small></span>
        <span class="tb-pk-knoepfe"><button class="mini" data-wiederherstellen="${e.id}">${icon('zurueck')} Zurück</button>
        ${loeschFrage === 'pk:' + e.id
          ? `<button class="mini gefahr-btn" data-endgueltig="${e.id}" data-sicher="1">Wirklich?</button>`
          : `<button class="mini" data-endgueltig="${e.id}">Endgültig</button>`}</span>
      </li>`;
    }).join('')}</ul>
    <p class="note">Gelöschte Einträge bleiben ${PAPIERKORB_TAGE} Tage hier und verschwinden dann von selbst.</p>
  </details>`;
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
    const lang = text.scrollHeight > text.clientHeight + 2;
    text.classList.toggle('lang', lang);
    knopf.hidden = !lang;
  });
}

/** Geöffnete Ansicht neu zeichnen (oder entfernen). */
async function ansichtNeu(container, ctx) {
  container.querySelector('.tb-ansicht')?.remove();
  document.body.classList.toggle('ohne-scroll', !!offen);
  if (!offen) return;
  const d = await laden(ctx.speicher);
  const e = d.eintraege.find(x => x.id === offen);
  if (!e) { offen = null; document.body.classList.remove('ohne-scroll'); return; }
  const tc = await ctx.speicher.lesen('tagescheck', null);
  const check = tc && tc.tage ? tc.tage[tagSchluessel(new Date(e.t))] : null;
  container.insertAdjacentHTML('beforeend', ansichtHtml(e, d, check));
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
    <div id="tbListe"></div>
    <div id="tbPapierkorb">${papierkorbHtml(d)}</div>`;
  listeNeu(container, d);
  await ansichtNeu(container, ctx);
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
    bearbeite = null; loeschFrage = null; kopiert = null; offen = null; suche = '';
    document.body.classList.remove('ohne-scroll');
    const speichern = d => ctx.speicher.schreiben(ID, d, SCHEMA);

    container.onclick = async e => {
      const el = e.target.closest('[data-aktion],[data-kopieren],[data-bearbeiten],[data-loeschen],[data-oeffnen],[data-wiederherstellen],[data-endgueltig]');
      if (!el) return;
      const d = await laden(ctx.speicher);
      if (el.dataset.oeffnen) {
        offen = el.dataset.oeffnen; loeschFrage = null; kopiert = null;
        await ansichtNeu(container, ctx);
        return;
      }
      if (el.dataset.aktion === 'schliessen') {
        offen = null; loeschFrage = null; kopiert = null;
        await ansichtNeu(container, ctx);
        return;
      }
      if (el.dataset.aktion === 'nicht-loeschen') {
        loeschFrage = null;
        await ansichtNeu(container, ctx);
        return;
      }
      if (el.dataset.wiederherstellen) {
        const x = d.papierkorb.find(y => y.id === el.dataset.wiederherstellen);
        if (!x) return;
        const { geloescht, ...eintrag } = x;
        d.papierkorb = d.papierkorb.filter(y => y.id !== x.id);
        d.eintraege.push(eintrag);
        loeschFrage = null;
        await speichern(d); await zeichnen(container, ctx);
        return;
      }
      if (el.dataset.endgueltig) {
        if (!el.dataset.sicher) { loeschFrage = 'pk:' + el.dataset.endgueltig; container.querySelector('#tbPapierkorb').innerHTML = papierkorbHtml(d); container.querySelector('.tb-papierkorb').open = true; return; }
        d.papierkorb = d.papierkorb.filter(y => y.id !== el.dataset.endgueltig);
        loeschFrage = null;
        await speichern(d); await zeichnen(container, ctx);
        container.querySelector('.tb-papierkorb')?.setAttribute('open', '');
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
        kopiert = (await kopieren(kopierText(eintrag, check))) ? 'ok' : 'fehler';
        await ansichtNeu(container, ctx);
        setTimeout(() => { if (kopiert) { kopiert = null; container.querySelector('.tb-ansicht .tb-kopiert')?.remove(); } }, 2000);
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
        bearbeite = el.dataset.bearbeiten; loeschFrage = null; offen = null;
        document.body.classList.remove('ohne-scroll');
        await zeichnen(container, ctx);
        window.scrollTo(0, 0);
        return;
      } else if (el.dataset.loeschen) {
        if (!el.dataset.sicher) { loeschFrage = el.dataset.loeschen; await ansichtNeu(container, ctx); return; }
        const weg = d.eintraege.find(x => x.id === el.dataset.loeschen);
        d.eintraege = d.eintraege.filter(x => x.id !== el.dataset.loeschen);
        if (weg) d.papierkorb.push({ ...weg, geloescht: Date.now() });
        loeschFrage = null; offen = null;
      }
      await speichern(d);
      await zeichnen(container, ctx);
    };

    container.onkeydown = e => {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-oeffnen]')) { e.preventDefault(); e.target.click(); }
      if (e.key === 'Escape' && offen) container.querySelector('[data-aktion="schliessen"]')?.click();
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
