// Modul „Zeiterfassung“ – siehe SPEC.md, Abschnitt 7.2.
// Keine Stempeluhr: Tage werden nachträglich oder mit „Wie immer“ eingetragen.
// Das Überstundenkonto ändert sich nur beim Monatsabschluss.

import { esc, icon, tagSchluessel } from '../../core/ui.js';
import { profilLaden } from '../../core/profil.js';
import {
  ARTEN, artText, leer, datum, plusTage, monatSchluessel, tageImMonat, tageVonMonat,
  minuten, hm, hmPlus, stundenLesen, feiertagVon, sollTag, istTag, monatSummen, monatBisHeute,
  wocheVon, konto, naechsterAbschluss, abschlussMoeglich, abschliessen, urlaub,
  startdateiPruefen, startdateiEinspielen
} from './logik.js';

const ID = 'zeit';
const SCHEMA = 1;
const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const WT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

let ansicht = null;        // { j, m } – angezeigter Monat
let offenTag = null;       // Tag im Editor
let entwurf = null;        // { art, kommen, gehen, pause } für den offenen Tag
let mehrfach = false;      // „Mehrere Tage markieren“ an?
let auswahl = new Set();   // markierte Tage
let rueckFrage = false;    // „Letzten Abschluss rückgängig machen?“ offen
let meldung = null;        // { art: 'ok'|'warn', text }
let naechsterTag = null;   // von „Heute → Anpassen“: diesen Tag beim Öffnen anzeigen

const monatName = monat => { const [j, m] = monat.split('-').map(Number); return `${MONATE[m - 1]} ${j}`; };
const tagLang = tag => datum(tag).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
const tagKurz = tag => datum(tag).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });

async function laden(speicher) {
  const d = await speicher.lesen(ID, null);
  const l = leer();
  return d ? { ...l, ...d, tage: { ...(d.tage || {}) }, abschluesse: [...(d.abschluesse || [])] } : l;
}
const speichern = (speicher, d) => speicher.schreiben(ID, d, SCHEMA);
const arbeitVon = async speicher => (await profilLaden(speicher)).arbeit;

function wieImmer(arbeit) {
  return { art: 'arbeit', kommen: arbeit.kommen || '07:00', gehen: arbeit.gehen || '16:05', pause: arbeit.pause ?? 30 };
}

/* ---------- Karten ---------- */

function ueberblickKarte(d, arbeit) {
  const heute = tagSchluessel();
  const m = monatBisHeute(d, arbeit, heute);
  const u = urlaub(d, arbeit, Number(heute.slice(0, 4)));
  const letzter = d.abschluesse[d.abschluesse.length - 1];
  const stand = letzter ? `nach ${MONATE[Number(letzter.monat.slice(5)) - 1]}` : d.start?.stichtag ? `Stand ${tagKurz(d.start.stichtag).slice(0, 6)}` : 'noch kein Startwert';
  return `<section class="card">
    <h2>Überblick</h2>
    <div class="ca-zahlen zt-zahlen">
      <div><b>${hm(konto(d))}</b><span>Überstunden<br><small>${stand}</small></span></div>
      <div><b class="${m.saldo < 0 ? 'zt-minus' : ''}">${hmPlus(m.saldo)}</b><span>${MONATE[Number(heute.slice(5, 7)) - 1]}<br><small>bis heute</small></span></div>
      <div><b>${u.rest}</b><span>Urlaubstage<br><small>übrig ${heute.slice(0, 4)}</small></span></div>
    </div>
    ${!d.start ? `<div class="alert info" style="margin-top:12px">Noch keine Startwerte. Spiel unten unter „Startwerte“ deine Startdatei ein oder trag Konto und Resturlaub selbst ein.</div>` : ''}
    ${m.fehlt ? `<p class="note" style="margin-bottom:0">${m.fehlt} ${m.fehlt === 1 ? 'Arbeitstag' : 'Arbeitstage'} in diesem Monat ${m.fehlt === 1 ? 'hat' : 'haben'} noch keinen Eintrag.</p>` : ''}
  </section>`;
}

