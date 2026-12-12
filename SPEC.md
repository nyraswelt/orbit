# Orbit – Spezifikation

Stand: 12.12.2026 · Version 0.15

Diese Datei beschreibt, was die App können soll und nach welchen Regeln sie gebaut wird. Sie ist die Grundlage für jede Arbeit am Code: **Erst wird hier geändert, dann im Code.** Wer an Orbit arbeitet, Mensch oder KI, liest diese Datei zuerst.

---

## 1. Worum es geht

Orbit ist eine persönliche App für den Alltag und die Fitness einer einzelnen Nutzerin. Sie wird fast nur am iPhone genutzt, gelegentlich am PC für Übersichten und Wochenplanung. Vorerst ist Orbit nur für die Nutzerin selbst gedacht, eventuell testet ein Freund mit. Ein Eintrag im App Store ist nicht geplant.

Anlass war ein bestehendes PC-Programm eines Freundes mit ähnlichen Funktionen. Es funktioniert gut, ist aber zu verschachtelt (zu viele Klicks bis zu einem Modul) und läuft nur am PC. Orbit soll das Gegenteil sein: flach, schnell und fürs Handy gemacht.

## 2. Grundregeln

1. **Handy zuerst.** Jede Ansicht wird für die iPhone-Breite gebaut. Am PC wird sie nur breiter, nicht anders.
2. **Höchstens zwei Tipps** von der Startseite bis zu jeder Funktion.
3. **Eine App, zwei Bereiche.** Alltag und Fitness liegen in einer App und teilen sich einen gemeinsamen Speicher. Daten müssen nie von Hand zwischen Bereichen verschoben werden.
4. **Bausteine (Module).** Jede Funktion ist ein eigenes Modul. Ein neues Modul wird eingesteckt, ohne andere Module zu ändern. Was mehrere Module brauchen (z. B. die Wiederholungs-Technik), liegt einmal im Kern und wird geteilt.
5. **Daten bleiben erhalten.** Kein Update darf vorhandene Daten löschen oder unbrauchbar machen (siehe Abschnitt 5).
6. **Kostenlos im Betrieb.** Keine laufenden Kosten, keine bezahlten KI-Schnittstellen. Wo eine KI sinnvoll wäre, gibt die App einen fertigen Text zum Kopieren aus, den die Nutzerin in ihr Claude-Projekt einfügt.
7. **Privat.** Persönliche Daten (Einträge, Fotos, Körperwerte, Periode, Tagebuch) bleiben auf dem Gerät. Sie landen nie im Code-Repository.
8. **Ruhiger Ton.** Die App urteilt nicht. Hinweise sind freundlich und erklärend, nie mahnend.
9. **Rücksicht bei Körperwerten.** Zahlen wie das Gewicht lösen bei der Nutzerin schnell schlechte Gefühle aus. Körperwerte sind deshalb freiwillig und lassen sich ausblenden. Kalorien zählen ist kein Bestandteil der App (siehe 8.8).

## 3. Technik

- **Art:** Web-App (Progressive Web App), die man in Safari öffnet und über „Teilen → Zum Home-Bildschirm“ wie eine normale App ablegt.
- **Code:** einfaches HTML, CSS und JavaScript (ES-Module), ohne Build-Schritt und ohne großes Framework. So bleibt das Projekt für Einsteiger lesbar.
- **Speicher:** IndexedDB im Browser (auch für Fotos und Bilder). Eine kleine eigene Speicher-Schicht kapselt den Zugriff, sodass Module nie direkt auf die Datenbank zugreifen.
- **Offline:** Die App funktioniert ohne Internet (Service Worker).
- **Hosting:** öffentliches GitHub-Repository mit GitHub Pages (kostenlos). Fremde können den Code lesen, aber nichts verändern; die Daten der Nutzerin liegen nie im Repository. Das GitHub-Konto ist mit Zwei-Faktor-Anmeldung geschützt. Im Projekt gibt es keine Passwörter oder Schlüssel.
- **Sprachausgabe:** Web Speech API (`speechSynthesis`), Stimme passend zur Sprache (für Polnisch `pl-PL`).
- **Spracheingabe:** über die Diktierfunktion der iPhone-Tastatur in ein Textfeld (eine Web-App darf auf dem iPhone nicht zuverlässig selbst aufs Mikrofon zugreifen).

### Geplant: Umzug auf eine echte iPhone-App (Swift)

Stand 0.15, Entscheidung der Nutzerin. Orbit wird als native App in Swift (SwiftUI) neu gebaut, damit Apple Health (Puls, Schlaf, Workouts) und die Apple Watch automatisch angebunden sind, Erinnerungen zuverlässig kommen und Polnisch auch im Stummmodus zu hören ist. Die Arbeit läuft mit Claude Code auf dem MacBook der Nutzerin (Xcode); gesteuert wird vom PC aus. Details, Geräte und Reihenfolge stehen in `UEBERGABE.md`.

- **Diese Spec bleibt die Beschreibung der Funktionen.** Was in den Abschnitten 6 bis 9 steht, gilt auch für die Swift-App. Die Technik-Punkte oben (HTML, IndexedDB, Service Worker, GitHub Pages) gelten nur für die Web-App.
- **Die Web-App bleibt in Betrieb**, bis die Swift-App alles kann. Bis dahin muss das Repository **öffentlich** bleiben, sonst schaltet GitHub Pages die Seite ab (passiert am 11.12.2026: 404-Fehler).
- **Datenumzug:** Die Swift-App liest die Sicherungsdatei der Web-App (Abschnitt 9) einmal ein. JSON bleibt das Format für Sicherungen, Startdateien und den Finanzen-Ablauf.
- **Kostenloser Apple-Account:** Die App muss alle 7 Tage vom Mac neu aufs iPhone gespielt werden (drüber installieren, nie löschen, sonst sind die Daten weg). Höchstens 3 eigene Apps gleichzeitig.
- **Daten** liegen in der App auf dem iPhone; Health-Daten werden nur gelesen, nachdem die Nutzerin zugestimmt hat. Nichts davon kommt ins Repository.

### Bekannte Grenzen von Web-Apps auf dem iPhone

- **Apple Health und Apple-Kalender** lassen sich nicht direkt auslesen. Übergang über iOS-Kurzbefehle, die Daten als Text zusammenstellen, den man in Orbit einfügt. Automatisch geht das erst mit einer echten iPhone-App (dafür bräuchte man später das MacBook).
- **Benachrichtigungen** (z. B. Medikamente, Wechsel-Erinnerung) sind eingeschränkt. Bis zu einer Lösung gilt: Orbit zeigt Erinnerungen in der App an. Für feste Uhrzeiten kann die Nutzerin zusätzlich die iOS-Erinnerungen-App verwenden.
- **Daten liegen nur auf einem Gerät.** Handy und PC gleichen sich nicht automatisch ab. Deshalb gibt es Export und Import (Abschnitt 9).

## 4. Aufbau der App

Unten eine feste Leiste mit vier Tabs:

| Tab | Inhalt |
|---|---|
| **Heute** | Startseite, sammelt das Wichtigste aus beiden Bereichen |
| **Alltag** | Kacheln der Alltags-Module |
| **Fitness** | Kacheln der Fitness-Module |
| **Mehr** | Sicherung, Einstellungen, Infos |

Jedes Modul erscheint als Kachel mit Symbol, Name, Kurzbeschreibung und Status (fertig, zum Ausprobieren, geplant). Ein Tipp auf die Kachel öffnet das Modul, oben gibt es einen Zurück-Pfeil.

### Modul-Vertrag

Jedes Modul liegt in einem eigenen Ordner unter `modules/<id>/` und meldet sich mit einer Beschreibung an:

```js
export default {
  id: 'sprachen',            // eindeutig, ändert sich nie
  area: 'alltag',            // 'alltag' | 'fitness'
  title: 'Sprachen',
  icon: 'speech',
  status: 'fertig',          // 'fertig' | 'probe' | 'geplant'
  schemaVersion: 1,          // Version der Datenstruktur dieses Moduls
  migrate(data, fromVersion) { /* alte Daten auf neue Version bringen */ },
  render(container, ctx) { /* Ansicht zeichnen */ },
  today(ctx) { /* optional: Karte für „Heute“ */ },
  todayClick(event, ctx) { /* optional: Tipp auf die eigene Heute-Karte (Element mit data-heute="<id>"); true = neu zeichnen */ },
  heuteRang: 50              // optional: Reihenfolge auf „Heute“ (kleiner = weiter oben)
};
```

Eine zentrale Liste (`modules/index.js`) führt alle Module auf. Ein neues Modul = ein neuer Ordner plus ein Eintrag in dieser Liste.

