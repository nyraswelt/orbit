// Orbit – Steuerung der App.
// Kümmert sich um die vier Bereiche (Tabs), das Öffnen von Modulen und den Start.
// Module selbst wissen nichts voneinander; sie stehen nur in modules/index.js.

import { MODULE, KACHELN } from './modules/index.js';
import { profilLaden, profilSpeichern, alterVon, gruss as grussText, BUNDESLAENDER } from './core/profil.js';
import { icon, esc, STATUS_TEXT, tagSchluessel } from './core/ui.js';
import * as speicher from './core/speicher.js';
import { mondphase, mondBild } from './core/mond.js';
import { VERSION, AENDERUNGEN } from './core/version.js';

const TABS = [
  ['heute', 'Heute'],
  ['alltag', 'Alltag'],
  ['fitness', 'Fitness'],
  ['mehr', 'Mehr']
];
const UNTERTITEL = {
  alltag: 'Organisieren, merken, nichts verpassen',
  fitness: 'Kraft, Cardio, Mobilität und Körper',
  mehr: 'Sicherung und Infos'
};
const SICHERUNG_ERINNERN_NACH_TAGEN = 7;

const $ = id => document.getElementById(id);

/* ---------- Navigation über die Adresse (#heute, #alltag, #modul-sprachen …) ---------- */

function aktuelleAnsicht() {
  const h = location.hash.replace('#', '');
  if (h.startsWith('modul-')) {
    const modul = MODULE.find(m => m.id === h.slice(6));
    if (modul) return { tab: modul.area, modul };
  }
  return { tab: TABS.some(t => t[0] === h) ? h : 'heute', modul: null };
}

function gehe(ziel) {
  if (location.hash === '#' + ziel) zeichnen();
  else location.hash = ziel;
}

/* ---------- Zeichnen ---------- */

let zeichenNr = 0;   // verhindert, dass eine langsamere, ältere Ansicht eine neuere überschreibt

async function zeichnen({ scrollBehalten = false } = {}) {
  const nr = ++zeichenNr;
  document.body.classList.remove('ohne-scroll');   // falls ein Modul eine eigene Ansicht offen hatte
  const y = window.scrollY;
  const { tab, modul } = aktuelleAnsicht();

  $('back').hidden = !modul;
  $('title').textContent = modul ? modul.title : TABS.find(t => t[0] === tab)[1];
  const sub = modul ? '' : (UNTERTITEL[tab] || '');
  $('sub').textContent = sub;
  $('sub').hidden = !sub;

  $('tabs').innerHTML = TABS.map(([k, t]) =>
    `<button data-tab="${k}" ${k === tab ? 'aria-current="page"' : ''}>${icon(k)}<span>${t}</span></button>`
  ).join('');

  // Neue Ansicht wird in einem frischen Element aufgebaut und erst am Ende eingesetzt.
  // So bleiben keine Ereignisse eines vorher offenen Moduls hängen.
  const view = document.createElement('main');
  view.id = 'view';
  try {
    if (modul) await modul.render(view, kontext());
    else if (tab === 'heute') await heuteZeichnen(view);
    else if (tab === 'mehr') await mehrZeichnen(view);
    else bereichZeichnen(view, tab);
  } catch (fehler) {
    console.error(fehler);
    view.innerHTML = `<div class="alert warn">Hier ist etwas schiefgegangen. Deine Daten sind davon nicht betroffen.<br><small>${esc(fehler.message)}</small></div>`;
  }
  if (nr !== zeichenNr) return;          // inzwischen wurde schon etwas Neueres angefordert
  $('view').replaceWith(view);
  window.scrollTo(0, scrollBehalten ? y : 0);
}

/** Was jedes Modul beim Zeichnen bekommt. */
function kontext() {
  return { speicher, gehe, module: MODULE };
}

/** Tipps auf Heute-Karten an das zuständige Modul weitergeben (optional: todayClick). */
async function heuteKlick(e) {
  const box = e.target.closest('[data-heute]');
  if (!box) return;
  const m = MODULE.find(x => x.id === box.dataset.heute);
  if (!m || typeof m.todayClick !== 'function') return;
  try {
    if (await m.todayClick(e, kontext())) await zeichnen({ scrollBehalten: true });
  } catch (fehler) { console.error(m.id, fehler); }
}

