// Modul „Cardio & Sport“ – siehe SPEC.md, Abschnitt 8.3 (Stand 0.13).

import { esc, icon } from '../../core/ui.js';
import { profilLaden, alterVon } from '../../core/profil.js';
import {
  FELDER, ORTE, SPORTARTEN, leer, neueId, sportart, felderVon, zahl, minSek, zeitText,
  kennzahlen, wochenStart, woche, letzteWochen, gehTrend
} from './logik.js';

const ID = 'cardio';
const SCHEMA = 1;

let form = null;          // { sport, ort, id } – offenes Formular (id gesetzt = bearbeiten)
let loeschFrage = false;
let eigeneNeu = false;    // Eingabefeld für eine eigene Sportart offen?
let gespeichert = null;   // kurze Rückmeldung

async function laden(speicher) {
  const d = await speicher.lesen(ID, null);
  const l = leer();
  const x = d ? { ...l, ...d, einstellungen: { ...l.einstellungen, ...(d.einstellungen || {}) } } : l;
  // Maximalpuls: eingetragen, sonst grob aus dem Alter im Profil (220 − Alter).
  const alter = alterVon((await profilLaden(speicher)).geburt);
  x.pulsSchaetzung = alter != null ? 220 - alter : null;
  x.maxPuls = x.einstellungen.maxPuls || x.pulsSchaetzung;
  return x;
}
const ohneBerechnet = d => { const { pulsSchaetzung, maxPuls, ...rest } = d; return rest; };
const speichern = (speicher, d) => speicher.schreiben(ID, ohneBerechnet(d), SCHEMA);

