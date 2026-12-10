// Modul „Periode“ – siehe SPEC.md, Abschnitt 8.7 (Stand 0.13).

import { esc, icon } from '../../core/ui.js';
import {
  GROESSEN, AUSLAUF, FUELL, SCHUTZ, STUFEN, STUNDE, MAX_STUNDEN, BALD_STUNDEN,
  perioden, laufendePeriode, periodenTag, tagesVerlauf, starkeBlutung, uebersicht, groesse,
  schutzMittel, fuellText, migriere
} from './logik.js';

const ID = 'periode';
const SCHEMA = 2;
const VORGABE = { marke: 'Jessa (dm)', eintraege: [] };

let uhr = null;           // aktualisiert die Tragedauer, solange das Modul offen ist
let gerade = null;        // id des Tampons, der gerade herausgenommen wurde (für die zwei Fragen)
let bearbeite = null;     // id des Eintrags, der in der Liste geändert wird
let loeschFrage = null;   // id des Eintrags mit „Wirklich löschen?“

const uhrzeit = t => new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
const datum = t => new Date(t).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' });
const tagUndZeit = t => new Date(t).toLocaleString('de-DE', { weekday: 'short', hour: '2-digit', minute: '2-digit' });
const fuerFeld = t => { const d = new Date(t); const z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}`; };
function dauerText(ms) {
  const min = Math.floor(ms / 6e4);
  return `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')} h`;
}
const tropfen = n => `<span class="tropfen">${[1, 2, 3, 4].map(i => `<i class="${i > n ? 'aus' : ''}"></i>`).join('')}</span>`;
const neueId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

async function laden(speicher) {
  const d = await speicher.lesen(ID, null);
  return d ? { ...VORGABE, ...d } : structuredClone(VORGABE);
}

function statusKarte(p, jetzt) {
  if (!p) {
    return `<section class="card">
      <h2>Keine laufende Periode</h2>
      <p class="note" style="margin:0">Wenn es losgeht, tipp unten auf die Größe des Tampons oder auf „Binde“ bzw. „Slipeinlage“. Damit beginnt automatisch eine neue Periode.</p>
    </section>`;
  }
  const akt = p.aktuellerTampon;
  if (!akt) {
    const s = p.letzterSchutz;
    return `<section class="card">
      <h2>Periode · Tag ${periodenTag(p, jetzt)}</h2>
      <p style="margin:0"><b>Kein Tampon drin</b></p>
      ${s ? `<p class="note" style="margin:4px 0 0">${esc(schutzMittel(s.mittel).t)} seit ${uhrzeit(s.t)}</p>` : ''}
    </section>`;
  }
  const dauer = jetzt - akt.t;
  const anteil = Math.min(dauer / (MAX_STUNDEN * STUNDE), 1);
  const zustand = dauer >= MAX_STUNDEN * STUNDE ? 'jetzt' : dauer >= BALD_STUNDEN * STUNDE ? 'bald' : 'ok';
  const hinweis = {
    jetzt: `<div class="alert warn">Seit über ${MAX_STUNDEN} Stunden drin – bitte jetzt wechseln.</div>`,
    bald: `<div class="alert info">Bald wechseln: Nach spätestens ${MAX_STUNDEN} Stunden sollte ein Tampon raus.</div>`,
    ok: ''
  }[zustand];
  const s = p.letzterSchutz;
  return `<section class="card">
    <h2>Periode · Tag ${periodenTag(p, jetzt)}</h2>
    <div class="row" style="justify-content:space-between">
      <div><b>${esc(akt.groesse.t)}</b> ${tropfen(akt.groesse.tropfen)}<div class="note" style="margin:0">eingesetzt um ${uhrzeit(akt.t)}${s ? ` · ${esc(schutzMittel(s.mittel).t)} seit ${uhrzeit(s.t)}` : ''}</div></div>
      <div class="gross" id="tragedauer">${dauerText(dauer)}</div>
    </div>
    <div class="balken ${zustand}" aria-hidden="true"><i style="width:${(anteil * 100).toFixed(1)}%"></i></div>
    ${hinweis}
    <p class="note">Tipp: Stell dir beim Einsetzen einen iPhone-Timer auf ${MAX_STUNDEN} Stunden. Die App selbst kann dich nicht zuverlässig erinnern.</p>
  </section>`;
}

function chips(attr, liste, wert) {
  return `<div class="chips">${liste.map(o => `<button class="chip" ${attr}="${o.k}" aria-pressed="${wert === o.k}">${esc(o.t)}</button>`).join('')}</div>`;
}