### Gemeinsamer Kern (`core/`)

- `speicher.js` – Zugriff auf IndexedDB, Migrationen, Sicherung
- `wiederholung.js` – Wiederholungs-Technik für Lernkarten (genutzt von „Sprachen“ und „Lernen“)
- `sprache.js` – Vorlesen (Sprachausgabe) und Vergleich von Diktat und Zieltext
- `ui.js` – gemeinsame Bausteine wie Kacheln, Karten, Auswahlknöpfe

## 5. Daten

- Ein gemeinsamer Speicher, darin ein eigener Bereich pro Modul (`sprachen`, `zeit`, `periode` …).
- Module dürfen die Daten anderer Module **lesen** (z. B. „Heute“ liest die Periode), aber nur ihre eigenen **schreiben**.
- **Bausteine sind austauschbar:** Ein Modul wird durch eine Zeile in `modules/index.js` hinzugefügt oder entfernt. Fehlt ein Modul, hat es keine Daten oder hat es einen Fehler, laufen alle anderen weiter (die App fängt Fehler pro Modul ab). Wer Daten eines anderen Moduls liest, muss damit rechnen, dass sie fehlen. Die Daten eines entfernten Moduls bleiben im Speicher und in der Sicherung erhalten.
- Jede Datenstruktur hat eine `schemaVersion`. Ändert sich die Struktur, schreibt das Modul eine `migrate`-Funktion. Beim Start werden alte Daten automatisch umgebaut, nie gelöscht.
- Vor jeder Migration legt die App automatisch eine Sicherung an.

## 6. Bereich „Heute“

**Begrüßung (Stand 0.14):** oben mit dem Namen aus dem Profil. Einstellbar: wechselnd nach Tageszeit („Guten Morgen“ bis 11 Uhr, „Hey“ bis 18 Uhr, „Guten Abend“ danach) oder immer „Hey“. Ohne Namen nur der Gruß.

Zeigt auf einen Blick, mit Daten aus beiden Bereichen:

- **Tages-Check** (Details und Regeln in 8.1), daraus eine Empfehlung fürs Training.
- **Mondphase** mit Beleuchtung in Prozent (wird in der App berechnet, siehe 8.9).
- **Heute geplant:** Trainingseinheiten aus dem Wochenplan, angepasst an den Tages-Check.
- **Medikamente** zum Abhaken.
- **Läuft bald ab:** Vorrat mit nahem Haltbarkeitsdatum.
- **Fristen** in den nächsten Tagen.
- **Termine**, sofern über Kurzbefehl übernommen.
- **Zeiterfassung**, wenn eingestempelt, mit aktuellem Überstunden-Saldo.
- **Lernen fällig:** Anzahl der Sprachkarten (später auch Lernen), die heute zur Wiederholung anstehen.
- **Periode läuft**, mit Schnellzugriff auf „Wechsel eintragen“.

Karten ohne Inhalt werden ausgeblendet.

## 7. Bereich „Alltag“

### 7.1 Sprachen (erstes Modul)

Das Modul ist für beliebige Sprachen gebaut. Jede Sprache ist ein eigener Kurs mit eigenem Inhaltsordner (`content/sprachen/<sprachcode>/`, z. B. `pl` für Polnisch). Eine neue Sprache braucht nur neue Inhalte und eine passende Lautschrift-Regel, keinen neuen Code. Der erste Kurs ist Polnisch.

#### Kurs Polnisch

**Ziel:** Für eine Reise nach Polen (2027) sicher sprechen, fragen und verstehen. Sprechen und feste Sätze haben Vorrang, Grammatik ist zweitrangig.

**Lehrplan:** Der Orbit-Learning-Lehrplan mit 6 Niveaus (A1 bis C2), 73 Themenmodulen und 292 Lektionen (je Modul 4 Lektionen, C2 hat 13 Module). Der Lehrplan wird als `content/sprachen/pl/lehrplan.json` im Projekt abgelegt.

**Ausbau in Stufen:**
1. A1 komplett mit Inhalten (12 Module, 48 Lektionen).
2. A2 bis C2 erscheinen als Übersicht und werden nach Bedarf mit Inhalten gefüllt.

**Änderungen gegenüber der Vorlage:**
- Das Modul „Laute, Schrift & Aussprache“ wird in A1 an den Anfang gezogen.
- Reihenfolge in A1 nach Reisebedarf: Laute → Ankommen & begrüßen → Zahlen & Uhrzeit → Café & Restaurant → Unterwegs → Hotel → Hilfe & Notfälle → Über mich → Einkaufen → Reise & Ausflüge → Essen & Trinken → Alltag.
- Im Lehrplan ist pro Modul vermerkt, ob es schon Inhalte gibt (`inhalt: true`). Die Inhalte eines Moduls liegen in `content/sprachen/pl/<modul-id>.json` (Lektionen mit Karten, optional Dialog, plus Probegespräch).
- Grammatik gibt es nicht als eigene Lektion, sondern nur als freiwillige Randnotiz an einzelnen Sätzen (z. B. „Warum kawę statt kawa?“).

**Lautschrift-Regeln Polnisch (deutsch):** `sch/tsch` hart wie in „Schule“; `sch'/tsch'/dsch'` weich; `sh` stimmhaft wie J in „Journal“; `s` summend; `ß` scharf; `y` dumpfes i; `ł` wie englisches w. Betonung in GROSSBUCHSTABEN.

#### Für alle Sprachen

**Jede Karte zeigt:**
- Text in der Fremdsprache
- Lautschrift für deutsche Ohren
- offizielle Lautschrift (IPA), klein
- deutsche Bedeutung
- optional Hinweis oder Randnotiz

**Vorsprechen:** so oft und so lange wie gewünscht.
- Knopf „Anhören“, beliebig oft drückbar
- drei Geschwindigkeiten: normal, langsam, sehr langsam
- Endlosschleife: wiederholt das Wort oder den Satz mit kurzer Pause, bis die Nutzerin stoppt
- auch einzelne Wörter innerhalb eines Satzes antippbar

**Ablauf jeder Lektion:**
1. Hören
2. Nachsprechen (Diktat über die passende iPhone-Tastatur, Vergleich mit dem Zieltext)
3. Verstehen (Abfrage: Deutsch sehen, Fremdsprache sagen oder schreiben)
4. Mini-Dialog
5. Kurze Wiederholung

**Prüfung beim Nachsprechen:** exakt richtig → „Super“; nur Sonderzeichen falsch → „Fast“; Ähnlichkeit ab 75 % (Levenshtein) → „Nah dran“; sonst „Nochmal hören“. Die Prüfung testet, ob die Spracherkennung die Nutzerin verstanden hat, sie ersetzt kein menschliches Ohr.

**Wiederholung:** über `core/wiederholung.js`. Mit dem Abschluss einer Lektion kommen ihre Karten in die Wiederholung, erstmals am nächsten Tag. Danach kommen Karten nach festen Abständen wieder (1, 3, 7, 14, 30, 60 Tage). Falsch oder „Lösung zeigen“ → morgen wieder. Eine Karte gilt als sicher, wenn sie zweimal in Folge richtig war. Antworten im Schritt „Verstehen“ zählen bereits für die Wiederholung.

**Probegespräche:**
- Nach jedem Modul ein kurzes Gespräch: Die App spielt ein Gegenüber (z. B. Kellnerin), stellt Fragen in der Fremdsprache, die Nutzerin antwortet frei. Szenen werden zufällig aus dem bereits Gelernten gemischt. Geprüft wird, ob Schlüsselwörter vorkommen, nicht ein bestimmter Satz.
- Nach jedem dritten Modul ein großes Gespräch, das mehrere Situationen verbindet.
- Beim Modul „Laute“ gibt es statt eines Gesprächs eine Leseprobe (Städtenamen vorlesen).
- Jeder Schritt eines Gesprächs hat eine Aufgabe auf Deutsch (z. B. „Frag, was das kostet“). Gibt es zu einer Antwort noch keine passende Lösung, zeigt die App einen Beispielsatz zum Anhören.
- Für ein wirklich freies Gespräch erzeugt die App eine Rollenspiel-Anweisung zum Kopieren, mit Szene, Niveau und den bisher gelernten Wörtern. Die Nutzerin fügt sie in Claude ein und übt dort per Sprachmodus.

**Einrichtungshilfe:** Anleitung, wie man die Tastatur der jeweiligen Sprache und die Diktierfunktion auf dem iPhone aktiviert.

