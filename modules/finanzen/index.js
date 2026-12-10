// Modul „Finanzen“ – siehe SPEC.md, Abschnitt 7.10.
// Haushaltsbuch mit Fixkosten, Budgets, Spartöpfen und Schulden. Alles bleibt auf dem Gerät.

import { esc, icon, tagSchluessel } from '../../core/ui.js';
import {
  KATEGORIEN, AUSGABE_KATEGORIEN, kategorie, GLAESER, leer, neueId, euro, euroRund, runden, betragLesen,
  monatJetzt, monatPlus, monatName, monatKurz, fixAktiv, monatUebersicht, budgetStand, buchungenImMonat,
  schuldStand, topfAnteil, dateiPruefen, dateiEinspielen
} from './logik.js';
import { glasSvg } from './glas.js';

const ID = 'finanzen';
const SCHEMA = 1;

let monat = null;          // angezeigter Monat 'JJJJ-MM'
let form = null;           // { typ: 'buchung'|'einkommen'|'fix'|'topf'|'schuld', id } – offenes Formular (außer der Schnell-Buchung)
let buchung = null;        // { id|null, art } – Zustand der Buchungs-Karte
let loeschFrage = null;    // 'typ:id', bei dem „Wirklich löschen?“ gezeigt wird
let meldung = null;        // { art, text, ort }

const EINKOMMEN_ARTEN = [{ k: 'pauschale', t: 'Gehalt (Pauschale)' }, { k: 'rest', t: 'Gehalt (Rest)' }, { k: 'sonstig', t: 'Sonstiges' }];
const BUCHUNG_ARTEN = [{ k: 'ausgabe', t: 'Ausgabe' }, { k: 'einnahme', t: 'Einnahme' }, { k: 'umbuchung', t: 'Umbuchung' }];
const datumKurz = tag => { const [j, m, d] = tag.split('-'); return `${d}.${m}.`; };

async function laden(speicher) {
  const d = await speicher.lesen(ID, null);
  const l = leer();
  if (!d) return l;
  const x = { ...l, ...d };
  for (const k of ['einkommen', 'fixkosten', 'buchungen', 'toepfe', 'schulden', 'hinweise']) x[k] = [...(d[k] || [])];
  x.budgets = { ...(d.budgets || {}) };
  return x;
}
const speichern = (speicher, d) => speicher.schreiben(ID, d, SCHEMA);

/* ---------- Bausteine ---------- */

const feld = (titel, name, wert, zusatz = '', breit = false) =>
  `<label class="ca-feld${breit ? ' ca-breit' : ''}"><span>${titel}</span><input class="eingabe" name="${name}" value="${esc(wert ?? '')}" ${zusatz}></label>`;
const zahlText = w => w == null || w === '' ? '' : typeof w === 'number' ? (Number.isInteger(w) ? String(w) : w.toFixed(2).replace('.', ',')) : String(w);
const zahlFeld = (titel, name, wert, breit = false) => feld(titel, name, zahlText(wert), 'inputmode="decimal" autocomplete="off"', breit);
function auswahlFeld(titel, name, wert, optionen, breit = false) {
  return `<label class="ca-feld${breit ? ' ca-breit' : ''}"><span>${titel}</span><select class="eingabe" name="${name}">
    ${optionen.map(o => `<option value="${esc(o.k)}" ${o.k === wert ? 'selected' : ''}>${esc(o.t)}</option>`).join('')}</select></label>`;
}
const kategorienAuswahl = (wert, liste = AUSGABE_KATEGORIEN) => auswahlFeld('Kategorie', 'kategorie', wert, liste, true);

function loeschKnopf(schluessel) {
  return loeschFrage === schluessel
    ? `<button type="button" class="btn gefahr-btn" data-fi-loeschen="${schluessel}" data-sicher="1">Wirklich löschen?</button>`
    : `<button type="button" class="btn" data-fi-loeschen="${schluessel}">${icon('trash')} Löschen</button>`;
}
function formKnoepfe(typ, id) {
  return `<div class="btns" style="margin-top:12px">
    <button type="button" class="btn" data-fi="abbrechen">Abbrechen</button>
    ${id ? loeschKnopf(`${typ}:${id}`) : ''}
    <button class="btn pri">Speichern</button>
  </div>`;
}
const meldungHtml = ort => meldung && meldung.ort === ort ? `<div class="alert ${meldung.art}" style="margin-top:10px">${esc(meldung.text)}</div>` : '';
function balken(anteil, klasse = '') {
  return `<div class="balken fi-balken ${klasse}"><i style="width:${Math.max(0, Math.min(100, anteil * 100))}%"></i></div>`;
}

