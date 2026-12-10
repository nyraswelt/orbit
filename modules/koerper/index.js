// Modul „Körper & Fortschritt“ – siehe SPEC.md, Abschnitt 8.8 (Stand 0.13).

import { esc, icon } from '../../core/ui.js';
import {
  WAAGE, UMFAENGE, UMSTAENDE, ZIEL_WERTE, leer, neueId, zahl, wert, bmiBerechnet,
  imZeitraum, vergleich, richtungZiel, pfeil, hinweis
} from './logik.js';
import { perioden, laufendePeriode } from '../periode/logik.js';
import { profilLaden } from '../../core/profil.js';

const ID = 'koerper';
const SCHEMA = 1;

let form = null;            // { id } – Messung neu (id null) oder bearbeiten
let zielForm = null;        // 'start' (neuer Starttag) | 'ziele' (Ziele ändern) | null
let loeschFrage = false;
let zeitraumWeg = null;     // id des Zeitraums mit „Wirklich löschen?“
let ergebnis = null;        // id der gerade gespeicherten Messung
let foto = undefined;       // im Formular: undefined = unverändert, null = entfernt, Text = neues Foto

async function laden(speicher) {
  const d = await speicher.lesen(ID, null);
  const l = leer();
  const x = d ? { ...l, ...d, einstellungen: { ...l.einstellungen, ...(d.einstellungen || {}) } } : l;
  // Größe kommt seit 0.14 aus dem Profil (für den BMI).
  x.einstellungen.groesse = (await profilLaden(speicher)).groesse || x.einstellungen.groesse || null;
  return x;
}
const speichern = (speicher, d) => speicher.schreiben(ID, d, SCHEMA);