**Ton und Tempo (Stand 0.14):**
- Vor dem Vorlesen meldet Orbit den Ton dem iPhone als Medienwiedergabe (Audio-Session „playback“, wo vorhanden), damit er auch im Lautlos-Modus zu hören ist. Reicht das nicht, bleibt als letzter Schritt ein kurzer unhörbarer Ton vor dem Vorlesen (noch nicht eingebaut).
- Vor dem Vorlesen wird eine laufende Ausgabe nur abgebrochen, wenn wirklich etwas läuft, und der neue Satz startet einen Augenblick später. So wird er auf dem iPhone nicht verschluckt.
- „Langsam“ spricht mit deutlich geringerem Tempo. „Sehr langsam“ liest Wort für Wort mit kurzen Pausen, damit es unabhängig davon wirkt, ob iOS das Tempo beachtet.
- Gibt es keine polnische Stimme oder schlägt das Vorlesen fehl, erscheint der Hinweis „Kein Ton? Stummschalter aus und unter Einstellungen → Bedienungshilfen → Gesprochene Inhalte → Stimmen eine polnische Stimme laden.“

### 7.2 Zeiterfassung

Stand 0.14. Vorbild ist das Programm eines Kollegen, angepasst ans Handy. Keine Stempeluhr.

**Grundlagen aus dem Profil:** Sollzeit pro Tag (8 h), Arbeitstage (Mo–Fr), Standard-Pause (30 Min), übliche Zeiten für „Wie immer“ (Kommen 07:00, Gehen 16:05), Urlaubstage pro Jahr (20), Bundesland (NRW).

**Feiertage** rechnet Orbit selbst aus (NRW: Neujahr, Karfreitag, Ostermontag, 1. Mai, Christi Himmelfahrt, Pfingstmontag, Fronleichnam, 3. Oktober, Allerheiligen, 1. und 2. Weihnachtstag). Ein Feiertag an einem Arbeitstag senkt das Soll.

**Tagesarten**
- **Arbeit:** Kommen, Gehen, Pause (vorbelegt, an jedem Tag änderbar). Ist = Gehen − Kommen − Pause.
- **Urlaub:** zählt mit der Tagessollzeit ins Ist und zieht einen Urlaubstag ab. Keine halben Tage.
- **Krank:** zählt mit der Tagessollzeit ins Ist.
- **Bezahlte Freizeit** (Sondertage, z. B. Dezember und Karneval, wenn die Firma zu ist): zählt mit der Tagessollzeit ins Ist, kein Urlaubstag.
- **Überstundenabbau:** Soll bleibt, Ist 0.

**Ansicht**
- Oben: Überstundenkonto (Stand nach dem letzten Monatsabschluss), Saldo im laufenden Monat (Ist − Soll bis heute), Urlaub übrig im Jahr.
- Monat zum Blättern mit Soll bis heute, Ist und Saldo, dazu „Diese Woche“ als Balken.
- Monatskalender (Mo–So) mit Farbe je Tagesart, Feiertagen und Stunden. Ein Tipp öffnet den Tag zum Eintragen oder Ändern.
- **Mehrere Tage markieren:** Tage antippen, dann eine Tagesart wählen (z. B. 24.12.–03.01. bezahlte Freizeit). Wochenenden und Feiertage werden dabei übersprungen.
- **Auf „Heute“:** an Arbeitstagen ohne Eintrag ein Knopf „Wie immer“ (trägt die üblichen Zeiten ein) und „Anpassen“. Mit Eintrag: Zeiten, Ist und Plus/Minus des Tages.

**Monatsabschluss:** Das Überstundenkonto ändert sich nur hier. Orbit zeigt Ist und Soll des Monats; die Nutzerin trägt die ausgezahlten Stunden ein (vorbelegt mit dem Soll). Neues Konto = altes Konto + Ist − ausgezahlt. Beispiel: 20:00 + 165:00 − 168:00 = 17:00. Abschlüsse stehen in einer Liste; der letzte lässt sich rückgängig machen (mit Rückfrage).

**Startwerte:** Überstundenkonto zu einem Stichtag und Resturlaub für das laufende Jahr, aus der Startdatei oder von Hand. Ob Resturlaub ins nächste Jahr übertragen wird, ist noch offen; bis dahin beginnt jedes Jahr mit dem vollen Anspruch.

**Später:** Stundenzettel als PDF (vorerst im Programm des Kollegen).

**Startdatei** (JSON, nur auf dem Gerät): `{ "orbit": "zeit", "version": 1, "start": {konto, stichtag, urlaubRest: {jahr, tage}}, "tage": { "JJJJ-MM-TT": {art, kommen, gehen, pause} } }`. Beim Einspielen werden die Tage aus der Datei übernommen, vorhandene Tage mit gleichem Datum überschrieben.

Daten (`zeit`, schemaVersion 1): `{ start, tage, abschluesse: [{monat, ist, soll, ausgezahlt, vorher, nachher, t}] }` (Zeiten in Minuten).

### 7.3 Kalender

Termine per Kurzbefehl aus dem Apple-Kalender übernehmen. Zeigt, an welchen Tagen wenig Zeit fürs Training bleibt. Wochenübersicht für die Planung am PC.

### 7.4 Medikamente

Drei Arten, damit Wichtiges nicht zwischen Nebensächlichem untergeht:

- **Wichtige Medikamente** mit festen Einnahmezeiten. Auf „Heute“ abhaken; vergessene Einnahmen sind auffällig markiert.
- **Ergänzungsmittel** (Supplements) mit festen Zeiten, aber ruhiger dargestellt und freiwillig.
- **Bei Bedarf** (z. B. Ibuprofen): mit einem Tipp eintragen, welche Dosis gerade genommen wurde. Die Uhrzeit trägt die App ein.

Bei „bei Bedarf“ wird die Dosis mitgespeichert. Eine Höchstmenge pro Tag wird nicht verfolgt (Wunsch der Nutzerin).

Weitere Einstellungen pro Mittel (Stand 0.10):
- **Mehrere Dosen** (z. B. Ibuprofen 400 mg und 600 mg, oder verschiedene Allergietabletten): Bei Bedarf erscheint für jede Dosis ein eigener Knopf, ein Tipp trägt ein.
- **Am Wochenende ohne feste Zeit:** Samstag und Sonntag steht das Mittel ohne Uhrzeit in der Tagesliste und wird nie rot markiert.
- **Höchstens einmal am Tag:** Wird es am selben Tag ein zweites Mal eingetragen, erscheint ein Hinweis.
- Mittel ohne Uhrzeit, die nicht „bei Bedarf“ sind (z. B. noch nicht gekauft), stehen nur unter „Meine Mittel“; ihre Hinweise gelten trotzdem.

Zu jedem Mittel kann hinterlegt werden:
- **Eigene Hinweise** zu Unverträglichkeiten oder Einschränkungen (z. B. „nicht auf leeren Magen“). Sie stehen in der Hinweis-Liste; bei Mitteln „bei Bedarf“ erscheinen sie zusätzlich beim Eintragen.
- **„Nicht zusammen mit …“:** Verweis auf ein anderes Mittel aus der eigenen Liste. Werden beide am selben Tag eingetragen, erscheint der Hinweis.
- **„Abstand zu …“:** Verweis auf ein anderes Mittel mit Mindestabstand in Stunden (z. B. bei Mitteln, die sich gegenseitig die Aufnahme erschweren). Die App zeigt beim Eintragen, ab wann das andere Mittel wieder passt.

**Wechselwirkungen:** Die App prüft nicht selbst, denn eine verlässliche medizinische Datenbank gibt es nicht kostenlos und offline. Stattdessen:
1. Die Nutzerin gibt Claude die Liste ihrer Medikamente und Supplements.
2. Claude prüft die Kombinationen und erstellt daraus eine Hinweis-Datei im Orbit-Format (JSON).
3. Die Nutzerin spielt die Datei in der App ein; danach lassen sich die Hinweise in der App ansehen und ändern.
Die Liste und die Hinweise liegen **nur auf dem Gerät**, nie im Repository (öffentlich). Die App kennzeichnet sie als „von Claude zusammengestellt, im Zweifel in der Apotheke nachfragen“ und erinnert daran, die Prüfung bei einem neuen Mittel zu wiederholen.

Außerdem: Hinweis, wenn eine Packung zur Neige geht. Optional wird ein Bestand in Stück eingetragen; jede Einnahme zieht eins ab, ab 7 Stück erscheint „Packung geht zur Neige“.