/** Die zwei freiwilligen Fragen zum gerade herausgenommenen Tampon. */
function fragenHtml(alle, d) {
  if (!gerade) return '';
  let tampon = null, periode = null;
  for (const p of alle) { const t = p.tampons.find(x => x.id === gerade); if (t) { tampon = t; periode = p; } }
  if (!tampon || !tampon.fertig) return '';
  const schutz = [...d.eintraege].filter(e => e.typ === 'schutz' && e.t <= tampon.t + (tampon.dauer || 0)).sort((a, b) => b.t - a.t)[0];
  const schutzName = schutz && periode.eintraege.includes(schutz) ? schutzMittel(schutz.mittel).t : 'Binde oder Slipeinlage';
  return `<div class="pe-fragen">
    <div class="lbl">Wie voll war der ${esc(tampon.groesse.t)}-Tampon von ${uhrzeit(tampon.t)}? (freiwillig)</div>
    ${chips('data-fuell', FUELL, tampon.fuell)}
    <div class="lbl">Wie sah die ${esc(schutzName)} aus? (freiwillig)</div>
    ${chips('data-auslauf', AUSLAUF, tampon.auslauf)}
    <button class="pe-fertig" data-aktion="fragen-zu">Fertig</button>
  </div>`;
}

function eintragName(e) {
  if (e.typ === 'wechsel') return `Tampon ${groesse(e.groesse).t}`;
  if (e.typ === 'schutz') return schutzMittel(e.mittel).t;
  if (e.typ === 'raus') return 'Tampon raus';
  return 'Periode beendet';
}

function wechselKarte(d, p, alle) {
  const letzter = [...d.eintraege].sort((a, b) => a.t - b.t).pop();
  return `<section class="card">
    <h2>Neuer Tampon <small>${esc(d.marke)}</small></h2>
    <div class="groessen">
      ${GROESSEN.map(g => `<button class="groesse" data-groesse="${g.k}"><span>${g.t}</span>${tropfen(g.tropfen)}</button>`).join('')}
    </div>
    <div class="lbl">Binde oder Slipeinlage</div>
    <div class="schmier">
      ${SCHUTZ.map(m => `<button class="btn" data-schutz="${m.k}">${m.t}</button>`).join('')}
    </div>
    ${p && p.aktuellerTampon ? '<button class="btn voll" style="margin-top:10px" data-aktion="raus">Tampon raus, kein neuer</button>' : ''}
    ${fragenHtml(alle, d)}
    ${letzter ? `
      <div class="zeile-klein">
        <span class="note" style="margin:0">Letzter Eintrag: ${esc(eintragName(letzter))} um ${uhrzeit(letzter.t)}</span>
        <button class="mini" data-aktion="rueckgaengig">Rückgängig</button>
      </div>` : ''}
    ${p ? `<button class="btn voll" style="margin-top:12px" data-aktion="ende">Periode beendet</button>` : ''}
  </section>`;
}

function bearbeitenHtml(e) {
  return `<div class="pe-edit">
    <div class="lbl">Datum und Uhrzeit</div>
    <input class="eingabe" type="datetime-local" data-zeit-fuer="${e.id}" value="${fuerFeld(e.t)}">
    ${e.typ === 'wechsel' ? `
      <div class="lbl">Größe</div>${chips('data-e-groesse', GROESSEN, e.groesse)}
      <div class="lbl">Wie voll beim Herausnehmen</div>${chips('data-e-fuell', FUELL, e.fuell)}
      <div class="lbl">Binde oder Slipeinlage beim Herausnehmen</div>${chips('data-e-auslauf', AUSLAUF, e.auslauf)}` : ''}
    ${e.typ === 'schutz' ? `<div class="lbl">Art</div>${chips('data-e-mittel', SCHUTZ, e.mittel)}` : ''}
    <div class="btns" style="margin-top:12px">
      <button class="btn pri" data-aktion="bearbeiten-zu">Fertig</button>
      ${loeschFrage === e.id
        ? `<button class="btn gefahr-btn" data-e-loeschen="${e.id}" data-sicher="1">Wirklich löschen?</button>`
        : `<button class="btn" data-e-loeschen="${e.id}">Löschen</button>`}
    </div>
  </div>`;
}