/* ---------- Karten ---------- */

function kopfKarte(d) {
  const u = monatUebersicht(d, monat);
  const offenesEinkommen = form?.typ === 'einkommen';
  return `<section class="card fi-kopf">
    <div class="mk-kopf">
      <button class="mini" data-fi-monat="-1" aria-label="Voriger Monat">‹</button>
      <b>${monatName(monat)}</b>
      <button class="mini" data-fi-monat="1" aria-label="Nächster Monat">›</button>
    </div>
    <ul class="list fi-rechnung">
      <li><span>Einkommen</span><span class="r">${euro(u.einkommen)}</span></li>
      <li><span>− Fixkosten</span><span class="r">${euro(u.fixSumme)}</span></li>
      <li class="fi-summe"><span>= frei verfügbar</span><span class="r">${euro(u.frei)}</span></li>
      <li><span>− variable Ausgaben</span><span class="r">${euro(u.variabelSumme)}</span></li>
      <li class="fi-summe"><span>= übrig</span><span class="r ${u.rest < 0 ? 'zt-minus' : 'zt-plus'}">${euro(u.rest)}</span></li>
    </ul>
    ${u.spontan ? `<p class="note">Davon spontan gekauft: <b>${euro(u.spontan)}</b></p>` : ''}
    <div class="lbl">Einkommen ${monatKurz(monat)}</div>
    ${u.einkommenListe.length ? `<ul class="list">${u.einkommenListe.map(e => `<li class="fi-tipp" data-fi-bearbeiten="einkommen:${e.id}">
      <span>${esc(EINKOMMEN_ARTEN.find(a => a.k === e.art)?.t || 'Einkommen')}${e.text ? `<small class="pe-details">${esc(e.text)}</small>` : ''}</span><span class="r">${euro(e.betrag)}</span></li>`).join('')}</ul>`
      : '<p class="note" style="margin-top:0">Noch kein Einkommen für diesen Monat eingetragen.</p>'}
    ${offenesEinkommen ? einkommenForm(d) : `<button class="btn" data-fi-neu="einkommen" style="margin-top:8px">+ Einkommen</button>`}
    ${meldungHtml('kopf')}
  </section>`;
}

function einkommenForm(d) {
  const e = form.id ? d.einkommen.find(x => x.id === form.id) : { art: d.einkommen.some(x => x.monat === monat && x.art === 'pauschale') ? 'rest' : 'pauschale' };
  return `<form class="fi-form" data-form="einkommen">
    <div class="ca-raster">
      ${auswahlFeld('Art', 'art', e.art, EINKOMMEN_ARTEN, true)}
      ${zahlFeld('Betrag <small>€</small>', 'betrag', e.betrag)}
      ${feld('Notiz', 'text', e.text, 'autocomplete="off"')}
    </div>
    ${formKnoepfe('einkommen', form.id)}
  </form>`;
}

function hinweisKarte(d) {
  if (!d.hinweise.length) return '';
  return `<section class="card">
    <h2>Bitte prüfen</h2>
    <ul class="list">${d.hinweise.map(h => `<li><span>${esc(h.text)}</span><button class="mini" data-fi-hinweis="${h.id}" aria-label="Erledigt">✓</button></li>`).join('')}</ul>
  </section>`;
}

