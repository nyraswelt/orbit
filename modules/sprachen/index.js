// Modul „Sprachen“ – siehe SPEC.md, Abschnitt 7.1.
// Ansichten: Übersicht → Modul → Lektion (Hören, Nachsprechen, Verstehen, Dialog, Abschluss),
// dazu Wiederholung der fälligen Karten und Probegespräche.

import { esc, icon } from '../../core/ui.js';
import { vorlesen, inSchleife, stoppen, vergleichen, stimmeVorhanden, GESCHWINDIGKEITEN } from '../../core/sprache.js';
import { beantworten, neuerStand } from '../../core/wiederholung.js';
import { kurs } from './kurse.js';
import {
  lehrplan, modulInhalt, VORGABE, kursStand, kartenSchluessel, alleModule, findeLektion,
  naechsteLektion, faelligeSchluessel, kartenZuSchluesseln, lektionAufnehmen, statistik, antwortPasst, vereinfachen
} from './daten.js';

const ID = 'sprachen';
const CODE = 'pl';                 // aktuell gibt es einen Kurs; später wählbar
const K = kurs(CODE);

let z = { ansicht: 'uebersicht' }; // aktueller Zustand innerhalb des Moduls
let schleifeText = null;

/* ---------- Helfer ---------- */

async function laden(speicher) {
  const d = await speicher.lesen(ID, null);
  const daten = d ? { ...structuredClone(VORGABE), ...d } : structuredClone(VORGABE);
  daten.einstellungen = { ...VORGABE.einstellungen, ...(daten.einstellungen || {}) };
  return daten;
}

const tempoKnopf = (text, tempo, label) =>
  `<button class="mini" data-hoeren="${esc(text)}" data-tempo="${tempo}">${label}</button>`;

function hoerKnoepfe(text) {
  const aktiv = schleifeText === text;
  return `<div class="btns">
    <button class="btn pri" data-hoeren="${esc(text)}" data-tempo="normal">${icon('laut')} Anhören</button>
    ${tempoKnopf(text, 'langsam', 'Langsam')}
    ${tempoKnopf(text, 'sehrLangsam', 'Sehr langsam')}
    <button class="mini ${aktiv ? 'an' : ''}" data-schleife="${esc(text)}">${aktiv ? 'Schleife stoppen' : 'Endlosschleife'}</button>
  </div>`;
}

/** Polnischer Text, jedes Wort einzeln antippbar. */
function woerter(text) {
  return text.split(/(\s+)/).map(t => /\s+/.test(t) ? t
    : `<button class="wort" data-hoeren="${esc(t.replace(/[.,!?…]/g, ''))}" data-tempo="langsam">${esc(t)}</button>`).join('');
}

function karteHtml(k, e, { gross = true, ohneHoeren = false } = {}) {
  return `<div class="sprachkarte">
    ${k.buchstabe ? `<div class="buchstabe">${esc(k.buchstabe)}</div>` : ''}
    <div class="${gross ? 'pl-gross' : 'pl'}" lang="pl">${woerter(k.pl)}</div>
    ${e.lautschrift ? `<div class="lt">${esc(k.lt)}</div>` : ''}
    ${e.ipa ? `<div class="ipa">${esc(k.ipa)}</div>` : ''}
    <div class="de">${esc(k.de)}</div>
    ${k.hinweis ? `<div class="hinweis">${esc(k.hinweis)}</div>` : ''}
    ${ohneHoeren ? '' : hoerKnoepfe(k.pl)}
  </div>`;
}

const RUECKMELDUNG = {
  super: ['ok', 'Super, genau richtig!'],
  fast: ['nah', 'Fast! Nur die polnischen Sonderzeichen stimmen noch nicht ganz.'],
  nah: ['nah', 'Nah dran! Hör es dir noch einmal langsam an.'],
  nochmal: ['nein', 'Das war es noch nicht. Hör noch mal genau hin, Silbe für Silbe.'],
  leer: ['', 'Sprich oder tippe zuerst etwas ins Feld.']
};

function rueckmeldung(ergebnis, erkannt) {
  if (!ergebnis) return '';
  const [art, text] = RUECKMELDUNG[ergebnis];
  return `<div class="rueck ${art}" role="status">${esc(text)}${erkannt && ergebnis !== 'leer' && ergebnis !== 'super'
    ? `<span class="erkannt">Verstanden habe ich: „${esc(erkannt)}“</span>` : ''}</div>`;
}