function wocheKarte(d, arbeit) {
  const heute = tagSchluessel();
  const tage = wocheVon(heute).filter(t => sollTag(t, arbeit) || d.tage[t]);
  if (!tage.length) return '';
  const werte = tage.map(t => ({ t, soll: sollTag(t, arbeit), ist: istTag(d.tage[t], t, arbeit), e: d.tage[t] }));
  const max = Math.max(...werte.map(w => Math.max(w.soll, w.ist)), 60);
  const summe = werte.reduce((a, w) => a + w.ist, 0);
  const sollBis = werte.filter(w => w.t < heute || w.e).reduce((a, w) => a + w.soll, 0);
  return `<section class="card">
    <h2>Diese Woche <small>${hm(summe)} Std.${sollBis ? ` · ${hmPlus(summe - sollBis)}` : ''}</small></h2>
    <div class="zt-woche">${werte.map(w => {
      const wt = WT[(datum(w.t).getDay() + 6) % 7];
      const art = w.e ? w.e.art : '';
      return `<div class="zt-wtag${w.t === heute ? ' heute' : ''}">
        <span class="zt-wert">${w.e ? (art === 'arbeit' ? hm(w.ist) : ARTEN.find(a => a.k === art).kurz) : ''}</span>
        <div class="zt-saeule">${w.soll ? `<s style="bottom:${w.soll / max * 100}%"></s>` : ''}<i class="z-${art || 'leer'}" style="height:${Math.max(w.e ? 4 : 0, w.ist / max * 100)}%"></i></div>
        <span>${wt}</span>
      </div>`;
    }).join('')}</div>
    <p class="note" style="margin-bottom:0">Der Strich zeigt das Soll (${hm(Math.round((arbeit.soll ?? 8) * 60))} Std.).</p>
  </section>`;
}

function zelle(d, arbeit, tag, heute) {
  const e = d.tage[tag];
  const soll = sollTag(tag, arbeit);
  const ft = feiertagVon(tag, arbeit.bundesland);
  const wt = datum(tag).getDay();
  const we = wt === 0 || wt === 6;
  const fehlt = soll && !e && tag < heute;
  const klassen = ['zt-zelle', e ? 'z-' + e.art : '', ft ? 'z-feiertag' : '', we && !e ? 'z-we' : '', fehlt ? 'z-fehlt' : '',
    tag === heute ? 'heute' : '', tag === offenTag ? 'offen' : '', auswahl.has(tag) ? 'gewaehlt' : ''].filter(Boolean).join(' ');
  let unten = '';
  if (e) unten = e.art === 'arbeit' ? hm(istTag(e, tag, arbeit)) : ARTEN.find(a => a.k === e.art).kurz;
  else if (ft) unten = 'FT';
  else if (fehlt) unten = '·';
  const gesperrt = mehrfach && !soll;
  const label = `${tagLang(tag)}${ft ? `, ${ft}` : ''}${e ? `: ${artText(e.art)}${e.art === 'arbeit' ? ' ' + hm(istTag(e, tag, arbeit)) : ''}` : fehlt ? ': noch kein Eintrag' : ''}`;
  return `<button class="${klassen}" data-zt-tag="${tag}" ${gesperrt ? 'disabled' : ''} aria-label="${esc(label)}"${mehrfach ? ` aria-pressed="${auswahl.has(tag)}"` : ''}>
    <span>${Number(tag.slice(8))}</span><small>${unten}</small></button>`;
}