function buchungKarte(d) {
  const b = buchung?.id ? d.buchungen.find(x => x.id === buchung.id) : null;
  const art = buchung?.art || b?.art || 'ausgabe';
  const heute = tagSchluessel();
  const datum = b?.datum || (heute.startsWith(monat) ? heute : `${monat}-01`);
  const fixListe = [{ k: '', t: '– keine –' }, ...d.fixkosten.filter(f => fixAktiv(f, monat)).map(f => ({ k: f.id, t: `${f.name} (${euro(f.betrag)})` }))];
  return `<section class="card" id="fiBuchung">
    <h2>${b ? 'Buchung ändern' : 'Neue Buchung'}</h2>
    <form class="fi-form" data-form="buchung">
      <div class="chips">${BUCHUNG_ARTEN.map(a => `<button type="button" class="chip" data-fi-art="${a.k}" aria-pressed="${art === a.k}">${a.t}</button>`).join('')}</div>
      <div class="ca-raster">
        ${zahlFeld('Betrag <small>€</small>', 'betrag', b?.betrag)}
        ${feld('Datum', 'datum', datum, 'type="date"')}
        ${feld('Text', 'text', b?.text, 'autocomplete="off" placeholder="z. B. Rewe, Tanken"', true)}
        ${art === 'ausgabe' ? `${kategorienAuswahl(b?.kategorie || 'lebensmittel')}
          ${zahlFeld('davon spontan <small>€, optional</small>', 'spontan', b?.spontan || '')}
          ${auswahlFeld('ist Fixkosten', 'fix', b?.fix || '', fixListe)}` : ''}
      </div>
      ${art === 'ausgabe' ? '<p class="note">„davon spontan“: z. B. Snacks, die im normalen Einkauf mit drin waren. „ist Fixkosten“: wenn die Buchung eine Fixkosten-Position ist – dann zählt sie nicht doppelt.</p>'
        : art === 'umbuchung' ? '<p class="note">Umbuchungen zwischen deinen eigenen Konten zählen nicht als Ausgabe.</p>' : ''}
      <div class="btns" style="margin-top:12px">
        ${b ? `<button type="button" class="btn" data-fi="buchung-neu">Abbrechen</button>${loeschKnopf(`buchung:${b.id}`)}` : ''}
        <button class="btn pri">${b ? 'Speichern' : 'Eintragen'}</button>
      </div>
    </form>
    ${meldungHtml('buchung')}
  </section>`;
}

function budgetKarte(d) {
  const liste = budgetStand(d, monat);
  const kategorienOhne = AUSGABE_KATEGORIEN.filter(k => !(d.budgets[k.k] > 0));
  const offen = form?.typ === 'budget';
  return `<section class="card">
    <h2>Budgets <small>${monatKurz(monat)}</small></h2>
    ${liste.length ? liste.map(b => `<div class="fi-budget fi-tipp" data-fi-bearbeiten="budget:${b.k}">
      <div class="fi-zeile"><span>${esc(kategorie(b.k).t)}</span><span class="note-i">${euroRund(b.ausgegeben)} von ${euroRund(b.geplant)}</span></div>
      ${balken(b.anteil, b.anteil > 1 ? 'jetzt' : b.anteil > .85 ? 'bald' : '')}
      <div class="note-i fi-klein">${b.rest >= 0 ? `noch ${euro(b.rest)}` : `${euro(-b.rest)} drüber`}</div>
    </div>`).join('') : '<p class="note">Noch keine Budgets. Lege z. B. eins für Lebensmittel an.</p>'}
    ${offen ? `<form class="fi-form" data-form="budget">
      <div class="ca-raster">
        ${auswahlFeld('Kategorie', 'kategorie', form.id || 'lebensmittel', form.id ? AUSGABE_KATEGORIEN : kategorienOhne, true)}
        ${zahlFeld('Betrag pro Monat <small>€</small>', 'betrag', form.id ? d.budgets[form.id] : '', true)}
      </div>
      ${formKnoepfe('budget', form.id)}
    </form>` : `<button class="btn" data-fi-neu="budget" style="margin-top:8px">+ Budget</button>`}
  </section>`;
}

function kategorieKarte(d) {
  const u = monatUebersicht(d, monat);
  const liste = Object.entries(u.nachKategorie).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  if (!liste.length) return '';
  const max = liste[0][1];
  return `<section class="card">
    <h2>Ausgaben nach Kategorie <small>inkl. Fixkosten</small></h2>
    ${liste.map(([k, v]) => `<div class="fi-kat">
      <div class="fi-zeile"><span><i class="fi-punkt" style="background:${kategorie(k).f}"></i>${esc(kategorie(k).t)}</span><span>${euro(v)}</span></div>
      <div class="balken fi-balken"><i style="width:${v / max * 100}%;background:${kategorie(k).f}"></i></div>
    </div>`).join('')}
  </section>`;
}