function eingabeFeld(platzhalter = 'Hier sprechen oder tippen …') {
  return `<form class="antwort" data-form="antwort">
    <input id="antwortFeld" lang="pl" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"
      placeholder="${esc(platzhalter)}" aria-label="Deine Antwort">
    <button class="btn pri" type="submit">Prüfen</button>
  </form>
  <p class="note" style="margin-top:6px">Tipp ins Feld, wechsle mit der Weltkugel auf die polnische Tastatur und tipp aufs Mikrofon.</p>`;
}

const zurueck = (ziel, text) => `<button class="zurueck" data-gehe="${ziel}">‹ ${esc(text)}</button>`;

function schritteDerLektion(lektion) {
  return ['hoeren', 'nachsprechen', 'verstehen', ...(lektion.dialog ? ['dialog'] : []), 'abschluss'];
}
const SCHRITT_NAMEN = { hoeren: 'Hören', nachsprechen: 'Nachsprechen', verstehen: 'Verstehen', dialog: 'Dialog', abschluss: 'Abschluss' };

/* ---------- Ansichten ---------- */

async function uebersicht(d, plan) {
  const stand = kursStand(d, CODE);
  const st = statistik(plan, stand);
  const faellig = faelligeSchluessel(stand).length;
  const naechste = naechsteLektion(plan, stand);
  const anteil = st.lektionen ? st.erledigt / st.lektionen * 100 : 0;
  return `
  <section class="card">
    <h2>${esc(K.name)} <small>${st.erledigt} von ${st.lektionen} Lektionen</small></h2>
    <div class="balken" aria-hidden="true"><i style="width:${anteil.toFixed(1)}%;background:var(--a)"></i></div>
    <p class="note">${st.karten ? `${st.sicher} von ${st.karten} gelernten Karten sitzen sicher.` : 'Noch keine Karten gelernt – fang einfach mit der ersten Lektion an.'}</p>
    <div class="btns">
      ${naechste ? `<button class="btn pri" data-weiter="${naechste.modul.id}|${naechste.modul.lektionen.indexOf(naechste.lektion)}">Weiterlernen: ${esc(naechste.lektion.titel)}</button>` : ''}
      ${faellig ? `<button class="btn" data-gehe="wiederholen">Wiederholen (${faellig})</button>` : ''}
    </div>
  </section>
  ${plan.niveaus.map((n, i) => `
  <details class="card niveau" ${i === 0 ? 'open' : ''}>
    <summary><span class="niveau-code">${esc(n.code)}</span> <b>${esc(n.titel)}</b></summary>
    <p class="note">${esc(n.ziel)}</p>
    <ul class="modulliste">
      ${n.module.map(m => {
        const fertig = m.lektionen.filter(l => stand.erledigt[l.id]).length;
        if (m.inhalt) {
          return `<li><button class="modulzeile" data-modul="${m.id}">
            <span><b>${esc(m.titel)}</b><span class="note" style="display:block;margin:2px 0 0">${esc(m.beschreibung)}</span></span>
            <span class="fortschritt">${fertig}/${m.lektionen.length}${stand.probe[m.id] ? ' ✓' : ''}</span>
          </button></li>`;
        }
        return `<li class="ohne-inhalt"><details><summary><b>${esc(m.titel)}</b> <span class="note" style="margin:0">· Inhalte folgen</span></summary>
          <ol>${m.lektionen.map(l => `<li>${esc(l.titel)}</li>`).join('')}</ol></details></li>`;
      }).join('')}
    </ul>
  </details>`).join('')}
  <details class="card">
    <summary><b>So liest du die Lautschrift</b></summary>
    <ul class="list">${K.lautschrift.map(([a, b]) => `<li><span class="lt" style="margin:0">${esc(a)}</span><span class="r" style="white-space:normal;text-align:right">${esc(b)}</span></li>`).join('')}</ul>
    <p class="note">Die kleine graue Zeile ist die offizielle Lautschrift (IPA).</p>
  </details>
  <details class="card">
    <summary><b>Einrichtung: ${esc(K.name)} sprechen auf dem iPhone</b></summary>
    <ol class="schritte">
      <li>Einstellungen → Allgemein → Tastatur → Tastaturen → Tastatur hinzufügen → <b>${esc(K.tastatur)}</b></li>
      <li>In Einstellungen → Allgemein → Tastatur die <b>Diktierfunktion</b> einschalten.</li>
      <li>In Orbit ins Antwortfeld tippen, mit der Weltkugel auf ${esc(K.tastatur)} wechseln, aufs Mikrofon tippen und sprechen.</li>
    </ol>
    <p class="note">Die Prüfung schaut, ob die Spracherkennung dich als genau diesen Text verstanden hat. Das ist ein guter Test, ersetzt aber kein menschliches Ohr.</p>
  </details>
  <details class="card">
    <summary><b>Einstellungen</b></summary>
    <label class="schalter"><input type="checkbox" data-einstellung="lautschrift" ${d.einstellungen.lautschrift ? 'checked' : ''}> Lautschrift für deutsche Ohren anzeigen</label>
    <label class="schalter"><input type="checkbox" data-einstellung="ipa" ${d.einstellungen.ipa ? 'checked' : ''}> Offizielle Lautschrift (IPA) anzeigen</label>
  </details>`;
}

