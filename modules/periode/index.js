// Modul „Periode“ – siehe SPEC.md, Abschnitt 8.7.

import { esc, icon } from '../../core/ui.js';
import {
  GROESSEN, BINDE, STUFEN, STUNDE, MAX_STUNDEN, BALD_STUNDEN, SCHMIER, SCHMIER_TAGE,
  perioden, laufendePeriode, periodenTag, tagesVerlauf, starkeBlutung, uebersicht, groesse,
  schmierMittel, schmierTage
} from './logik.js';

const ID = 'periode';
const VORGABE = { marke: 'Jessa (dm)', eintraege: [] };

let uhr = null;           // aktualisiert die Tragedauer, solange das Modul offen ist
let gerade = null;        // id des gerade angelegten Wechsels (für die Binde-Frage)

const uhrzeit = t => new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
const datum = t => new Date(t).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' });
const tagUndZeit = t => new Date(t).toLocaleString('de-DE', { weekday: 'short', hour: '2-digit', minute: '2-digit' });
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
      <p class="note" style="margin:0">Wenn es losgeht, tipp unten einfach auf die Größe des Tampons, den du einsetzt. Damit beginnt automatisch eine neue Periode. Bei Schmierblutung nimm die Knöpfe „Slipeinlage“ oder „Binde“.</p>
    </section>`;
  }
  const akt = p.tampons[p.tampons.length - 1];
  const dauer = jetzt - akt.t;
  const anteil = Math.min(dauer / (MAX_STUNDEN * STUNDE), 1);
  const zustand = dauer >= MAX_STUNDEN * STUNDE ? 'jetzt' : dauer >= BALD_STUNDEN * STUNDE ? 'bald' : 'ok';
  const hinweis = {
    jetzt: `<div class="alert warn">Seit über ${MAX_STUNDEN} Stunden drin – bitte jetzt wechseln.</div>`,
    bald: `<div class="alert info">Bald wechseln: Nach spätestens ${MAX_STUNDEN} Stunden sollte ein Tampon raus.</div>`,
    ok: ''
  }[zustand];
  return `<section class="card">
    <h2>Periode · Tag ${periodenTag(p, jetzt)}</h2>
    <div class="row" style="justify-content:space-between">
      <div><b>${esc(akt.groesse.t)}</b> ${tropfen(akt.groesse.tropfen)}<div class="note" style="margin:0">eingesetzt um ${uhrzeit(akt.t)}</div></div>
      <div class="gross" id="tragedauer">${dauerText(dauer)}</div>
    </div>
    <div class="balken ${zustand}" aria-hidden="true"><i style="width:${(anteil * 100).toFixed(1)}%"></i></div>
    ${hinweis}
    <p class="note">Tipp: Stell dir beim Einsetzen einen iPhone-Timer auf ${MAX_STUNDEN} Stunden. Die App selbst kann dich nicht zuverlässig erinnern.</p>
  </section>`;
}

function wechselKarte(d, p) {
  const letzter = [...d.eintraege].sort((a, b) => a.t - b.t).pop();
  const bindeFrage = gerade && letzter && letzter.id === gerade && p && p.tampons.length > 1;
  return `<section class="card">
    <h2>Neuer Tampon <small>${esc(d.marke)}</small></h2>
    <div class="groessen">
      ${GROESSEN.map(g => `<button class="groesse" data-groesse="${g.k}"><span>${g.t}</span>${tropfen(g.tropfen)}</button>`).join('')}
    </div>
    <div class="lbl">Nur Schmierblutung, ohne Tampon</div>
    <div class="schmier">
      ${SCHMIER.map(m => `<button class="btn" data-schmier="${m.k}">${m.t}</button>`).join('')}
    </div>
    ${bindeFrage ? `
      <div class="lbl">Wie sah die Binde beim Wechsel aus? (freiwillig)</div>
      <div class="chips">${BINDE.map(b => `<button class="chip" data-binde="${b.k}" aria-pressed="${letzter.binde === b.k}">${b.t}</button>`).join('')}</div>` : ''}
    ${letzter ? `
      <div class="zeile-klein">
        <span class="note" style="margin:0">Letzter Eintrag: ${letzter.typ === 'ende' ? 'Periode beendet' : letzter.typ === 'schmier' ? `${esc(schmierMittel(letzter.mittel).t)} (Schmierblutung)` : esc(groesse(letzter.groesse).t)} um</span>
        <input type="time" class="zeit" id="zeitKorrektur" value="${uhrzeit(letzter.t)}" aria-label="Uhrzeit des letzten Eintrags ändern">
        <button class="mini" data-aktion="rueckgaengig">Rückgängig</button>
      </div>` : ''}
    ${p ? `<button class="btn voll" style="margin-top:12px" data-aktion="ende">Periode beendet</button>` : ''}
  </section>`;
}

function listeKarte(p) {
  if (!p) return '';
  const warnung = starkeBlutung(p) ? `<div class="alert warn">Du hast gerade mehrmals hintereinander sehr schnell gewechselt. Das spricht für eine sehr starke Blutung. Bitte lass das ärztlich abklären. Bei Schwindel, Herzrasen oder starker Schwäche hol dir sofort ärztliche Hilfe.</div>` : '';
  const verlauf = tagesVerlauf(p);
  return `<section class="card">
    <h2>Diese Periode</h2>
    ${warnung}
    ${verlauf.length ? `<div class="verlauf">${verlauf.map(v => `
      <div class="vtag"><i class="s${v.stufe}" style="height:${(v.stufe + 1) * 25}%"></i><span>Tag ${v.tag}</span></div>`).join('')}</div>` : ''}
    <ul class="list">
      ${[...p.tampons].reverse().map(t => `<li>
        <span>${tagUndZeit(t.t)} · ${esc(t.groesse.t)}${t.binde && t.binde !== 'sauber' ? ` · Binde ${esc(t.binde)}` : ''}</span>
        <span class="r">${t.dauer == null ? '–' : dauerText(t.dauer)}${t.stufe == null ? '' : ` · <b class="s${t.stufe}t">${STUFEN[t.stufe]}</b>`}${t.fertig ? '' : ' · läuft'}</span>
      </li>`).join('')}
    </ul>
    <p class="note">Die Stärke ist ein Richtwert aus Saugstärke, Tragedauer und Binde.</p>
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