function buchungenKarte(d) {
  const liste = buchungenImMonat(d, monat);
  return `<details class="card" data-auf="buchungen">
    <summary><b>Buchungen ${monatKurz(monat)}</b> <span class="note-i">(${liste.length})</span></summary>
    ${liste.length ? `<ul class="list">${liste.map(b => `<li class="fi-tipp" data-fi-buchung="${b.id}">
      <span><b>${datumKurz(b.datum)}</b> ${esc(b.text || kategorie(b.kategorie).t)}
        <small class="pe-details">${esc(kategorie(b.kategorie).t)}${b.fix ? ' · Fixkosten' : ''}${b.spontan ? ` · davon spontan ${euro(b.spontan)}` : ''}</small></span>
      <span class="r ${b.art === 'einnahme' ? 'zt-plus' : ''}">${b.art === 'einnahme' ? '+' : b.art === 'umbuchung' ? '⇄ ' : '−'}${euro(b.betrag)}</span>
    </li>`).join('')}</ul>` : '<p class="note">In diesem Monat noch keine Buchungen.</p>'}
  </details>`;
}

function toepfeKarte(d) {
  const offen = form?.typ === 'topf';
  const summe = d.toepfe.filter(t => !t.tabu).reduce((a, t) => a + (t.stand || 0), 0);
  return `<section class="card fi-toepfe">
    <h2>Spartöpfe <small>${euro(summe)}${d.toepfe.some(t => t.tabu) ? ' ohne Depot' : ''}</small></h2>
    <div class="fi-glaeser">${d.toepfe.map(t => {
      const anteil = topfAnteil(t);
      return `<button class="fi-glas${form?.id === t.id ? ' offen' : ''}" data-fi-bearbeiten="topf:${t.id}" aria-label="${esc(t.name)}: ${euro(t.stand)}${t.ziel ? ` von ${euro(t.ziel)}` : ''}">
        ${glasSvg(t.glas, anteil)}
        <b>${esc(t.name)}</b>
        <span>${euro(t.stand)}</span>
        ${t.ziel ? `<small>von ${euroRund(t.ziel)} · ${Math.round(anteil * 100)} %</small>` : t.tabu ? '<small>tabu · nur Anzeige</small>' : ''}
      </button>`;
    }).join('')}</div>
    ${!d.toepfe.length ? '<p class="note">Noch keine Töpfe. Leg deinen Notgroschen oder ein Sparziel an.</p>' : ''}
    ${offen ? topfForm(d) : `<button class="btn" data-fi-neu="topf" style="margin-top:10px">+ Topf oder Sparziel</button>`}
    ${meldungHtml('topf')}
  </section>`;
}

function topfForm(d) {
  const t = form.id ? d.toepfe.find(x => x.id === form.id) : { glas: GLAESER[d.toepfe.length % GLAESER.length].k, stichtag: tagSchluessel() };
  return `<form class="fi-form" data-form="topf" id="fiTopfForm">
    <div class="ca-raster">
      ${feld('Name', 'name', t.name, 'autocomplete="off" required', true)}
      ${zahlFeld('Stand <small>€</small>', 'stand', t.stand)}
      ${zahlFeld('Ziel <small>€, optional</small>', 'ziel', t.ziel || '')}
      ${feld('Stand vom', 'stichtag', t.stichtag, 'type="date"', true)}
      ${feld('Notiz', 'notiz', t.notiz, 'autocomplete="off"', true)}
    </div>
    <div class="lbl">Glas</div>
    <input type="hidden" name="glas" value="${esc(t.glas)}">
    <div class="fi-glaswahl">${GLAESER.map(g => `<button type="button" class="fi-glasfarbe" data-fi-glas="${g.k}" aria-pressed="${t.glas === g.k}" aria-label="${g.t}" style="--a:${g.a};--b:${g.b}">${g.mond ? '☾' : ''}</button>`).join('')}</div>
    <label class="haken" style="margin-top:10px"><input type="checkbox" name="tabu" ${t.tabu ? 'checked' : ''}> Tabu – nur anzeigen, zählt nicht in die Summe</label>
    ${formKnoepfe('topf', form.id)}
  </form>`;
}