async function modulAnsicht(d, plan) {
  const stand = kursStand(d, CODE);
  const m = alleModule(plan).find(x => x.id === z.modulId);
  const inhalt = await modulInhalt(CODE, m.id);
  if (!inhalt) return `${zurueck('uebersicht', 'Übersicht')}<div class="alert warn">Die Inhalte konnten nicht geladen werden. Bist du online?</div>`;
  const p = inhalt.probe;
  const pr = stand.probe[m.id];
  return `${zurueck('uebersicht', 'Übersicht')}
  <section class="card">
    <h2>${esc(m.titel)} <small>${esc(m.niveau)}</small></h2>
    <p class="note" style="margin:0 0 10px">${esc(m.beschreibung)}</p>
    <ul class="modulliste">${m.lektionen.map((l, i) => `<li>
      <button class="modulzeile" data-lektion="${i}">
        <span><span class="nr">${i + 1}</span> ${esc(l.titel)}</span>
        <span class="fortschritt">${stand.erledigt[l.id] ? '✓' : ''}</span>
      </button></li>`).join('')}</ul>
  </section>
  ${p ? `<section class="card">
    <h2>${esc(p.titel)}</h2>
    <p class="note" style="margin:0">${esc(p.einleitung)}</p>
    ${pr ? `<p class="note">Zuletzt: ${pr.richtig} von ${pr.gesamt} geschafft.</p>` : ''}
    <div class="btns">
      <button class="btn pri" data-probe="${m.id}">${pr ? 'Noch einmal üben' : 'Probegespräch starten'}</button>
      ${p.art === 'gespraech' ? `<button class="btn" data-rollenspiel="${m.id}">Freies Rollenspiel mit Claude</button>` : ''}
    </div>
    <div id="kopierMeldung"></div>
  </section>` : ''}`;
}