function listeKarte(p) {
  if (!p) return '';
  const warnung = starkeBlutung(p) ? `<div class="alert warn">Du hast gerade mehrmals hintereinander sehr schnell gewechselt. Das spricht für eine sehr starke Blutung. Bitte lass das ärztlich abklären. Bei Schwindel, Herzrasen oder starker Schwäche hol dir sofort ärztliche Hilfe.</div>` : '';
  const verlauf = tagesVerlauf(p);
  const info = new Map(p.tampons.map(t => [t.id, t]));
  return `<section class="card">
    <h2>Diese Periode</h2>
    ${warnung}
    ${verlauf.length ? `<div class="verlauf">${verlauf.map(v => `
      <div class="vtag"><i class="s${v.stufe}" style="height:${(v.stufe + 1) * 25}%"></i><span>Tag ${v.tag}</span></div>`).join('')}</div>` : ''}
    <ul class="list pe-liste">
      ${[...p.eintraege].reverse().map(e => {
        const t = info.get(e.id);
        const details = t ? [t.fuell && fuellText(t.fuell), t.auslauf && t.auslauf !== 'sauber' && `Auslauf ${t.auslauf}`].filter(Boolean).join(' · ') : '';
        return `<li class="${bearbeite === e.id ? 'offen' : ''}">
          <button class="pe-zeile" data-bearbeiten="${e.id}" aria-expanded="${bearbeite === e.id}">
            <span>${tagUndZeit(e.t)} · ${esc(eintragName(e))}${details ? `<small class="pe-details">${esc(details)}</small>` : ''}</span>
            <span class="r">${t ? `${t.dauer == null ? '–' : dauerText(t.dauer)}${t.stufe == null ? '' : ` · <b class="s${t.stufe}t">${STUFEN[t.stufe]}</b>`}${t.fertig ? '' : ' · läuft'}` : ''} <span class="pe-stift" aria-hidden="true">✎</span></span>
          </button>
          ${bearbeite === e.id ? bearbeitenHtml(e) : ''}
        </li>`;
      }).join('')}
    </ul>
    <p class="note">Tipp auf einen Eintrag, um ihn zu ändern oder zu löschen. Die Stärke ist ein Richtwert aus Saugstärke, Tragedauer, Füllgrad und Auslaufschutz; Binde und Slipeinlage zählen nicht dazu.</p>
  </section>`;
}

function fruehereKarte(liste) {
  const alle = uebersicht(liste).filter(u => !u.laeuft).reverse();
  if (!alle.length) return '';
  return `<section class="card">
    <h2>Frühere Perioden</h2>
    <ul class="list">${alle.map(u => `<li>
      <span>ab ${datum(u.start)}</span>
      <span class="r">${u.dauerTage} ${u.dauerTage === 1 ? 'Tag' : 'Tage'}${u.zyklusTage ? ` · ${u.zyklusTage} Tage seit der vorigen` : ''}</span>
    </li>`).join('')}</ul>
  </section>`;
}

function einstellungenKarte(d) {
  return `<details class="card">
    <summary><b>Einstellungen</b></summary>
    <div class="lbl">Tampon-Marke</div>
    <input class="eingabe" id="marke" value="${esc(d.marke)}" maxlength="40">
  </details>`;
}

async function zeichnen(container, ctx) {
  const d = await laden(ctx.speicher);
  const jetzt = Date.now();
  const liste = perioden(d.eintraege, jetzt);
  const p = laufendePeriode(liste);
  container.innerHTML =
    statusKarte(p, jetzt) + wechselKarte(d, p, liste) + listeKarte(p) + fruehereKarte(liste) + einstellungenKarte(d);
}