function editorHtml(d, arbeit) {
  if (!offenTag || mehrfach) return '';
  const tag = offenTag;
  const e = entwurf;
  const ft = feiertagVon(tag, arbeit.bundesland);
  const soll = sollTag(tag, arbeit);
  const ist = istTag(e, tag, arbeit);
  return `<div class="zt-editor" id="ztEditor">
    <div class="zt-editor-kopf"><b>${esc(tagLang(tag))}</b>
      <button class="tb-rund" data-zt="schliessen" aria-label="Schließen">✕</button></div>
    ${ft ? `<p class="note" style="margin:0 0 8px">${esc(ft)} – kein Soll.</p>` : !soll ? '<p class="note" style="margin:0 0 8px">Kein Arbeitstag – alles zählt als Plus.</p>' : ''}
    <div class="chips">${ARTEN.map(a => `<button class="chip" data-zt-art="${a.k}" aria-pressed="${e.art === a.k}">${a.t}</button>`).join('')}</div>
    ${e.art === 'arbeit' ? `<div class="ca-raster" style="margin-top:12px">
      <label class="ca-feld"><span>Kommen</span><input class="eingabe" type="time" data-zt-feld="kommen" value="${esc(e.kommen || '')}"></label>
      <label class="ca-feld"><span>Gehen</span><input class="eingabe" type="time" data-zt-feld="gehen" value="${esc(e.gehen || '')}"></label>
      <label class="ca-feld"><span>Pause <small>Min.</small></span><input class="eingabe" inputmode="numeric" data-zt-feld="pause" value="${e.pause ?? ''}"></label>
      <div class="ca-feld zt-vorschau" id="ztVorschau">${vorschau(ist, soll)}</div>
    </div>` : `<p class="note">${{
      urlaub: soll ? `Zählt mit ${hm(soll)} Std. und kostet einen Urlaubstag.` : 'An diesem Tag gibt es kein Soll – das kostet keinen Urlaubstag.',
      krank: `Zählt mit ${hm(soll)} Std.`,
      frei: `Zählt mit ${hm(soll)} Std., kostet keinen Urlaubstag.`,
      abbau: soll ? `Soll ${hm(soll)} Std., Ist 0 – das Konto sinkt beim Monatsabschluss um ${hm(soll)}.` : 'An diesem Tag gibt es kein Soll.'
    }[e.art]}</p>`}
    <div class="btns" style="margin-top:12px">
      ${e.art === 'arbeit' ? '<button class="btn" data-zt="wie-immer">Wie immer</button>' : ''}
      ${d.tage[tag] ? '<button class="btn" data-zt="entfernen">Eintrag löschen</button>' : ''}
      <button class="btn pri" data-zt="speichern">Speichern</button>
    </div>
  </div>`;
}

const vorschau = (ist, soll) => `<span>Ist</span><b>${hm(ist)} <small class="${ist - soll < 0 ? 'zt-minus' : 'zt-plus'}">${hmPlus(ist - soll)}</small></b>`;

function mehrfachLeiste() {
  if (!mehrfach) return '';
  return `<div class="zt-mehrfach">
    <p class="note" style="margin:0 0 8px">${auswahl.size ? `${auswahl.size} ${auswahl.size === 1 ? 'Tag' : 'Tage'} markiert. Eintragen als:` : 'Tippe die Tage an. Wochenenden und Feiertage werden übersprungen.'}</p>
    ${auswahl.size ? `<div class="chips">${ARTEN.map(a => `<button class="chip" data-zt-alle="${a.k}">${a.k === 'arbeit' ? 'Arbeit (wie immer)' : a.t}</button>`).join('')}
      <button class="chip" data-zt-alle="weg">Einträge löschen</button></div>` : ''}
  </div>`;
}