async function lektionAnsicht(d, plan) {
  const e = d.einstellungen;
  const m = alleModule(plan).find(x => x.id === z.modulId);
  const inhalt = await modulInhalt(CODE, m.id);
  const lektion = inhalt.lektionen[z.index];
  const meta = m.lektionen[z.index];
  const schritte = schritteDerLektion(lektion);
  const schritt = schritte[z.schritt];
  const karten = lektion.karten;
  const kopf = `${zurueck('modul', m.titel)}
    <section class="card">
      <h2>${esc(meta.titel)}</h2>
      <div class="schrittleiste">${schritte.map((s, i) =>
        `<button class="pille ${i === z.schritt ? 'an' : i < z.schritt ? 'fertig' : ''}" data-schritt="${i}">${SCHRITT_NAMEN[s]}</button>`).join('')}</div>
    </section>`;

  let inhaltHtml = '';
  if (schritt === 'hoeren') {
    inhaltHtml = `
      <section class="card"><p style="margin:0">${esc(lektion.intro)}</p>
      <p class="note">Tipp auf ein einzelnes Wort, um nur dieses zu hören.</p></section>
      ${karten.map(k => `<section class="card">${karteHtml(k, e, { gross: false })}</section>`).join('')}
      <button class="btn pri voll" data-schritt="${z.schritt + 1}">Weiter: Nachsprechen</button>`;
  } else if (schritt === 'nachsprechen' || schritt === 'verstehen') {
    const i = Math.min(z.karte || 0, karten.length - 1);
    const k = karten[i];
    const verstehen = schritt === 'verstehen';
    const aufgedeckt = !verstehen || z.aufgedeckt;
    inhaltHtml = `
      <section class="card">
        <div class="zaehler">Karte ${i + 1} von ${karten.length}</div>
        ${verstehen ? `<p class="aufgabe">Wie sagt man auf ${esc(K.name)}?</p><div class="de-gross">${esc(k.de)}</div>` : ''}
        ${aufgedeckt ? karteHtml(k, e) : ''}
        ${eingabeFeld(verstehen ? 'Auf Polnisch sprechen oder tippen …' : 'Nachsprechen oder tippen …')}
        ${rueckmeldung(z.ergebnis, z.erkannt)}
        ${verstehen && !aufgedeckt ? `<button class="mini" data-aufdecken style="margin-top:10px">Lösung zeigen</button>` : ''}
      </section>
      <div class="nav2">
        <button class="btn" data-karte="${i - 1}" ${i === 0 ? 'disabled' : ''}>Zurück</button>
        ${i < karten.length - 1
          ? `<button class="btn pri" data-karte="${i + 1}">Nächste Karte</button>`
          : `<button class="btn pri" data-schritt="${z.schritt + 1}">Weiter: ${SCHRITT_NAMEN[schritte[z.schritt + 1]]}</button>`}
      </div>`;
  } else if (schritt === 'dialog') {
    const gezeigt = z.gezeigt || [];
    inhaltHtml = `
      <section class="card">
        <p class="note" style="margin:0 0 10px">Lies den Dialog. Deine Zeilen sind verdeckt: Sag sie erst selbst laut, dann tipp zum Aufdecken.</p>
        <button class="btn" data-dialog-alles>${icon('laut')} Ganzen Dialog anhören</button>
        <div class="dialog">
          ${lektion.dialog.map((zeile, i) => {
            const du = zeile.wer === 'du';
            const offen = !du || gezeigt.includes(i);
            return `<div class="blase ${du ? 'du' : ''}">
              <div class="wer">${du ? 'Du' : 'Gegenüber'}</div>
              ${offen ? `<div class="pl" lang="pl">${woerter(zeile.pl)}</div>
                ${e.lautschrift ? `<div class="lt">${esc(zeile.lt)}</div>` : ''}
                <div class="de">${esc(zeile.de)}</div>
                <button class="mini" data-hoeren="${esc(zeile.pl)}" data-tempo="normal">Anhören</button>`
              : `<div class="de">${esc(zeile.de)}</div><button class="mini" data-zeigen="${i}">Aufdecken</button>`}
            </div>`;
          }).join('')}
        </div>
      </section>
      <button class="btn pri voll" data-schritt="${z.schritt + 1}">Weiter: Abschluss</button>`;
  } else {
    inhaltHtml = `
      <section class="card">
        <h2>Kurz wiederholen</h2>
        <p class="note" style="margin:0 0 8px">Geh die Liste einmal durch und sag dir jedes Wort laut vor. Tipp auf eine Zeile, um die Lösung zu sehen.</p>
        <ul class="list">${karten.map((k, i) => `<li class="aufdeck" data-aufdeckzeile="${i}">
          <span>${esc(k.de)}</span><span class="r loesung ${(z.gezeigt || []).includes(i) ? 'offen' : ''}" lang="pl">${esc(k.pl)}</span></li>`).join('')}</ul>
      </section>
      <button class="btn pri voll" data-abschliessen>Lektion abschließen</button>`;
  }
  return kopf + inhaltHtml;
}

async function wiederholenAnsicht(d, plan) {
  const stand = kursStand(d, CODE);
  if (!z.liste) {
    const schluessel = faelligeSchluessel(stand).sort(() => Math.random() - 0.5).slice(0, 20);
    z.liste = await kartenZuSchluesseln(CODE, plan, schluessel);
    z.i = 0;
  }
  if (z.i >= z.liste.length) {
    return `${zurueck('uebersicht', 'Übersicht')}
      <section class="card"><h2>Fertig für heute</h2>
      <p class="note" style="margin:0">${z.liste.length ? `Du hast ${z.liste.length} Karten wiederholt.` : 'Gerade ist nichts fällig.'} Karten, die noch nicht sitzen, kommen bald wieder.</p></section>`;
  }
  const { karte } = z.liste[z.i];
  return `${zurueck('uebersicht', 'Übersicht')}
    <section class="card">
      <div class="zaehler">Karte ${z.i + 1} von ${z.liste.length}</div>
      <p class="aufgabe">Wie sagt man auf ${esc(K.name)}?</p>
      <div class="de-gross">${esc(karte.de)}</div>
      ${z.aufgedeckt ? karteHtml(karte, d.einstellungen) : ''}
      ${eingabeFeld('Auf Polnisch sprechen oder tippen …')}
      ${rueckmeldung(z.ergebnis, z.erkannt)}
      <div class="btns">
        ${!z.aufgedeckt ? '<button class="mini" data-aufdecken>Lösung zeigen</button>' : ''}
        ${z.ergebnis || z.aufgedeckt ? '<button class="btn pri" data-wiederholen-weiter>Weiter</button>' : ''}
      </div>
    </section>`;
}

