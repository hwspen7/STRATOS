import { measure, type FlightArchive } from './flightRecorder';

export interface SavedArchiveMeta {
  id: string;
  name: string;
  createdAt: string;
  aircraftIcao: string | null;
  sampleCount: number;
  durationSeconds: number;
  maxAltitude: number | null;
  maxIas: number | null;
  eventCount: number;
}

export interface SavedArchiveRecord {
  meta: SavedArchiveMeta;
  archive: FlightArchive;
}

const DB_NAME = 'xmc-fdr-db';
const DB_VERSION = 1;
const STORE_NAME = 'archives';

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined' && indexedDB !== null;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open FDR storage'));
  });
}

function buildMeta(id: string, archive: FlightArchive, name?: string): SavedArchiveMeta {
  const stats = measure(archive.samples);
  const stamp = new Date(archive.createdAt || Date.now()).toISOString().replace('T', ' ').slice(5, 16);
  const label = name?.trim() || `${archive.aircraftIcao || 'FLIGHT'} · ${stamp}Z`;
  return {
    id,
    name: label,
    createdAt: archive.createdAt || new Date().toISOString(),
    aircraftIcao: archive.aircraftIcao,
    sampleCount: archive.samples.length,
    durationSeconds: stats.durationSeconds,
    maxAltitude: stats.maxAltitude,
    maxIas: stats.maxIas,
    eventCount: archive.events.length,
  };
}

export async function listSavedArchives(): Promise<SavedArchiveMeta[]> {
  if (!hasIndexedDb()) return [];
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => {
      const rows = (req.result as Array<{ id: string; meta?: SavedArchiveMeta }>)
        .map((r) => r.meta)
        .filter((m): m is SavedArchiveMeta => !!m)
        .sort((a, b) => (b.createdAt > a.createdAt ? 1 : b.createdAt < a.createdAt ? -1 : 0));
      resolve(rows);
    };
    req.onerror = () => reject(req.error ?? new Error('Failed to list FDR archives'));
    tx.oncomplete = () => db.close();
  });
}

export async function getSavedArchive(id: string): Promise<SavedArchiveRecord | null> {
  if (!hasIndexedDb()) return null;
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(id);
    req.onsuccess = () => {
      const row = req.result as { id: string; meta: SavedArchiveMeta; archive: FlightArchive } | undefined;
      resolve(row ? { meta: row.meta, archive: row.archive } : null);
    };
    req.onerror = () => reject(req.error ?? new Error('Failed to read FDR archive'));
    tx.oncomplete = () => db.close();
  });
}

export async function saveFlightArchive(
  archive: FlightArchive,
  opts?: { id?: string; name?: string }
): Promise<SavedArchiveMeta> {
  const id = opts?.id || `fdr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const meta = buildMeta(id, archive, opts?.name);
  if (!hasIndexedDb()) return meta;
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put({ id, meta, archive });
    tx.oncomplete = () => {
      db.close();
      resolve(meta);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed to save FDR archive'));
    };
  });
}

export async function deleteSavedArchive(id: string): Promise<void> {
  if (!hasIndexedDb()) return;
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed to delete FDR archive'));
    };
  });
}