function abschlussHtml(d, arbeit, monat) {
  const heute = tagSchluessel();
  if (!abschlussMoeglich(d, monat, heute)) {
    const n = naechsterAbschluss(d);
    if (n === monat && monat === heute.slice(0, 7)) return `<p class="note" style="margin-bottom:0">Monatsabschluss ab dem ${tageImMonat(...monatTeile(monat))}. ${MONATE[Number(monat.slice(5)) - 1]}.</p>`;
    return '';
  }
  const [j, m0] = monatTeile(monat);
  const s = monatSummen(d, arbeit, j, m0);
  const vorher = konto(d);
  return `<div class="zt-abschluss" id="ztAbschluss">
    <div class="lbl">Monatsabschluss ${monatName(monat)}</div>
    ${s.fehlt ? `<div class="alert warn">${s.fehlt} ${s.fehlt === 1 ? 'Arbeitstag hat' : 'Arbeitstage haben'} noch keinen Eintrag.</div>` : ''}
    <ul class="list">
      <li><span>Konto vorher</span><span class="r">${hm(vorher)}</span></li>
      <li><span>Ist ${MONATE[m0]}</span><span class="r">${hm(s.ist)}</span></li>
      <li><span>Soll ${MONATE[m0]}</span><span class="r">${hm(s.soll)}</span></li>
    </ul>
    <label class="ca-feld ca-breit" style="margin-top:10px"><span>Ausgezahlte Stunden <small>z. B. 170 oder 170:00</small></span>
      <input class="eingabe" id="ztAusgezahlt" inputmode="decimal" value="${hm(s.soll)}" data-vorher="${vorher}" data-ist="${s.ist}"></label>
    <p class="note" id="ztNeu">Neues Konto: ${hm(vorher)} + ${hm(s.ist)} − ${hm(s.soll)} = <b>${hm(vorher + s.ist - s.soll)}</b></p>
    <button class="btn pri" data-zt="abschliessen" data-monat="${monat}">Monat abschließen</button>
  </div>`;
}
const monatTeile = monat => { const [j, m] = monat.split('-').map(Number); return [j, m - 1]; };

function monatKarte(d, arbeit) {
  const heute = tagSchluessel();
  const { j, m } = ansicht;
  const monat = monatSchluessel(j, m);
  const laufend = monat === heute.slice(0, 7);
  const zukunft = monat > heute.slice(0, 7);
  const s = laufend ? monatBisHeute(d, arbeit, heute) : monatSummen(d, arbeit, j, m);
  const sGanz = monatSummen(d, arbeit, j, m);
  const abgeschlossen = d.abschluesse.find(a => a.monat === monat);
  const versatz = (new Date(j, m, 1).getDay() + 6) % 7;
  const zellen = Array.from({ length: versatz }, () => '<span></span>')
    .concat(tageVonMonat(j, m).map(t => zelle(d, arbeit, t, heute)));
  return `<section class="card zt-monat" id="ztMonat">
    <div class="mk-kopf">
      <button class="mini" data-zt-monat="-1" aria-label="Voriger Monat">‹</button>
      <b>${MONATE[m]} ${j}</b>
      <button class="mini" data-zt-monat="1" aria-label="Nächster Monat">›</button>
    </div>
    <div class="ca-zahlen zt-zahlen klein">
      <div><b>${hm(laufend ? s.soll : sGanz.soll)}</b><span>Soll${laufend ? ' bis heute' : ''}</span></div>
      <div><b>${zukunft ? '–' : hm(s.ist)}</b><span>Ist</span></div>
      <div><b class="${s.saldo < 0 && !zukunft ? 'zt-minus' : ''}">${zukunft ? '–' : hmPlus(s.saldo)}</b><span>Saldo</span></div>
    </div>
    ${abgeschlossen ? `<p class="note">Abgeschlossen: ${hm(abgeschlossen.ausgezahlt)} ausgezahlt, Konto danach ${hm(abgeschlossen.nachher)}.</p>` : ''}
    <div class="mk-woche">${WT.map(w => `<span>${w}</span>`).join('')}</div>
    <div class="zt-raster">${zellen.join('')}</div>
    <div class="zt-legende">
      <span><i class="z-arbeit"></i>Arbeit</span><span><i class="z-urlaub"></i>Urlaub</span><span><i class="z-krank"></i>Krank</span>
      <span><i class="z-frei"></i>Bezahlt frei</span><span><i class="z-abbau"></i>Ü-Abbau</span><span><i class="z-feiertag"></i>Feiertag</span>
    </div>
    <div class="btns" style="margin-top:10px">
      <button class="btn" data-zt="mehrfach" aria-pressed="${mehrfach}">${mehrfach ? 'Fertig mit Markieren' : 'Mehrere Tage markieren'}</button>
    </div>
    ${mehrfachLeiste()}
    ${editorHtml(d, arbeit)}
    ${meldung ? `<div class="alert ${meldung.art}" style="margin-top:10px">${esc(meldung.text)}</div>` : ''}
    ${abschlussHtml(d, arbeit, monat)}
  </section>`;
}

