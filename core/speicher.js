// Speicher-Schicht: der einzige Ort, der direkt mit der Datenbank (IndexedDB) spricht.
//
// Aufbau der Datenbank „orbit“:
//   module      – pro Modul ein Eintrag { id, schemaVersion, daten }
//   sicherungen – automatische Sicherungen vor Migrationen (die letzten 5 bleiben)
//   meta        – Kleinkram wie „letzte Sicherung am …“
//
// Module rufen nur lesen() und schreiben() auf. Sie schreiben nur ihre eigenen Daten.

const DB_NAME = 'orbit';
const DB_VERSION = 1;
const MAX_AUTO_SICHERUNGEN = 5;

let dbPromise = null;

function oeffnen() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('module')) db.createObjectStore('module', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('sicherungen')) db.createObjectStore('sicherungen', { keyPath: 'zeit' });
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function anfrage(store, modus, aktion) {
  const db = await oeffnen();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, modus);
    const req = aktion(tx.objectStore(store));
    tx.oncomplete = () => resolve(req ? req.result : undefined);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

/** Liest die Daten eines Moduls. Gibt `vorgabe` zurück, wenn noch nichts gespeichert ist. */
export async function lesen(modulId, vorgabe = null) {
  const eintrag = await anfrage('module', 'readonly', s => s.get(modulId));
  return eintrag ? eintrag.daten : vorgabe;
}

/** Speichert die Daten eines Moduls (überschreibt den bisherigen Stand dieses Moduls). */
export async function schreiben(modulId, daten, schemaVersion) {
  const alt = await anfrage('module', 'readonly', s => s.get(modulId));
  const version = schemaVersion ?? (alt ? alt.schemaVersion : 1);
  await anfrage('module', 'readwrite', s => s.put({ id: modulId, schemaVersion: version, daten }));
}

/** Liest einen Meta-Wert. */
export async function metaLesen(id, vorgabe = null) {
  const e = await anfrage('meta', 'readonly', s => s.get(id));
  return e ? e.wert : vorgabe;
}

/** Schreibt einen Meta-Wert. */
export async function metaSchreiben(id, wert) {
  await anfrage('meta', 'readwrite', s => s.put({ id, wert }));
}

/** Alle Moduldaten als ein Objekt – Grundlage für die Sicherung. */
export async function allesExportieren() {
  const eintraege = await anfrage('module', 'readonly', s => s.getAll());
  return {
    app: 'orbit',
    format: 1,
    erstellt: new Date().toISOString(),
    module: eintraege
  };
}

/** Spielt eine Sicherung wieder ein. Vorher wird der aktuelle Stand automatisch gesichert. */
export async function allesImportieren(sicherung) {
  if (!sicherung || sicherung.app !== 'orbit' || !Array.isArray(sicherung.module)) {
    throw new Error('Das ist keine gültige Orbit-Sicherung.');
  }
  await autoSicherung('vor Wiederherstellung');
  await anfrage('module', 'readwrite', s => {
    s.clear();
    for (const e of sicherung.module) {
      if (e && typeof e.id === 'string') s.put({ id: e.id, schemaVersion: e.schemaVersion || 1, daten: e.daten });
    }
  });
}

/** Legt eine interne Sicherung an (z. B. vor einer Migration). Behält nur die neuesten. */
export async function autoSicherung(grund) {
  const stand = await allesExportieren();
  await anfrage('sicherungen', 'readwrite', s => s.put({ zeit: Date.now(), grund, stand }));
  const alle = await anfrage('sicherungen', 'readonly', s => s.getAllKeys());
  const zuViel = alle.sort((a, b) => a - b).slice(0, Math.max(0, alle.length - MAX_AUTO_SICHERUNGEN));
  if (zuViel.length) await anfrage('sicherungen', 'readwrite', s => { zuViel.forEach(k => s.delete(k)); });
}

/**
 * Bringt die Daten aller Module auf deren aktuelle schemaVersion.
 * Wird beim Start aufgerufen. Vor der ersten nötigen Migration wird automatisch gesichert.
 * Daten werden dabei nie gelöscht, nur umgebaut.
 */
export async function migrieren(module) {
  const eintraege = await anfrage('module', 'readonly', s => s.getAll());
  const nachId = new Map(eintraege.map(e => [e.id, e]));
  let gesichert = false;
  for (const m of module) {
    const e = nachId.get(m.id);
    const ziel = m.schemaVersion || 1;
    if (!e || (e.schemaVersion || 1) >= ziel || typeof m.migrate !== 'function') continue;
    if (!gesichert) { await autoSicherung('vor Migration'); gesichert = true; }
    const neu = await m.migrate(e.daten, e.schemaVersion || 1);
    await anfrage('module', 'readwrite', s => s.put({ id: m.id, schemaVersion: ziel, daten: neu }));
  }
}

/** Bittet den Browser, die Daten nicht automatisch zu löschen, wenn Speicher knapp wird. */
export async function dauerhaftAnfragen() {
  try {
    if (navigator.storage && navigator.storage.persist) return await navigator.storage.persist();
  } catch (e) { /* nicht schlimm, wenn es nicht geht */ }
  return false;
}