**Bedienung (Stand 0.9)**
- **Heute-Karte:** alle festen Einnahmen des Tages, nach Uhrzeit gruppiert. Mittel mit derselben Uhrzeit bilden automatisch eine Gruppe mit dem Knopf „Alle genommen“; einzeln abhaken geht weiterhin.
- **Uhrzeit nachträglich ändern:** „Genommen“ speichert die aktuelle Uhrzeit. Ein Tipp auf den abgehakten Knopf („✓ 11:42“) klappt eine Zeile auf, in der sich die Uhrzeit ändern oder die Einnahme zurücknehmen lässt (im Modul und auf „Heute“). Wichtige Medikamente, die eine Stunde nach der geplanten Zeit noch offen sind, werden rot markiert. Sind alle erledigt, zeigt die Karte nur noch einen Haken.
- **Im Modul:** dieselbe Tagesliste, darunter „Bei Bedarf“ (ein Tipp trägt die hinterlegte Dosis mit Uhrzeit ein, die Dosis lässt sich vorher ändern), die Hinweise, „Meine Mittel“ zum Anlegen und Bearbeiten und „Eigener Hinweis“.
- Beim Abhaken prüft die App die Hinweise: Wurde ein Mittel, zu dem Abstand gehalten werden soll, vor kurzem genommen oder ist es in den nächsten Stunden geplant, erscheint ein Hinweis. Eingetragen wird trotzdem; die App verbietet nichts.

**Einnahme-Kalender (Stand 0.14):** unten im Modul eine Monatsansicht zum Blättern, nur für wichtige Medikamente mit Uhrzeit. Pro Tag: lila ✓ alle genommen, orange teilweise, roter Punkt vergessen; leer vor dem Tag, an dem das Mittel angelegt wurde, und an zukünftigen Tagen; der heutige Tag zählt erst als vergessen, wenn er vorbei ist. Darunter „Dezember: 28 von 30 Tagen genommen“. Ein Tipp auf einen Tag zeigt, was wann genommen wurde; Fehlendes lässt sich mit Uhrzeit nachtragen.
**Hinweis auf „Heute“:** Blieb gestern ein wichtiges Medikament offen, erscheint „Gestern ‹Name› nicht abgehakt“ mit „Doch genommen“ (trägt es zur geplanten Uhrzeit nach) und „Stimmt, vergessen“ (Hinweis schließen).

**Daten** (`medikamente`, schemaVersion 2):
`{ mittel: [{id, name, art: 'wichtig'|'supplement'|'bedarf', dosis, dosen: ['400 mg', '600 mg'], zeiten: ['09:00'], wochenendeFlexibel, einmalTaeglich, hinweis, bestand}], regeln: [{id, typ: 'abstand'|'nicht_zusammen', a, b, stunden, text, quelle: 'claude'|'eigen'}], einnahmen: [{id, mittel, t, tag, slot, dosis}], hinweiseStand, vergessenGesehen: ['JJJJ-MM-TT'] }`; jedes Mittel hat zusätzlich `angelegt` (Datum). Migration 1 → 2: `angelegt` = Tag der ersten Einnahme, sonst heute.

**Hinweis-Datei** (von Claude erstellt, nur auf dem Gerät): `{ "orbit": "medikamente-hinweise", "version": 1, "stand": "JJJJ-MM-TT", "mittel": [...], "regeln": [...] }`. Beim Einspielen werden Mittel über den Namen zugeordnet. Vorhandene behalten ihre Einnahmen und den Bestand; alles, was in der Datei steht (Art, Dosis, Dosen, Zeiten, Wochenende, einmal täglich, Hinweis), wird übernommen. Neue werden angelegt. Alle bisherigen Regeln mit Quelle „claude“ werden durch die neuen ersetzt, eigene Regeln bleiben.

### 7.5 Vorrat

Was ist da, wie viel, bis wann haltbar. Hinweis einige Tage vor Ablauf. Was leer ist, wandert automatisch auf die Einkaufsliste.

**Barcode scannen**, damit das Eintragen schnell geht:
- Die App öffnet die iPhone-Kamera (beim ersten Mal fragt das iPhone um Erlaubnis). Die Erkennung übernimmt eine kleine Bibliothek, die im Repository liegt, denn Safari kann Barcodes nicht von selbst lesen.
- **Produktname:** Die App fragt bei Open Food Facts nach, einer freien, kostenlosen Lebensmittel-Datenbank. Dabei wird nur die Barcode-Nummer gesendet. Ist das Produkt dort unbekannt, tippt die Nutzerin den Namen einmal ein, und Orbit merkt ihn sich für das nächste Mal.
- **Haltbarkeit:** Das Datum steht nicht im Barcode und wird nach dem Scannen eingetragen, so wie es auf der Packung steht: **TT/MM/JJ**, wobei der Tag freiwillig ist. Erlaubt sind also z. B. `03/27`, `03/2027`, `14/03/27` oder `14/03/2027`. Fehlt der Tag, gilt das Produkt bis zum Ende des Monats. Ein zweistelliges Jahr wird als 20JJ gelesen. Angezeigt wird das Datum in derselben Genauigkeit, in der es eingetragen wurde (z. B. „03/2027“).
- Wird ein vorhandenes Produkt erneut gescannt, erhöht sich die Menge. Ein Modus „Verbraucht“ zieht beim Scannen eins ab.
- Ohne Netz oder ohne Kamera geht alles auch von Hand.

### 7.6 Einkaufsliste

Befüllt sich aus dem Vorrat, eigene Einträge möglich, im Laden mit einem Tipp abhaken.

### 7.7 Dokumente

Fotos und PDFs, sortiert nach Bereichen (Auto, Wohnen, Arbeit …). Nur auf dem Gerät gespeichert.

### 7.8 Fristen

TÜV, Versicherungen, Verträge, Kündigungsfristen, mit rechtzeitiger Vorwarnung auf „Heute“.

### 7.10 Finanzen

Stand 0.14. Angelehnt an die Budget-Tabelle, die die Nutzerin mit Claude führt. Eingetragen wird von Hand oder per JSON-Datei, die Claude aus Umsatz-Screenshots erstellt. Alles bleibt auf dem Gerät; eine Verbindung zur Bank gibt es nicht.

**Kategorien:** Wohnen · Versicherungen · Abos · Gesundheit · Auto · Lebensmittel · Drogerie · Freizeit · Gastro · Sparen / Rücklagen · Schulden / Rückzahlungen · Sonstiges, dazu **Einkommen** und **Umbuchung** (zwischen eigenen Konten, zählt nicht als Ausgabe).

**Teile**
- **Einkommen pro Monat:** Gehalt in zwei Zahlungen (Pauschale, später der Rest) und sonstige Einnahmen.
- **Fixkosten:** Name, Betrag, Buchungstag, Kategorie, optional „ab“ und „bis“ (gekündigte Abos fallen nach dem Enddatum von selbst aus der Summe).
- **Budgets** pro Kategorie und Monat mit Balken: geplant und ausgegeben.
- **Buchungen:** Datum, Betrag, Text, Kategorie, optional **„davon spontan“** (Betrag, z. B. Snacks im normalen Einkauf) und „Fixkosten“ (eine abgebuchte Fixkosten-Position, damit sie nicht doppelt zählt). Schnell eintragen, bearbeiten, löschen (mit Rückfrage).
- **Monatsübersicht:** Einkommen − Fixkosten = frei verfügbar; davon variable Ausgaben; Rest. Ausgaben nach Kategorie, Summe der Spontankäufe.
- **Spartöpfe und Sparziele** als leuchtende Planetengläser (SVG, acht Farben, angelehnt an die Bilder der Nutzerin): Stand, optional Ziel; das Glas füllt sich mit Sternennebel bis zum erreichten Anteil. Ohne Ziel bleibt die Füllung dekorativ. Ein Topf kann „tabu“ sein (z. B. ein Depot): wird angezeigt, zählt aber nicht in die Summe der Rücklagen.
- **Schulden begleichen:** Restbetrag zu einem Stichmonat und monatliche Rate ab einem Monat; der Rest sinkt jeden Monat (ab dem Buchungstag) um die Rate, bis 0. Zeigt, wann es abbezahlt ist.

**Datei** (JSON, nur auf dem Gerät, nie im Repository): `{ "orbit": "finanzen", "version": 1, "einkommen": [...], "fixkosten": [...], "budgets": {...}, "buchungen": [...], "toepfe": [...], "schulden": [...], "hinweise": ["…"] }`. Alle Teile sind freiwillig. `hinweise` sind Punkte, die die Nutzerin prüfen soll (z. B. geschätzte Beträge); sie erscheinen als Karte „Bitte prüfen“ und lassen sich abhaken. Fixkosten, Töpfe und Schulden werden über den Namen zugeordnet (vorhandene aktualisiert), Buchungen werden ergänzt; doppelte Buchungen (gleiches Datum, gleicher Betrag, gleicher Text) werden übersprungen.