function schuldenKarte(d) {
  const offen = form?.typ === 'schuld';
  const stand = d.schulden.map(s => ({ s, x: schuldStand(s) }));
  const summe = stand.reduce((a, y) => a + y.x.rest, 0);
  return `<section class="card">
    <h2>Schulden <small>${euro(summe)}</small></h2>
    ${stand.length ? `<ul class="list">${stand.map(({ s, x }) => `<li class="fi-tipp" data-fi-bearbeiten="schuld:${s.id}">
      <span><b>${esc(s.name)}</b><small class="pe-details">${s.rate ? `${euro(s.rate)} im Monat${s.ab && s.ab > monatJetzt() ? ` ab ${monatKurz(s.ab)}` : ''}${x.fertig ? ` · abbezahlt ca. ${monatName(x.fertig)}` : ' · abbezahlt ✓'}` : 'ohne feste Rate'}</small></span>
      <span class="r">${x.rest ? euro(x.rest) : '✓'}</span>
    </li>`).join('')}</ul>` : '<p class="note">Keine Schulden eingetragen.</p>'}
    <p class="note">Der Rest sinkt jeden Monat am Buchungstag von selbst um die Rate.</p>
    ${offen ? schuldForm(d) : `<button class="btn" data-fi-neu="schuld">+ Schuld</button>`}
  </section>`;
}

function schuldForm(d) {
  const s = form.id ? d.schulden.find(x => x.id === form.id) : { stichmonat: monatJetzt(), tag: 2 };
  const x = form.id ? schuldStand(s) : null;
  return `<form class="fi-form" data-form="schuld">
    ${x && x.raten ? `<p class="note" style="margin-top:0">Seit ${monatKurz(s.stichmonat)} ${x.raten} ${x.raten === 1 ? 'Rate' : 'Raten'} gezahlt, Rest heute ${euro(x.rest)}. Wenn du den Rest neu einträgst, gilt er ab dem gewählten Monat.</p>` : ''}
    <div class="ca-raster">
      ${feld('Name', 'name', s.name, 'autocomplete="off" required', true)}
      ${zahlFeld('Rest <small>€</small>', 'rest', s.rest)}
      ${feld('Stand im Monat', 'stichmonat', s.stichmonat, 'type="month"')}
      ${zahlFeld('Rate <small>€ / Monat</small>', 'rate', s.rate || '')}
      ${feld('Raten ab', 'ab', s.ab || '', 'type="month"')}
      ${feld('Buchungstag', 'tag', s.tag, 'inputmode="numeric"')}
    </div>
    ${formKnoepfe('schuld', form.id)}
  </form>`;
}

function fixKarte(d) {
  const offen = form?.typ === 'fix';
  const liste = [...d.fixkosten].sort((a, b) => (a.tag || 0) - (b.tag || 0) || a.name.localeCompare(b.name));
  const summe = liste.filter(f => fixAktiv(f, monat)).reduce((a, f) => a + f.betrag, 0);
  return `<details class="card" data-auf="fix"${offen ? ' open' : ''}>
    <summary><b>Fixkosten</b> <span class="note-i">${euro(summe)} im ${monatKurz(monat)}</span></summary>
    <ul class="list">${liste.map(f => {
      const aktiv = fixAktiv(f, monat);
      return `<li class="fi-tipp${aktiv ? '' : ' fi-aus'}" data-fi-bearbeiten="fix:${f.id}">
        <span>${esc(f.name)}<small class="pe-details">am ${f.tag}. · ${esc(kategorie(f.kategorie).t)}${f.ab ? ` · ab ${monatKurz(f.ab)}` : ''}${f.bis ? ` · bis ${f.bis.length === 7 ? monatKurz(f.bis) : f.bis.split('-').reverse().join('.')}` : ''}</small></span>
        <span class="r">${euro(f.betrag)}</span></li>`;
    }).join('')}</ul>
    ${offen ? fixForm(d) : `<button class="btn" data-fi-neu="fix" style="margin-top:8px">+ Fixkosten</button>`}
  </details>`;
}