const datumZeit = t => new Date(t).toLocaleString('de-DE', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const fuerFeld = t => { const d = new Date(t); const z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}`; };
const komma = n => String(Math.round(n * 10) / 10).replace('.', ',');
const alleSport = d => [...SPORTARTEN, ...d.eigene];

/* ---------- Bausteine ---------- */

function wocheKarte(d) {
  const w = woche(d.einheiten, wochenStart(Date.now()), d.maxPuls);
  const verlauf = letzteWochen(d.einheiten, 6);
  const maxMin = Math.max(30, ...verlauf.map(v => v.minuten));
  const summeZonen = w.zonen.reduce((a, b) => a + b, 0);
  return `<section class="card">
    <h2>Diese Woche <small>ab Montag</small></h2>
    <div class="ca-zahlen">
      <div><b>${w.einheiten}</b><span>${w.einheiten === 1 ? 'Einheit' : 'Einheiten'}</span></div>
      <div><b>${w.minuten}</b><span>Minuten</span></div>
      <div><b>${w.km ? komma(w.km) : '–'}</b><span>km</span></div>
      <div><b>${w.anstrengung ? komma(w.anstrengung) : '–'}</b><span>Ø Anstrengung</span></div>
    </div>
    ${summeZonen ? `
      <div class="lbl">Herzfrequenzzonen${w.geschaetzt ? ' <span class="note-i">(teils geschätzt aus dem Ø-Puls)</span>' : ''}</div>
      <div class="ca-zonen">${w.zonen.map((m, i) => m ? `<i class="z${i + 1}" style="flex:${m}" title="Zone ${i + 1}: ${m} Min."></i>` : '').join('')}</div>
      <div class="ca-zonen-legende">${w.zonen.map((m, i) => `<span><i class="z${i + 1}"></i>Z${i + 1} ${m}′</span>`).join('')}</div>` : ''}
    <div class="lbl">Minuten der letzten Wochen</div>
    <div class="ca-wochen">${verlauf.map((v, i) => `<div class="ca-woche${i === verlauf.length - 1 ? ' jetzt' : ''}">
      <i style="height:${Math.max(4, v.minuten / maxMin * 100)}%"></i><span>${v.minuten}</span></div>`).join('')}</div>
  </section>`;
}

function sportWahl(d) {
  return `<section class="card">
    <h2>Neue Einheit</h2>
    ${gespeichert ? `<div class="alert ok">${esc(gespeichert)}</div>` : ''}
    <div class="ca-sporte">${alleSport(d).map(s => `<button class="chip" data-sport="${esc(s.k)}">${esc(s.t)}</button>`).join('')}
      <button class="chip ca-plus" data-aktion="eigene">+ Eigene</button></div>
    ${eigeneNeu ? `<div class="ca-eigene">
      <input class="eingabe" id="eigeneName" placeholder="z. B. Yoga" maxlength="30">
      <button class="btn pri" data-aktion="eigene-ok">Hinzufügen</button></div>` : ''}
  </section>`;
}

function feldHtml(k, wert, sport) {
  const f = FELDER[k];
  const wertText = wert == null ? '' : f.zeit ? zeitText(wert) : String(wert).replace('.', ',');
  const hinweis = k === 'pace500' ? ' (wie das Gerät es anzeigt)' : (sport.k === 'rudern' || sport.k === 'crosstrainer' || sport.k === 'stairmaster') ? ' (optional)' : '';
  return `<label class="ca-feld"><span>${f.t}${f.einheit ? ` <small>${f.einheit}</small>` : ''}${hinweis ? `<small>${hinweis}</small>` : ''}</span>
    <input class="eingabe" name="${k}" inputmode="${f.zeit ? 'text' : f.dezimal ? 'decimal' : 'numeric'}" value="${esc(wertText)}" placeholder="${f.zeit ? '2:05' : ''}"></label>`;
}

function formularHtml(d) {
  const e = form.id ? d.einheiten.find(x => x.id === form.id) : null;
  const sport = sportart(form.sport, d.eigene);
  const ort = form.ort || (e && e.ort) || (sport.orte ? sport.orte[0] : null);
  const w = e || { t: Date.now(), bahnlaenge: d.einstellungen.bahnlaenge, zonen: [] };
  const felder = felderVon(sport, ort);
  let anstr = '';
  for (let i = 1; i <= 10; i++) anstr += `<button type="button" class="tc-seg" data-anstr="${i}" aria-pressed="${w.anstrengung === i}">${i}</button>`;
  return `<section class="card ca-form" id="caForm">
    <h2>${esc(sport.t)} <small>${e ? 'bearbeiten' : 'neu'}</small></h2>
    <form data-einheit>
      ${sport.orte ? `<div class="chips">${sport.orte.map(o => `<button type="button" class="chip" data-ort="${o}" aria-pressed="${o === ort}">${ORTE[o]}</button>`).join('')}</div>` : ''}
      <div class="ca-raster">
        <label class="ca-feld ca-breit"><span>Datum und Uhrzeit</span><input class="eingabe" type="datetime-local" name="t" value="${fuerFeld(w.t)}"></label>
        <label class="ca-feld"><span>Dauer <small>Min.</small></span><input class="eingabe" name="dauer" inputmode="numeric" value="${w.dauer ?? ''}"></label>
        <label class="ca-feld"><span>Ø-Puls <small>bpm</small></span><input class="eingabe" name="puls" inputmode="numeric" value="${w.puls ?? ''}"></label>
        ${felder.map(k => feldHtml(k, w[k] ?? (k === 'bahnlaenge' ? d.einstellungen.bahnlaenge : null), sport)).join('')}
      </div>
      <div class="lbl">Anstrengung (1 = ganz leicht, 10 = maximal)</div>
      <input type="hidden" name="anstrengung" value="${w.anstrengung ?? ''}">
      <div class="tc-leiste">${anstr}</div>
      <p class="ca-vorschau" id="caVorschau">${esc(kennzahlen({ ...w, sport: sport.k }).join(' · '))}</p>
      <details class="ca-zonen-eingabe" ${w.zonen && w.zonen.some(z => z) ? 'open' : ''}>
        <summary>Herzfrequenzzonen von der Apple Watch <span class="note-i">(optional, Minuten)</span></summary>
        <div class="ca-zonen-felder">${[1, 2, 3, 4, 5].map(z => `<label class="ca-feld"><span>Zone ${z}</span>
          <input class="eingabe" name="z${z}" inputmode="numeric" value="${w.zonen && w.zonen[z - 1] ? w.zonen[z - 1] : ''}"></label>`).join('')}</div>
      </details>
      <label class="ca-feld ca-breit"><span>Notiz <small>(optional)</small></span><input class="eingabe" name="notiz" maxlength="200" value="${esc(w.notiz || '')}"></label>
      <div class="btns" style="margin-top:12px">
        <button class="btn pri" type="submit">Speichern</button>
        <button class="btn" type="button" data-aktion="abbrechen">Abbrechen</button>
        ${e ? `<button class="btn ${loeschFrage ? 'gefahr-btn' : ''}" type="button" data-aktion="loeschen">${loeschFrage ? 'Wirklich löschen?' : 'Löschen'}</button>` : ''}
      </div>
      <p class="note" id="caFehler" hidden>Bitte die Dauer in Minuten eintragen.</p>
    </form>
  </section>`;
}

function listeKarte(d) {
  if (!d.einheiten.length) return '';
  const liste = [...d.einheiten].sort((a, b) => b.t - a.t).slice(0, 30);
  return `<section class="card">
    <h2>Letzte Einheiten</h2>
    <ul class="list">${liste.map(e => {
      const s = sportart(e.sport, d.eigene);
      const k = kennzahlen(e);
      return `<li><button class="pe-zeile" data-bearbeiten="${e.id}">
        <span>${esc(s.t)}${e.ort && s.orte ? ` · ${ORTE[e.ort]}` : ''}<small class="pe-details">${esc(datumZeit(e.t))}${k.length ? ` · ${esc(k.join(' · '))}` : ''}</small></span>
        <span class="r">${e.dauer} Min.${e.puls ? ` · ♥ ${e.puls}` : ''} <span class="pe-stift" aria-hidden="true">✎</span></span>
      </button></li>`;
    }).join('')}</ul>
  </section>`;
}

function trendKarte(d) {
  const trend = gehTrend(d.einheiten);
  if (trend.length < 2) return '';
  return `<section class="card">
    <h2>Fitness-Trend Spazieren</h2>
    <ul class="list">${trend.map(x => `<li><span>${esc(new Date(x.t).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' }))} · ${ORTE[x.ort]}</span>
      <span class="r">${zeitText(x.pace)} min/km · ♥ ${x.puls}</span></li>`).join('')}</ul>
    <p class="note">Sinkt dein Puls bei ähnlichem Tempo, wird deine Ausdauer besser.</p>
  </section>`;
}

function einstellungenKarte(d) {
  return `<details class="card" data-auf="einstellungen">
    <summary><b>Einstellungen</b></summary>
    <label class="ca-feld ca-breit"><span>Maximalpuls <small>bpm, für die Zonen-Schätzung</small></span>
      <input class="eingabe" id="caMaxPuls" inputmode="numeric" value="${d.einstellungen.maxPuls ?? ''}" placeholder="${d.pulsSchaetzung ? `geschätzt ${d.pulsSchaetzung}` : ''}"></label>
    <p class="note">${d.einstellungen.maxPuls ? '' : d.pulsSchaetzung ? `Solange hier nichts steht, nimmt Orbit grob 220 minus dein Alter (${d.pulsSchaetzung}). ` : 'Mit deinem Geburtsdatum im Profil kann Orbit den Maximalpuls grob schätzen. '}Genauer: Die Apple Watch zeigt in den Herzfrequenzzonen deine Zonengrenzen; die Obergrenze von Zone 5 ist ungefähr dein Maximalpuls.</p>
    ${d.eigene.length ? `<div class="lbl">Eigene Sportarten</div><ul class="list">${d.eigene.map(s => `<li><span>${esc(s.t)}</span>
      <button class="mini" data-eigene-weg="${esc(s.k)}">Entfernen</button></li>`).join('')}</ul>
      <p class="note">Entfernen blendet die Sportart nur aus der Auswahl aus; gespeicherte Einheiten bleiben.</p>` : ''}
  </details>`;
}

async function zeichnen(container, ctx) {
  const offen = [...container.querySelectorAll('details[data-auf][open]')].map(x => x.dataset.auf);
  const d = await laden(ctx.speicher);
  container.innerHTML = wocheKarte(d) + (form ? formularHtml(d) : sportWahl(d)) + trendKarte(d) + listeKarte(d) + einstellungenKarte(d);
  offen.forEach(k => { const x = container.querySelector(`details[data-auf="${k}"]`); if (x) x.open = true; });
}

/** Formularwerte → Einheit. Gibt null zurück, wenn die Dauer fehlt. */
function ausFormular(f, d) {
  const w = Object.fromEntries(new FormData(f));
  const sport = sportart(form.sport, d.eigene);
  const ort = sport.orte ? (form.ort || sport.orte[0]) : null;
  const dauer = zahl(w.dauer);
  if (!dauer) return null;
  const e = {
    sport: sport.k, ort, t: Number.isFinite(new Date(w.t).getTime()) ? new Date(w.t).getTime() : Date.now(),
    dauer: Math.round(dauer), puls: zahl(w.puls) ? Math.round(zahl(w.puls)) : null,
    anstrengung: zahl(w.anstrengung), notiz: (w.notiz || '').trim(),
    zonen: [1, 2, 3, 4, 5].map(z => zahl(w['z' + z]))
  };
  if (!e.zonen.some(z => z)) e.zonen = [];
  for (const k of felderVon(sport, ort)) e[k] = FELDER[k].zeit ? minSek(w[k]) : zahl(w[k]);
  return e;
}

export default {
  id: ID,
  area: 'fitness',
  title: 'Cardio & Sport',
  icon: 'heart',
  beschreibung: 'Spazieren, Geräte, Schwimmen, eigene Sportarten',
  status: 'probe',
  schemaVersion: SCHEMA,
  heuteRang: 45,

  migrate(daten) { return daten; },

  async render(container, ctx) {
    form = null; loeschFrage = false; eigeneNeu = false; gespeichert = null;
    const neu = async () => { await zeichnen(container, ctx); };
    const zumFormular = () => container.querySelector('#caForm')?.scrollIntoView({ block: 'start', behavior: 'smooth' });

    container.onclick = async e => {
      const el = e.target.closest('[data-sport],[data-aktion],[data-ort],[data-anstr],[data-bearbeiten],[data-eigene-weg]');
      if (!el) return;
      if (el.dataset.anstr) {
        const f = el.closest('form');
        const feld = f.querySelector('[name="anstrengung"]');
        feld.value = feld.value === el.dataset.anstr ? '' : el.dataset.anstr;
        f.querySelectorAll('[data-anstr]').forEach(b => b.setAttribute('aria-pressed', b.dataset.anstr === feld.value));
        return;
      }
      if (el.dataset.ort) {
        // Ort wechseln, ohne schon getippte Werte zu verlieren: Werte merken, neu zeichnen, wieder einsetzen.
        const alt = Object.fromEntries(new FormData(container.querySelector('form[data-einheit]')));
        form.ort = el.dataset.ort;
        await neu();
        const f = container.querySelector('form[data-einheit]');
        for (const [k, v] of Object.entries(alt)) { const i = f.querySelector(`[name="${k}"]`); if (i && v !== '') i.value = v; }
        f.querySelectorAll('[data-anstr]').forEach(b => b.setAttribute('aria-pressed', b.dataset.anstr === alt.anstrengung));
        return;
      }
      const d = await laden(ctx.speicher);
      if (el.dataset.sport) {
        form = { sport: el.dataset.sport, ort: null, id: null }; loeschFrage = false; gespeichert = null;
        await neu(); zumFormular(); return;
      }
      if (el.dataset.bearbeiten) {
        const x = d.einheiten.find(y => y.id === el.dataset.bearbeiten);
        if (!x) return;
        form = { sport: x.sport, ort: x.ort, id: x.id }; loeschFrage = false; gespeichert = null;
        await neu(); zumFormular(); return;
      }
      if (el.dataset.eigeneWeg) {
        d.eigene = d.eigene.filter(s => s.k !== el.dataset.eigeneWeg);
        await speichern(ctx.speicher, d); await neu(); return;
      }
      const a = el.dataset.aktion;
      if (a === 'abbrechen') { form = null; loeschFrage = false; await neu(); return; }
      if (a === 'eigene') { eigeneNeu = !eigeneNeu; await neu(); container.querySelector('#eigeneName')?.focus(); return; }
      if (a === 'eigene-ok') {
        const name = container.querySelector('#eigeneName').value.trim();
        if (!name) return;
        d.eigene.push({ k: 'eigen-' + neueId(), t: name, felder: [] });
        eigeneNeu = false;
        await speichern(ctx.speicher, d); await neu(); return;
      }
      if (a === 'loeschen') {
        if (!loeschFrage) { loeschFrage = true; await neu(); zumFormular(); return; }
        d.einheiten = d.einheiten.filter(x => x.id !== form.id);
        form = null; loeschFrage = false; gespeichert = 'Einheit gelöscht.';
        await speichern(ctx.speicher, d); await neu(); return;
      }
    };

    container.oninput = async e => {
      const f = e.target.closest('form[data-einheit]');
      if (!f || !form) return;
      const d = await laden(ctx.speicher);
      const x = ausFormular(f, d) || { sport: form.sport };
      const v = container.querySelector('#caVorschau');
      if (v) v.textContent = kennzahlen(x).join(' · ');
      container.querySelector('#caFehler').hidden = true;
    };

    container.onsubmit = async e => {
      e.preventDefault();
      const d = await laden(ctx.speicher);
      const x = ausFormular(e.target, d);
      if (!x) { container.querySelector('#caFehler').hidden = false; return; }
      if (form.id) Object.assign(d.einheiten.find(y => y.id === form.id), x);
      else d.einheiten.push({ id: neueId(), ...x });
      if (x.sport === 'schwimmen' && x.bahnlaenge) d.einstellungen.bahnlaenge = x.bahnlaenge;
      gespeichert = `${sportart(x.sport, d.eigene).t} gespeichert.`;
      form = null; loeschFrage = false;
      await speichern(ctx.speicher, d);
      await neu();
      window.scrollTo(0, 0);
    };

    container.onchange = async e => {
      if (e.target.id !== 'caMaxPuls') return;
      const d = await laden(ctx.speicher);
      d.einstellungen.maxPuls = zahl(e.target.value) ? Math.round(zahl(e.target.value)) : null;
      await speichern(ctx.speicher, d);
      await neu();
    };

    await zeichnen(container, ctx);
  },

  async today(ctx) {
    const d = await laden(ctx.speicher);
    const w = woche(d.einheiten, wochenStart(Date.now()), d.maxPuls);
    if (!w.einheiten) return '';
    return `<section class="card">
      <div class="row" style="justify-content:space-between">
        <div class="row"><span class="ic fitness">${icon('heart')}</span>
          <div><b>Bewegung diese Woche</b><div class="note" style="margin:0">${w.einheiten} ${w.einheiten === 1 ? 'Einheit' : 'Einheiten'} · ${w.minuten} Min.${w.km ? ` · ${komma(w.km)} km` : ''}</div></div>
        </div>
        <a class="btn" href="#modul-${ID}" style="display:grid;place-items:center;text-decoration:none">Öffnen</a>
      </div>
    </section>`;
  }
};