function bereichZeichnen(view, area) {
  const text = area === 'alltag' ? 'Alles, was den Tag organisiert.' : 'Training, Körper und Wohlbefinden.';
  // Reihenfolge aus KACHELN (null = freie Stelle); Module, die dort fehlen, kommen ans Ende.
  const geplant = KACHELN[area] || [];
  const ids = [...geplant, ...MODULE.filter(m => m.area === area && !geplant.includes(m.id)).map(m => m.id)];
  view.innerHTML = `
    <div class="area ${area}"><p>${text}</p></div>
    <div class="grid ${area}">
      ${ids.map(id => {
        const m = id && MODULE.find(x => x.id === id && x.area === area);
        if (!m) return id === null ? '<div class="tile leer" aria-hidden="true"></div>' : '';
        return `
        <button class="tile" data-kachel="${m.id}">
          <span class="ic">${icon(m.icon)}</span>
          <b>${esc(m.title)}</b>
          <span class="d">${esc(m.beschreibung || '')}</span>
          <span class="st ${m.status}">${STATUS_TEXT[m.status] || ''}</span>
        </button>`;
      }).join('')}
    </div>`;
}

async function heuteZeichnen(view) {
  const jetzt = new Date();
  const gruss = grussText(await profilLaden(speicher), jetzt);
  const datum = jetzt.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
  const mond = mondphase(jetzt);

  // Karten, die Module für „Heute“ beisteuern (noch keine, kommt mit den Modulen)
  const karten = [];
  const reihenfolge = [...MODULE].sort((a, b) => (a.heuteRang ?? 50) - (b.heuteRang ?? 50));
  for (const m of reihenfolge) {
    if (typeof m.today !== 'function') continue;
    try {
      const k = await m.today(kontext());
      if (k) karten.push(k);
    } catch (e) { console.error(m.id, e); }
  }

  view.onclick = heuteKlick;
  view.innerHTML = `
    <p class="sub">${gruss} · ${esc(datum)}</p>
    ${await sicherungsHinweis()}
    <section class="card">
      <div class="row">${mondBild(mond.anteil)}
        <div><b>${esc(mond.name)}</b><div class="note" style="margin:0">${mond.beleuchtet} % beleuchtet · Tag ${mond.tag} von 29</div></div>
      </div>
    </section>
    ${karten.join('')}
    ${karten.length ? '' : `
    <section class="card">
      <h2>Hier wird es bald voller</h2>
      <p class="note" style="margin:0">Sobald die ersten Module fertig sind, erscheinen hier dein Tages-Check, fällige Lernkarten, Medikamente, Fristen und alles, was heute wichtig ist.</p>
    </section>`}`;
}

async function sicherungsHinweis() {
  const letzte = await speicher.metaLesen('letzteSicherung');
  const export_ = await speicher.allesExportieren();
  if (!export_.module.length) return '';              // noch keine Daten, nichts zu sichern
  const tage = letzte ? (Date.now() - letzte) / 864e5 : Infinity;
  if (tage < SICHERUNG_ERINNERN_NACH_TAGEN) return '';
  return `<div class="alert info" style="margin:0 0 12px">Deine letzte Sicherung ist ${letzte ? 'über eine Woche her' : 'noch nicht gemacht'}. Deine Daten liegen nur auf diesem Handy. <a href="#mehr">Jetzt sichern</a>: „Sicherung speichern“ → „In Dateien sichern“ → iCloud Drive.</div>`;
}

async function statistikHtml() {
  try {
    const s = await fetch('core/statistik.json', { cache: 'no-cache' }).then(r => r.json());
    const zahl = n => n.toLocaleString('de-DE');
    return `<section class="card">
      <h2>So viel steckt in Orbit <small>Stand ${esc(new Date(s.stand).toLocaleDateString('de-DE'))}</small></h2>
      <ul class="list">${s.nachArt.map(a => `<li><span>${esc(a.art)}</span>
        <span class="r">${zahl(a.dateien)} ${a.dateien === 1 ? 'Datei' : 'Dateien'}${a.zeilen != null ? ` · ${zahl(a.zeilen)} Zeilen` : ''}</span></li>`).join('')}
        <li><b>Zusammen</b><span class="r"><b>${zahl(s.dateien)} Dateien · ${zahl(s.zeilen)} Zeilen · ${String(s.megabyte).replace('.', ',')} MB</b></span></li>
      </ul>
    </section>`;
  } catch { return ''; }
}