function fixForm(d) {
  const f = form.id ? d.fixkosten.find(x => x.id === form.id) : { tag: 2, kategorie: 'abos' };
  return `<form class="fi-form" data-form="fix">
    <div class="ca-raster">
      ${feld('Name', 'name', f.name, 'autocomplete="off" required', true)}
      ${zahlFeld('Betrag <small>€</small>', 'betrag', f.betrag)}
      ${feld('Buchungstag', 'tag', f.tag, 'inputmode="numeric"')}
      ${kategorienAuswahl(f.kategorie)}
      ${feld('ab Monat <small>optional</small>', 'ab', f.ab || '', 'type="month"')}
      ${feld('bis <small>optional</small>', 'bis', f.bis && f.bis.length === 10 ? f.bis : '', 'type="date"')}
    </div>
    ${formKnoepfe('fix', form.id)}
  </form>`;
}

function dateiKarte() {
  return `<details class="card" data-auf="datei">
    <summary><b>Datei einspielen</b></summary>
    <p class="note">Schick Claude deine Umsatz-Screenshots; Claude macht daraus eine Orbit-Datei. Die spielst du hier ein. Doppelte Buchungen werden übersprungen, Fixkosten, Töpfe und Schulden mit gleichem Namen aktualisiert.</p>
    <button class="btn" data-fi="einspielen">${icon('doc')} Datei auswählen</button>
    <input type="file" id="fiDatei" accept="application/json,.json" hidden>
    ${meldungHtml('datei')}
  </details>`;
}

async function zeichnen(container, ctx) {
  const d = await laden(ctx.speicher);
  const auf = [...container.querySelectorAll('details[data-auf]')].filter(x => x.open).map(x => x.dataset.auf);
  container.innerHTML = kopfKarte(d) + hinweisKarte(d) + buchungKarte(d) + budgetKarte(d) + kategorieKarte(d)
    + buchungenKarte(d) + toepfeKarte(d) + schuldenKarte(d) + fixKarte(d) + dateiKarte();
  auf.forEach(k => { const x = container.querySelector(`details[data-auf="${k}"]`); if (x) x.open = true; });
}

/* ---------- Speichern aus Formularen ---------- */

function formSpeichern(d, typ, w) {
  const betrag = betragLesen(w.betrag);
  switch (typ) {
    case 'buchung': {
      const art = buchung?.art || 'ausgabe';
      if (betrag == null || betrag === 0) return 'Bitte einen Betrag eintragen.';
      if (!/^\d{4}-\d{2}-\d{2}$/.test(w.datum || '')) return 'Bitte ein Datum wählen.';
      const neu = {
        datum: w.datum, betrag: Math.abs(runden(betrag)), text: (w.text || '').trim(), art,
        kategorie: art === 'einnahme' ? 'einkommen' : art === 'umbuchung' ? 'umbuchung' : (w.kategorie || 'sonstiges'),
        spontan: art === 'ausgabe' ? Math.max(0, Math.min(Math.abs(betrag), betragLesen(w.spontan) || 0)) : 0,
        fix: art === 'ausgabe' ? (w.fix || null) : null
      };
      const alt = buchung?.id && d.buchungen.find(x => x.id === buchung.id);
      if (alt) Object.assign(alt, neu); else d.buchungen.push({ id: neueId(), t: Date.now(), ...neu });
      return null;
    }
    case 'einkommen': {
      if (betrag == null) return 'Bitte einen Betrag eintragen.';
      const neu = { monat, art: w.art, betrag: runden(betrag), text: (w.text || '').trim() };
      const alt = form.id && d.einkommen.find(x => x.id === form.id);
      if (alt) Object.assign(alt, neu); else d.einkommen.push({ id: neueId(), ...neu });
      return null;
    }
    case 'budget': {
      if (betrag == null || betrag < 0) return 'Bitte einen Betrag eintragen.';
      if (form.id && form.id !== w.kategorie) delete d.budgets[form.id];
      d.budgets[w.kategorie] = runden(betrag);
      return null;
    }
    case 'fix': {
      if (!w.name?.trim() || betrag == null) return 'Bitte Name und Betrag eintragen.';
      const neu = { name: w.name.trim(), betrag: runden(betrag), tag: Math.min(31, Math.max(1, Number(w.tag) || 1)), kategorie: w.kategorie, ab: w.ab || null, bis: w.bis || null };
      const alt = form.id && d.fixkosten.find(x => x.id === form.id);
      if (alt) Object.assign(alt, neu); else d.fixkosten.push({ id: neueId(), ...neu });
      return null;
    }
    case 'topf': {
      if (!w.name?.trim()) return 'Bitte einen Namen eintragen.';
      const neu = {
        name: w.name.trim(), stand: runden(betragLesen(w.stand) || 0), ziel: betragLesen(w.ziel) || null,
        glas: w.glas, stichtag: w.stichtag || tagSchluessel(), notiz: (w.notiz || '').trim(), tabu: w.tabu === 'on'
      };
      const alt = form.id && d.toepfe.find(x => x.id === form.id);
      if (alt) Object.assign(alt, neu); else d.toepfe.push({ id: neueId(), ...neu });
      return null;
    }
    case 'schuld': {
      const rest = betragLesen(w.rest);
      if (!w.name?.trim() || rest == null) return 'Bitte Name und Rest eintragen.';
      const neu = { name: w.name.trim(), rest: runden(rest), stichmonat: w.stichmonat || monatJetzt(), rate: betragLesen(w.rate) || 0, ab: w.ab || null, tag: Math.min(31, Math.max(1, Number(w.tag) || 1)) };
      const alt = form.id && d.schulden.find(x => x.id === form.id);
      if (alt) Object.assign(alt, neu); else d.schulden.push({ id: neueId(), ...neu });
      return null;
    }
  }
  return null;
}