function abschluesseKarte(d) {
  if (!d.abschluesse.length) return '';
  const liste = [...d.abschluesse].reverse();
  return `<details class="card" data-auf="abschluesse">
    <summary><b>Monatsabschlüsse</b> <span class="note-i">(${liste.length})</span></summary>
    <ul class="list">${liste.map((a, i) => `<li class="zt-ab">
      <span><b>${monatName(a.monat)}</b><small class="pe-details">${hm(a.vorher)} + ${hm(a.ist)} − ${hm(a.ausgezahlt)} = ${hm(a.nachher)}</small></span>
      ${i === 0 ? (rueckFrage
        ? `<span class="zt-ab-knoepfe"><button class="mini" data-zt="rueck-nein">Nein</button><button class="mini gefahr-btn" data-zt="rueck-ja">Rückgängig</button></span>`
        : `<button class="mini" data-zt="rueck">Rückgängig …</button>`) : ''}
    </li>`).join('')}</ul>
  </details>`;
}

function startKarte(d) {
  const s = d.start || {};
  return `<details class="card" data-auf="start">
    <summary><b>Startwerte</b> <span class="note-i">${d.start ? `Konto ${hm(s.konto)} zum ${s.stichtag ? tagKurz(s.stichtag) : '–'}` : 'noch leer'}</span></summary>
    <p class="note">Mit der Startdatei kommen Konto, Resturlaub und die ersten Tage auf einmal ins Handy. Die Datei bleibt nur hier auf dem Gerät.</p>
    <button class="btn" data-zt="einspielen">${icon('doc')} Startdatei einspielen</button>
    <input type="file" id="ztDatei" accept="application/json,.json" hidden>
    <div class="ca-raster" style="margin-top:14px">
      <label class="ca-feld"><span>Überstunden <small>z. B. 12:30</small></span><input class="eingabe" id="ztStartKonto" value="${d.start ? hm(s.konto) : ''}"></label>
      <label class="ca-feld"><span>Stand vom</span><input class="eingabe" type="date" id="ztStartTag" value="${esc(s.stichtag || '')}"></label>
      <label class="ca-feld"><span>Resturlaub <small>Tage</small></span><input class="eingabe" inputmode="numeric" id="ztStartUrlaub" value="${s.urlaubRest?.tage ?? ''}"></label>
      <label class="ca-feld"><span>für das Jahr</span><input class="eingabe" inputmode="numeric" id="ztStartJahr" value="${s.urlaubRest?.jahr ?? new Date().getFullYear()}"></label>
    </div>
    <button class="btn pri" data-zt="start-speichern" style="margin-top:10px">Startwerte speichern</button>
    <p class="note">Sollzeit, Arbeitstage, Pause, übliche Zeiten und Urlaubsanspruch stellst du im <a href="#mehr">Profil</a> ein. Ob Resturlaub ins neue Jahr übertragen wird, ist noch offen – bis dahin beginnt jedes Jahr mit dem vollen Anspruch.</p>
  </details>`;
}