async function probeAnsicht(d, plan) {
  const m = alleModule(plan).find(x => x.id === z.modulId);
  const p = (await modulInhalt(CODE, m.id)).probe;
  const e = d.einstellungen;
  const liste = p.art === 'lesen' ? p.woerter : p.schritte;
  if (z.i >= liste.length) {
    const richtig = z.richtig || 0;
    return `${zurueck('modul', m.titel)}
      <section class="card"><h2>Geschafft!</h2>
        <p style="margin:0">Du hast ${richtig} von ${liste.length} ${p.art === 'lesen' ? 'Wörtern richtig vorgelesen' : 'Antworten verständlich gegeben'}.</p>
        <p class="note">${richtig === liste.length ? 'Stark! Damit kommst du in dieser Situation zurecht.' : 'Übe die Stellen, die noch gehakt haben, und versuch es später noch einmal.'}</p>
        <div class="btns"><button class="btn pri" data-probe="${m.id}">Noch einmal</button>
        ${p.art === 'gespraech' ? `<button class="btn" data-rollenspiel="${m.id}">Freies Rollenspiel mit Claude</button>` : ''}</div>
        <div id="kopierMeldung"></div>
      </section>`;
  }
  const s = liste[z.i];
  const kopf = `${zurueck('modul', m.titel)}
    <section class="card"><h2>${esc(p.titel)}</h2>
      ${z.i === 0 ? `<p class="note" style="margin:0">${esc(p.einleitung)}</p>` : ''}
      <div class="zaehler">${z.i + 1} von ${liste.length}</div></section>`;
  if (p.art === 'lesen') {
    return kopf + `<section class="card">
      <p class="aufgabe">Lies laut vor:</p>
      <div class="pl-gross" lang="pl">${esc(s.pl)}</div>
      <div class="de">${esc(s.de)}</div>
      ${z.aufgedeckt ? `${e.lautschrift ? `<div class="lt">${esc(s.lt)}</div>` : ''}${s.hinweis ? `<div class="hinweis">${esc(s.hinweis)}</div>` : ''}${hoerKnoepfe(s.pl)}` : ''}
      ${eingabeFeld('Vorlesen per Diktat …')}
      ${rueckmeldung(z.ergebnis, z.erkannt)}
      <div class="btns">
        ${!z.aufgedeckt ? '<button class="mini" data-aufdecken>Aussprache zeigen</button>' : ''}
        ${z.ergebnis || z.aufgedeckt ? '<button class="btn pri" data-probe-weiter>Weiter</button>' : ''}
      </div></section>`;
  }
  return kopf + `<section class="card">
    <div class="blase">
      <div class="wer">Gegenüber</div>
      <div class="pl" lang="pl">${woerter(s.pl)}</div>
      ${e.lautschrift && s.lt ? `<div class="lt">${esc(s.lt)}</div>` : ''}
      ${z.uebersetzung ? `<div class="de">${esc(s.de)}</div>` : ''}
      <div class="btns">
        <button class="mini" data-hoeren="${esc(s.pl)}" data-tempo="normal">Anhören</button>
        <button class="mini" data-hoeren="${esc(s.pl)}" data-tempo="langsam">Langsam</button>
        ${z.uebersetzung ? '' : '<button class="mini" data-uebersetzung>Übersetzung</button>'}
      </div>
    </div>
    <p class="aufgabe">${esc(s.aufgabe)}</p>
    ${eingabeFeld('Deine Antwort auf Polnisch …')}
    ${z.probeErgebnis === true ? `<div class="rueck ok">Verstanden!${vereinfachen(z.erkannt || '') === vereinfachen(s.beispiel) ? '' : ` So könnte man es auch sagen: „${esc(s.beispiel)}“`}</div>` : ''}
    ${z.probeErgebnis === false ? `<div class="rueck nah">Noch nicht ganz. Zum Beispiel: „${esc(s.beispiel)}“ (${esc(s.beispiel_de)})
      <div class="btns"><button class="mini" data-hoeren="${esc(s.beispiel)}" data-tempo="langsam">Beispiel anhören</button></div></div>` : ''}
    ${z.probeErgebnis != null ? '<button class="btn pri voll" data-probe-weiter style="margin-top:10px">Weiter</button>' : ''}
  </section>`;
}

/* ---------- Rollenspiel-Anweisung für Claude ---------- */