**Geplant (0.15, noch nicht gebaut – erst bauen, wenn die Nutzerin es freigibt)**
- **Umbuchungen mit „von“ und „nach“:** Konto oder Topf auf beiden Seiten (Girokonto oder einer der Töpfe), mit Betrag. Giro → Topf erhöht den Topf und erscheint in der Monatsrechnung als „gespart“; Topf → Giro senkt ihn und erscheint als „aus Töpfen geholt“. Hin und zurück im selben Monat gleicht sich aus. Beispiele: Giro → Notgroschen, Rücklage → Giro, Tagesgeld ↔ Giro.
- **„Geld kam aus Topf …“** bei einer Ausgabe (z. B. eine Jahresversicherung aus einem Rücklagen-Topf): legt die passende Umbuchung Topf → Giro mit an, sodass „übrig“ im Monat nicht sinkt. In echt wird erst vom Sparkonto aufs Girokonto umgebucht und dann vom Girokonto gezahlt.
- **Fixkosten verknüpfen:** Eine Fixkosten-Position kann auf einen Topf oder eine Schuld zeigen, egal welche Kategorie sie hat. Auf einen Topf: Der Topf wächst am Buchungstag um den Betrag (eine automatische Umbuchung Giro → Topf, z. B. eine monatliche Sparrate). Auf eine Schuld: Die Schuld sinkt um den Betrag; die Rate der Schuld kommt dann aus der Fixkosten-Position (z. B. eine Kreditrate). **Ändert sich der Betrag, gilt das erst ab der nächsten Buchung**; vergangene Monate bleiben, wie sie waren.
- **Sonderzahlung** bei jeder Schuld: Betrag und Datum, Geld kommt vom Girokonto oder aus einem Topf. Eine einmalige Rückzahlung (Schuld ohne Rate) wird so auf einmal beglichen.
- **Raketenreise** für jede Schuld (Entscheidung der Nutzerin, Variante A): Eine richtige Rakete (Spitze, Fenster, Flügel, Flamme, kein Dreieck) fliegt auf einer gestrichelten Bahn vom Start zum Ringplaneten „schuldenfrei“, leuchtend wie die Planetengläser, mit Sternen auf der Strecke. Fortschritt = bezahlt ÷ **Startbetrag** in Prozent, am Ziel das voraussichtliche Datum. Ohne Startbetrag gilt der Rest beim Anlegen als Start.
- Daten dafür (Ergänzung, Migration nötig): Schuld `start` (Startbetrag) und `sonderzahlungen: [{id, datum, betrag, von}]`; Fixkosten `ziel: {typ: 'topf'|'schuld', id}` und `verlauf: [{ab: 'JJJJ-MM', betrag}]`; Umbuchung `von`, `nach` (`'giro'` oder Topf-id); Buchung `ausTopf` (Topf-id).
- Startwerte der Nutzerin stehen nicht hier, sondern in ihrer privaten Finanzen-Datei.

Daten (`finanzen`, schemaVersion 1): `{ einkommen: [{id, monat, art: 'pauschale'|'rest'|'sonstig', betrag, text}], fixkosten: [{id, name, betrag, tag, kategorie, ab, bis}], budgets: {kategorie: betrag}, buchungen: [{id, datum, betrag, text, kategorie, art: 'ausgabe'|'einnahme'|'umbuchung', spontan, fix}], toepfe: [{id, name, stand, ziel, glas, stichtag, notiz, tabu}], schulden: [{id, name, rest, stichmonat, rate, ab, tag}], hinweise: [{id, text}] }`

### 7.9 Lernen (zurückgestellt)

**Stand 0.7:** Vorerst nicht in der App, da noch nicht klar ist, ob die Ausbildung kommt. Die Kachel ist ausgeblendet. Die Idee bleibt hier beschrieben und kann bei Bedarf schnell gebaut werden, weil die Wiederholungs-Technik der Sprachen schon fertig ist.

Zum Abfragen von Lernstoff, z. B. für eine Ausbildung.

- **Stapel** pro Fach oder Thema, darin Lernkarten (Frage und Antwort) und Auswahlfragen (Multiple Choice).
- **Abfrage** am Handy, auch offline, mit derselben Wiederholungs-Technik wie bei den Sprachen (`core/wiederholung.js`).
- **Fortschritt** pro Stapel: wie viele Karten sitzen, wie viele fällig sind.
- **Import:** Die Nutzerin lädt ihre Lerninhalte bei Claude hoch; Claude erstellt daraus Karten im Orbit-Format (JSON), die sie in die App importiert. Eigene Karten lassen sich auch direkt in der App anlegen.
- **Erklären lassen:** Zu jeder Karte ein Knopf „Bei Claude nachfragen“, der Frage und Antwort als Text zum Kopieren bereitstellt.

## 8. Bereich „Fitness“

Drei Säulen: **Kraft**, **Cardio**, **Mobilität**. Dazu Wochenplan, Muskel-Ampel, Periode, Körper & Fortschritt und Tagebuch.

### 8.1 Tages-Check

Ein kurzer Check pro Tag. Schnell auf „Heute“, ausführlich im Modul (Kachel „Tages-Check“ im Bereich Fitness). Stand 0.11.

**Schnell (auf „Heute“, je Frage ein Tipp)**
- **Schlafgefühl:** genau sieben Emojis in dieser Reihenfolge: 😫 😣 😞 😐 🙂 ☺️ 😁 (Werte 1–7; das sechste ist ausdrücklich ☺️).
- **Energie:** 1 bis 10 (1 = völlig erschöpft, 10 = voller Energie) als zusammenhängende Zahlenleiste in einer Reihe, ein Tipp. Kein Regler (der hätte keinen „noch nicht gewählt“-Zustand und verstellt sich beim Scrollen).
- **Zeit fürs Training heute:** Keine · Wenig (unter 30 Min.) · Normal · Viel.

**Mehr Details (freiwillig)**
- **Schlafdauer:** Unter 5 h · 5–6 h · 6–7 h · 7–8 h · Über 8 h.
- **Schlafstörungen** (Mehrfachauswahl): Keine Störungen · Schwer eingeschlafen · Oft aufgewacht · Lange zum Wiedereinschlafen · Zu früh wach · Umgebungsgeräusche · Toilettengang · Schmerzen · Gedankenkarussell · Albträume · Raumtemperatur · Sonstiges. „Keine Störungen“ schließt alle anderen aus; eine andere Wahl hebt „Keine Störungen“ auf.
- **Stress:** Niedrig · Mittel · Hoch. **Lust aufs Training:** Keine · Etwas · Viel.
- **Muskelkater** und **Schmerzen**, getrennt erfasst, dieselben 13 Bereiche von oben nach unten: Kopf · Nacken · Schultern · Brust · Arme (Bizeps, Trizeps) · Ellbogen / Handgelenke (Ellbogen, Handgelenke) · Rücken (Oberer, Mittlerer, Unterer Rücken) · Bauch · Hüfte · Po · Beine (Oberschenkel Vorderseite, Oberschenkel Rückseite, Waden) · Knie · Füße.
  - Alles sind normale Auswahl-Pills, die bei Platzmangel umbrechen; keine Tabellen, Dropdowns oder Stärke-Spalten.
  - Bereiche **ohne** Unterbereiche: wiederholtes Antippen wechselt leicht (gelb) → mittel (orange) → stark (rot) → aus.
  - Bereiche **mit** Unterbereichen klappen beim Antippen nur ihre Unterbereiche auf oder zu und zeigen, wie viele davon gewählt sind („Rücken · 2“). Die Stärke wird an jedem Unterbereich einzeln eingestellt; nichts wird vom Hauptbereich übertragen.
- **Sonstiges** (Mehrfachauswahl): Krämpfe · Erkältung oder krank · Verspannt · Kreislauf · Kopfschmerzen · Niedergeschlagenheit · Motiviert · Unmotiviert · Antriebslos · Gut gelaunt · Energie geladen · Alles gut. „Alles gut“ schließt alle anderen aus und umgekehrt.
- **Periode:** wird automatisch aus dem Periodenmodul gelesen („starke Periode“ = laufende Periode mit geschätzter Stärke heute „stark“ oder „sehr stark“).

**Empfehlung** (solange es noch kein Training in der App gibt, als kurzer Satz):
- **Ruhetag:** „Erkältung oder krank“ oder „Kreislauf“, oder keine Zeit.
- **Leichter Tag** (ein Satz weniger, Gewicht vom letzten Mal, Ausruhen ist okay): Schlafgefühl 😫 😣 😞, Energie 1–3, Krämpfe, Kopfschmerzen, starke Periode oder hoher Stress.
- **Kleine Einstiegseinheit ohne Druck** (oder Pause): keine Lust, Niedergeschlagenheit, Antriebslos oder Unmotiviert – sofern kein leichter Tag oder Ruhetag greift.
- **Starker Tag** (steigern erlaubt): Schlafgefühl 🙂 ☺️ 😁 und Energie 8–10.
- Sonst **wie geplant**. Bei „Wenig“ Zeit zusätzlich **Kurzprogramm**.
- Muskelkater mittel: in dem Bereich weniger Gewicht; stark: den Bereich auslassen. Schmerzen: belastende Übungen durch schonende ersetzen; stark: lieber pausieren.
- Motiviert, Gut gelaunt und Energie geladen ändern die Empfehlung nicht.