async function mehrZeichnen(view) {
  const letzte = await speicher.metaLesen('letzteSicherung');
  const letzteText = letzte ? new Date(letzte).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' }) : 'noch nie';
  const p = await profilLaden(speicher);
  const alter = alterVon(p.geburt);
  const tage = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
  view.innerHTML = `
    <details class="card profil" ${p.name ? '' : 'open'}>
      <summary><b>Profil</b> <span class="note-i">${esc(p.name || 'noch leer')}${alter != null ? ` · ${alter} Jahre` : ''}</span></summary>
      <div class="ca-raster">
        <label class="ca-feld ca-breit"><span>Name</span><input class="eingabe" data-profil="name" value="${esc(p.name)}" maxlength="30" autocomplete="given-name"></label>
        <label class="ca-feld"><span>Geburtsdatum</span><input class="eingabe" type="date" data-profil="geburt" value="${esc(p.geburt || '')}"></label>
        <label class="ca-feld"><span>Größe <small>cm</small></span><input class="eingabe" data-profil="groesse" inputmode="numeric" value="${p.groesse ?? ''}"></label>
      </div>
      <div class="lbl">Begrüßung auf „Heute“</div>
      <div class="chips">
        <button class="chip" data-profil-gruss="wechselnd" aria-pressed="${p.begruessung !== 'hey'}">Nach Tageszeit</button>
        <button class="chip" data-profil-gruss="hey" aria-pressed="${p.begruessung === 'hey'}">Immer „Hey“</button>
      </div>
      <div class="lbl">Arbeitszeit</div>
      <div class="ca-raster" style="margin-top:0">
        <label class="ca-feld"><span>Soll pro Tag <small>Std.</small></span><input class="eingabe" data-profil="arbeit.soll" inputmode="decimal" value="${String(p.arbeit.soll).replace('.', ',')}"></label>
        <label class="ca-feld"><span>Standard-Pause <small>Min.</small></span><input class="eingabe" data-profil="arbeit.pause" inputmode="numeric" value="${p.arbeit.pause}"></label>
        <label class="ca-feld"><span>Üblich: Kommen</span><input class="eingabe" type="time" data-profil="arbeit.kommen" value="${esc(p.arbeit.kommen)}"></label>
        <label class="ca-feld"><span>Üblich: Gehen</span><input class="eingabe" type="time" data-profil="arbeit.gehen" value="${esc(p.arbeit.gehen)}"></label>
        <label class="ca-feld"><span>Urlaubstage pro Jahr</span><input class="eingabe" data-profil="arbeit.urlaub" inputmode="numeric" value="${p.arbeit.urlaub}"></label>
        <label class="ca-feld"><span>Bundesland</span><select class="eingabe" data-profil="arbeit.bundesland">${BUNDESLAENDER.map(b => `<option value="${b.k}" ${b.k === p.arbeit.bundesland ? 'selected' : ''}>${b.t}</option>`).join('')}</select></label>
      </div>
      <div class="lbl">Arbeitstage</div>
      <div class="chips">${tage.map((t, i) => `<button class="chip" data-profil-tag="${i + 1}" aria-pressed="${p.arbeit.tage.includes(i + 1)}">${t}</button>`).join('')}</div>
      <p class="note">Alles bleibt nur auf diesem Handy. Körper nutzt die Größe für den BMI, Cardio das Alter für die Puls-Schätzung, die Zeiterfassung die Arbeitszeit.</p>
    </details>
    <section class="card">
      <h2>Sicherung</h2>
      <p class="note" style="margin:0">Deine Daten liegen nur auf diesem Gerät. Speichere ab und zu eine Sicherung, zum Beispiel in der Dateien-App oder in einer Mail an dich selbst.</p>
      <p class="note">Letzte Sicherung: <b>${esc(letzteText)}</b></p>
      <div class="btns">
        <button class="btn pri" data-app-aktion="sichern">Sicherung speichern</button>
        <button class="btn" data-app-aktion="wiederherstellen">Sicherung einspielen</button>
      </div>
      <input class="datei" type="file" id="sicherungDatei" accept="application/json,.json">
      <div id="sicherungMeldung" role="status"></div>
    </section>
    ${await statistikHtml()}
    <section class="card">
      <h2>Über Orbit <small>Version ${esc(VERSION)}</small></h2>
      <ul class="list">${AENDERUNGEN.map(a => `<li><span><b>${esc(a.version)}</b> · ${esc(a.text)}</span></li>`).join('')}</ul>
    </section>`;
}

function meldung(text, art) {
  const el = $('sicherungMeldung');
  if (!el) return;
  el.className = 'alert ' + art;
  el.textContent = text;
}