async function rollenspielText(modulId, plan) {
  const m = alleModule(plan).find(x => x.id === modulId);
  const inhalt = await modulInhalt(CODE, modulId);
  const saetze = [...new Set(inhalt.lektionen.flatMap(l => l.karten.map(k => k.pl)))];
  return `Lass uns ein Rollenspiel auf ${K.name} machen.

Szene: ${inhalt.probe.einleitung}
Thema: ${m.titel} (Niveau ${m.niveau})

Ich lerne gerade ${K.name} und bin Anfängerin. Diese Wörter und Sätze kenne ich schon:
${saetze.join(', ')}

Bitte:
- Sprich nur einfache, kurze Sätze und benutze vor allem die Wörter oben.
- Du spielst mein Gegenüber und fängst an.
- Wenn ich einen Fehler mache, korrigiere mich kurz und freundlich auf Deutsch und mach dann auf ${K.name} weiter.
- Nach etwa acht Wechseln beende das Gespräch und sag mir auf Deutsch, was gut lief und was ich üben sollte.`;
}

/* ---------- Zeichnen und Ereignisse ---------- */

async function zeichnen(container, ctx) {
  const d = await laden(ctx.speicher);
  const plan = await lehrplan(CODE);
  if (!plan) {
    container.innerHTML = '<div class="alert warn">Der Kurs konnte nicht geladen werden. Bitte einmal mit Internet öffnen, danach geht es auch offline.</div>';
    return;
  }
  const ansicht = { uebersicht, modul: modulAnsicht, lektion: lektionAnsicht, wiederholen: wiederholenAnsicht, probe: probeAnsicht }[z.ansicht] || uebersicht;
  container.innerHTML = await ansicht(d, plan);
}

function neu(ansicht, extra = {}) {
  stoppen(); schleifeText = null;
  z = { ansicht, modulId: z.modulId, ...extra };
}

/** Hinweis, wenn nichts zu hören ist (keine polnische Stimme oder Fehler). Ein Mal pro Ansicht. */
function tonHinweis(container) {
  if (container.querySelector('.ton-hinweis')) return;
  const div = document.createElement('div');
  div.className = 'alert info ton-hinweis';
  div.setAttribute('role', 'status');
  div.textContent = 'Kein Ton? Schalte den Stummschalter aus und lade unter Einstellungen → Bedienungshilfen → Gesprochene Inhalte → Stimmen eine polnische Stimme (z. B. „Zosia“).';
  container.prepend(div);
}