**Speichern:** pro Tag, zusammen mit der Mondphase (8.9). Im Modul steht der Verlauf der letzten 14 Einträge. Ein Eintrag lässt sich den ganzen Tag ändern.
Daten (`tagescheck`, schemaVersion 2): `{ tage: { 'JJJJ-MM-TT': { schlaf (1–7), energie (1–10), zeit, dauer, gestoert: [], stress, lust, kater: { bereichId: 'leicht'|'mittel'|'stark' }, schmerzen: { … }, sonstiges: [], mond } } }`.
Migration 1 → 2: Schlaf 1–5 wird zu 2–6 (sehr schlecht → 😣 … sehr gut → ☺️), Energie wird verdoppelt (3 → 6), Muskelkater und Schmerzen werden in die neue Form übertragen (alte Ortsnamen auf die neuen Bereiche; Einträge für Bereiche, die jetzt Unterbereiche haben, bleiben unter dem Hauptbereich erhalten und erscheinen in Kopie und Verlauf), „Kreislauf schwach“ heißt jetzt „Kreislauf“.

### 8.2 Krafttraining

- **Übungsdatenbank** mit Haupt- und Nebenmuskeln, Ausführungs- und Sicherheitstipps und eigenen Bildern oder Bildreihen pro Übung (keine Videos der Nutzerin).
- **Erfassung pro Satz:** Gewicht, Wiederholungen, „Wiederholungen im Tank“ (wie viele noch gegangen wären).
- **Wiederholungsbereiche:** pro Übung wählbar, Standard 12–15 oder 15–20.
- **Steigerung:** Oberes Ende des Bereichs in allen Sätzen mit Reserve geschafft → beim nächsten Mal nächstes verfügbares Gewicht, Start am unteren Ende des Bereichs. Ist der Gewichtssprung zu groß (die Wiederholungen fallen unter den Bereich), bleibt das alte Gewicht und die Wiederholungen werden schrittweise gesteigert. Zu schwer → gleich bleiben oder leichter.
- **Geräteprofile (Standard-Studio):**
  - Kurzhanteln: 1 bis 10 kg in 1-kg-Schritten, danach in 2-kg-Schritten
  - Steckgewichte (Maschinen, Kabelzug): 2,5 · 5 · 7,5 · 10 kg, danach in 5-kg-Schritten
  - Weitere Geräte und Schritte frei anlegbar
  Die App schlägt nur Gewichte vor, die es wirklich gibt.
- **Studio-Profile:** Werte und Geräteprofile pro Studio getrennt. In einem neuen Studio startet die App vorsichtig und pendelt sich über die ersten Sätze ein. Freie Gewichte gelten überall gleich.

### 8.3 Cardio & Sport

Stand 0.13. Alles wird von Hand eingetragen (Werte z. B. von der Apple Watch oder vom Display des Geräts abgelesen). Ein Kurzbefehl für die Watch kann später dazukommen.

**Für jede Einheit:** Sportart, Datum und Uhrzeit (vorbelegt mit jetzt), Dauer in Minuten, Anstrengung 1–10 (Leiste wie beim Tages-Check), Ø-Puls, optional Notiz.
Optional, eingeklappt: **Minuten pro Herzfrequenzzone 1–5**, so wie die Apple Watch sie nach dem Training anzeigt.

| Sportart | zusätzliche Felder |
|---|---|
| Spazieren | Schalter Draußen / Laufband. Draußen: Strecke (km), Höhenmeter. Laufband: Strecke (km), Steigung (%). |
| Fahrrad | Schalter Draußen / Drinnen. Strecke (km); draußen Höhenmeter. |
| Crosstrainer | optional Strecke (km) |
| Rudergerät | optional Strecke (m) und/oder Pace pro 500 m, so wie das Gerät sie anzeigt |
| Stairmaster | optional Stufen und/oder Stockwerke |
| Schwimmen | Bahnen und Bahnlänge (m, die zuletzt benutzte wird vorbelegt, anfangs 25 m; keine eigene Einstellung) |
| Badminton | nur die allgemeinen Felder |
| eigene Sportarten | nur die allgemeinen Felder; die Nutzerin legt sie selbst an |

**Berechnet, nicht getippt:** Pace in min/km (Spazieren), km/h (Fahrrad), Gesamtstrecke und Pace pro 100 m (Schwimmen). Beim Rudern ergänzt Orbit aus Dauer und einem der beiden Werte den anderen (Strecke ↔ Pace pro 500 m).

**Wochenzusammenfassung** (Montag bis Sonntag): Einheiten, Minuten, Strecke, Ø-Anstrengung und Minuten je Herzfrequenzzone. Wurden die Zonen von der Watch übertragen, zählen diese. Sonst ordnet Orbit jede Einheit über ihren Ø-Puls grob einer Zone zu (Zonen in Prozent des Maximalpulses: 50–60, 60–70, 70–80, 80–90, 90–100); dafür nutzt Orbit den eingetragenen Maximalpuls oder, solange keiner eingetragen ist, eine grobe Schätzung aus dem Alter im Profil (220 − Alter, als „geschätzt“ gekennzeichnet). Ohne beides keine Schätzung. Geschätzte Zonen werden als Schätzung beschriftet. Dazu die Minuten der letzten Wochen zum Vergleich, ohne Ziel und ohne Druck.

**Fitness-Trend:** Beim Spazieren (draußen und Laufband) zeigt Orbit Pace und Ø-Puls der letzten Einheiten nebeneinander. Sinkt der Puls bei ähnlichem Tempo, wird die Ausdauer besser.

Der Trend bei Cardio und Sport gilt immer über die ganze Zeit, unabhängig von Starttagen bei Körper & Fortschritt.
Einheiten lassen sich bearbeiten und löschen (mit Rückfrage). Kein Kalorienfeld.
Daten (`cardio`, schemaVersion 1): `{ einheiten: [{id, sport, t, dauer, anstrengung, puls, zonen: [z1..z5], ort, strecke, hoehenmeter, steigung, stufen, stockwerke, bahnen, bahnlaenge, pace500, notiz}], eigene: [{k, t}], einstellungen: {bahnlaenge, maxPuls} }`

### 8.4 Mobilität

Dehnübungen passend zu den zuletzt trainierten Muskeln. Achtet darauf, dass über die Woche keine Muskelgruppe fehlt.

### 8.5 Wochenplan (mit Muskel-Ampel)

Verteilt Kraft, Cardio, Mobilität und Ruhetage auf die Woche. Berücksichtigt Termine und Tages-Check. Schwimmen und Krafttraining wechseln sich ab.

**Muskel-Ampel** (seit 0.14 Teil des Wochenplans, keine eigene Kachel): zählt die Sätze pro Muskelgruppe in der laufenden Woche gegen einen Zielwert, aus Krafttraining, Mobilität und Cardio. Grün ab 80 %, Gelb ab 50 %, sonst Rot. Zeigt schon beim Zusammenstellen eines Plans, was zu kurz kommt oder zu viel ist.

### 8.6 (entfällt, siehe 8.5)

### 8.7 Periode

**Erfassen (Stand 0.13)**
- **Tampon:** Beim Einsetzen tippt die Nutzerin die Größe an, die Uhrzeit trägt die App ein. Größen nach Saugstärke (Tropfen 1 bis 4: Mini, Normal, Super, Super Plus). Voreingestellte Marke: Jessa (dm), änderbar.
- **Binde und Slipeinlage** sind gleichwertig und normale Einträge („Binde“, „Slipeinlage“; ein Tipp, Uhrzeit automatisch). Beide können eine Periode beginnen und lassen sich wechseln. Sie zählen **nie** zur Stärke, sie sind nur Auslaufschutz. Sie beenden keinen Tampon.
- **Tampon raus, kein neuer:** eigener Knopf, solange ein Tampon drin ist (z. B. abends, wenn nur noch eine Binde getragen wird). Damit endet die Tragedauer.
- **Nach dem Herausnehmen eines Tampons** (neuer Tampon, „Tampon raus“ oder „Periode beendet“) zwei freiwillige Fragen zu dem Tampon, der gerade herauskam:
  - Wie voll war er? **kaum · halb · voll · durchgesickert**
  - Wie sah die Binde oder Slipeinlage aus? **sauber · etwas · deutlich** (die Frage nennt, was zuletzt eingetragen wurde)