function loeschen(d, schluessel) {
  const [typ, id] = schluessel.split(':');
  const liste = { buchung: 'buchungen', einkommen: 'einkommen', fix: 'fixkosten', topf: 'toepfe', schuld: 'schulden' }[typ];
  if (typ === 'budget') delete d.budgets[id];
  else if (liste) d[liste] = d[liste].filter(x => x.id !== id);
  if (typ === 'fix') d.buchungen.forEach(b => { if (b.fix === id) b.fix = null; });
}

export default {
  id: ID,
  area: 'alltag',
  title: 'Finanzen',
  icon: 'wallet',
  beschreibung: 'Haushaltsbuch, Spartöpfe, Schulden',
  status: 'probe',
  schemaVersion: SCHEMA,
  migrate(daten) { return daten; },

  async render(container, ctx) {
    monat = monatJetzt(); form = null; buchung = { id: null, art: 'ausgabe' }; loeschFrage = null; meldung = null;
    const neu = async () => { const y = window.scrollY; await zeichnen(container, ctx); window.scrollTo(0, y); };
    const hin = sel => container.querySelector(sel)?.scrollIntoView({ block: 'center', behavior: 'smooth' });

    container.onclick = async e => {
      const el = e.target.closest('[data-fi],[data-fi-monat],[data-fi-neu],[data-fi-bearbeiten],[data-fi-buchung],[data-fi-art],[data-fi-loeschen],[data-fi-glas],[data-fi-hinweis]');
      if (!el) return;
      if (el.dataset.fi === 'einspielen') { container.querySelector('#fiDatei').click(); return; }
      if (el.dataset.fiGlas) {
        const f = el.closest('form');
        f.querySelector('[name=glas]').value = el.dataset.fiGlas;
        f.querySelectorAll('[data-fi-glas]').forEach(b => b.setAttribute('aria-pressed', b === el));
        return;
      }
      if (el.dataset.fiArt) {
        // Art wechseln, ohne schon Eingetipptes zu verlieren
        const f = el.closest('form');
        const w = Object.fromEntries(new FormData(f));
        buchung = { ...buchung, art: el.dataset.fiArt };
        await neu();
        const g = container.querySelector('form[data-form=buchung]');
        for (const k of ['betrag', 'datum', 'text']) if (w[k] != null) g.querySelector(`[name=${k}]`).value = w[k];
        return;
      }
      const d = await laden(ctx.speicher);
      meldung = null;
      if (el.dataset.fiMonat) { monat = monatPlus(monat, Number(el.dataset.fiMonat)); form = null; loeschFrage = null; return neu(); }
      if (el.dataset.fiNeu) { form = { typ: el.dataset.fiNeu, id: null }; loeschFrage = null; await neu(); return hin('form.fi-form:not([data-form=buchung])'); }
      if (el.dataset.fiBearbeiten) {
        const [typ, id] = el.dataset.fiBearbeiten.split(':');
        form = form && form.typ === typ && form.id === id ? null : { typ, id };
        loeschFrage = null;
        await neu();
        if (form) hin('form.fi-form:not([data-form=buchung])');
        return;
      }
      if (el.dataset.fiBuchung) {
        const b = d.buchungen.find(x => x.id === el.dataset.fiBuchung);
        buchung = { id: b.id, art: b.art }; loeschFrage = null;
        await neu();
        return container.querySelector('#fiBuchung')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
      }
      if (el.dataset.fiHinweis) {
        d.hinweise = d.hinweise.filter(h => h.id !== el.dataset.fiHinweis);
        await speichern(ctx.speicher, d); return neu();
      }
      if (el.dataset.fiLoeschen) {
        if (!el.dataset.sicher) { loeschFrage = el.dataset.fiLoeschen; return neu(); }
        loeschen(d, el.dataset.fiLoeschen);
        await speichern(ctx.speicher, d);
        const typ = el.dataset.fiLoeschen.split(':')[0];
        if (typ === 'buchung') { buchung = { id: null, art: 'ausgabe' }; meldung = { art: 'ok', text: 'Buchung gelöscht.', ort: 'buchung' }; }
        form = null; loeschFrage = null;
        return neu();
      }
      if (el.dataset.fi === 'abbrechen') { form = null; loeschFrage = null; return neu(); }
      if (el.dataset.fi === 'buchung-neu') { buchung = { id: null, art: 'ausgabe' }; loeschFrage = null; return neu(); }
    };

    container.onsubmit = async e => {
      e.preventDefault();
      const f = e.target.closest('form[data-form]');
      if (!f) return;
      const typ = f.dataset.form;
      const d = await laden(ctx.speicher);
      const w = Object.fromEntries(new FormData(f));
      const fehler = formSpeichern(d, typ, w);
      const ort = typ === 'buchung' ? 'buchung' : typ === 'topf' ? 'topf' : 'kopf';
      if (fehler) { meldung = { art: 'warn', text: fehler, ort: typ === 'buchung' ? 'buchung' : ort }; return neu(); }
      await speichern(ctx.speicher, d);
      if (typ === 'buchung') {
        const war = buchung.id;
        meldung = { art: 'ok', text: war ? 'Buchung geändert.' : `${euro(betragLesen(w.betrag))} eingetragen.`, ort: 'buchung' };
        buchung = { id: null, art: buchung.art };
      } else { form = null; loeschFrage = null; }
      await neu();
    };

    container.onchange = async e => {
      if (e.target.id !== 'fiDatei' || !e.target.files[0]) return;
      let x;
      try { x = JSON.parse(await e.target.files[0].text()); } catch { x = null; }
      const fehler = dateiPruefen(x);
      if (fehler) { meldung = { art: 'warn', text: fehler, ort: 'datei' }; return neu(); }
      const d = await laden(ctx.speicher);
      const z = dateiEinspielen(d, x);
      await speichern(ctx.speicher, d);
      const teile = [
        z.einkommen && `${z.einkommen} Einkommen`, z.fixkosten && `${z.fixkosten} Fixkosten`, z.budgets && `${z.budgets} Budgets`,
        z.buchungen && `${z.buchungen} Buchungen`, z.toepfe && `${z.toepfe} Töpfe`, z.schulden && `${z.schulden} Schulden`, z.hinweise && `${z.hinweise} Hinweise`
      ].filter(Boolean);
      meldung = { art: 'ok', text: `Übernommen: ${teile.join(', ') || 'nichts Neues'}.${z.doppelt ? ` ${z.doppelt} doppelte Buchungen übersprungen.` : ''}`, ort: 'datei' };
      await neu();
    };

    await zeichnen(container, ctx);
  }
};