async function zeichnen(container, ctx) {
  const d = await laden(ctx.speicher);
  const arbeit = await arbeitVon(ctx.speicher);
  const auf = [...container.querySelectorAll('details[data-auf]')].filter(x => x.open).map(x => x.dataset.auf);
  container.innerHTML = ueberblickKarte(d, arbeit) + wocheKarte(d, arbeit) + monatKarte(d, arbeit) + abschluesseKarte(d) + startKarte(d);
  auf.forEach(k => { const x = container.querySelector(`details[data-auf="${k}"]`); if (x) x.open = true; });
}

function tagOeffnen(d, arbeit, tag) {
  offenTag = tag;
  const e = d.tage[tag];
  entwurf = e ? { pause: arbeit.pause ?? 30, ...e } : sollTag(tag, arbeit) ? wieImmer(arbeit) : { art: 'arbeit', kommen: '', gehen: '', pause: arbeit.pause ?? 30 };
}

function entwurfSpeichern(d, tag) {
  const e = entwurf;
  if (e.art === 'arbeit') {
    const k = minuten(e.kommen), g = minuten(e.gehen);
    if (k == null || g == null) return 'Bitte Kommen und Gehen eintragen.';
    if (g <= k) return '„Gehen“ muss nach „Kommen“ liegen.';
    d.tage[tag] = { art: 'arbeit', kommen: e.kommen, gehen: e.gehen, pause: Math.max(0, Math.round(Number(String(e.pause).replace(',', '.')) || 0)) };
  } else d.tage[tag] = { art: e.art };
  return null;
}