- Die Antworten werden am herausgenommenen Tampon gespeichert.
- **Einträge korrigieren:** In der Liste „Diese Periode“ öffnet ein Tipp auf einen Eintrag eine Zeile zum Ändern: Uhrzeit (auch Datum), Größe bzw. Binde/Slipeinlage, beim Tampon auch Füllgrad und Auslaufschutz. Löschen mit Rückfrage. Der letzte Eintrag lässt sich weiterhin direkt rückgängig machen.
- „Periode beendet“ schließt die laufende Periode ab. Eine neue Periode beginnt automatisch mit dem ersten Tampon, der ersten Binde oder Slipeinlage, wenn der letzte Eintrag mehr als drei Tage zurückliegt oder die vorige Periode beendet wurde.
- Die frühere eigene Liste „Schmierblutung“ entfällt; Einträge daraus werden zu normalen Binden- oder Slipeinlagen-Einträgen.

**Anzeigen**
- Aktueller Tampon: Größe, eingesetzt um, Tragedauer mit Fortschrittsbalken bis 8 Stunden. Ab 6 Stunden „bald wechseln“, ab 8 Stunden „jetzt wechseln“. Ist kein Tampon drin: was zuletzt eingetragen wurde (z. B. „Binde seit 21:10“).
- Liste aller Einträge der laufenden Periode mit Tragedauer, Füllgrad und geschätzter Stärke.
- Verlauf der laufenden Periode: pro Tag die stärkste geschätzte Stärke.
- Frühere Perioden: Beginn, Dauer in Tagen, Abstand zum vorigen Beginn (Zykluslänge). Keine Vorhersage und keine geratene Zyklusphase, da der Zyklus unregelmäßig ist.

**Stärke schätzen**
- Saugstärke (Tropfen 1 bis 4) geteilt durch Tragedauer in Stunden (mindestens eine halbe Stunde). Unter 0,5 leicht, unter 1,2 mittel, unter 2 stark, sonst sehr stark.
- Füllgrad: „kaum“ zählt ein Viertel, „halb“ die Hälfte der Saugstärke, „voll“ die ganze; „durchgesickert“ die ganze plus eine Stufe. Ohne Angabe zählt die ganze Saugstärke.
- Binde/Slipeinlage „etwas“ → eine Stufe stärker, „deutlich“ → zwei Stufen stärker (höchstens „sehr stark“).
- Die Schätzung ist ein Richtwert und wird auch so beschriftet.

**Sicherheit**
- Hinweis bei 8 Stunden Tragedauer: jetzt wechseln. Web-Apps können auf dem iPhone keine zuverlässige Erinnerung schicken; die App weist darauf hin, dass ein iPhone-Timer helfen kann.
- Warnhinweis bei sehr starker Blutung: drei Tampons der Größe Super oder Super Plus hintereinander in je höchstens 2 Stunden (vorsorgliche Wechsel mit „kaum“ oder „halb“ zählen nicht), oder zweimal hintereinander „deutlich“ beim Auslaufschutz bei höchstens 3 Stunden Tragedauer. Text: ärztlich abklären lassen; bei Schwindel, Herzrasen oder starker Schwäche sofort ärztliche Hilfe holen.

**Verknüpfungen**
- Karte auf „Heute“, solange eine Periode läuft: Periodentag, aktueller Tampon, Tragedauer, Knopf zum Modul.
- Später: Werte fließen in den Tages-Check und in die Hinweise bei der Waage ein.

**Daten** (`periode`, schemaVersion 2): `{ marke, eintraege: [ {id, typ: 'wechsel', t, groesse, fuell, auslauf} | {id, typ: 'schutz', t, mittel: 'binde'|'slipeinlage'} | {id, typ: 'raus', t} | {id, typ: 'ende', t} ] }`. `fuell` und `auslauf` beschreiben den Tampon beim Herausnehmen.
Migration 1 → 2: Die Binden-Angabe, die bisher am folgenden Wechsel stand, wandert als `auslauf` an den Tampon, den sie beschreibt; Schmierblutungs-Einträge werden zu `schutz`-Einträgen.

### 8.8 Körper & Fortschritt

Stand 0.13.

**Erfassen** (alles freiwillig, jede Messung mit Datum und Uhrzeit, vorbelegt mit jetzt):
- **Waage:** Gewicht (kg), Wasser (%), Fett (%), Muskeln (%), BMI. Ist der BMI leer und die Größe im Profil eingetragen, rechnet Orbit ihn aus (als „berechnet“ gekennzeichnet).
- **Umfänge** (cm), paarweise angeordnet, jeweils mit kurzem Hinweis, wo gemessen wird (meist an der dicksten Stelle, Taille an der schmalsten): Oberarm links · Oberarm rechts · Brust (im normalen BH) · Unterbrust · Taille · Bauch (Höhe Bauchnabel) · Hüfte · Po · Oberschenkel links · Oberschenkel rechts · Wade links · Wade rechts. (Hals seit 0.14 nicht mehr abgefragt; vorhandene Werte bleiben gespeichert.)
- **Umstände** (Mehrfachauswahl): Salzig gegessen · Viele Kohlenhydrate gestern · Spät oder viel gegessen · Wenig getrunken · Kein Toilettengang · Nur Pipi · Hartes Training gestern · Schlecht geschlafen · Andere Uhrzeit als sonst · Periode (wird automatisch vorausgewählt, wenn gerade eine Periode läuft).
- **Foto** optional (bleibt nur auf dem Gerät, wird verkleinert gespeichert; macht die Sicherungsdatei größer).

**Zeiträume, Starttag und Ziel**
- Die Nutzerin legt einen **Starttag** fest und damit einen Zeitraum, optional mit Zielen für **Gewicht, Fett und Muskeln**. Die erste Messung im Zeitraum ist der Startwert.
- Jede Messung zeigt pro Wert genau zwei Vergleiche: **zum Start** und **zum letzten Mal** (die vorige Messung mit diesem Wert), nur innerhalb des aktuellen Zeitraums. Dazu der Abstand zum Ziel.
- Ein **neuer Starttag** beginnt einen neuen Zeitraum. Der alte bleibt erhalten oder wird auf Wunsch gelöscht (mit Rückfrage, dann samt seiner Messungen).
- **Pfeile** zeigen die Richtung, neutral in Lila, nicht rot oder grün. Bewegt sich ein Wert mit Ziel auf das Ziel zu, steht ein kleines „✓ Richtung Ziel“ daneben.
- **Zahlen ausblendbar:** In den Einstellungen lassen sich die Zahlen verbergen; dann zeigt Orbit nur Pfeile. Standard: Zahlen sichtbar.
- **Ruhige Hinweise:** Ist das Gewicht seit dem letzten Mal gestiegen und sind Umstände angetippt, erscheint ein Hinweis wie „Wahrscheinlich Wasser (salzig gegessen). Das gleicht sich meist in ein paar Tagen aus.“ Ohne Umstände bei mehr als 1 kg in wenigen Tagen: „Schwankungen von 1 bis 2 kg innerhalb weniger Tage sind meist Wasser.“
- Messungen lassen sich bearbeiten und löschen (mit Rückfrage).
- Kein Kalorienzähler.

Daten (`koerper`, schemaVersion 1): `{ einstellungen: {zahlenAus}, zeitraeume: [{id, start, ziele: {gewicht, fett, muskeln}}], aktiv, messungen: [{id, t, zeitraum, waage: {gewicht, wasser, fett, muskeln, bmi}, umfaenge: {…}, umstaende: [], foto}] }`

### 8.9 Mondphase

Wird aus dem Datum berechnet und neben Schlaf, Energie und Training gespeichert, damit die Nutzerin selbst sehen kann, ob es bei ihr ein Muster gibt. Die App behauptet keinen Zusammenhang.

### 8.10 Tagebuch

Einträge mit Datum und Uhrzeit, durchsuchbar. Unter jedem Eintrag ein Knopf „Kopieren für Claude“, um ihn bei Bedarf in ein eigenes Claude-Projekt einzufügen. Keine KI-Antwort in der App.