export default {
  id: ID,
  area: 'fitness',
  title: 'Periode',
  icon: 'drop',
  beschreibung: 'Wechsel antippen, Stärke wird geschätzt',
  status: 'probe',
  schemaVersion: SCHEMA,
  heuteRang: 15,

  migrate(daten, von) { return migriere(daten, von); },

  async render(container, ctx) {
    gerade = null; bearbeite = null; loeschFrage = null;
    const speichern = async d => { await ctx.speicher.schreiben(ID, d, SCHEMA); await zeichnen(container, ctx); };
    const ZIELE = '[data-groesse],[data-schutz],[data-aktion],[data-fuell],[data-auslauf],[data-bearbeiten],[data-e-groesse],[data-e-fuell],[data-e-auslauf],[data-e-mittel],[data-e-loeschen]';

    container.onclick = async e => {
      const el = e.target.closest(ZIELE);
      if (!el) return;
      const d = await laden(ctx.speicher);
      const jetzt = Date.now();
      const sortiert = () => [...d.eintraege].sort((x, y) => x.t - y.t);
      const laufend = () => laufendePeriode(perioden(d.eintraege, jetzt));
      const a = el.dataset.aktion;

      if (el.dataset.groesse) {
        const vorher = laufend();
        d.eintraege.push({ id: neueId(), typ: 'wechsel', t: jetzt, groesse: el.dataset.groesse, fuell: null, auslauf: null });
        gerade = vorher && vorher.aktuellerTampon ? vorher.aktuellerTampon.id : null;
      } else if (el.dataset.schutz) {
        d.eintraege.push({ id: neueId(), typ: 'schutz', t: jetzt, mittel: el.dataset.schutz });
      } else if (a === 'raus' || a === 'ende') {
        const vorher = laufend();
        d.eintraege.push({ id: neueId(), typ: a, t: jetzt });
        gerade = vorher && vorher.aktuellerTampon ? vorher.aktuellerTampon.id : null;
      } else if (el.dataset.fuell || el.dataset.auslauf) {
        const tampon = d.eintraege.find(x => x.id === gerade);
        if (!tampon) return;
        const feld = el.dataset.fuell ? 'fuell' : 'auslauf';
        const wert = el.dataset.fuell || el.dataset.auslauf;
        tampon[feld] = tampon[feld] === wert ? null : wert;
      } else if (a === 'fragen-zu') {
        gerade = null;
      } else if (a === 'rueckgaengig') {
        const letzter = sortiert().pop();
        if (!letzter) return;
        d.eintraege = d.eintraege.filter(x => x.id !== letzter.id);
        gerade = null; bearbeite = null;
      } else if (el.dataset.bearbeiten) {
        bearbeite = bearbeite === el.dataset.bearbeiten ? null : el.dataset.bearbeiten;
        loeschFrage = null;
        await zeichnen(container, ctx);
        return;
      } else if (a === 'bearbeiten-zu') {
        bearbeite = null; loeschFrage = null;
        await zeichnen(container, ctx);
        return;
      } else if (el.dataset.eLoeschen) {
        if (!el.dataset.sicher) { loeschFrage = el.dataset.eLoeschen; await zeichnen(container, ctx); return; }
        d.eintraege = d.eintraege.filter(x => x.id !== el.dataset.eLoeschen);
        bearbeite = null; loeschFrage = null;
        if (gerade === el.dataset.eLoeschen) gerade = null;
      } else {
        const eintrag = d.eintraege.find(x => x.id === bearbeite);
        if (!eintrag) return;
        if (el.dataset.eGroesse) eintrag.groesse = el.dataset.eGroesse;
        if (el.dataset.eMittel) eintrag.mittel = el.dataset.eMittel;
        if (el.dataset.eFuell) eintrag.fuell = eintrag.fuell === el.dataset.eFuell ? null : el.dataset.eFuell;
        if (el.dataset.eAuslauf) eintrag.auslauf = eintrag.auslauf === el.dataset.eAuslauf ? null : el.dataset.eAuslauf;
      }
      await speichern(d);
    };

    container.onchange = async e => {
      const d = await laden(ctx.speicher);
      if (e.target.dataset.zeitFuer && e.target.value) {
        const eintrag = d.eintraege.find(x => x.id === e.target.dataset.zeitFuer);
        const neu = new Date(e.target.value).getTime();
        if (!eintrag || !Number.isFinite(neu)) return;
        eintrag.t = Math.min(neu, Date.now());
        await speichern(d);
      }
      if (e.target.id === 'marke') {
        d.marke = e.target.value.trim() || VORGABE.marke;
        await speichern(d);
      }
    };

    await zeichnen(container, ctx);

    clearInterval(uhr);
    uhr = setInterval(() => {
      if (!container.isConnected || !location.hash.includes(ID)) { clearInterval(uhr); return; }
      if (bearbeite || (document.activeElement && container.contains(document.activeElement) && document.activeElement.matches('input'))) return;
      zeichnen(container, ctx);
    }, 30000);
  },

  async today(ctx) {
    const d = await laden(ctx.speicher);
    const jetzt = Date.now();
    const p = laufendePeriode(perioden(d.eintraege, jetzt));
    if (!p) return '';
    const akt = p.aktuellerTampon;
    let zeile;
    if (akt) {
      const dauer = jetzt - akt.t;
      zeile = `${esc(akt.groesse.t)} seit ${dauerText(dauer)}${dauer >= MAX_STUNDEN * STUNDE ? ' – bitte wechseln' : ''}`;
    } else {
      zeile = p.letzterSchutz ? `${esc(schutzMittel(p.letzterSchutz.mittel).t)} seit ${uhrzeit(p.letzterSchutz.t)}` : 'Kein Tampon drin';
    }
    return `<section class="card">
      <div class="row" style="justify-content:space-between">
        <div class="row"><span class="ic fitness">${icon('drop')}</span>
          <div><b>Periode · Tag ${periodenTag(p, jetzt)}</b>
          <div class="note" style="margin:0">${zeile}</div></div>
        </div>
        <a class="btn" href="#modul-periode" style="display:grid;place-items:center;text-decoration:none">Öffnen</a>
      </div>
    </section>`;
  }
};