export default {
  id: ID,
  area: 'alltag',
  title: 'Sprachen',
  icon: 'speech',
  beschreibung: 'Polnisch und weitere Sprachen',
  status: 'probe',
  heuteRang: 40,
  schemaVersion: 1,

  migrate(daten) { return daten; },

  async render(container, ctx) {
    const neuZeichnen = async (oben = false) => { await zeichnen(container, ctx); if (oben) window.scrollTo(0, 0); };
    const speichern = async d => ctx.speicher.schreiben(ID, d, 1);

    container.onclick = async ev => {
      const t = ev.target;
      const el = sel => t.closest(sel);
      let x;

      if ((x = el('[data-hoeren]'))) {
        stoppen(); schleifeText = null;
        vorlesen(x.dataset.hoeren, K.stimme, GESCHWINDIGKEITEN[x.dataset.tempo] || GESCHWINDIGKEITEN.normal)
          .then(ok => { if (!ok || !stimmeVorhanden(K.stimme)) tonHinweis(container); });
        if (container.querySelector('[data-schleife].an')) await neuZeichnen();
        return;
      }
      if ((x = el('[data-schleife]'))) {
        if (schleifeText === x.dataset.schleife) { stoppen(); schleifeText = null; }
        else { schleifeText = x.dataset.schleife; inSchleife(schleifeText, K.stimme, GESCHWINDIGKEITEN.langsam); }
        return neuZeichnen();
      }
      if ((x = el('[data-gehe]'))) {
        const ziel = x.dataset.gehe;
        neu(ziel);
        return neuZeichnen(true);
      }
      if ((x = el('[data-modul]'))) { neu('modul', { modulId: x.dataset.modul }); return neuZeichnen(true); }
      if ((x = el('[data-weiter]'))) {
        const [modulId, index] = x.dataset.weiter.split('|');
        neu('lektion', { modulId, index: +index, schritt: 0 });
        return neuZeichnen(true);
      }
      if ((x = el('[data-lektion]'))) { neu('lektion', { index: +x.dataset.lektion, schritt: 0 }); return neuZeichnen(true); }
      if ((x = el('[data-schritt]'))) {
        stoppen(); schleifeText = null;
        z = { ansicht: 'lektion', modulId: z.modulId, index: z.index, schritt: +x.dataset.schritt, karte: 0 };
        return neuZeichnen(true);
      }
      if ((x = el('[data-karte]'))) {
        z = { ...z, karte: +x.dataset.karte, ergebnis: null, erkannt: null, aufgedeckt: false, bewertet: false };
        stoppen(); schleifeText = null;
        return neuZeichnen();
      }
      if (el('[data-aufdecken]')) {
        z.aufgedeckt = true;
        // Lösung ansehen zählt in „Verstehen“ und in der Wiederholung als „noch nicht gewusst“
        if (z.ansicht === 'lektion' || z.ansicht === 'wiederholen') await bewerten(ctx, false);
        return neuZeichnen();
      }
      if ((x = el('[data-zeigen]'))) { z.gezeigt = [...(z.gezeigt || []), +x.dataset.zeigen]; return neuZeichnen(); }
      if ((x = el('[data-aufdeckzeile]'))) {
        const i = +x.dataset.aufdeckzeile;
        z.gezeigt = (z.gezeigt || []).includes(i) ? z.gezeigt.filter(n => n !== i) : [...(z.gezeigt || []), i];
        return neuZeichnen();
      }
      if (el('[data-dialog-alles]')) {
        const plan = await lehrplan(CODE);
        const m = alleModule(plan).find(y => y.id === z.modulId);
        const lektion = (await modulInhalt(CODE, m.id)).lektionen[z.index];
        stoppen();
        for (const zeile of lektion.dialog) {
          const ok = await vorlesen(zeile.pl, K.stimme, GESCHWINDIGKEITEN.normal);
          if (!ok) break;
          await new Promise(r => setTimeout(r, 500));
        }
        return;
      }
      if (el('[data-abschliessen]')) {
        const plan = await lehrplan(CODE);
        const m = alleModule(plan).find(y => y.id === z.modulId);
        const lektion = (await modulInhalt(CODE, m.id)).lektionen[z.index];
        const d = await laden(ctx.speicher);
        const stand = kursStand(d, CODE);
        stand.erledigt[m.lektionen[z.index].id] = Date.now();
        lektionAufnehmen(stand, m.lektionen[z.index].id, lektion.karten);
        await speichern(d);
        neu('modul');
        return neuZeichnen(true);
      }
      if (el('[data-wiederholen-weiter]')) { z = { ...z, i: z.i + 1, ergebnis: null, erkannt: null, aufgedeckt: false, bewertet: false }; return neuZeichnen(); }
      if ((x = el('[data-probe]'))) { neu('probe', { modulId: x.dataset.probe, i: 0, richtig: 0 }); return neuZeichnen(true); }
      if (el('[data-uebersetzung]')) { z.uebersetzung = true; return neuZeichnen(); }
      if (el('[data-probe-weiter]')) {
        z = { ...z, i: z.i + 1, ergebnis: null, erkannt: null, aufgedeckt: false, probeErgebnis: null, uebersetzung: false, gewertet: false };
        const plan = await lehrplan(CODE);
        const p = (await modulInhalt(CODE, z.modulId)).probe;
        const n = (p.art === 'lesen' ? p.woerter : p.schritte).length;
        if (z.i >= n) {
          const d = await laden(ctx.speicher);
          kursStand(d, CODE).probe[z.modulId] = { zeit: Date.now(), richtig: z.richtig || 0, gesamt: n };
          await speichern(d);
        }
        return neuZeichnen();
      }
      if ((x = el('[data-rollenspiel]'))) {
        const text = await rollenspielText(x.dataset.rollenspiel, await lehrplan(CODE));
        const meldung = container.querySelector('#kopierMeldung');
        try {
          await navigator.clipboard.writeText(text);
          if (meldung) { meldung.className = 'rueck ok'; meldung.textContent = 'Kopiert! Öffne Claude, füge den Text ein und starte am besten den Sprachmodus.'; }
        } catch (e) {
          if (meldung) { meldung.className = ''; meldung.innerHTML = `<textarea class="eingabe" style="min-height:160px;margin-top:10px">${esc(text)}</textarea><p class="note">Markiere den Text und kopiere ihn.</p>`; }
        }
      }
    };

    container.onsubmit = async ev => {
      ev.preventDefault();
      const feld = container.querySelector('#antwortFeld');
      const antwort = feld ? feld.value : '';
      const plan = await lehrplan(CODE);
      if (z.ansicht === 'lektion' || z.ansicht === 'wiederholen') {
        let karte;
        if (z.ansicht === 'lektion') {
          const lektion = (await modulInhalt(CODE, z.modulId)).lektionen[z.index];
          karte = lektion.karten[Math.min(z.karte || 0, lektion.karten.length - 1)];
        } else {
          karte = z.liste[z.i].karte;
        }
        z.ergebnis = vergleichen(antwort, karte.pl);
        z.erkannt = antwort;
        if (z.ergebnis !== 'leer') {
          const schritt = z.ansicht === 'lektion' ? schritteDerLektion((await modulInhalt(CODE, z.modulId)).lektionen[z.index])[z.schritt] : 'wiederholen';
          if (schritt === 'verstehen' || schritt === 'wiederholen') {
            await bewerten(ctx, z.ergebnis === 'super' || z.ergebnis === 'fast');
            if (z.ergebnis === 'super' || z.ergebnis === 'fast') z.aufgedeckt = true;
          }
        }
      } else if (z.ansicht === 'probe') {
        const p = (await modulInhalt(CODE, z.modulId)).probe;
        if (!antwort.trim()) { z.ergebnis = 'leer'; return neuZeichnen(); }
        if (p.art === 'lesen') {
          const w = p.woerter[z.i];
          z.ergebnis = vergleichen(antwort, w.pl); z.erkannt = antwort;
          if (!z.gewertet && (z.ergebnis === 'super' || z.ergebnis === 'fast')) { z.richtig = (z.richtig || 0) + 1; }
          z.gewertet = true;
        } else {
          const s = p.schritte[z.i];
          const passt = antwortPasst(antwort, s.schluessel);
          z.erkannt = antwort;
          if (!z.gewertet && passt) z.richtig = (z.richtig || 0) + 1;
          z.gewertet = true;
          z.probeErgebnis = passt;
        }
      }
      await neuZeichnen();
      const neuesFeld = container.querySelector('#antwortFeld');
      if (neuesFeld && z.ergebnis !== 'super' && !z.probeErgebnis) neuesFeld.value = antwort;
    };

    container.onchange = async ev => {
      const e = ev.target.dataset.einstellung;
      if (!e) return;
      const d = await laden(ctx.speicher);
      d.einstellungen[e] = ev.target.checked;
      await speichern(d);
    };

    await zeichnen(container, ctx);
  },

  async today(ctx) {
    const plan = await lehrplan(CODE);
    if (!plan) return '';
    const d = await laden(ctx.speicher);
    const stand = kursStand(d, CODE);
    const faellig = faelligeSchluessel(stand).length;
    const naechste = naechsteLektion(plan, stand);
    if (!faellig && !naechste) return '';
    return `<section class="card">
      <div class="row" style="justify-content:space-between">
        <div class="row"><span class="ic alltag">${icon('speech')}</span>
          <div><b>${esc(K.name)}</b>
          <div class="note" style="margin:0">${faellig ? `${faellig} ${faellig === 1 ? 'Karte' : 'Karten'} zum Wiederholen` : `Nächste Lektion: ${esc(naechste.lektion.titel)}`}</div></div>
        </div>
        <a class="btn" href="#modul-sprachen" style="display:grid;place-items:center;text-decoration:none">Öffnen</a>
      </div>
    </section>`;
  }
};

/** Speichert, ob die aktuelle Karte gewusst wurde (nur einmal pro Karte und Durchgang). */
async function bewerten(ctx, gewusst) {
  if (z.bewertet) return;
  let schluessel;
  if (z.ansicht === 'wiederholen') {
    schluessel = z.liste[z.i].schluessel;
  } else {
    const plan = await lehrplan(CODE);
    const m = alleModule(plan).find(y => y.id === z.modulId);
    const lektion = (await modulInhalt(CODE, m.id)).lektionen[z.index];
    if (schritteDerLektion(lektion)[z.schritt] !== 'verstehen') return;
    const karte = lektion.karten[Math.min(z.karte || 0, lektion.karten.length - 1)];
    schluessel = kartenSchluessel(m.lektionen[z.index].id, karte);
  }
  const d = await ctx.speicher.lesen(ID, null) || structuredClone(VORGABE);
  const stand = kursStand({ kurse: d.kurse || (d.kurse = {}) }, CODE);
  d.kurse[CODE] = stand;
  stand.karten[schluessel] = beantworten(stand.karten[schluessel] || neuerStand(), gewusst);
  await ctx.speicher.schreiben(ID, d, 1);
  z.bewertet = true;
}