- Oben ein Schreibfeld, darunter die Einträge, neueste zuerst. Einträge lassen sich bearbeiten und löschen (mit Rückfrage).
- **Eintragskarten (Stand 0.11):** Jede Karte zeigt Datum und Uhrzeit, ein dekoratives Weltraum-Symbol, die Mondphase des Eintragsdatums und den Text. Bis drei Zeilen steht der Text vollständig da; ist er länger, wird er auf drei Zeilen gekürzt, sanft ausgeblendet und lässt sich mit „Weiterlesen“ aufklappen. Gespeichert bleibt immer der ganze Text.
- **Symbole:** ein Set aus kleinen SVG-Grafiken (Planeten, Sterne, Sternbilder, Sternschnuppen) im Orbit-Stil, direkt im Code, offline. Jeder Eintrag bekommt beim Anlegen zufällig eines, das am Eintrag gespeichert wird und sich nie ändert; keine Tageszeit-Logik, keine Bedeutung. Bestehende Einträge bekommen beim Update einmalig eins.
- **Mondphase:** nicht zufällig, sondern aus dem Datum des Eintrags berechnet und als SVG gezeichnet (nach dem tatsächlichen Beleuchtungsgrad).
- **Aktionen:** über ein „⋯“-Menü an jeder Karte: Kopieren, Bearbeiten, Löschen (mit Rückfrage).
- **Kopieren** (früher „Kopieren für Claude“): Der Schalter „Tages-Check mitkopieren“ bleibt und behält seine Einstellung. Format:
  `TAGEBUCHEINTRAG` / Datum und Uhrzeit / Text, darunter bei eingeschaltetem Schalter `TAGES-CHECK` / Datum und je ausgefülltem Feld eine Zeile (Schlafgefühl mit dem gewählten Emoji, Energie x/10, Trainingszeit, Schlafdauer, Schlafstörungen, Stress, Lust aufs Training, Muskelkater und Schmerzen je Bereich mit Stärke, Sonstiges). Leere Felder fehlen, nichts wird ergänzt. Die Mondphase wird nicht mitkopiert.
- Auf „Heute“ eine kleine Karte mit Knopf „Schreiben“, die direkt ins Schreibfeld führt.
- Daten (`tagebuch`, schemaVersion 2): `{ eintraege: [{id, t, text, geaendert, symbol}], entwurf, mitCheck }`. Migration 1 → 2: jeder Eintrag ohne Symbol bekommt eines.

**Eintrag öffnen (Stand 0.13):**
- Ein Tipp auf eine Eintragskarte oder auf „Weiterlesen“ öffnet den Eintrag in einer eigenen Ansicht über der Liste (Schließen oben links).
- Oben rechts ein Stift zum Bearbeiten und daneben ein Mülleimer zum Löschen (mit Rückfrage; seit 0.14, vorher „⋯“). Darunter Symbol, Datum, Mondphase und der vollständige Text, dann der Schalter „Tages-Check mitkopieren“ und der Knopf „Kopieren“.
- Ganz unten der Tages-Check dieses Tages, nur zum Anschauen (keine Änderung möglich). Lange Angaben brechen um. Gibt es keinen, steht das dort.
- **Papierkorb** ganz unten in der Liste: Gelöschte Einträge landen zuerst dort, lassen sich wiederherstellen oder endgültig löschen und verschwinden nach 30 Tagen von selbst.
- Das „⋯“ an den Karten in der Liste entfällt; die Liste zeigt weiter die Drei-Zeilen-Vorschau.

## 9. Bereich „Mehr“

Reihenfolge (Stand 0.14): Profil, Sicherung, „So viel steckt in Orbit“, „Über Orbit“.

- **Profil:** Name, Geburtsdatum (daraus das Alter), Größe, Begrüßung (wechselnd oder immer „Hey“), Arbeitszeit (Sollstunden pro Tag, Arbeitstage, Standard-Pause, übliche Zeiten Kommen/Gehen, Urlaubstage, Bundesland). Alles nur auf dem Gerät. Andere Module lesen daraus: Körper die Größe für den BMI, Cardio das Alter für die Maximalpuls-Schätzung, Zeiterfassung die Arbeitszeit. Daten unter `profil`.
- **Sicherung:** alle Daten als Datei exportieren und wieder importieren. Erinnerung auf „Heute“, wenn die letzte Sicherung länger als **7 Tage** her ist, mit kurzer Erklärung („Teilen → In Dateien sichern → iCloud Drive“).
- **Einstellungen:** Körperzahlen ein/aus, Studio- und Geräteprofile, Tampon-Marke, Lautschrift ein/aus.
- **Aussehen:** Die App hat ein festes Hintergrundbild, das als Datei im Repository liegt (`img/hintergrund.webp`, optional eine dunkle Variante `img/hintergrund-dunkel.webp`). Karten und Kacheln sind deutlich durchscheinend, damit der Hintergrund gut zu erkennen ist; ein leichter Weichzeichner hält den Text lesbar. Hell, dunkel oder automatisch. Farben: Blau für den Bereich Alltag, Lila (#7c3fd6, in hellem und dunklem Modus gleich) für den Bereich Fitness. App-Symbol: Planet mit Ring (`icons/`). Alle Bilder im Repository sind öffentlich, daher keine persönlichen Fotos. Kein Text und kein Eingabefeld ragt über den Rand seiner Karte.
- **So viel steckt in Orbit:** kleine Code-Statistik (Dateien und Zeilen nach Art). Erzeugt von `tools/statistik.mjs` bei jeder Änderung, abgelegt in `core/statistik.json`.
- **Über Orbit:** Version und Änderungsliste.

**Reihenfolge der Kacheln** (je zwei nebeneinander; „frei“ = Lücke für Späteres):

| Alltag | | Fitness | |
|---|---|---|---|
| Kalender | Zeiterfassung | Tages-Check | Wochenplan |
| Finanzen | Sprachen | Krafttraining | Cardio & Sport |
| Medikamente | frei | Mobilität | Körper & Fortschritt |
| Einkaufsliste | Vorrat | Periode | Tagebuch |
| Fristen | Dokumente | | |

## 10. Reihenfolge des Baus

| Phase | Inhalt |
|---|---|
| 0 | Repository, diese Spec, Projektstruktur, GitHub Pages |
| 1 | Grundgerüst: Tabs, Modul-Liste, Kern (Speicher, Wiederholung, Sprache), Sicherung, Offline |
| 2 | Periode (vorgezogen, damit es sofort im Alltag getestet werden kann) |
| 3 | Sprachen-Modul mit Kurs Polnisch A1 vollständig, inkl. Wiederholung und Probegesprächen; danach Heute mit Tages-Check und Tagebuch |
| 4 | Krafttraining mit Übungsdatenbank, Geräteprofilen und Muskel-Ampel |
| 5 | Cardio & Sport (fertig ab 0.13), Mobilität, Wochenplan |
| 6 | Körper & Fortschritt (fertig ab 0.13) |
| 7 | Alltagsmodule: Zeiterfassung mit Überstunden- und Urlaubskonto, Medikamente, Vorrat, Einkaufsliste, Fristen, Dokumente, Kalender, Finanzen |
| 8 | Lernen, nur falls die Ausbildung kommt (zurückgestellt, siehe 7.9) |
| 9 | Umzug auf Swift: zuerst eine Mini-Test-App (Health lesen), dann Modul für Modul, dann Datenimport; Apple Watch danach (siehe 3 und `UEBERGABE.md`) |
| später | Polnisch A2 bis C2, weitere Sprachen |

## 11. Offene Entscheidungen

- **Erinnerungen:** wie zuverlässig Benachrichtigungen werden müssen, oder ob die iOS-Erinnerungen-App reicht.
- **Reisetermin Polen**, um die A1-Lektionen passend zu takten.
- **Resturlaub ins neue Jahr übertragen?** Bis zur Klärung beginnt jedes Jahr mit dem vollen Anspruch (7.2).
- **Polnisch im Stummmodus:** Ob der Medien-Weg der Web-App hilft, ist auf dem iPhone noch nicht bestätigt. In der Swift-App wird es über die Audio-Einstellung gelöst.
- **Xcode-Version:** Xcode 26 unterstützt iOS 27 offiziell nicht. Erst testen, ob die Mini-Test-App startet, sonst Xcode 27.2 oder 26.6 (siehe `UEBERGABE.md`).

## 12. Arbeitsweise mit KI (Claude Code oder Codex)

1. Vor jeder Aufgabe diese Spec lesen, beim Umzug auf Swift zusätzlich `UEBERGABE.md`.
2. Neue Wünsche oder Änderungen zuerst hier eintragen, dann umsetzen. Die Versionsnummer oben wird erhöht.
3. In kleinen Schritten arbeiten: ein Modul oder eine Funktion pro Schritt.
4. Jeden Schritt in einfachem Deutsch erklären: was wurde gemacht, warum, und wie man es ausprobiert. Die Nutzerin programmiert nicht selbst und will verstehen, was passiert.
5. Nie vorhandene Daten löschen; jede Strukturänderung braucht eine Migration.
6. Immer in iPhone-Breite prüfen.
7. Keine persönlichen Daten, Fotos, Sicherungsdateien, Passwörter oder Schlüssel ins Repository.