async function sichern() {
  const daten = await speicher.allesExportieren();
  const blob = new Blob([JSON.stringify(daten, null, 1)], { type: 'application/json' });
  const name = `orbit-sicherung-${tagSchluessel()}.json`;
  const datei = new File([blob], name, { type: 'application/json' });
  // Auf dem iPhone öffnet sich das Teilen-Menü (z. B. „In Dateien sichern“), sonst wird heruntergeladen.
  if (navigator.canShare && navigator.canShare({ files: [datei] })) {
    try {
      await navigator.share({ files: [datei], title: 'Orbit-Sicherung' });
    } catch (e) {
      if (e.name === 'AbortError') return;          // abgebrochen, nichts passiert
      throw e;
    }
  } else {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  await speicher.metaSchreiben('letzteSicherung', Date.now());
  await zeichnen();
  meldung('Sicherung gespeichert.', 'ok');
}

async function wiederherstellen(datei) {
  try {
    const daten = JSON.parse(await datei.text());
    await speicher.allesImportieren(daten);
    await speicher.migrieren(MODULE);
    await zeichnen();
    meldung('Sicherung eingespielt.', 'ok');
  } catch (e) {
    meldung(e.message.includes('Orbit') ? e.message : 'Die Datei konnte nicht gelesen werden. Ist es eine Orbit-Sicherung?', 'warn');
  }
}

/* ---------- Ereignisse ---------- */

document.addEventListener('click', e => {
  const tab = e.target.closest('.tabs [data-tab]');
  if (tab) { gehe(tab.dataset.tab); return; }
  const kachel = e.target.closest('[data-kachel]');
  if (kachel) { gehe('modul-' + kachel.dataset.kachel); return; }
  const aktion = e.target.closest('[data-app-aktion]');
  if (!aktion) return;
  if (aktion.dataset.appAktion === 'sichern') sichern().catch(err => meldung('Das Speichern hat nicht geklappt: ' + err.message, 'warn'));
  if (aktion.dataset.appAktion === 'wiederherstellen') $('sicherungDatei').click();
});

/* Profil: Knöpfe (Begrüßung, Arbeitstage) und Felder speichern sofort. */
document.addEventListener('click', async e => {
  const g = e.target.closest('[data-profil-gruss]');
  const t = e.target.closest('[data-profil-tag]');
  if (!g && !t) return;
  const p = await profilLaden(speicher);
  if (g) p.begruessung = g.dataset.profilGruss;
  if (t) {
    const tag = Number(t.dataset.profilTag);
    p.arbeit.tage = p.arbeit.tage.includes(tag) ? p.arbeit.tage.filter(x => x !== tag) : [...p.arbeit.tage, tag].sort();
  }
  await profilSpeichern(speicher, p);
  const box = e.target.closest('.chips');
  box.querySelectorAll('[aria-pressed]').forEach(b => {
    b.setAttribute('aria-pressed', g ? (b.dataset.profilGruss === 'hey') === (p.begruessung === 'hey') : p.arbeit.tage.includes(Number(b.dataset.profilTag)));
  });
});

document.addEventListener('change', async e => {
  if (e.target.id === 'sicherungDatei' && e.target.files[0]) wiederherstellen(e.target.files[0]);
  const feld = e.target.dataset && e.target.dataset.profil;
  if (!feld) return;
  const p = await profilLaden(speicher);
  const wert = e.target.value.trim();
  const zahl = x => { const n = Number(String(x).replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : null; };
  if (feld === 'name') p.name = wert.slice(0, 30);
  if (feld === 'geburt') p.geburt = wert || null;
  if (feld === 'groesse') p.groesse = zahl(wert) ? Math.round(zahl(wert)) : null;
  if (feld.startsWith('arbeit.')) {
    const k = feld.slice(7);
    if (k === 'soll') p.arbeit.soll = zahl(wert) || p.arbeit.soll;
    else if (k === 'pause' || k === 'urlaub') p.arbeit[k] = Number.isFinite(Number(wert)) && wert !== '' ? Math.max(0, Math.round(Number(wert))) : p.arbeit[k];
    else if (wert) p.arbeit[k] = wert;
  }
  await profilSpeichern(speicher, p);
  const sum = e.target.closest('details.profil')?.querySelector('summary .note-i');
  if (sum) { const a = alterVon(p.geburt); sum.textContent = `${p.name || 'noch leer'}${a != null ? ` · ${a} Jahre` : ''}`; }
});

$('back').addEventListener('click', () => {
  const { modul } = aktuelleAnsicht();
  gehe(modul ? modul.area : 'heute');
});

window.addEventListener('hashchange', () => zeichnen());

/* ---------- Start ---------- */

/** Einmalig: Die Größe stand früher bei „Körper“; seit 0.14 steht sie im Profil. */
async function groesseInsProfil() {
  const k = await speicher.lesen('koerper', null);
  const alt = k && k.einstellungen && k.einstellungen.groesse;
  if (!alt) return;
  const p = await profilLaden(speicher);
  if (!p.groesse) { p.groesse = alt; await profilSpeichern(speicher, p); }
}

async function start() {
  try {
    await speicher.migrieren(MODULE);
    await groesseInsProfil();
    speicher.dauerhaftAnfragen();
  } catch (e) {
    console.error('Speicher nicht verfügbar', e);
  }
  await zeichnen();
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(e => console.warn('Offline-Modus nicht verfügbar', e));
  }
}

start();
