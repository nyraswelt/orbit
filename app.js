// Orbit – Steuerung der App.
// Kümmert sich um die vier Bereiche (Tabs), das Öffnen von Modulen und den Start.
// Module selbst wissen nichts voneinander; sie stehen nur in modules/index.js.

import { MODULE } from './modules/index.js';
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
const SICHERUNG_ERINNERN_NACH_TAGEN = 14;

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
  view.innerHTML = `
    <div class="area ${area}"><p>${text}</p></div>
    <div class="grid ${area}">
      ${MODULE.filter(m => m.area === area).map(m => `
        <button class="tile" data-kachel="${m.id}">
          <span class="ic">${icon(m.icon)}</span>
          <b>${esc(m.title)}</b>
          <span class="d">${esc(m.beschreibung || '')}</span>
          <span class="st ${m.status}">${STATUS_TEXT[m.status] || ''}</span>
        </button>`).join('')}
    </div>`;
}

async function heuteZeichnen(view) {
  const jetzt = new Date();
  const h = jetzt.getHours();
  const gruss = h < 11 ? 'Guten Morgen' : h < 18 ? 'Hallo' : 'Guten Abend';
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
  return `<div class="alert info" style="margin:0 0 12px">Deine letzte Sicherung ist ${letzte ? 'über zwei Wochen her' : 'noch nicht gemacht'}. <a href="#mehr">Jetzt sichern</a></div>`;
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
  view.innerHTML = `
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
    <section class="card">
      <h2>Über Orbit <small>Version ${esc(VERSION)}</small></h2>
      <ul class="list">${AENDERUNGEN.map(a => `<li><span><b>${esc(a.version)}</b> · ${esc(a.text)}</span></li>`).join('')}</ul>
    </section>
    ${await statistikHtml()}`;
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

document.addEventListener('change', e => {
  if (e.target.id === 'sicherungDatei' && e.target.files[0]) wiederherstellen(e.target.files[0]);
});

$('back').addEventListener('click', () => {
  const { modul } = aktuelleAnsicht();
  gehe(modul ? modul.area : 'heute');
});

window.addEventListener('hashchange', () => zeichnen());

/* ---------- Start ---------- */

async function start() {
  try {
    await speicher.migrieren(MODULE);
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
