// Modul „Medikamente“ – siehe SPEC.md, Abschnitt 7.4.

import { esc, icon, tagSchluessel } from '../../core/ui.js';
import {
  ARTEN, BESTAND_KNAPP, leer, neueId, zeitenLesen, dosenLesen, mittelVon, tagesplan, pruefen,
  einnehmen, zuruecknehmen, bedarfHeute, hinweiseEinspielen,
  tagStatus, tagDetails, monatZusammenfassung, gesternOffen, nachtragen, migriere
} from './logik.js';

const ID = 'medikamente';
const SCHEMA = 2;
const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

let kalMonat = null;       // { j, m } – angezeigter Monat im Einnahme-Kalender
let kalTag = null;         // ausgewählter Tag 'JJJJ-MM-TT'

let meldungen = [];        // Hinweise nach dem letzten Abhaken (im Modul und auf „Heute“)
let meldungOrt = 'tag';    // in welcher Karte die Hinweise erscheinen: 'tag' | 'bedarf' | 'hinweise'
let loeschFrage = null;    // id des Mittels, bei dem „Wirklich löschen?“ gezeigt wird
let zeitEdit = null;       // id der Einnahme, deren Uhrzeit gerade geändert wird

const uhr = t => new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
const artText = k => (ARTEN.find(a => a.k === k) || ARTEN[1]).t;

async function laden(speicher) {
  const d = await speicher.lesen(ID, null);
  return d ? { ...leer(), ...d } : leer();
}
const speichern = (speicher, d) => speicher.schreiben(ID, d, SCHEMA);

/* ---------- Bausteine ---------- */

function meldungenHtml(ort) {
  if (ort && ort !== meldungOrt) return '';
  return meldungen.map(m => `<div class="alert ${m.art}">${esc(m.text)}</div>`).join('');
}