export default {
  id: ID,
  area: 'alltag',
  title: 'Zeiterfassung',
  icon: 'clock',
  beschreibung: 'Arbeitszeit, Überstunden, Urlaub',
  status: 'probe',
  schemaVersion: SCHEMA,
  heuteRang: 30,
  migrate(daten) { return daten; },

  async render(container, ctx) {
    const n = new Date();
    ansicht = { j: n.getFullYear(), m: n.getMonth() };
    offenTag = null; entwurf = null; mehrfach = false; auswahl = new Set(); rueckFrage = false; meldung = null;
    if (naechsterTag) {
      const d = await laden(ctx.speicher);
      tagOeffnen(d, await arbeitVon(ctx.speicher), naechsterTag);
      naechsterTag = null;
    }
    const neu = async () => { const y = window.scrollY; await zeichnen(container, ctx); window.scrollTo(0, y); };

    container.onclick = async e => {
      const el = e.target.closest('[data-zt],[data-zt-tag],[data-zt-art],[data-zt-monat],[data-zt-alle]');
      if (!el) return;
      const d = await laden(ctx.speicher);
      const arbeit = await arbeitVon(ctx.speicher);
      const a = el.dataset.zt;
      if (a !== 'einspielen') meldung = null;

      if (el.dataset.ztMonat) {
        const x = new Date(ansicht.j, ansicht.m + Number(el.dataset.ztMonat), 1);
        ansicht = { j: x.getFullYear(), m: x.getMonth() }; offenTag = null;
        return neu();
      }
      if (el.dataset.ztTag) {
        const tag = el.dataset.ztTag;
        if (mehrfach) { auswahl.has(tag) ? auswahl.delete(tag) : auswahl.add(tag); return neu(); }
        if (offenTag === tag) { offenTag = null; return neu(); }
        tagOeffnen(d, arbeit, tag);
        await neu();
        container.querySelector('#ztEditor')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        return;
      }
      if (el.dataset.ztArt) {
        entwurf = el.dataset.ztArt === 'arbeit' && entwurf.art !== 'arbeit'
          ? (sollTag(offenTag, arbeit) ? wieImmer(arbeit) : { art: 'arbeit', kommen: '', gehen: '', pause: arbeit.pause ?? 30 })
          : { ...entwurf, art: el.dataset.ztArt };
        return neu();
      }
      if (el.dataset.ztAlle) {
        const art = el.dataset.ztAlle;
        let n = 0;
        for (const tag of [...auswahl].sort()) {
          if (!sollTag(tag, arbeit)) continue;          // Wochenenden und Feiertage überspringen
          if (art === 'weg') delete d.tage[tag];
          else d.tage[tag] = art === 'arbeit' ? (({ art: x, ...r }) => ({ art: 'arbeit', ...r }))(wieImmer(arbeit)) : { art };
          n++;
        }
        await speichern(ctx.speicher, d);
        meldung = { art: 'ok', text: art === 'weg' ? `${n} ${n === 1 ? 'Eintrag' : 'Einträge'} gelöscht.` : `${n} ${n === 1 ? 'Tag' : 'Tage'} als ${art === 'arbeit' ? 'Arbeit' : artText(art)} eingetragen.` };
        auswahl = new Set(); mehrfach = false;
        return neu();
      }
      switch (a) {
        case 'schliessen': offenTag = null; return neu();
        case 'wie-immer': entwurf = wieImmer(arbeit); return neu();
        case 'speichern': {
          const fehler = entwurfSpeichern(d, offenTag);
          if (fehler) { meldung = { art: 'warn', text: fehler }; return neu(); }
          await speichern(ctx.speicher, d);
          meldung = { art: 'ok', text: `${tagLang(offenTag)} gespeichert.` };
          offenTag = null;
          return neu();
        }
        case 'entfernen':
          delete d.tage[offenTag];
          await speichern(ctx.speicher, d);
          meldung = { art: 'ok', text: 'Eintrag gelöscht.' };
          offenTag = null;
          return neu();
        case 'mehrfach':
          mehrfach = !mehrfach; auswahl = new Set(); offenTag = null;
          return neu();
        case 'abschliessen': {
          const feld = container.querySelector('#ztAusgezahlt');
          const ausgezahlt = stundenLesen(feld?.value);
          if (ausgezahlt == null || ausgezahlt < 0) { meldung = { art: 'warn', text: 'Bitte die ausgezahlten Stunden eintragen, z. B. 170 oder 170:00.' }; return neu(); }
          const ab = abschliessen(d, arbeit, el.dataset.monat, ausgezahlt);
          await speichern(ctx.speicher, d);
          meldung = { art: 'ok', text: `${monatName(ab.monat)} abgeschlossen. Neues Konto: ${hm(ab.nachher)}.` };
          return neu();
        }
        case 'rueck': rueckFrage = true; return neu();
        case 'rueck-nein': rueckFrage = false; return neu();
        case 'rueck-ja': {
          const weg = d.abschluesse.pop();
          await speichern(ctx.speicher, d);
          rueckFrage = false;
          meldung = { art: 'ok', text: `Abschluss ${monatName(weg.monat)} rückgängig gemacht. Konto wieder ${hm(konto(d))}.` };
          const [j, m0] = monatTeile(weg.monat); ansicht = { j, m: m0 };
          await neu();
          container.querySelector('#ztMonat')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
          return;
        }
        case 'einspielen': container.querySelector('#ztDatei').click(); return;
        case 'start-speichern': {
          const kontoMin = stundenLesen(container.querySelector('#ztStartKonto').value);
          const stichtag = container.querySelector('#ztStartTag').value || null;
          const rest = Number(container.querySelector('#ztStartUrlaub').value);
          const jahr = Number(container.querySelector('#ztStartJahr').value);
          if (kontoMin == null) { meldung = { art: 'warn', text: 'Überstunden bitte wie 12:30 eintragen.' }; return neu(); }
          d.start = { konto: kontoMin, stichtag, urlaubRest: Number.isFinite(rest) && container.querySelector('#ztStartUrlaub').value !== '' && jahr ? { jahr, tage: rest } : null };
          await speichern(ctx.speicher, d);
          meldung = { art: 'ok', text: 'Startwerte gespeichert.' };
          return neu();
        }
      }
    };

    container.oninput = e => {
      const f = e.target.dataset.ztFeld;
      if (f && entwurf) {
        entwurf[f] = e.target.value;
        profilLaden(ctx.speicher).then(p => {
          const box = container.querySelector('#ztVorschau');
          if (box) box.innerHTML = vorschau(istTag(entwurf, offenTag, p.arbeit), sollTag(offenTag, p.arbeit));
        });
      }
      if (e.target.id === 'ztAusgezahlt') {
        const v = stundenLesen(e.target.value);
        const vorher = Number(e.target.dataset.vorher), ist = Number(e.target.dataset.ist);
        container.querySelector('#ztNeu').innerHTML = v == null ? 'Bitte eine Zahl wie 170 oder 170:00 eintragen.'
          : `Neues Konto: ${hm(vorher)} + ${hm(ist)} − ${hm(v)} = <b>${hm(vorher + ist - v)}</b>`;
      }
    };

    container.onchange = async e => {
      if (e.target.id !== 'ztDatei' || !e.target.files[0]) return;
      let x;
      try { x = JSON.parse(await e.target.files[0].text()); } catch { x = null; }
      const fehler = startdateiPruefen(x);
      if (fehler) { meldung = { art: 'warn', text: fehler }; return neu(); }
      const d = await laden(ctx.speicher);
      const n = startdateiEinspielen(d, x);
      await speichern(ctx.speicher, d);
      meldung = { art: 'ok', text: `Startdatei übernommen: ${x.start ? 'Startwerte und ' : ''}${n} ${n === 1 ? 'Tag' : 'Tage'}.` };
      await neu();
      container.querySelector('#ztMonat')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    };

    await zeichnen(container, ctx);
  },

  async today(ctx) {
    const d = await laden(ctx.speicher);
    const arbeit = await arbeitVon(ctx.speicher);
    const heute = tagSchluessel();
    const e = d.tage[heute];
    const soll = sollTag(heute, arbeit);
    if (!soll && !e) return '';
    const m = monatBisHeute(d, arbeit, heute);
    let inhalt;
    if (!e) {
      const w = wieImmer(arbeit);
      inhalt = `<div class="note" style="margin:0">Noch nichts eingetragen.</div>
        <div class="btns" style="margin-top:10px">
          <button class="btn pri" data-zeit-wie>Wie immer <small>${w.kommen}–${w.gehen}</small></button>
          <a class="btn" href="#modul-${ID}" data-zeit-anpassen style="display:grid;place-items:center;text-decoration:none">Anpassen</a>
        </div>`;
    } else if (e.art === 'arbeit') {
      const ist = istTag(e, heute, arbeit);
      inhalt = `<div class="note" style="margin:0">${e.kommen}–${e.gehen} · Pause ${e.pause} Min. · <b>${hm(ist)}</b> (${hmPlus(ist - soll)})</div>`;
    } else inhalt = `<div class="note" style="margin:0">${artText(e.art)}</div>`;
    return `<section class="card" data-heute="${ID}">
      <div class="row" style="justify-content:space-between">
        <div class="row"><span class="ic alltag">${icon('clock')}</span>
          <div><b>Zeiterfassung</b><div class="note-i" style="font-size:13px">Konto ${hm(konto(d))} · ${MONATE[new Date().getMonth()]} ${hmPlus(m.saldo)}</div></div>
        </div>
        ${e ? `<a class="btn" href="#modul-${ID}" data-zeit-anpassen style="display:grid;place-items:center;text-decoration:none">Ändern</a>` : ''}
      </div>
      <div style="margin-top:8px">${inhalt}</div>
    </section>`;
  },

  async todayClick(e, ctx) {
    if (e.target.closest('[data-zeit-anpassen]')) { naechsterTag = tagSchluessel(); return false; }
    if (!e.target.closest('[data-zeit-wie]')) return false;
    const d = await laden(ctx.speicher);
    const arbeit = await arbeitVon(ctx.speicher);
    const { art, ...rest } = wieImmer(arbeit);
    d.tage[tagSchluessel()] = { art: 'arbeit', ...rest };
    await speichern(ctx.speicher, d);
    return true;
  }
};
