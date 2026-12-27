import type { DownloadedBundle, StoryContentType } from '../types/storyLibrary';
import { storyLibraryApi } from './storyLibraryApi';

const DB_NAME = 'lexiquest_story_offline_v1';
const DB_VERSION = 1;
const STORE_DOWNLOADS = 'downloads';
const STORE_PENDING_SYNC = 'pending_progress_sync';

export interface PendingProgressSync {
  key: string; // `${kind}:${contentType}:${contentId}`
  kind: 'reading' | 'listening';
  payload: Record<string, unknown>;
  updatedAtMs: number;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Offline storage is not supported on this device.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_DOWNLOADS)) {
        db.createObjectStore(STORE_DOWNLOADS, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORE_PENDING_SYNC)) {
        db.createObjectStore(STORE_PENDING_SYNC, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open offline database.'));
  });
}

export function makeBundleKey(contentType: StoryContentType, contentId: string): string {
  return `${contentType}:${contentId}`;
}

export async function listDownloadedBundles(): Promise<DownloadedBundle[]> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_DOWNLOADS, 'readonly');
      const store = tx.objectStore(STORE_DOWNLOADS);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = (req.result as DownloadedBundle[]) || [];
        rows.sort((a, b) => b.downloadedAtMs - a.downloadedAtMs);
        resolve(rows);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function getDownloadedBundle(
  contentType: StoryContentType,
  contentId: string
): Promise<DownloadedBundle | null> {
  try {
    const db = await openDb();
    const key = makeBundleKey(contentType, contentId);
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_DOWNLOADS, 'readonly');
      const req = tx.objectStore(STORE_DOWNLOADS).get(key);
      req.onsuccess = () => resolve((req.result as DownloadedBundle) || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function saveDownloadedBundle(
  bundleInput: Omit<DownloadedBundle, 'key' | 'sizeBytes' | 'downloadedAtMs' | 'audioBlob'>
): Promise<DownloadedBundle> {
  const key = makeBundleKey(bundleInput.contentType, bundleInput.contentId);
  let audioBlob: Blob | null = null;

  const audioUrl = (bundleInput.item as { audioUrl?: string })?.audioUrl;
  if (audioUrl && /^https:\/\//i.test(audioUrl)) {
    try {
      const resp = await fetch(audioUrl);
      if (resp.ok) {
        const blob = await resp.blob();
        if (blob.size > 0 && blob.size <= 40 * 1024 * 1024) {
          audioBlob = blob;
        }
      }
    } catch {
      // Audio URL might block CORS; text & metadata still save cleanly offline.
    }
  }

  const jsonBytes = new Blob([JSON.stringify({ item: bundleInput.item, parts: bundleInput.parts })]).size;
  const sizeBytes = jsonBytes + (audioBlob ? audioBlob.size : 0);

  const record: DownloadedBundle = {
    key,
    contentType: bundleInput.contentType,
    contentId: bundleInput.contentId,
    item: bundleInput.item,
    parts: bundleInput.parts,
    audioBlob,
    sizeBytes,
    downloadedAtMs: Date.now(),
  };

  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_DOWNLOADS, 'readwrite');
    tx.objectStore(STORE_DOWNLOADS).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Storage quota exceeded or write failed.'));
  });
  return record;
}

export async function deleteDownloadedBundle(contentType: StoryContentType, contentId: string): Promise<void> {
  const db = await openDb();
  const key = makeBundleKey(contentType, contentId);
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_DOWNLOADS, 'readwrite');
    tx.objectStore(STORE_DOWNLOADS).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function queueOfflineProgress(item: PendingProgressSync): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_PENDING_SYNC, 'readwrite');
      tx.objectStore(STORE_PENDING_SYNC).put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore storage errors silently
  }
}

export async function flushPendingOfflineProgress(): Promise<number> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return 0;
  try {
    const db = await openDb();
    const pending: PendingProgressSync[] = await new Promise((resolve) => {
      const tx = db.transaction(STORE_PENDING_SYNC, 'readonly');
      const req = tx.objectStore(STORE_PENDING_SYNC).getAll();
      req.onsuccess = () => resolve((req.result as PendingProgressSync[]) || []);
      req.onerror = () => resolve([]);
    });

    if (pending.length === 0) return 0;
    let synced = 0;

    for (const entry of pending) {
      try {
        if (entry.kind === 'reading') {
          await storyLibraryApi.saveReadingProgress(entry.payload as Parameters<typeof storyLibraryApi.saveReadingProgress>[0]);
        } else {
          await storyLibraryApi.saveListeningProgress(entry.payload as Parameters<typeof storyLibraryApi.saveListeningProgress>[0]);
        }
        await new Promise<void>((resolve) => {
          const tx = db.transaction(STORE_PENDING_SYNC, 'readwrite');
          tx.objectStore(STORE_PENDING_SYNC).delete(entry.key);
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        });
        synced += 1;
      } catch {
        // Keep in queue for next connectivity check
      }
    }
    return synced;
  } catch {
    return 0;
  }
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