function schmierKarte(d, jetzt) {
  const tage = schmierTage(d.eintraege, jetzt);
  if (!tage.length) return '';
  return `<section class="card">
    <h2>Schmierblutung <small>letzte ${SCHMIER_TAGE} Tage</small></h2>
    <ul class="list">${tage.map(x => `<li>
      <span>${new Date(x.t).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' })}</span>
      <span class="r">${x.mittel.map(esc).join(', ')}</span>
    </li>`).join('')}</ul>
    <p class="note">Schmierblutung zählt nicht als Periode und hat keine Tragedauer.</p>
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
    statusKarte(p, jetzt) + wechselKarte(d, p) + listeKarte(p) + schmierKarte(d, jetzt) + fruehereKarte(liste) + einstellungenKarte(d);
}

export default {
  id: ID,
  area: 'fitness',
  title: 'Periode',
  icon: 'drop',
  beschreibung: 'Wechsel antippen, Stärke wird geschätzt',
  status: 'probe',
  schemaVersion: 1,
  heuteRang: 15,

  migrate(daten) { return daten; },

  async render(container, ctx) {
    const speichern = async d => { await ctx.speicher.schreiben(ID, d, 1); await zeichnen(container, ctx); };

    container.onclick = async e => {
      const g = e.target.closest('[data-groesse]');
      const b = e.target.closest('[data-binde]');
      const a = e.target.closest('[data-aktion]');
      const sm = e.target.closest('[data-schmier]');
      if (!g && !b && !a && !sm) return;
      const d = await laden(ctx.speicher);
      const sortiert = () => [...d.eintraege].sort((x, y) => x.t - y.t);
      if (sm) {
        d.eintraege.push({ id: neueId(), typ: 'schmier', t: Date.now(), mittel: sm.dataset.schmier });
        gerade = null;
        await speichern(d);
      } else if (g) {
        const id = neueId();
        d.eintraege.push({ id, typ: 'wechsel', t: Date.now(), groesse: g.dataset.groesse, binde: null });
        gerade = id;
        await speichern(d);
      } else if (b) {
        const letzter = sortiert().pop();
        if (letzter && letzter.typ === 'wechsel') {
          letzter.binde = letzter.binde === b.dataset.binde ? null : b.dataset.binde;
          await speichern(d);
        }
      } else if (a.dataset.aktion === 'rueckgaengig') {
        const letzter = sortiert().pop();
        if (letzter) { d.eintraege = d.eintraege.filter(x => x.id !== letzter.id); gerade = null; await speichern(d); }
      } else if (a.dataset.aktion === 'ende') {
        d.eintraege.push({ id: neueId(), typ: 'ende', t: Date.now() });
        gerade = null;
        await speichern(d);
      }
    };

    container.onchange = async e => {
      const d = await laden(ctx.speicher);
      if (e.target.id === 'zeitKorrektur' && e.target.value) {
        const letzter = [...d.eintraege].sort((x, y) => x.t - y.t).pop();
        if (!letzter) return;
        const [h, m] = e.target.value.split(':').map(Number);
        const neu = new Date(letzter.t); neu.setHours(h, m, 0, 0);
        if (neu.getTime() > Date.now()) neu.setDate(neu.getDate() - 1);   // Zeit in der Zukunft → war gestern
        letzter.t = neu.getTime();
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
      if (document.activeElement && container.contains(document.activeElement) && document.activeElement.matches('input')) return;
      zeichnen(container, ctx);
    }, 30000);
  },

  async today(ctx) {
    const d = await laden(ctx.speicher);
    const jetzt = Date.now();
    const p = laufendePeriode(perioden(d.eintraege, jetzt));
    if (!p) return '';
    const akt = p.tampons[p.tampons.length - 1];
    const dauer = jetzt - akt.t;
    const zuLang = dauer >= MAX_STUNDEN * STUNDE;
    return `<section class="card">
      <div class="row" style="justify-content:space-between">
        <div class="row"><span class="ic fitness">${icon('drop')}</span>
          <div><b>Periode · Tag ${periodenTag(p, jetzt)}</b>
          <div class="note" style="margin:0">${esc(akt.groesse.t)} seit ${dauerText(dauer)}${zuLang ? ' – bitte wechseln' : ''}</div></div>
        </div>
        <a class="btn" href="#modul-periode" style="display:grid;place-items:center;text-decoration:none">Öffnen</a>
      </div>
    </section>`;
  }
};
