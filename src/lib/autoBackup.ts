import { countBackupItems, type BackupPayload } from './backupJson';

const DB_NAME = 'radar_auto_backups_v1';
const STORE_NAME = 'monthly_snapshots';
const PREFS_KEY = 'radar_auto_backup_prefs_v1';
const FALLBACK_LS_KEY = 'radar_auto_backups_ls_v1';
const MAX_MONTHS_KEPT = 12;

export interface AutoBackupPrefs {
  enabled: boolean;
  autoDownloadFile: boolean;
}

export interface MonthlyBackupSnapshot {
  key: string; // `${householdId}::${YYYY-MM}`
  householdId: string;
  monthKey: string; // YYYY-MM
  createdAt: string; // ISO
  sizeBytes: number;
  itemCount: number;
  json: string;
}

export function getAutoBackupPrefs(): AutoBackupPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { enabled: true, autoDownloadFile: false };
    const parsed = JSON.parse(raw) as Partial<AutoBackupPrefs>;
    return {
      enabled: parsed.enabled !== false,
      autoDownloadFile: Boolean(parsed.autoDownloadFile),
    };
  } catch {
    return { enabled: true, autoDownloadFile: false };
  }
}

export function setAutoBackupPrefs(patch: Partial<AutoBackupPrefs>): AutoBackupPrefs {
  const next = { ...getAutoBackupPrefs(), ...patch };
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

function openBackupDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function readFallbackSnapshots(): MonthlyBackupSnapshot[] {
  try {
    const raw = localStorage.getItem(FALLBACK_LS_KEY);
    return raw ? (JSON.parse(raw) as MonthlyBackupSnapshot[]) : [];
  } catch {
    return [];
  }
}

function writeFallbackSnapshots(list: MonthlyBackupSnapshot[]): void {
  try {
    localStorage.setItem(FALLBACK_LS_KEY, JSON.stringify(list.slice(0, 6)));
  } catch {
    // ignore quota errors
  }
}

export async function listMonthlySnapshots(
  householdId: string
): Promise<MonthlyBackupSnapshot[]> {
  const db = await openBackupDb();
  if (!db) {
    return readFallbackSnapshots()
      .filter((s) => s.householdId === householdId)
      .sort((a, b) => b.monthKey.localeCompare(a.monthKey));
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const all = (req.result as MonthlyBackupSnapshot[]) || [];
        resolve(
          all
            .filter((s) => s.householdId === householdId)
            .sort((a, b) => b.monthKey.localeCompare(a.monthKey))
        );
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function hasSnapshotForMonth(
  householdId: string,
  monthKey: string
): Promise<boolean> {
  const list = await listMonthlySnapshots(householdId);
  return list.some((s) => s.monthKey === monthKey);
}

export async function saveMonthlySnapshot(
  householdId: string,
  monthKey: string,
  payload: BackupPayload
): Promise<MonthlyBackupSnapshot> {
  const json = JSON.stringify(payload, null, 2);
  const sizeBytes = new Blob([json]).size;
  const snapshot: MonthlyBackupSnapshot = {
    key: `${householdId}::${monthKey}`,
    householdId,
    monthKey,
    createdAt: new Date().toISOString(),
    sizeBytes,
    itemCount: countBackupItems(payload),
    json,
  };

  const db = await openBackupDb();
  if (!db) {
    const existing = readFallbackSnapshots().filter((s) => s.key !== snapshot.key);
    writeFallbackSnapshots([snapshot, ...existing]);
    return snapshot;
  }

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(snapshot);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });

  // Mantém apenas os últimos 12 meses para não acumular lixo
  const all = await listMonthlySnapshots(householdId);
  if (all.length > MAX_MONTHS_KEPT) {
    const toRemove = all.slice(MAX_MONTHS_KEPT);
    await Promise.all(toRemove.map((s) => deleteMonthlySnapshot(s.key)));
  }

  return snapshot;
}

export async function deleteMonthlySnapshot(key: string): Promise<void> {
  const db = await openBackupDb();
  if (!db) {
    const next = readFallbackSnapshots().filter((s) => s.key !== key);
    writeFallbackSnapshots(next);
    return;
  }

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export function formatSnapshotSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1).replace('.', ',')} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2).replace('.', ',')} MB`;
}
