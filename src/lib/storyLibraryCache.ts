import { storyLibraryApi } from './storyLibraryApi';
import type {
  HomepageData,
  StoryContentSummary,
  UserLibraryData,
} from '../types/storyLibrary';

const HOMEPAGE_STORAGE_KEY = 'storyLibrary_homepage_v1';
const USER_LIB_STORAGE_PREFIX = 'storyLibrary_userLib_v1_';

let memHomepage: HomepageData | null = null;
let memUserLib: { uid: string; data: UserLibraryData } | null = null;
const memBrowse = new Map<string, { items: StoryContentSummary[]; hasMore: boolean }>();
const memDetail = new Map<string, unknown>();
let inFlightPrefetch: Promise<void> | null = null;

function safeReadStorage<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function safeWriteStorage(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota or private mode errors
  }
}

export function getCachedHomepage(): HomepageData | null {
  if (memHomepage) return memHomepage;
  const stored = safeReadStorage<HomepageData>(HOMEPAGE_STORAGE_KEY);
  if (stored && Array.isArray(stored.categories)) {
    memHomepage = stored;
    return stored;
  }
  return null;
}

export function setCachedHomepage(data: HomepageData): void {
  memHomepage = data;
  safeWriteStorage(HOMEPAGE_STORAGE_KEY, data);
}

export function getCachedUserLibrary(uid = 'default'): UserLibraryData | null {
  if (memUserLib && memUserLib.uid === uid) return memUserLib.data;
  const stored = safeReadStorage<UserLibraryData>(`${USER_LIB_STORAGE_PREFIX}${uid}`);
  if (stored && Array.isArray(stored.history)) {
    memUserLib = { uid, data: stored };
    return stored;
  }
  return null;
}

export function setCachedUserLibrary(data: UserLibraryData, uid = 'default'): void {
  memUserLib = { uid, data };
  safeWriteStorage(`${USER_LIB_STORAGE_PREFIX}${uid}`, data);
}

export function getCachedBrowse(key: string): { items: StoryContentSummary[]; hasMore: boolean } | null {
  return memBrowse.get(key) || null;
}

export function setCachedBrowse(key: string, items: StoryContentSummary[], hasMore: boolean): void {
  memBrowse.set(key, { items, hasMore });
}

export function getCachedDetail<T>(key: string): T | null {
  return (memDetail.get(key) as T | undefined) ?? null;
}

export function setCachedDetail<T>(key: string, data: T): void {
  memDetail.set(key, data);
}

export function invalidateStoryLibraryCache(): void {
  memHomepage = null;
  memBrowse.clear();
  memDetail.clear();
  try {
    localStorage.removeItem(HOMEPAGE_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function clearUserStoryLibraryCache(uid?: string): void {
  memUserLib = null;
  try {
    if (uid) {
      localStorage.removeItem(`${USER_LIB_STORAGE_PREFIX}${uid}`);
    } else {
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i);
        if (k && k.startsWith(USER_LIB_STORAGE_PREFIX)) {
          localStorage.removeItem(k);
        }
      }
    }
  } catch {
    // Ignore storage errors
  }
}

export async function prefetchStoryLibrary(uid = 'default'): Promise<void> {
  if (inFlightPrefetch) return inFlightPrefetch;
  inFlightPrefetch = (async () => {
    try {
      const [hp, lib] = await Promise.all([
        storyLibraryApi.getHomepage(),
        storyLibraryApi.getUserLibrary().catch(() => null),
      ]);
      if (hp) setCachedHomepage(hp);
      if (lib) setCachedUserLibrary(lib, uid);
    } catch {
      // Silent background prefetch
    } finally {
      inFlightPrefetch = null;
    }
  })();
  return inFlightPrefetch;
}