const zahlText = n => n == null ? '–' : String(Math.round(n * 10) / 10).replace('.', ',');
const vorzeichen = n => n == null ? '' : (n > 0 ? '+' : n < 0 ? '−' : '±') + zahlText(Math.abs(n));
const datumText = t => new Date(t).toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: 'numeric' });
const datumZeit = t => new Date(t).toLocaleString('de-DE', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const fuerFeld = (t, nurDatum) => { const d = new Date(t); const z = n => String(n).padStart(2, '0'); const tag = `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; return nurDatum ? tag : `${tag}T${z(d.getHours())}:${z(d.getMinutes())}`; };
const def = k => WAAGE.find(w => w.k === k) || UMFAENGE.find(u => u.k === k);
const einheit = k => (WAAGE.find(w => w.k === k) || { e: 'cm' }).e;
const aktiverZeitraum = d => d.zeitraeume.find(z => z.id === d.aktiv) || null;

async function periodeLaeuft(speicher) {
  try {
    const p = await speicher.lesen('periode', null);
    return !!(p && p.eintraege && laufendePeriode(perioden(p.eintraege)));
  } catch { return false; }
}

/** Eine Zeile mit Wert und den zwei Vergleichen. */
function vergleichZeile(d, m, k, ziel) {
  const v = vergleich(d, m, k);
  if (!v) return '';
  const aus = d.einstellungen.zahlenAus;
  const e = einheit(k);
  const zumZiel = ziel != null && richtungZiel(v.vorher, v.wert, ziel);
  const teile = [];
  if (v.istStart) teile.push('Startwert');
  if (v.seitStart != null) teile.push(`seit Start ${pfeil(v.seitStart)}${aus ? '' : ` ${vorzeichen(v.seitStart)}`}`);
  if (v.seitLetztem != null) teile.push(`seit letztem Mal ${pfeil(v.seitLetztem)}${aus ? '' : ` ${vorzeichen(v.seitLetztem)}`}`);
  return `<li class="ko-zeile">
    <span>${esc(def(k).t)}${k === 'bmi' && bmiBerechnet(m, d.einstellungen.groesse) ? ' <small class="note-i">berechnet</small>' : ''}
      <small class="ko-vergleich">${esc(teile.join(' · '))}${zumZiel ? ' · <b class="ko-ziel">✓ Richtung Ziel</b>' : ''}</small></span>
    <span class="r">${aus ? pfeil(v.seitStart ?? v.seitLetztem) || '·' : `<b>${zahlText(v.wert)}</b> ${e}`}${!aus && ziel != null ? `<small class="ko-zielwert">Ziel ${zahlText(ziel)} ${e}</small>` : ''}</span>
  </li>`;
}

function messungVergleich(d, m) {
  const z = d.zeitraeume.find(x => x.id === m.zeitraum) || { ziele: {} };
  const waage = WAAGE.filter(w => wert(m, w.k, d.einstellungen.groesse) != null);
  const umf = UMFAENGE.filter(u => wert(m, u.k) != null);
  return `${waage.length ? `<ul class="list">${waage.map(w => vergleichZeile(d, m, w.k, z.ziele?.[w.k] ?? null)).join('')}</ul>` : ''}
    ${umf.length ? `<div class="lbl">Umfänge</div><ul class="list">${umf.map(u => vergleichZeile(d, m, u.k, null)).join('')}</ul>` : ''}`;
}

function startKarte(d, zr) {
  const neu = zielForm === 'start' || !zr;
  const ziele = zr ? zr.ziele || {} : {};
  return `<section class="card" id="koStart">
    <h2>${neu ? (zr ? 'Neuer Starttag' : 'Starttag festlegen') : 'Ziele ändern'}</h2>
    ${!zr ? '<p class="note" style="margin-top:0">Ab dem Starttag vergleicht Orbit jede Messung mit dem Start und mit dem letzten Mal.</p>' : ''}
    <form data-zeitraum>
      ${neu ? `<label class="ca-feld ca-breit"><span>Starttag</span><input class="eingabe" type="date" name="start" value="${fuerFeld(Date.now(), true)}"></label>` : ''}
      <div class="lbl">Ziele (freiwillig)</div>
      <div class="ca-raster" style="margin-top:0">
        ${ZIEL_WERTE.map(k => `<label class="ca-feld"><span>${def(k).t} <small>${einheit(k)}</small></span>
          <input class="eingabe" name="${k}" inputmode="decimal" value="${ziele[k] != null ? zahlText(ziele[k]) : ''}"></label>`).join('')}
      </div>
      ${neu && zr ? `<label class="haken"><input type="checkbox" name="altWeg"> Bisherigen Zeitraum samt Messungen löschen</label>
        <p class="note" style="margin-top:0">Ohne Haken bleibt der bisherige Zeitraum unter „Frühere Zeiträume“ erhalten.</p>` : ''}
      <div class="btns" style="margin-top:12px">
        <button class="btn pri" type="submit">${neu ? 'Starttag festlegen' : 'Speichern'}</button>
        ${zr ? '<button class="btn" type="button" data-aktion="zu">Abbrechen</button>' : ''}
      </div>
    </form>
  </section>`;
}

function ueberblickKarte(d, zr) {
  const liste = imZeitraum(d, zr.id);
  const letzte = liste[liste.length - 1];
  return `<section class="card">
    <h2>Seit ${esc(datumText(zr.start))} <small>${liste.length} ${liste.length === 1 ? 'Messung' : 'Messungen'}</small></h2>
    ${letzte ? `<p class="note" style="margin-top:0">Letzte Messung: ${esc(datumZeit(letzte.t))}</p>${messungVergleich(d, letzte)}`
      : '<p class="note" style="margin:0">Noch keine Messung in diesem Zeitraum. Die erste Messung ist dein Startwert.</p>'}
    <div class="btns" style="margin-top:12px">
      <button class="btn pri" data-aktion="messung">Neue Messung</button>
      <button class="btn" data-aktion="ziele">Ziele</button>
      <button class="btn" data-aktion="neuer-start">Neuer Starttag</button>
    </div>
  </section>`;
}

function formularHtml(d, laeuftPeriode) {
  const m = form.id ? d.messungen.find(x => x.id === form.id) : null;
  const w = m || { t: Date.now(), waage: {}, umfaenge: {}, umstaende: laeuftPeriode ? ['periode'] : [] };
  const bild = foto === undefined ? w.foto : foto;
  const feld = (gruppe, k, t, e, hinweisText) => `<label class="ca-feld"><span>${esc(t)} <small>${e}</small>${hinweisText ? `<small class="ko-hinweis">${esc(hinweisText)}</small>` : ''}</span>
    <input class="eingabe" name="${gruppe}.${k}" inputmode="decimal" value="${w[gruppe]?.[k] != null ? zahlText(w[gruppe][k]) : ''}"
      ${k === 'bmi' && d.einstellungen.groesse ? 'placeholder="wird berechnet"' : ''}></label>`;
  return `<section class="card ca-form" id="koForm">
    <h2>${m ? 'Messung bearbeiten' : 'Neue Messung'}</h2>
    ${m ? messungVergleich(d, m) : ''}
    <form data-messung>
      <label class="ca-feld ca-breit"><span>Datum und Uhrzeit</span><input class="eingabe" type="datetime-local" name="t" value="${fuerFeld(w.t)}"></label>
      <div class="lbl">Waage</div>
      <div class="ca-raster" style="margin-top:0">${WAAGE.map(x => feld('waage', x.k, x.t, x.e)).join('')}</div>
      <details class="ko-umfaenge" ${m && Object.keys(m.umfaenge || {}).length ? 'open' : ''}>
        <summary>Umfänge <span class="note-i">(cm, freiwillig)</span></summary>
        <div class="ca-raster">${UMFAENGE.map(u => feld('umfaenge', u.k, u.t, 'cm', u.h)).join('')}</div>
      </details>
      <div class="lbl">Umstände <span class="note-i">(helfen, Schwankungen einzuordnen)</span></div>
      <div class="chips">${UMSTAENDE.map(u => `<button type="button" class="chip" data-umstand="${u.k}" aria-pressed="${(w.umstaende || []).includes(u.k)}">${esc(u.t)}</button>`).join('')}</div>
      <div class="lbl">Foto <span class="note-i">(freiwillig, bleibt nur auf deinem Handy)</span></div>
      ${bild ? `<img class="ko-foto" src="${bild}" alt="Fortschrittsfoto"><button class="mini" type="button" data-aktion="foto-weg">Foto entfernen</button>`
        : `<label class="btn ko-foto-knopf">Foto wählen<input type="file" accept="image/*" id="koFotoDatei" hidden></label>`}
      <div class="btns" style="margin-top:14px">
        <button class="btn pri" type="submit">Speichern</button>
        <button class="btn" type="button" data-aktion="abbrechen">Abbrechen</button>
        ${m ? `<button class="btn ${loeschFrage ? 'gefahr-btn' : ''}" type="button" data-aktion="loeschen">${loeschFrage ? 'Wirklich löschen?' : 'Löschen'}</button>` : ''}
      </div>
      <p class="note" id="koFehler" hidden>Bitte mindestens einen Wert eintragen.</p>
    </form>
  </section>`;
}

function ergebnisKarte(d) {
  const m = ergebnis && d.messungen.find(x => x.id === ergebnis);
  if (!m) return '';
  const h = hinweis(d, m);
  const liste = imZeitraum(d, m.zeitraum);
  const istLetzte = liste.length && liste[liste.length - 1].id === m.id;
  // Die neueste Messung steht ohnehin im Überblick darunter; nur bei älteren Messungen die Vergleiche hier zeigen.
  return `<section class="card">
    <h2>Gespeichert ✓ <small>${esc(datumZeit(m.t))}</small></h2>
    ${h ? `<div class="alert info">${esc(h)}</div>` : ''}
    ${istLetzte ? '' : messungVergleich(d, m)}
  </section>`;
}

function verlaufKarte(d, zr) {
  const liste = imZeitraum(d, zr.id).reverse();
  if (!liste.length) return '';
  const aus = d.einstellungen.zahlenAus;
  return `<section class="card">
    <h2>Messungen in diesem Zeitraum</h2>
    <ul class="list">${liste.map(m => {
      const v = vergleich(d, m, 'gewicht');
      const anzahl = WAAGE.concat(UMFAENGE).filter(x => wert(m, x.k, d.einstellungen.groesse) != null).length;
      return `<li><button class="pe-zeile" data-bearbeiten="${m.id}">
        <span>${esc(datumZeit(m.t))}<small class="pe-details">${anzahl} ${anzahl === 1 ? 'Wert' : 'Werte'}${m.umstaende?.length ? ` · ${m.umstaende.length} ${m.umstaende.length === 1 ? 'Umstand' : 'Umstände'}` : ''}${m.foto ? ' · Foto' : ''}</small></span>
        <span class="r">${v ? (aus ? pfeil(v.seitLetztem) || '·' : `${zahlText(v.wert)} kg${v.seitLetztem != null ? ` <small>${pfeil(v.seitLetztem)}</small>` : ''}`) : ''} <span class="pe-stift" aria-hidden="true">✎</span></span>
      </button></li>`;
    }).join('')}</ul>
  </section>`;
}

function fruehereKarte(d) {
  const alt = d.zeitraeume.filter(z => z.id !== d.aktiv).sort((a, b) => b.start - a.start);
  if (!alt.length) return '';
  return `<details class="card" data-auf="frueher">
    <summary><b>Frühere Zeiträume</b> <span class="note-i">(${alt.length})</span></summary>
    <ul class="list">${alt.map(z => {
      const n = imZeitraum(d, z.id).length;
      return `<li><span>ab ${esc(datumText(z.start))}<small class="pe-details">${n} ${n === 1 ? 'Messung' : 'Messungen'}</small></span>
        <button class="mini ${zeitraumWeg === z.id ? 'gefahr-btn' : ''}" data-zeitraum-weg="${z.id}">${zeitraumWeg === z.id ? 'Wirklich löschen?' : 'Löschen'}</button></li>`;
    }).join('')}</ul>
    <p class="note">Löschen entfernt den Zeitraum samt seiner Messungen.</p>
  </details>`;
}

function einstellungenKarte(d) {
  return `<details class="card" data-auf="einstellungen">
    <summary><b>Einstellungen</b></summary>
    <p class="note" style="margin-top:0">Die Körpergröße für den BMI steht im <a href="#mehr">Profil</a>${d.einstellungen.groesse ? ` (${d.einstellungen.groesse} cm)` : ''}.</p>
    <label class="schalter"><input type="checkbox" id="koZahlenAus" ${d.einstellungen.zahlenAus ? 'checked' : ''}><span class="schalter-bahn" aria-hidden="true"></span> Zahlen ausblenden, nur Pfeile zeigen</label>
  </details>`;
}

async function zeichnen(container, ctx) {
  const offen = [...container.querySelectorAll('details[data-auf][open]')].map(x => x.dataset.auf);
  const d = await laden(ctx.speicher);
  const zr = aktiverZeitraum(d);
  let html = '';
  if (!zr || zielForm) html += startKarte(d, zielForm === 'start' ? zr : zr && zielForm === 'ziele' ? zr : null);
  if (zr) {
    if (form) html += formularHtml(d, form.id ? false : await periodeLaeuft(ctx.speicher));
    else if (!zielForm) html += ergebnisKarte(d) + ueberblickKarte(d, zr);
    html += verlaufKarte(d, zr);
  }
  html += fruehereKarte(d) + einstellungenKarte(d);
  container.innerHTML = html;
  // Aufgeklappte Bereiche bleiben nach dem Neuzeichnen offen.
  offen.forEach(k => { const x = container.querySelector(`details[data-auf="${k}"]`); if (x) x.open = true; });
}

/** Foto verkleinern (längste Seite 900 px), damit Speicher und Sicherung nicht zu groß werden. */
function fotoVerkleinern(datei) {
  return new Promise((ok, fehler) => {
    const leser = new FileReader();
    leser.onerror = fehler;
    leser.onload = () => {
      const img = new Image();
      img.onerror = fehler;
      img.onload = () => {
        const f = Math.min(1, 900 / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * f); c.height = Math.round(img.height * f);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        ok(c.toDataURL('image/jpeg', 0.75));
      };
      img.src = leser.result;
    };
    leser.readAsDataURL(datei);
  });
}

export default {
  id: ID,
  area: 'fitness',
  title: 'Körper & Fortschritt',
  icon: 'scale',
  beschreibung: 'Messen, vergleichen mit Start und letztem Mal',
  status: 'probe',
  schemaVersion: SCHEMA,

  migrate(daten) { return daten; },

  async render(container, ctx) {
    form = null; zielForm = null; loeschFrage = false; zeitraumWeg = null; ergebnis = null; foto = undefined;
    const neu = () => zeichnen(container, ctx);
    const nachOben = sel => container.querySelector(sel)?.scrollIntoView({ block: 'start', behavior: 'smooth' });

    container.onclick = async e => {
      const el = e.target.closest('[data-aktion],[data-umstand],[data-bearbeiten],[data-zeitraum-weg]');
      if (!el) return;
      if (el.dataset.umstand) {
        el.setAttribute('aria-pressed', el.getAttribute('aria-pressed') !== 'true');
        return;
      }
      const d = await laden(ctx.speicher);
      const a = el.dataset.aktion;
      if (el.dataset.bearbeiten) { form = { id: el.dataset.bearbeiten }; foto = undefined; loeschFrage = false; ergebnis = null; await neu(); nachOben('#koForm'); return; }
      if (el.dataset.zeitraumWeg) {
        const id = el.dataset.zeitraumWeg;
        if (zeitraumWeg !== id) { zeitraumWeg = id; await neu(); return; }
        d.zeitraeume = d.zeitraeume.filter(z => z.id !== id);
        d.messungen = d.messungen.filter(m => m.zeitraum !== id);
        zeitraumWeg = null;
        await speichern(ctx.speicher, d); await neu(); return;
      }
      if (a === 'messung') { form = { id: null }; foto = undefined; loeschFrage = false; ergebnis = null; await neu(); nachOben('#koForm'); return; }
      if (a === 'ziele') { zielForm = 'ziele'; ergebnis = null; await neu(); nachOben('#koStart'); return; }
      if (a === 'neuer-start') { zielForm = 'start'; ergebnis = null; await neu(); nachOben('#koStart'); return; }
      if (a === 'zu' || a === 'abbrechen') { zielForm = null; form = null; loeschFrage = false; foto = undefined; await neu(); return; }
      if (a === 'foto-weg') {
        foto = null;
        const alt = container.querySelector('form[data-messung]');
        const werte = alt ? new FormData(alt) : null;
        const gedrueckt = alt ? [...alt.querySelectorAll('[data-umstand][aria-pressed="true"]')].map(b => b.dataset.umstand) : [];
        await neu();
        const f = container.querySelector('form[data-messung]');
        if (werte) for (const [k, v] of werte) { const i = f.querySelector(`[name="${k}"]`); if (i && i.type !== 'file') i.value = v; }
        f.querySelectorAll('[data-umstand]').forEach(b => b.setAttribute('aria-pressed', gedrueckt.includes(b.dataset.umstand)));
        return;
      }
      if (a === 'loeschen') {
        if (!loeschFrage) { loeschFrage = true; await neu(); nachOben('#koForm'); return; }
        d.messungen = d.messungen.filter(m => m.id !== form.id);
        form = null; loeschFrage = false;
        await speichern(ctx.speicher, d); await neu(); return;
      }
    };

    container.onchange = async e => {
      if (e.target.id === 'koFotoDatei' && e.target.files[0]) {
        try {
          const bild = await fotoVerkleinern(e.target.files[0]);
          const alt = container.querySelector('form[data-messung]');
          const werte = new FormData(alt);
          const gedrueckt = [...alt.querySelectorAll('[data-umstand][aria-pressed="true"]')].map(b => b.dataset.umstand);
          foto = bild;
          await neu();
          const f = container.querySelector('form[data-messung]');
          for (const [k, v] of werte) { const i = f.querySelector(`[name="${k}"]`); if (i && i.type !== 'file') i.value = v; }
          f.querySelectorAll('[data-umstand]').forEach(b => b.setAttribute('aria-pressed', gedrueckt.includes(b.dataset.umstand)));
        } catch { /* Bild ließ sich nicht lesen – Formular bleibt, wie es ist */ }
        return;
      }
      if (e.target.id === 'koZahlenAus') {
        const d = await laden(ctx.speicher);
        d.einstellungen.zahlenAus = e.target.checked;
        await speichern(ctx.speicher, d); await neu();
      }
    };

    container.onsubmit = async e => {
      e.preventDefault();
      const f = e.target;
      const w = Object.fromEntries(new FormData(f));
      const d = await laden(ctx.speicher);
      if (f.matches('[data-zeitraum]')) {
        const ziele = Object.fromEntries(ZIEL_WERTE.map(k => [k, zahl(w[k])]));
        if (zielForm === 'ziele' && aktiverZeitraum(d)) {
          aktiverZeitraum(d).ziele = ziele;
        } else {
          const altId = d.aktiv;
          const start = w.start ? new Date(w.start + 'T00:00').getTime() : Date.now();
          const z = { id: neueId(), start: Number.isFinite(start) ? start : Date.now(), ziele };
          if (w.altWeg && altId) {
            d.zeitraeume = d.zeitraeume.filter(x => x.id !== altId);
            d.messungen = d.messungen.filter(m => m.zeitraum !== altId);
          }
          d.zeitraeume.push(z);
          d.aktiv = z.id;
        }
        zielForm = null;
        await speichern(ctx.speicher, d); await neu(); window.scrollTo(0, 0);
        return;
      }
      // Messung
      const alteMessung = form.id ? d.messungen.find(m => m.id === form.id) : null;
      const waage = {};
      // Werte, die nicht mehr abgefragt werden (z. B. Hals seit 0.14), bleiben beim Bearbeiten erhalten.
      const umfaenge = alteMessung ? Object.fromEntries(Object.entries(alteMessung.umfaenge || {}).filter(([k]) => !UMFAENGE.some(u => u.k === k))) : {};
      for (const [k, v] of Object.entries(w)) {
        const [gruppe, feld] = k.split('.');
        const n = zahl(v);
        if (n == null) continue;
        if (gruppe === 'waage') waage[feld] = n;
        if (gruppe === 'umfaenge') umfaenge[feld] = n;
      }
      const umstaende = [...f.querySelectorAll('[data-umstand][aria-pressed="true"]')].map(b => b.dataset.umstand);
      const t = Number.isFinite(new Date(w.t).getTime()) ? new Date(w.t).getTime() : Date.now();
      const alt = form.id ? d.messungen.find(m => m.id === form.id) : null;
      const bild = foto === undefined ? (alt ? alt.foto : null) : foto;
      if (!Object.keys(waage).length && !Object.keys(umfaenge).length && !bild) {
        container.querySelector('#koFehler').hidden = false; return;
      }
      if (alt) Object.assign(alt, { t, waage, umfaenge, umstaende, foto: bild || null });
      else d.messungen.push({ id: neueId(), t, zeitraum: d.aktiv, waage, umfaenge, umstaende, foto: bild || null });
      ergebnis = alt ? alt.id : d.messungen[d.messungen.length - 1].id;
      form = null; foto = undefined; loeschFrage = false;
      await speichern(ctx.speicher, d); await neu(); window.scrollTo(0, 0);
    };

    await zeichnen(container, ctx);
  }
};