const gruppeVon = p => p.flexibel ? 'flex' : p.slot;
const hhmm = t => { const d = new Date(t); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

function planListe(d, jetzt) {
  const plan = tagesplan(d, jetzt);
  let letzterSlot = null;
  return plan.map(p => {
    const gruppe = gruppeVon(p);
    let kopf = '';
    if (gruppe !== letzterSlot) {
      const mitglieder = plan.filter(x => gruppeVon(x) === gruppe);
      const offen = mitglieder.filter(x => !x.einnahme).length;
      kopf = `<div class="med-gruppe"><span class="lbl">${p.flexibel ? 'Heute, ohne feste Uhrzeit' : `${p.slot} Uhr`}</span>
        ${mitglieder.length > 1 && offen ? `<button class="mini med-alle" data-alle="${gruppe}">Alle genommen</button>` : ''}</div>`;
    }
    letzterSlot = gruppe;
    const m = p.mittel;
    const knapp = typeof m.bestand === 'number' && m.bestand <= BESTAND_KNAPP
      ? `<span class="med-knapp">noch ${m.bestand} Stück</span>` : '';
    return `${kopf}<div class="med-zeile${p.rot ? ' rot' : ''}">
      <div class="med-name"><b>${esc(m.name)}</b>${m.dosis ? ` <span class="note-i">${esc(m.dosis)}</span>` : ''}
        ${m.art === 'supplement' ? '<span class="med-tag">Ergänzung</span>' : ''}
        ${p.rot ? '<span class="med-offen">noch offen</span>' : ''}${knapp}</div>
      <button class="mini ${p.einnahme ? 'an' : ''}" data-abhaken="${m.id}|${p.slot}" aria-pressed="${!!p.einnahme}"
        ${p.einnahme ? 'aria-label="Uhrzeit ändern oder zurücknehmen"' : ''}>
        ${p.einnahme ? `✓ ${uhr(p.einnahme.t)}` : 'Genommen'}</button>
    </div>${p.einnahme && zeitEdit === p.einnahme.id ? `<div class="med-zeit">
      <input class="eingabe" type="time" value="${hhmm(p.einnahme.t)}" data-zeit-feld aria-label="Uhrzeit der Einnahme">
      <button class="mini an" data-zeit-ok="${p.einnahme.id}">Übernehmen</button>
      <button class="mini" data-plan-zurueck="${p.einnahme.id}">Nicht genommen</button>
    </div>` : ''}`;
  }).join('');
}

/**
 * Tipp in der Tagesliste (Modul und „Heute“). Gibt true zurück, wenn etwas geändert wurde.
 * Abhaken, „Alle genommen“, Uhrzeit ändern, Einnahme zurücknehmen.
 */
function planAktion(d, el) {
  if (el.dataset.abhaken) { abhaken(d, el.dataset.abhaken); return true; }
  if (el.dataset.alle) {
    const t = Date.now();
    meldungen = [];
    for (const p of tagesplan(d, t).filter(x => gruppeVon(x) === el.dataset.alle && !x.einnahme)) {
      meldungen.push(...pruefen(d, p.mittel.id, t).map(text => ({ art: 'warn', text })));
      einnehmen(d, p.mittel.id, { t, slot: p.slot });
    }
    zeitEdit = null;
    return true;
  }
  if (el.dataset.zeitOk) {
    const e = d.einnahmen.find(x => x.id === el.dataset.zeitOk);
    const feld = el.parentElement.querySelector('[data-zeit-feld]');
    if (e && feld && /^\d{2}:\d{2}$/.test(feld.value)) {
      const [h, min] = feld.value.split(':').map(Number);
      const neu = new Date(e.t); neu.setHours(h, min, 0, 0);
      e.t = neu.getTime();
    }
    zeitEdit = null; meldungen = [];
    return true;
  }
  if (el.dataset.planZurueck) {
    zuruecknehmen(d, el.dataset.planZurueck);
    zeitEdit = null; meldungen = [];
    return true;
  }
  return false;
}
const PLAN_ZIELE = '[data-abhaken],[data-alle],[data-zeit-ok],[data-plan-zurueck]';

function tagesKarte(d, jetzt) {
  if (!d.mittel.some(m => m.art !== 'bedarf')) {
    return `<section class="card">
      <h2>Heute einnehmen</h2>
      <p class="note" style="margin:0">Noch keine Mittel mit festen Zeiten. Lege unten unter „Meine Mittel“ welche an oder spiel eine Hinweis-Datei ein.</p>
    </section>`;
  }
  return `<section class="card"><h2>Heute einnehmen</h2>${planListe(d, jetzt)}${meldungenHtml('tag')}</section>`;
}

function bedarfKarte(d, jetzt) {
  const mittel = d.mittel.filter(m => m.art === 'bedarf');
  const heute = bedarfHeute(d, jetzt);
  if (!mittel.length && !heute.length) return '';
  return `<section class="card">
    <h2>Bei Bedarf</h2>
    ${mittel.map(m => m.dosen && m.dosen.length ? `<div class="med-bedarf">
      <div class="med-name"><b>${esc(m.name)}</b></div>
      <div class="chips">${m.dosen.map(x => `<button class="mini" data-bedarf="${m.id}" data-dosis="${esc(x)}">${esc(x)}</button>`).join('')}</div>
    </div>` : `<div class="med-zeile">
      <div class="med-name"><b>${esc(m.name)}</b></div>
      <input class="eingabe med-dosis" data-dosis-fuer="${m.id}" value="${esc(m.dosis)}" placeholder="Dosis" aria-label="Dosis ${esc(m.name)}">
      <button class="mini" data-bedarf="${m.id}">Eintragen</button>
    </div>`).join('')}
    ${heute.length ? `<div class="lbl">Heute genommen</div><ul class="list">${heute.map(e => `<li>
      <span>${uhr(e.t)} · ${esc(mittelVon(d, e.mittel).name)}${e.dosis ? ` · ${esc(e.dosis)}` : ''}</span>
      <button class="mini" data-zurueck="${e.id}">Rückgängig</button></li>`).join('')}</ul>` : ''}
    ${meldungenHtml('bedarf')}
  </section>`;
}

function regelText(d, r) {
  const a = mittelVon(d, r.a), b = mittelVon(d, r.b);
  if (!a || !b) return '';
  const kern = r.typ === 'abstand'
    ? `${a.name} und ${b.name}: mindestens ${r.stunden} Stunden Abstand.`
    : `${a.name} nicht zusammen mit ${b.name}.`;
  return kern + (r.text ? ` ${r.text}` : '');
}

function hinweisKarte(d) {
  const regeln = d.regeln.filter(r => regelText(d, r));
  const mitHinweis = d.mittel.filter(m => m.hinweis);
  const claude = regeln.some(r => r.quelle === 'claude') || d.hinweiseStand;
  return `<section class="card">
    <h2>Hinweise</h2>
    ${regeln.length ? `<ul class="list">${regeln.map(r => `<li>
      <span>${esc(regelText(d, r))}${r.quelle === 'eigen' ? ' <span class="med-tag">eigener</span>' : ''}</span>
      <button class="mini" data-regel-weg="${r.id}" aria-label="Hinweis entfernen">✕</button></li>`).join('')}</ul>` : ''}
    ${mitHinweis.length ? `<ul class="list med-hinweise">${mitHinweis.map(m => `<li><span><b>${esc(m.name)}:</b> ${esc(m.hinweis)}</span></li>`).join('')}</ul>` : ''}
    ${!regeln.length && !mitHinweis.length ? '<p class="note" style="margin:0">Noch keine Hinweise.</p>' : ''}
    <p class="note">${claude ? `Von Claude zusammengestellt${d.hinweiseStand ? ` (Stand ${esc(new Date(d.hinweiseStand).toLocaleDateString('de-DE'))})` : ''}. ` : ''}Die App prüft keine Wechselwirkungen selbst. Im Zweifel hilft die Apotheke. Kommt ein neues Mittel dazu, lass die Liste von Claude neu prüfen.</p>
    <button class="btn voll" style="margin-top:12px" data-aktion="einspielen">Hinweis-Datei einspielen</button>
    <input class="datei" type="file" id="hinweisDatei" accept="application/json,.json">
    ${meldungenHtml('hinweise')}
  </section>`;
}

function mittelFormular(m) {
  const neu = !m;
  m = m || { id: '', name: '', art: 'wichtig', dosis: '', zeiten: [], hinweis: '', bestand: null };
  const zeitenAus = m.art === 'bedarf';
  return `<form class="med-form" data-mittel-form="${m.id}">
    <div class="lbl">Name</div><input class="eingabe" name="name" value="${esc(m.name)}" required maxlength="60">
    <div class="lbl">Art</div>
    <select class="eingabe" name="art">${ARTEN.map(a => `<option value="${a.k}" ${a.k === m.art ? 'selected' : ''}>${a.t}</option>`).join('')}</select>
    <div class="lbl">Dosis (z. B. 100 µg, 400 mg)</div><input class="eingabe" name="dosis" value="${esc(m.dosis)}" maxlength="40">
    <div class="lbl">Mehrere Dosen als Knöpfe, mit Komma getrennt (nur bei „Bei Bedarf“, z. B. 400 mg, 600 mg)</div>
    <input class="eingabe" name="dosen" value="${esc((m.dosen || []).join(', '))}" maxlength="120">
    <div class="lbl">Uhrzeiten (z. B. 9:00, 22:00) ${zeitenAus ? '– bei „Bei Bedarf“ nicht nötig' : ''}</div>
    <input class="eingabe" name="zeiten" value="${esc((m.zeiten || []).join(', '))}" inputmode="text" maxlength="60">
    <label class="haken"><input type="checkbox" name="wochenendeFlexibel" ${m.wochenendeFlexibel ? 'checked' : ''}> Am Wochenende ohne feste Zeit</label>
    <label class="haken"><input type="checkbox" name="einmalTaeglich" ${m.einmalTaeglich ? 'checked' : ''}> Höchstens einmal am Tag</label>
    <div class="lbl">Eigener Hinweis (freiwillig)</div><textarea class="eingabe" name="hinweis" rows="2" maxlength="300">${esc(m.hinweis)}</textarea>
    <div class="lbl">Bestand in Stück (freiwillig)</div>
    <input class="eingabe" name="bestand" type="number" min="0" inputmode="numeric" value="${m.bestand ?? ''}">
    <div class="btns" style="margin-top:12px">
      <button class="btn pri" type="submit">${neu ? 'Anlegen' : 'Speichern'}</button>
      ${neu ? '' : loeschFrage === m.id
        ? `<button class="btn" type="button" data-mittel-weg="${m.id}" data-sicher="1">Wirklich löschen?</button>`
        : `<button class="btn" type="button" data-mittel-weg="${m.id}">Löschen</button>`}
    </div>
  </form>`;
}

function mittelKarte(d) {
  return `<details class="card" ${loeschFrage ? 'open' : ''}>
    <summary><b>Meine Mittel</b> <span class="note-i">(${d.mittel.length})</span></summary>
    ${d.mittel.map(m => `<details class="med-eintrag" ${loeschFrage === m.id ? 'open' : ''}>
      <summary><b>${esc(m.name)}</b> <span class="note-i">${esc(artText(m.art))}${m.zeiten?.length && m.art !== 'bedarf' ? ` · ${m.zeiten.join(', ')}` : ''}</span></summary>
      ${mittelFormular(m)}
    </details>`).join('')}
    <details class="med-eintrag"><summary><b>+ Neues Mittel</b></summary>${mittelFormular(null)}</details>
  </details>`;
}

function regelKarte(d) {
  if (d.mittel.length < 2) return '';
  const opts = d.mittel.map(m => `<option value="${m.id}">${esc(m.name)}</option>`).join('');
  return `<details class="card">
    <summary><b>Eigener Hinweis</b></summary>
    <form data-regel-form>
      <div class="lbl">Mittel</div><select class="eingabe" name="a">${opts}</select>
      <div class="lbl">und</div><select class="eingabe" name="b">${opts}</select>
      <div class="lbl">Art</div>
      <select class="eingabe" name="typ"><option value="abstand">Abstand halten</option><option value="nicht_zusammen">Nicht am selben Tag</option></select>
      <div class="lbl">Abstand in Stunden (nur bei „Abstand halten“)</div>
      <input class="eingabe" name="stunden" type="number" min="1" max="24" value="4" inputmode="numeric">
      <div class="lbl">Notiz (freiwillig)</div><input class="eingabe" name="text" maxlength="120">
      <button class="btn pri voll" style="margin-top:12px" type="submit">Hinweis speichern</button>
    </form>
  </details>`;
}

/** Einnahme-Kalender für wichtige Medikamente (Monatsansicht). */
function kalenderKarte(d) {
  if (!d.mittel.some(m => m.art === 'wichtig' && (m.zeiten || []).length)) return '';
  const heute = tagSchluessel();
  if (!kalMonat) { const n = new Date(); kalMonat = { j: n.getFullYear(), m: n.getMonth() }; }
  const { j, m } = kalMonat;
  const erster = new Date(j, m, 1);
  const versatz = (erster.getDay() + 6) % 7;
  const tage = new Date(j, m + 1, 0).getDate();
  const zellen = [];
  for (let i = 0; i < versatz; i++) zellen.push('<span class="mk-leer"></span>');
  for (let t = 1; t <= tage; t++) {
    const tag = tagSchluessel(new Date(j, m, t));
    const st = tagStatus(d, tag, heute);
    const zeichen = { ok: '✓', teil: '◐', vergessen: '●', offen: '' }[st] || '';
    zellen.push(`<button class="mk-tag ${st ? 'mk-' + st : ''}${tag === heute ? ' heute' : ''}${tag === kalTag ? ' gewaehlt' : ''}" data-kal-tag="${tag}" ${st ? '' : 'disabled'}
      aria-label="${t}. ${MONATE[m]}${st ? `: ${{ ok: 'alles genommen', teil: 'teilweise', vergessen: 'vergessen', offen: 'heute noch offen' }[st]}` : ''}">
      <span>${t}</span><i aria-hidden="true">${zeichen}</i></button>`);
  }
  const z = monatZusammenfassung(d, j, m, heute);
  let details = '';
  if (kalTag && kalTag.startsWith(`${j}-${String(m + 1).padStart(2, '0')}`)) {
    const liste = tagDetails(d, kalTag);
    const vergangen = kalTag <= heute;
    details = `<div class="mk-details">
      <b>${new Date(kalTag + 'T12:00').toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}</b>
      ${liste.map(x => `<div class="mk-zeile">
        <span>${esc(x.mittel.name)} <small class="note-i">${x.slot} Uhr</small></span>
        ${x.einnahme ? `<span class="mk-ok">✓ ${uhr(x.einnahme.t)}</span>` : vergangen ? `<span class="mk-nach">
          <input class="eingabe" type="time" value="${x.slot}" aria-label="Uhrzeit nachtragen">
          <button class="mini" data-nachtragen="${x.mittel.id}|${x.slot}|${kalTag}">Nachtragen</button></span>` : '<span class="note-i">noch offen</span>'}
      </div>`).join('')}
    </div>`;
  }
  return `<section class="card mk">
    <h2>Einnahme-Kalender <small>wichtige Medikamente</small></h2>
    <div class="mk-kopf">
      <button class="mini" data-kal-monat="-1" aria-label="Voriger Monat">‹</button>
      <b>${MONATE[m]} ${j}</b>
      <button class="mini" data-kal-monat="1" aria-label="Nächster Monat">›</button>
    </div>
    <div class="mk-woche">${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map(w => `<span>${w}</span>`).join('')}</div>
    <div class="mk-raster">${zellen.join('')}</div>
    <p class="note" style="margin:8px 0 0">${z.gezaehlt ? `${MONATE[m]}: ${z.ok} von ${z.gezaehlt} ${z.gezaehlt === 1 ? 'Tag' : 'Tagen'} alles genommen.` : 'In diesem Monat gibt es noch nichts zu zählen.'}</p>
    <div class="mk-legende"><span><i class="mk-ok">✓</i> genommen</span><span><i class="mk-teil">◐</i> teilweise</span><span><i class="mk-vergessen">●</i> vergessen</span></div>
    ${details}
  </section>`;
}

/** Hinweis für gestern offen gebliebene wichtige Medikamente (Heute-Karte). */
function gesternHinweis(d) {
  const g = gesternOffen(d);
  if (!g.offen.length) return '';
  const namen = [...new Set(g.offen.map(x => x.mittel.name))].join(', ');
  return `<div class="alert warn mk-gestern">
    <div>Gestern ${esc(namen)} nicht abgehakt.</div>
    <div class="btns"><button class="mini" data-gestern-ok="${g.tag}">Doch genommen</button>
    <button class="mini" data-gestern-vergessen="${g.tag}">Stimmt, vergessen</button></div>
  </div>`;
}

/** Tipps im Kalender und im Gestern-Hinweis. Gibt true zurück, wenn gespeichert werden muss. */
function kalenderAktion(d, el) {
  if (el.dataset.kalMonat) {
    const n = new Date(kalMonat.j, kalMonat.m + Number(el.dataset.kalMonat), 1);
    kalMonat = { j: n.getFullYear(), m: n.getMonth() }; kalTag = null;
    return false;
  }
  if (el.dataset.kalTag) { kalTag = kalTag === el.dataset.kalTag ? null : el.dataset.kalTag; return false; }
  if (el.dataset.nachtragen) {
    const [mittelId, slot, tag] = el.dataset.nachtragen.split('|');
    const feld = el.parentElement.querySelector('input[type="time"]');
    nachtragen(d, mittelId, tag, slot, feld && feld.value ? feld.value : slot);
    return true;
  }
  if (el.dataset.gesternOk) {
    for (const x of gesternOffen(d).offen) nachtragen(d, x.mittel.id, el.dataset.gesternOk, x.slot, x.slot);
    return true;
  }
  if (el.dataset.gesternVergessen) {
    d.vergessenGesehen = [...(d.vergessenGesehen || []), el.dataset.gesternVergessen].slice(-60);
    return true;
  }
  return false;
}
const KAL_ZIELE = '[data-kal-monat],[data-kal-tag],[data-nachtragen],[data-gestern-ok],[data-gestern-vergessen]';

async function zeichnen(container, ctx) {
  const d = await laden(ctx.speicher);
  const jetzt = Date.now();
  container.innerHTML = gesternHinweis(d) + tagesKarte(d, jetzt) + bedarfKarte(d, jetzt) + hinweisKarte(d) + kalenderKarte(d) + mittelKarte(d) + regelKarte(d);
}

/** Abhaken oder zurücknehmen einer festen Einnahme. Setzt `meldungen`. */
function abhaken(d, wert) {
  const [mittelId, slot] = wert.split('|');
  const m = mittelVon(d, mittelId);
  if (!m) return;
  const tagPlan = tagesplan(d).find(p => p.mittel.id === mittelId && p.slot === slot);
  if (tagPlan && tagPlan.einnahme) {
    // Schon genommen: Zeile zum Ändern der Uhrzeit auf- oder zuklappen.
    zeitEdit = zeitEdit === tagPlan.einnahme.id ? null : tagPlan.einnahme.id;
    meldungen = [];
    return;
  }
  zeitEdit = null;
  const t = Date.now();
  meldungen = pruefen(d, mittelId, t).map(text => ({ art: 'warn', text }));
  einnehmen(d, mittelId, { t, slot });
  // Eigene Hinweise fester Mittel stehen dauerhaft unter „Hinweise“; täglich wiederholt wären sie nur Lärm.
}

/* ---------- Modul ---------- */

export default {
  id: ID,
  area: 'alltag',
  title: 'Medikamente',
  icon: 'pill',
  beschreibung: 'Einnahme abhaken, Hinweise im Blick',
  status: 'probe',
  schemaVersion: SCHEMA,
  heuteRang: 20,

  migrate(daten, von) { return migriere(daten, von); },

  async render(container, ctx) {
    meldungen = [];
    meldungOrt = 'tag';
    loeschFrage = null;
    zeitEdit = null;
    kalMonat = null; kalTag = null;
    const neu = async d => { await speichern(ctx.speicher, d); await zeichnen(container, ctx); };

    container.onclick = async e => {
      const el = e.target.closest(`${PLAN_ZIELE},${KAL_ZIELE},[data-bedarf],[data-zurueck],[data-regel-weg],[data-mittel-weg],[data-aktion]`);
      if (!el) return;
      if (el.dataset.aktion === 'einspielen') { container.querySelector('#hinweisDatei').click(); return; }
      const d = await laden(ctx.speicher);
      if (el.matches(KAL_ZIELE)) {
        const y = window.scrollY;
        if (kalenderAktion(d, el)) await speichern(ctx.speicher, d);
        await zeichnen(container, ctx);
        window.scrollTo(0, y);
        return;
      }
      meldungOrt = el.dataset.bedarf || el.dataset.zurueck ? 'bedarf' : 'tag';
      if (el.matches(PLAN_ZIELE)) {
        planAktion(d, el);
      } else if (el.dataset.bedarf) {
        const id = el.dataset.bedarf;
        const feld = container.querySelector(`[data-dosis-fuer="${id}"]`);
        const t = Date.now();
        meldungen = pruefen(d, id, t).map(text => ({ art: 'warn', text }));
        einnehmen(d, id, { t, dosis: el.dataset.dosis ?? (feld ? feld.value.trim() : undefined) });
        meldungen.unshift({ art: 'ok', text: `Eingetragen: ${mittelVon(d, id).name}${el.dataset.dosis ? ` ${el.dataset.dosis}` : ''} um ${uhr(t)}.` });
        const m = mittelVon(d, id);
        if (m.hinweis) meldungen.push({ art: 'info', text: `${m.name}: ${m.hinweis}` });
      } else if (el.dataset.zurueck) {
        zuruecknehmen(d, el.dataset.zurueck);
        meldungen = [];
      } else if (el.dataset.regelWeg) {
        d.regeln = d.regeln.filter(r => r.id !== el.dataset.regelWeg);
      } else if (el.dataset.mittelWeg) {
        if (!el.dataset.sicher) { loeschFrage = el.dataset.mittelWeg; await zeichnen(container, ctx); return; }
        const id = el.dataset.mittelWeg;
        d.mittel = d.mittel.filter(m => m.id !== id);
        d.regeln = d.regeln.filter(r => r.a !== id && r.b !== id);
        loeschFrage = null;      // frühere Einnahmen bleiben gespeichert, werden aber nicht mehr angezeigt
      }
      await neu(d);
    };

    container.onsubmit = async e => {
      e.preventDefault();
      const f = e.target;
      const werte = Object.fromEntries(new FormData(f));
      const d = await laden(ctx.speicher);
      if (f.matches('[data-mittel-form]')) {
        const id = f.dataset.mittelForm;
        const bestand = werte.bestand === '' ? null : Math.max(0, Math.round(+werte.bestand));
        const daten = {
          name: werte.name.trim(), art: werte.art, dosis: werte.dosis.trim(), dosen: dosenLesen(werte.dosen),
          wochenendeFlexibel: !!werte.wochenendeFlexibel, einmalTaeglich: !!werte.einmalTaeglich,
          zeiten: werte.art === 'bedarf' ? [] : zeitenLesen(werte.zeiten), hinweis: werte.hinweis.trim(),
          bestand: Number.isFinite(bestand) ? bestand : null
        };
        if (!daten.name) return;
        if (id) Object.assign(mittelVon(d, id), daten);
        else d.mittel.push({ id: neueId(), angelegt: tagSchluessel(), ...daten });
        loeschFrage = null;
      } else if (f.matches('[data-regel-form]')) {
        if (werte.a === werte.b) return;
        d.regeln.push({
          id: neueId(), typ: werte.typ, a: werte.a, b: werte.b,
          stunden: werte.typ === 'abstand' ? Math.max(1, +werte.stunden || 1) : 0, text: werte.text.trim(), quelle: 'eigen'
        });
      }
      await neu(d);
    };

    container.onchange = async e => {
      if (e.target.id !== 'hinweisDatei' || !e.target.files[0]) return;
      const d = await laden(ctx.speicher);
      meldungOrt = 'hinweise';
      try {
        const r = hinweiseEinspielen(d, JSON.parse(await e.target.files[0].text()));
        meldungen = [{ art: 'ok', text: `Eingespielt: ${r.neu} neue Mittel, ${r.aktualisiert} aktualisiert, ${r.regeln} Hinweise.` }];
        await neu(d);
      } catch (fehler) {
        meldungen = [{ art: 'warn', text: fehler.message.includes('Orbit') ? fehler.message : 'Die Datei konnte nicht gelesen werden.' }];
        await zeichnen(container, ctx);
      }
      container.querySelector('#hinweisDatei')?.closest('.card')?.scrollIntoView({ block: 'center' });
    };

    await zeichnen(container, ctx);
  },

  async today(ctx) {
    const d = await laden(ctx.speicher);
    const plan = tagesplan(d);
    const gestern = gesternHinweis(d);
    if (!plan.length && !gestern) return '';
    const offen = plan.filter(p => !p.einnahme).length;
    const html = `<section class="card" data-heute="${ID}">
      ${gestern}
      <div class="row" style="justify-content:space-between">
        <div class="row"><span class="ic alltag">${icon('pill')}</span>
          <div><b>Medikamente</b><div class="note" style="margin:0">${!plan.length ? '' : offen ? `${offen} von ${plan.length} offen` : 'Alles genommen ✓'}</div></div>
        </div>
        <a class="btn" href="#modul-${ID}" style="display:grid;place-items:center;text-decoration:none">Öffnen</a>
      </div>
      ${planListe(d, Date.now())}
      ${meldungenHtml()}
    </section>`;
    meldungen = [];          // Hinweise nach dem Abhaken nur einmal zeigen
    return html;
  },

  async todayClick(e, ctx) {
    const el = e.target.closest(`${PLAN_ZIELE},[data-gestern-ok],[data-gestern-vergessen]`);
    if (!el) return false;
    const d = await laden(ctx.speicher);
    if (el.matches('[data-gestern-ok],[data-gestern-vergessen]')) kalenderAktion(d, el);
    else planAktion(d, el);
    await speichern(ctx.speicher, d);
    return true;
  }
};
