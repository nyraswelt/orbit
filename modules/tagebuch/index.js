// Modul „Tagebuch“ – siehe SPEC.md, Abschnitt 8.10.

import { esc, icon, tagSchluessel } from '../../core/ui.js';
import { zusammenfassung } from '../tagescheck/logik.js';

const ID = 'tagebuch';
const SCHEMA = 1;
const leer = () => ({ eintraege: [], entwurf: '', mitCheck: true });
const neueId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

let bearbeite = null;      // id des Eintrags, der gerade bearbeitet wird
let loeschFrage = null;    // id des Eintrags mit „Wirklich löschen?“
let suche = '';
let entwurfUhr = null;

async function laden(speicher) {
  const d = await speicher.lesen(ID, null);
  return d ? { ...leer(), ...d } : leer();
}

const datumLang = t => new Date(t).toLocaleString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const datumKurz = t => new Date(t).toLocaleString('de-DE', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** Text für „Kopieren für Claude“. Exportiert, damit er sich testen lässt. */
export function kopierText(eintrag, check) {
  let text = `Tagebuch-Eintrag vom ${datumLang(eintrag.t)} Uhr:\n\n${eintrag.text}`;
  const z = zusammenfassung(check);
  if (z) text += `\n\nTages-Check an diesem Tag: ${z}`;
  return text;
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

function treffer(e) {
  if (!suche) return true;
  return e.text.toLowerCase().includes(suche.toLowerCase());
}

function listeHtml(d) {
  const liste = [...d.eintraege].sort((a, b) => b.t - a.t).filter(treffer);
  if (!d.eintraege.length) return '<p class="note">Noch keine Einträge.</p>';
  if (!liste.length) return '<p class="note">Nichts gefunden.</p>';
  return liste.map(e => `<article class="tb-eintrag" data-id="${e.id}">
    <div class="tb-kopf">${esc(datumKurz(e.t))}${e.geaendert ? ' · bearbeitet' : ''}</div>
    <div class="tb-text">${esc(e.text)}</div>
    <div class="btns">
      <button class="mini" data-kopieren="${e.id}">Kopieren für Claude</button>
      <button class="mini" data-bearbeiten="${e.id}">Bearbeiten</button>
      ${loeschFrage === e.id
        ? `<button class="mini" data-loeschen="${e.id}" data-sicher="1">Wirklich löschen?</button>`
        : `<button class="mini" data-loeschen="${e.id}">Löschen</button>`}
    </div>
  </article>`).join('');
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
    <section class="card">
      <h2>Einträge <small>${d.eintraege.length}</small></h2>
      ${d.eintraege.length > 2 ? `<input class="eingabe" id="tbSuche" type="search" placeholder="Suchen …" value="${esc(suche)}">` : ''}
      <label class="haken"><input type="checkbox" id="tbMitCheck" ${d.mitCheck ? 'checked' : ''}> Beim Kopieren den Tages-Check des Tages mitnehmen</label>
      <div id="tbListe">${listeHtml(d)}</div>
      <p class="note">Orbit antwortet nicht selbst. Mit „Kopieren für Claude“ kannst du einen Eintrag in deinen Claude-Chat einfügen, wenn du darüber reden möchtest.</p>
    </section>`;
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

  migrate(daten) { return daten; },

  async render(container, ctx) {
    bearbeite = null; loeschFrage = null; suche = '';
    const speichern = d => ctx.speicher.schreiben(ID, d, SCHEMA);

    container.onclick = async e => {
      const el = e.target.closest('[data-aktion],[data-kopieren],[data-bearbeiten],[data-loeschen]');
      if (!el) return;
      const d = await laden(ctx.speicher);
      if (el.dataset.kopieren) {
        const eintrag = d.eintraege.find(x => x.id === el.dataset.kopieren);
        if (!eintrag) return;
        let check = null;
        if (d.mitCheck) {
          const tc = await ctx.speicher.lesen('tagescheck', null);
          check = tc && tc.tage ? tc.tage[tagSchluessel(new Date(eintrag.t))] : null;
        }
        const ok = await kopieren(kopierText(eintrag, check));
        el.textContent = ok ? 'Kopiert ✓' : 'Kopieren ging nicht';
        setTimeout(() => { if (el.isConnected) el.textContent = 'Kopieren für Claude'; }, 2000);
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
          d.eintraege.push({ id: neueId(), t: Date.now(), text });
          d.entwurf = '';
        }
      } else if (el.dataset.aktion === 'abbrechen') {
        bearbeite = null;
      } else if (el.dataset.bearbeiten) {
        bearbeite = el.dataset.bearbeiten; loeschFrage = null;
        await zeichnen(container, ctx);
        window.scrollTo(0, 0);
        return;
      } else if (el.dataset.loeschen) {
        if (!el.dataset.sicher) { loeschFrage = el.dataset.loeschen; container.querySelector('#tbListe').innerHTML = listeHtml(d); return; }
        d.eintraege = d.eintraege.filter(x => x.id !== el.dataset.loeschen);
        loeschFrage = null;
      }
      await speichern(d);
      await zeichnen(container, ctx);
    };

    container.oninput = async e => {
      if (e.target.id === 'tbSuche') {
        suche = e.target.value;
        container.querySelector('#tbListe').innerHTML = listeHtml(await laden(ctx.speicher));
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
