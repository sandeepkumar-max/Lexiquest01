const admin = require('firebase-admin');
const { seedStarterLibrary } = require('./starterSeed');

const COLLECTIONS = {
  CATEGORIES: 'story_categories',
  STORIES: 'stories',
  SERIES: 'story_series',
  EPISODES: 'series_episodes',
  NOVELS: 'novels',
  CHAPTERS: 'novel_chapters',
  AUDIO: 'audio_stories',
  BOOKMARKS: 'user_bookmarks',
  READING_PROGRESS: 'user_reading_progress',
  LISTENING_PROGRESS: 'user_listening_progress',
  FEATURED: 'featured_content',
  TAGS: 'story_tags',
  LEGACY_DAILY: 'daily_stories',
};

const VALID_TYPES = new Set(['short_story', 'series', 'novel', 'audio_story']);
const VALID_DIFFICULTIES = new Set(['beginner', 'intermediate', 'advanced']);

const DEFAULT_CATEGORIES = [
  { id: 'cat_motivation', name: 'Motivation', slug: 'motivation', icon: 'flag', description: 'Inspiring tales of grit, focus, and achievement.', displayOrder: 1, isActive: true },
  { id: 'cat_friendship', name: 'Friendship', slug: 'friendship', icon: 'users', description: 'Heartwarming stories about loyalty and bond.', displayOrder: 2, isActive: true },
  { id: 'cat_life_lessons', name: 'Life Lessons', slug: 'life-lessons', icon: 'sprout', description: 'Meaningful reflections and everyday wisdom.', displayOrder: 3, isActive: true },
  { id: 'cat_science', name: 'Science', slug: 'science', icon: 'flask', description: 'Curiosity, discovery, and future worlds.', displayOrder: 4, isActive: true },
  { id: 'cat_mystery', name: 'Mystery', slug: 'mystery', icon: 'search', description: 'Clues, suspense, and clever twists.', displayOrder: 5, isActive: true },
  { id: 'cat_emotion', name: 'Emotion', slug: 'emotion', icon: 'heart', description: 'Stories that touch the heart and spark empathy.', displayOrder: 6, isActive: true },
  { id: 'cat_adventure', name: 'Adventure', slug: 'adventure', icon: 'compass', description: 'Journeys across unknown lands and challenges.', displayOrder: 7, isActive: true },
  { id: 'cat_daily_life', name: 'Daily Life', slug: 'daily-life', icon: 'sun', description: 'Relatable moments from everyday living.', displayOrder: 8, isActive: true },
  { id: 'cat_inspirational', name: 'Inspirational', slug: 'inspirational', icon: 'sparkles', description: 'Real courage and uplifting breakthroughs.', displayOrder: 9, isActive: true },
  { id: 'cat_education', name: 'Education', slug: 'education', icon: 'graduation-cap', description: 'Learn English vocabulary and ideas naturally.', displayOrder: 10, isActive: true },
];

function slugify(str) {
  return String(str || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'item';
}

function toMs(val) {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (val && typeof val.toMillis === 'function') return val.toMillis();
  if (val && typeof val._seconds === 'number') return val._seconds * 1000;
  return 0;
}

function sanitizeImageUrl(url) {
  const raw = String(url || '').trim();
  if (!raw) return '';
  if (/^(https:\/\/|data:image\/)/i.test(raw) && raw.length <= 500000) return raw;
  return '';
}

function sanitizeAudioUrl(url) {
  const raw = String(url || '').trim();
  if (!raw) return '';
  if (/^https:\/\//i.test(raw) && raw.length <= 2000) return raw;
  return '';
}

function sanitizeWords(rawWords) {
  if (!Array.isArray(rawWords)) return [];
  return rawWords
    .filter((w) => w && typeof w.word === 'string' && typeof w.meaning === 'string')
    .map((w) => ({
      word: w.word.trim().slice(0, 60),
      meaning: w.meaning.trim().slice(0, 160),
    }))
    .filter((w) => w.word && w.meaning)
    .slice(0, 30);
}

function sanitizeTags(rawTags) {
  if (!Array.isArray(rawTags)) return [];
  const seen = new Set();
  const out = [];
  for (const t of rawTags) {
    const clean = String(t || '').trim().slice(0, 32);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= 10) break;
  }
  return out;
}

function estimateReadingMinutes(content) {
  const words = String(content || '').trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 150));
}

function collectionForType(contentType) {
  switch (contentType) {
    case 'short_story': return COLLECTIONS.STORIES;
    case 'series': return COLLECTIONS.SERIES;
    case 'novel': return COLLECTIONS.NOVELS;
    case 'audio_story': return COLLECTIONS.AUDIO;
    default: return null;
  }
}

function mapContentSummary(docSnap, contentType) {
  const d = docSnap.data() || {};
  return {
    id: docSnap.id,
    title: d.title || 'Untitled',
    slug: d.slug || slugify(d.title),
    description: d.description || d.hindiSummary || '',
    coverImage: d.coverImage || d.imageUrl || '',
    bannerImage: d.bannerImage || d.coverImage || '',
    contentType,
    categoryId: d.categoryId || 'cat_motivation',
    categoryName: d.categoryName || d.category || 'Motivation',
    tags: Array.isArray(d.tags) ? d.tags : [],
    author: d.author || 'LexiQuest Editorial',
    narrator: d.narrator || '',
    difficulty: VALID_DIFFICULTIES.has(d.difficulty) ? d.difficulty : 'beginner',
    readingDurationMin: Number(d.readingDurationMin) || 3,
    durationSec: Number(d.durationSec) || 0,
    totalEpisodes: Number(d.totalEpisodes) || 0,
    totalChapters: Number(d.totalChapters) || 0,
    unlockMode: d.unlockMode === 'sequential' ? 'sequential' : 'all',
    published: d.published !== false,
    featured: Boolean(d.featured),
    trending: Boolean(d.trending),
    createdAtMs: toMs(d.createdAtMs || d.createdAt),
    updatedAtMs: toMs(d.updatedAtMs || d.updatedAt),
  };
}

function mapLegacyDailyStory(docSnap) {
  const d = docSnap.data() || {};
  const content = String(d.content || '');
  const catName = String(d.category || 'Motivation');
  return {
    id: `legacy_${docSnap.id}`,
    legacyId: docSnap.id,
    title: d.title || 'Daily Story',
    slug: slugify(d.title || docSnap.id),
    description: d.hindiSummary || content.slice(0, 140),
    coverImage: d.imageUrl || '',
    bannerImage: d.imageUrl || '',
    contentType: 'short_story',
    categoryId: `cat_${slugify(catName).replace(/-/g, '_')}`,
    categoryName: catName,
    tags: [catName, 'Daily'],
    author: d.source === 'admin' ? 'LexiQuest Editorial' : 'LexiQuest AI',
    difficulty: 'beginner',
    readingDurationMin: estimateReadingMinutes(content),
    content,
    hindiSummary: d.hindiSummary || '',
    words: Array.isArray(d.words) ? d.words : [],
    audioUrl: '',
    published: true,
    featured: false,
    trending: false,
    createdAtMs: toMs(d.createdAtMs || d.createdAt),
    updatedAtMs: toMs(d.updatedAt || d.createdAt),
  };
}

function createStoryLibraryHandler({
  db,
  requireUser,
  isAdminUser,
  enforceRateLimit,
  getCache,
  setCache,
  invalidateCachePrefix,
  assertSafeDocId,
  httpError,
}) {
  async function ensureSeedCategories() {
    const cached = getCache('sl:categories:all');
    if (cached) return cached;

    const snap = await db.collection(COLLECTIONS.CATEGORIES).get();
    if (snap.empty) {
      const batch = db.batch();
      const nowMs = Date.now();
      for (const cat of DEFAULT_CATEGORIES) {
        batch.set(db.doc(`${COLLECTIONS.CATEGORIES}/${cat.id}`), {
          ...cat,
          coverImage: '',
          contentCount: 0,
          createdAtMs: nowMs,
          updatedAtMs: nowMs,
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
      }
      await batch.commit();
      const seeded = DEFAULT_CATEGORIES.map((c) => ({ ...c, coverImage: '', contentCount: 0 }));
      setCache('sl:categories:all', seeded, 5 * 60 * 1000);
      return seeded;
    }

    const categories = snap.docs
      .map((doc) => {
        const d = doc.data() || {};
        return {
          id: doc.id,
          name: d.name || 'Category',
          slug: d.slug || slugify(d.name),
          icon: d.icon || 'book-open',
          coverImage: d.coverImage || '',
          description: d.description || '',
          displayOrder: Number(d.displayOrder) || 99,
          isActive: d.isActive !== false,
          contentCount: Number(d.contentCount) || 0,
        };
      })
      .sort((a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name));

    setCache('sl:categories:all', categories, 5 * 60 * 1000);
    return categories;
  }

  async function syncLegacyDailyStoriesToStories() {
    const markerRef = db.doc(`${COLLECTIONS.FEATURED}/legacy_migrated_v1`);
    const marker = await markerRef.get();
    if (marker.exists) return;

    const legacySnap = await db.collection(COLLECTIONS.LEGACY_DAILY).limit(100).get();
    if (legacySnap.empty) {
      await markerRef.set({ migratedAtMs: Date.now(), count: 0 }, { merge: true });
      return;
    }

    const catLookup = {
      motivation: { id: 'cat_motivation', name: 'Motivation' },
      friendship: { id: 'cat_friendship', name: 'Friendship' },
      life: { id: 'cat_life_lessons', name: 'Life Lessons' },
      'life lessons': { id: 'cat_life_lessons', name: 'Life Lessons' },
      science: { id: 'cat_science', name: 'Science' },
      mystery: { id: 'cat_mystery', name: 'Mystery' },
      horror: { id: 'cat_mystery', name: 'Mystery' },
      emotion: { id: 'cat_emotion', name: 'Emotion' },
      adventure: { id: 'cat_adventure', name: 'Adventure' },
      comedy: { id: 'cat_daily_life', name: 'Daily Life' },
      'daily life': { id: 'cat_daily_life', name: 'Daily Life' },
      inspirational: { id: 'cat_inspirational', name: 'Inspirational' },
      education: { id: 'cat_education', name: 'Education' },
    };

    const batch = db.batch();
    let count = 0;
    const nowMs = Date.now();

    for (const ldoc of legacySnap.docs) {
      const d = ldoc.data() || {};
      const title = String(d.title || '').trim();
      const content = String(d.content || '').trim();
      if (!title || !content) continue;

      const targetId = `legacy_${ldoc.id}`;
      const existing = await db.doc(`${COLLECTIONS.STORIES}/${targetId}`).get();
      if (existing.exists) continue;

      const rawCat = String(d.category || 'Motivation').trim();
      const catMapped = catLookup[rawCat.toLowerCase()] || { id: 'cat_motivation', name: rawCat || 'Motivation' };
      const createdAtMs = toMs(d.createdAtMs || d.createdAt) || nowMs;
      const isManualAdmin = d.source === 'admin';

      batch.set(db.doc(`${COLLECTIONS.STORIES}/${targetId}`), {
        id: targetId,
        legacyId: ldoc.id,
        title,
        slug: slugify(title),
        description: String(d.hindiSummary || content.slice(0, 140)).trim(),
        coverImage: sanitizeImageUrl(d.imageUrl || ''),
        contentType: 'short_story',
        categoryId: catMapped.id,
        categoryName: catMapped.name,
        tags: [catMapped.name, isManualAdmin ? 'Editorial' : 'Daily'],
        author: isManualAdmin ? 'LexiQuest Admin' : 'LexiQuest AI',
        difficulty: 'beginner',
        readingDurationMin: estimateReadingMinutes(content),
        content,
        hindiSummary: String(d.hindiSummary || '').trim(),
        words: sanitizeWords(d.words),
        audioUrl: '',
        published: true,
        featured: isManualAdmin,
        trending: true,
        createdAtMs,
        updatedAtMs: nowMs,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      }, { merge: true });
      count += 1;
    }

    batch.set(markerRef, { migratedAtMs: nowMs, count }, { merge: true });
    await batch.commit();
  }

  async function loadAllPublishedCatalog() {
    const cached = getCache('sl:catalog:published');
    if (cached) return cached;

    await Promise.all([
      seedStarterLibrary(db, COLLECTIONS, false),
      syncLegacyDailyStoriesToStories(),
    ]);

    const [storiesSnap, seriesSnap, novelsSnap, audioSnap] = await Promise.all([
      db.collection(COLLECTIONS.STORIES).where('published', '==', true).limit(200).get(),
      db.collection(COLLECTIONS.SERIES).where('published', '==', true).limit(200).get(),
      db.collection(COLLECTIONS.NOVELS).where('published', '==', true).limit(200).get(),
      db.collection(COLLECTIONS.AUDIO).where('published', '==', true).limit(200).get(),
    ]);

    const items = [
      ...storiesSnap.docs.map((d) => mapContentSummary(d, 'short_story')),
      ...seriesSnap.docs.map((d) => mapContentSummary(d, 'series')),
      ...novelsSnap.docs.map((d) => mapContentSummary(d, 'novel')),
      ...audioSnap.docs.map((d) => mapContentSummary(d, 'audio_story')),
    ];

    items.sort((a, b) => b.createdAtMs - a.createdAtMs);
    setCache('sl:catalog:published', items, 2 * 60 * 1000);
    return items;
  }

  async function getHomepageConfig() {
    const cached = getCache('sl:homepage_config');
    if (cached) return cached;
    const snap = await db.doc(`${COLLECTIONS.FEATURED}/homepage_config`).get();
    const d = snap.exists ? (snap.data() || {}) : {};
    const config = {
      featuredItems: Array.isArray(d.featuredItems) ? d.featuredItems : [],
      trendingItems: Array.isArray(d.trendingItems) ? d.trendingItems : [],
      popularCategoryIds: Array.isArray(d.popularCategoryIds) ? d.popularCategoryIds : [],
      sectionVisibility: {
        hero: d.sectionVisibility?.hero !== false,
        contentTypes: d.sectionVisibility?.contentTypes !== false,
        categories: d.sectionVisibility?.categories !== false,
        featured: d.sectionVisibility?.featured !== false,
        continueReading: d.sectionVisibility?.continueReading !== false,
        trending: d.sectionVisibility?.trending !== false,
      },
    };
    setCache('sl:homepage_config', config, 2 * 60 * 1000);
    return config;
  }

  async function syncTagsIndex(tags) {
    if (!Array.isArray(tags) || tags.length === 0) return;
    const batch = db.batch();
    const nowMs = Date.now();
    for (const tag of tags) {
      const slug = slugify(tag);
      batch.set(
        db.doc(`${COLLECTIONS.TAGS}/${slug}`),
        {
          id: slug,
          name: tag,
          slug,
          updatedAtMs: nowMs,
          count: admin.firestore.FieldValue.increment(1),
        },
        { merge: true }
      );
    }
    await batch.commit().catch(() => {});
  }

  async function optionalUser(req) {
    const header = String(req.get('authorization') || '');
    if (!header.startsWith('Bearer ')) return null;
    try {
      return await requireUser(req);
    } catch {
      return null;
    }
  }

  async function fetchProgressSummaryForUser(uid) {
    const [readSnap, listenSnap, bookmarkSnap] = await Promise.all([
      db.collection(COLLECTIONS.READING_PROGRESS).where('uid', '==', uid).get(),
      db.collection(COLLECTIONS.LISTENING_PROGRESS).where('uid', '==', uid).get(),
      db.collection(COLLECTIONS.BOOKMARKS).where('uid', '==', uid).get(),
    ]);

    const reading = readSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const listening = listenSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const bookmarks = bookmarkSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    return { reading, listening, bookmarks };
  }

  return async function handleStoryLibrary(req, res) {
    const action = String(req.body?.action || '').trim();
    if (!action) throw httpError(400, 'INVALID_ACTION', 'Action is required.');

    // Public endpoints allow optional auth; User & Admin endpoints require auth.
    const PUBLIC_ACTIONS = new Set([
      'getCategories',
      'getHomepage',
      'getContentByType',
      'getByCategory',
      'getFeatured',
      'getTrending',
      'getStoryDetails',
      'getSeriesDetails',
      'getSeriesEpisodes',
      'getNovelDetails',
      'getNovelChapters',
      'getAudioStoryDetails',
      'searchStories',
    ]);

    const USER_ACTIONS = new Set([
      'toggleBookmark',
      'getBookmarks',
      'saveReadingProgress',
      'getReadingHistory',
      'saveListeningProgress',
      'getContinueReading',
      'getCompletedContent',
      'getUserLibrary',
      'getDownloadPayload',
    ]);

    let token = null;
    if (PUBLIC_ACTIONS.has(action)) {
      token = await optionalUser(req);
    } else {
      token = await requireUser(req);
    }

    const rateKey = token ? `uid:sl:${token.uid}` : `ip:sl:${req.ip || 'unknown'}`;
    enforceRateLimit(rateKey, 90, 60_000);

    // =========================================================
    // PUBLIC APIs
    // =========================================================
    if (action === 'getCategories') {
      const [categories, catalog] = await Promise.all([ensureSeedCategories(), loadAllPublishedCatalog()]);
      const counts = new Map();
      for (const item of catalog) {
        counts.set(item.categoryId, (counts.get(item.categoryId) || 0) + 1);
      }
      const includeInactive = Boolean(req.body?.includeInactive) && token && isAdminUser(token);
      const result = categories
        .filter((c) => includeInactive || c.isActive)
        .map((c) => ({ ...c, contentCount: counts.get(c.id) || 0 }));
      return res.json({ categories: result });
    }

    if (action === 'getHomepage') {
      const [categories, catalog, config] = await Promise.all([
        ensureSeedCategories(),
        loadAllPublishedCatalog(),
        getHomepageConfig(),
      ]);

      const counts = new Map();
      const typeCounts = { short_story: 0, series: 0, novel: 0, audio_story: 0 };
      const byKey = new Map();

      for (const item of catalog) {
        counts.set(item.categoryId, (counts.get(item.categoryId) || 0) + 1);
        if (typeCounts[item.contentType] !== undefined) typeCounts[item.contentType] += 1;
        byKey.set(`${item.contentType}:${item.id}`, item);
      }

      const activeCategories = categories
        .filter((c) => c.isActive)
        .map((c) => ({ ...c, contentCount: counts.get(c.id) || 0 }));

      let featured = [];
      if (config.featuredItems.length > 0) {
        featured = config.featuredItems
          .map((ref) => byKey.get(`${ref.contentType}:${ref.contentId}`))
          .filter(Boolean);
      }
      if (featured.length === 0) {
        featured = catalog.filter((i) => i.featured).slice(0, 6);
      }
      if (featured.length === 0) {
        featured = catalog.slice(0, 4);
      }

      let trending = [];
      if (config.trendingItems.length > 0) {
        trending = config.trendingItems
          .map((ref) => byKey.get(`${ref.contentType}:${ref.contentId}`))
          .filter(Boolean);
      }
      if (trending.length === 0) {
        trending = catalog.filter((i) => i.trending).slice(0, 10);
      }
      if (trending.length === 0) {
        trending = catalog.slice(0, 8);
      }

      return res.json({
        categories: activeCategories,
        featured,
        trending,
        typeCounts,
        sectionVisibility: config.sectionVisibility,
      });
    }

    if (action === 'getContentByType') {
      const contentType = String(req.body?.contentType || '').trim();
      if (!VALID_TYPES.has(contentType)) throw httpError(400, 'INVALID_TYPE', 'Invalid content type.');
      const page = Math.max(1, Number(req.body?.page) || 1);
      const limit = Math.min(40, Math.max(1, Number(req.body?.limit) || 20));
      const categoryId = String(req.body?.categoryId || '').trim();
      const difficulty = String(req.body?.difficulty || '').trim();
      const sort = String(req.body?.sort || 'newest').trim();

      const catalog = await loadAllPublishedCatalog();
      let filtered = catalog.filter((i) => i.contentType === contentType);
      if (categoryId) filtered = filtered.filter((i) => i.categoryId === categoryId);
      if (VALID_DIFFICULTIES.has(difficulty)) filtered = filtered.filter((i) => i.difficulty === difficulty);
      if (sort === 'popular') {
        filtered.sort((a, b) => Number(b.trending) - Number(a.trending) || Number(b.featured) - Number(a.featured) || b.createdAtMs - a.createdAtMs);
      } else {
        filtered.sort((a, b) => b.createdAtMs - a.createdAtMs);
      }

      const start = (page - 1) * limit;
      const items = filtered.slice(start, start + limit);
      return res.json({
        items,
        total: filtered.length,
        page,
        hasMore: start + items.length < filtered.length,
      });
    }

    if (action === 'getByCategory') {
      const categoryId = String(req.body?.categoryId || '').trim();
      if (!categoryId) throw httpError(400, 'INVALID_CATEGORY', 'Category ID is required.');
      const contentType = String(req.body?.contentType || '').trim();
      const page = Math.max(1, Number(req.body?.page) || 1);
      const limit = Math.min(40, Math.max(1, Number(req.body?.limit) || 20));

      const catalog = await loadAllPublishedCatalog();
      let filtered = catalog.filter((i) => i.categoryId === categoryId);
      if (VALID_TYPES.has(contentType)) filtered = filtered.filter((i) => i.contentType === contentType);

      const start = (page - 1) * limit;
      const items = filtered.slice(start, start + limit);
      return res.json({ items, total: filtered.length, page, hasMore: start + items.length < filtered.length });
    }

    if (action === 'getFeatured') {
      const [catalog, config] = await Promise.all([loadAllPublishedCatalog(), getHomepageConfig()]);
      const byKey = new Map(catalog.map((i) => [`${i.contentType}:${i.id}`, i]));
      let items = config.featuredItems.map((r) => byKey.get(`${r.contentType}:${r.contentId}`)).filter(Boolean);
      if (items.length === 0) items = catalog.filter((i) => i.featured);
      return res.json({ items });
    }

    if (action === 'getTrending') {
      const [catalog, config] = await Promise.all([loadAllPublishedCatalog(), getHomepageConfig()]);
      const byKey = new Map(catalog.map((i) => [`${i.contentType}:${i.id}`, i]));
      let items = config.trendingItems.map((r) => byKey.get(`${r.contentType}:${r.contentId}`)).filter(Boolean);
      if (items.length === 0) items = catalog.filter((i) => i.trending);
      return res.json({ items });
    }

    if (action === 'getStoryDetails') {
      const id = assertSafeDocId(req.body?.id, 'INVALID_ID', 'Story ID is required.');
      if (id.startsWith('legacy_')) {
        const legacyId = id.slice(7);
        const snap = await db.doc(`${COLLECTIONS.LEGACY_DAILY}/${legacyId}`).get();
        if (!snap.exists) throw httpError(404, 'NOT_FOUND', 'Story not found.');
        return res.json({ story: mapLegacyDailyStory(snap) });
      }
      const snap = await db.doc(`${COLLECTIONS.STORIES}/${id}`).get();
      if (!snap.exists) throw httpError(404, 'NOT_FOUND', 'Story not found.');
      const d = snap.data() || {};
      if (d.published === false && !(token && isAdminUser(token))) {
        throw httpError(404, 'NOT_FOUND', 'Story not found.');
      }
      return res.json({
        story: {
          ...mapContentSummary(snap, 'short_story'),
          content: d.content || '',
          hindiSummary: d.hindiSummary || '',
          words: Array.isArray(d.words) ? d.words : [],
          audioUrl: d.audioUrl || '',
        },
      });
    }

    if (action === 'getSeriesDetails') {
      const id = assertSafeDocId(req.body?.id, 'INVALID_ID', 'Series ID is required.');
      const snap = await db.doc(`${COLLECTIONS.SERIES}/${id}`).get();
      if (!snap.exists) throw httpError(404, 'NOT_FOUND', 'Series not found.');
      const d = snap.data() || {};
      if (d.published === false && !(token && isAdminUser(token))) {
        throw httpError(404, 'NOT_FOUND', 'Series not found.');
      }
      return res.json({ series: mapContentSummary(snap, 'series') });
    }

    if (action === 'getSeriesEpisodes') {
      const seriesId = assertSafeDocId(req.body?.seriesId, 'INVALID_ID', 'Series ID is required.');
      const includeUnpublished = Boolean(req.body?.includeUnpublished) && token && isAdminUser(token);
      const snap = await db.collection(COLLECTIONS.EPISODES).where('seriesId', '==', seriesId).get();
      let episodes = snap.docs
        .map((doc) => {
          const d = doc.data() || {};
          return {
            id: doc.id,
            seriesId: d.seriesId || seriesId,
            episodeNumber: Number(d.episodeNumber) || 1,
            title: d.title || 'Episode',
            thumbnail: d.thumbnail || '',
            description: d.description || '',
            content: d.content || '',
            hindiSummary: d.hindiSummary || '',
            words: Array.isArray(d.words) ? d.words : [],
            audioUrl: d.audioUrl || '',
            durationSec: Number(d.durationSec) || estimateReadingMinutes(d.content) * 60,
            published: d.published !== false,
            releaseDate: d.releaseDate || '',
          };
        })
        .filter((ep) => includeUnpublished || ep.published)
        .sort((a, b) => a.episodeNumber - b.episodeNumber);
      return res.json({ episodes });
    }

    if (action === 'getNovelDetails') {
      const id = assertSafeDocId(req.body?.id, 'INVALID_ID', 'Novel ID is required.');
      const snap = await db.doc(`${COLLECTIONS.NOVELS}/${id}`).get();
      if (!snap.exists) throw httpError(404, 'NOT_FOUND', 'Novel not found.');
      const d = snap.data() || {};
      if (d.published === false && !(token && isAdminUser(token))) {
        throw httpError(404, 'NOT_FOUND', 'Novel not found.');
      }
      return res.json({ novel: mapContentSummary(snap, 'novel') });
    }

    if (action === 'getNovelChapters') {
      const novelId = assertSafeDocId(req.body?.novelId, 'INVALID_ID', 'Novel ID is required.');
      const includeUnpublished = Boolean(req.body?.includeUnpublished) && token && isAdminUser(token);
      const snap = await db.collection(COLLECTIONS.CHAPTERS).where('novelId', '==', novelId).get();
      let chapters = snap.docs
        .map((doc) => {
          const d = doc.data() || {};
          return {
            id: doc.id,
            novelId: d.novelId || novelId,
            chapterNumber: Number(d.chapterNumber) || 1,
            title: d.title || 'Chapter',
            description: d.description || '',
            content: d.content || '',
            hindiSummary: d.hindiSummary || '',
            words: Array.isArray(d.words) ? d.words : [],
            audioUrl: d.audioUrl || '',
            durationSec: Number(d.durationSec) || estimateReadingMinutes(d.content) * 60,
            published: d.published !== false,
          };
        })
        .filter((ch) => includeUnpublished || ch.published)
        .sort((a, b) => a.chapterNumber - b.chapterNumber);
      return res.json({ chapters });
    }

    if (action === 'getAudioStoryDetails') {
      const id = assertSafeDocId(req.body?.id, 'INVALID_ID', 'Audio story ID is required.');
      const snap = await db.doc(`${COLLECTIONS.AUDIO}/${id}`).get();
      if (!snap.exists) throw httpError(404, 'NOT_FOUND', 'Audio story not found.');
      const d = snap.data() || {};
      if (d.published === false && !(token && isAdminUser(token))) {
        throw httpError(404, 'NOT_FOUND', 'Audio story not found.');
      }
      return res.json({
        audioStory: {
          ...mapContentSummary(snap, 'audio_story'),
          audioUrl: d.audioUrl || '',
          transcriptText: d.transcriptText || '',
          transcriptSegments: Array.isArray(d.transcriptSegments) ? d.transcriptSegments : [],
          words: Array.isArray(d.words) ? d.words : [],
        },
      });
    }

    if (action === 'searchStories') {
      const query = String(req.body?.query || '').trim().toLowerCase();
      const contentType = String(req.body?.contentType || '').trim();
      const difficulty = String(req.body?.difficulty || '').trim();
      const categoryId = String(req.body?.categoryId || '').trim();
      const maxDurationMin = Number(req.body?.maxDurationMin) || 0;
      const sort = String(req.body?.sort || 'newest').trim();
      const page = Math.max(1, Number(req.body?.page) || 1);
      const limit = Math.min(40, Math.max(1, Number(req.body?.limit) || 20));

      let items = await loadAllPublishedCatalog();

      if (query) {
        items = items.filter((item) => {
          const hay = [
            item.title,
            item.description,
            item.author,
            item.categoryName,
            ...(item.tags || []),
          ]
            .join(' ')
            .toLowerCase();
          return hay.includes(query);
        });
      }
      if (VALID_TYPES.has(contentType)) items = items.filter((i) => i.contentType === contentType);
      if (VALID_DIFFICULTIES.has(difficulty)) items = items.filter((i) => i.difficulty === difficulty);
      if (categoryId) items = items.filter((i) => i.categoryId === categoryId);
      if (maxDurationMin > 0) items = items.filter((i) => i.readingDurationMin <= maxDurationMin);

      if (sort === 'popular') {
        items.sort((a, b) => Number(b.trending) - Number(a.trending) || Number(b.featured) - Number(a.featured) || b.createdAtMs - a.createdAtMs);
      } else {
        items.sort((a, b) => b.createdAtMs - a.createdAtMs);
      }

      const start = (page - 1) * limit;
      const pageItems = items.slice(start, start + limit);
      return res.json({ items: pageItems, total: items.length, page, hasMore: start + pageItems.length < items.length });
    }

    // =========================================================
    // USER APIs (Authenticated)
    // =========================================================
    if (USER_ACTIONS.has(action)) {
      const uid = token.uid;

      if (action === 'toggleBookmark') {
        const contentId = assertSafeDocId(req.body?.contentId, 'INVALID_ID', 'Content ID is required.');
        const contentType = String(req.body?.contentType || '').trim();
        if (!VALID_TYPES.has(contentType)) throw httpError(400, 'INVALID_TYPE', 'Invalid content type.');

        const docId = `${uid}__${contentType}__${contentId}`;
        const ref = db.doc(`${COLLECTIONS.BOOKMARKS}/${docId}`);
        const existing = await ref.get();
        if (existing.exists) {
          await ref.delete();
          return res.json({ bookmarked: false, contentId, contentType });
        }
        await ref.set({
          uid,
          contentId,
          contentType,
          createdAtMs: Date.now(),
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
        });
        return res.json({ bookmarked: true, contentId, contentType });
      }

      if (action === 'getBookmarks') {
        const [snap, catalog] = await Promise.all([
          db.collection(COLLECTIONS.BOOKMARKS).where('uid', '==', uid).get(),
          loadAllPublishedCatalog(),
        ]);
        const byKey = new Map(catalog.map((i) => [`${i.contentType}:${i.id}`, i]));
        const bookmarks = snap.docs
          .map((d) => d.data())
          .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0))
          .map((b) => byKey.get(`${b.contentType}:${b.contentId}`))
          .filter(Boolean);
        return res.json({ bookmarks });
      }

      if (action === 'saveReadingProgress') {
        const contentId = assertSafeDocId(req.body?.contentId, 'INVALID_ID', 'Content ID is required.');
        const contentType = String(req.body?.contentType || '').trim();
        if (!VALID_TYPES.has(contentType)) throw httpError(400, 'INVALID_TYPE', 'Invalid content type.');

        const currentPartId = String(req.body?.currentPartId || '').trim().slice(0, 128);
        const currentPartNumber = Math.max(0, Number(req.body?.currentPartNumber) || 0);
        const position = Math.max(0, Number(req.body?.position) || 0);
        const percentage = Math.max(0, Math.min(100, Math.round(Number(req.body?.percentage) || 0)));
        const explicitComplete = Boolean(req.body?.completed);
        const partCompleted = Boolean(req.body?.partCompleted) || percentage >= 90;

        const docId = `${uid}__${contentType}__${contentId}`;
        const ref = db.doc(`${COLLECTIONS.READING_PROGRESS}/${docId}`);
        const existingSnap = await ref.get();
        const existing = existingSnap.exists ? (existingSnap.data() || {}) : {};

        const prevParts = Array.isArray(existing.completedParts) ? existing.completedParts : [];
        const completedPartsSet = new Set(prevParts);
        if (currentPartId && partCompleted) {
          completedPartsSet.add(currentPartId);
        }

        // Never mark whole series/novel completed on opening first episode;
        // For short stories: completed when percentage >= 90 or explicitComplete.
        // For series/novels: completed when explicitComplete or all parts completed.
        const isCompleted = Boolean(
          existing.completed ||
          explicitComplete ||
          (contentType === 'short_story' && percentage >= 90)
        );

        const nowMs = Date.now();
        const payload = {
          uid,
          contentId,
          contentType,
          currentPartId,
          currentPartNumber,
          position,
          percentage: isCompleted ? 100 : Math.max(Number(existing.percentage) || 0, percentage),
          completed: isCompleted,
          completedParts: Array.from(completedPartsSet),
          lastAccessedAtMs: nowMs,
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        };
        await ref.set(payload, { merge: true });
        return res.json({ progress: payload });
      }

      if (action === 'saveListeningProgress') {
        const contentId = assertSafeDocId(req.body?.contentId, 'INVALID_ID', 'Content ID is required.');
        const contentType = String(req.body?.contentType || 'audio_story').trim();
        if (!VALID_TYPES.has(contentType)) throw httpError(400, 'INVALID_TYPE', 'Invalid content type.');

        const currentPartId = String(req.body?.currentPartId || '').trim().slice(0, 128);
        const listeningPositionSec = Math.max(0, Number(req.body?.listeningPositionSec) || 0);
        const durationSec = Math.max(0, Number(req.body?.durationSec) || 0);
        const rawPct = durationSec > 0 ? Math.round((listeningPositionSec / durationSec) * 100) : Number(req.body?.percentage) || 0;
        const percentage = Math.max(0, Math.min(100, rawPct));
        const playbackRate = Math.min(2.5, Math.max(0.5, Number(req.body?.playbackRate) || 1));
        const completed = Boolean(req.body?.completed) || percentage >= 92;

        const docId = `${uid}__${contentType}__${contentId}`;
        const ref = db.doc(`${COLLECTIONS.LISTENING_PROGRESS}/${docId}`);
        const nowMs = Date.now();
        const payload = {
          uid,
          contentId,
          contentType,
          currentPartId,
          listeningPositionSec,
          durationSec,
          percentage: completed ? 100 : percentage,
          completed,
          playbackRate,
          lastAccessedAtMs: nowMs,
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        };
        await ref.set(payload, { merge: true });
        return res.json({ progress: payload });
      }

      if (action === 'getReadingHistory' || action === 'getContinueReading' || action === 'getCompletedContent' || action === 'getUserLibrary') {
        const [{ reading, listening, bookmarks }, catalog] = await Promise.all([
          fetchProgressSummaryForUser(uid),
          loadAllPublishedCatalog(),
        ]);
        const byKey = new Map(catalog.map((i) => [`${i.contentType}:${i.id}`, i]));

        const mergedProgress = new Map();
        for (const r of reading) {
          const item = byKey.get(`${r.contentType}:${r.contentId}`);
          if (!item) continue;
          mergedProgress.set(`${r.contentType}:${r.contentId}`, {
            ...r,
            item,
          });
        }
        for (const l of listening) {
          const key = `${l.contentType}:${l.contentId}`;
          const item = byKey.get(key);
          if (!item) continue;
          const prev = mergedProgress.get(key);
          if (!prev || (l.lastAccessedAtMs || 0) > (prev.lastAccessedAtMs || 0)) {
            mergedProgress.set(key, { ...prev, ...l, item });
          }
        }

        const allProgress = Array.from(mergedProgress.values()).sort(
          (a, b) => (b.lastAccessedAtMs || 0) - (a.lastAccessedAtMs || 0)
        );

        const continueReading = allProgress.filter((p) => !p.completed && (p.percentage > 0 || p.listeningPositionSec > 0));
        const completed = allProgress.filter((p) => p.completed);
        const bookmarkedItems = bookmarks
          .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0))
          .map((b) => byKey.get(`${b.contentType}:${b.contentId}`))
          .filter(Boolean);

        if (action === 'getContinueReading') return res.json({ items: continueReading });
        if (action === 'getCompletedContent') return res.json({ items: completed });
        if (action === 'getReadingHistory') return res.json({ items: allProgress });

        return res.json({
          bookmarks: bookmarkedItems,
          bookmarkKeys: bookmarks.map((b) => `${b.contentType}:${b.contentId}`),
          continueReading,
          completed,
          history: allProgress,
        });
      }

      if (action === 'getDownloadPayload') {
        const contentId = assertSafeDocId(req.body?.contentId, 'INVALID_ID', 'Content ID is required.');
        const contentType = String(req.body?.contentType || '').trim();
        if (!VALID_TYPES.has(contentType)) throw httpError(400, 'INVALID_TYPE', 'Invalid content type.');

        if (contentType === 'short_story') {
          if (contentId.startsWith('legacy_')) {
            const snap = await db.doc(`${COLLECTIONS.LEGACY_DAILY}/${contentId.slice(7)}`).get();
            if (!snap.exists) throw httpError(404, 'NOT_FOUND', 'Story not found.');
            return res.json({ bundle: { contentType, item: mapLegacyDailyStory(snap), parts: [] } });
          }
          const snap = await db.doc(`${COLLECTIONS.STORIES}/${contentId}`).get();
          if (!snap.exists) throw httpError(404, 'NOT_FOUND', 'Story not found.');
          const d = snap.data() || {};
          return res.json({
            bundle: {
              contentType,
              item: {
                ...mapContentSummary(snap, 'short_story'),
                content: d.content || '',
                hindiSummary: d.hindiSummary || '',
                words: Array.isArray(d.words) ? d.words : [],
                audioUrl: d.audioUrl || '',
              },
              parts: [],
            },
          });
        }

        if (contentType === 'series') {
          const [seriesSnap, epSnap] = await Promise.all([
            db.doc(`${COLLECTIONS.SERIES}/${contentId}`).get(),
            db.collection(COLLECTIONS.EPISODES).where('seriesId', '==', contentId).get(),
          ]);
          if (!seriesSnap.exists) throw httpError(404, 'NOT_FOUND', 'Series not found.');
          const parts = epSnap.docs
            .map((doc) => ({ id: doc.id, ...doc.data() }))
            .filter((ep) => ep.published !== false)
            .sort((a, b) => (a.episodeNumber || 0) - (b.episodeNumber || 0));
          return res.json({ bundle: { contentType, item: mapContentSummary(seriesSnap, 'series'), parts } });
        }

        if (contentType === 'novel') {
          const [novelSnap, chSnap] = await Promise.all([
            db.doc(`${COLLECTIONS.NOVELS}/${contentId}`).get(),
            db.collection(COLLECTIONS.CHAPTERS).where('novelId', '==', contentId).get(),
          ]);
          if (!novelSnap.exists) throw httpError(404, 'NOT_FOUND', 'Novel not found.');
          const parts = chSnap.docs
            .map((doc) => ({ id: doc.id, ...doc.data() }))
            .filter((ch) => ch.published !== false)
            .sort((a, b) => (a.chapterNumber || 0) - (b.chapterNumber || 0));
          return res.json({ bundle: { contentType, item: mapContentSummary(novelSnap, 'novel'), parts } });
        }

        const audioSnap = await db.doc(`${COLLECTIONS.AUDIO}/${contentId}`).get();
        if (!audioSnap.exists) throw httpError(404, 'NOT_FOUND', 'Audio story not found.');
        const d = audioSnap.data() || {};
        return res.json({
          bundle: {
            contentType,
            item: {
              ...mapContentSummary(audioSnap, 'audio_story'),
              audioUrl: d.audioUrl || '',
              transcriptText: d.transcriptText || '',
              transcriptSegments: Array.isArray(d.transcriptSegments) ? d.transcriptSegments : [],
              words: Array.isArray(d.words) ? d.words : [],
            },
            parts: [],
          },
        });
      }
    }

    // =========================================================
    // ADMIN APIs (Role-Based Authorization)
    // =========================================================
    if (!isAdminUser(token)) {
      throw httpError(403, 'FORBIDDEN', 'Admin authorization required.');
    }

    if (action === 'adminListAll') {
      await Promise.all([
        seedStarterLibrary(db, COLLECTIONS, false),
        syncLegacyDailyStoriesToStories(),
      ]);
      const [categories, storiesSnap, seriesSnap, novelsSnap, audioSnap, config] = await Promise.all([
        ensureSeedCategories(),
        db.collection(COLLECTIONS.STORIES).limit(200).get(),
        db.collection(COLLECTIONS.SERIES).limit(200).get(),
        db.collection(COLLECTIONS.NOVELS).limit(200).get(),
        db.collection(COLLECTIONS.AUDIO).limit(200).get(),
        getHomepageConfig(),
      ]);

      return res.json({
        categories,
        stories: storiesSnap.docs.map((d) => ({
          ...mapContentSummary(d, 'short_story'),
          content: d.data()?.content || '',
          hindiSummary: d.data()?.hindiSummary || '',
          words: d.data()?.words || [],
          audioUrl: d.data()?.audioUrl || '',
        })),
        series: seriesSnap.docs.map((d) => mapContentSummary(d, 'series')),
        novels: novelsSnap.docs.map((d) => mapContentSummary(d, 'novel')),
        audioStories: audioSnap.docs.map((d) => ({
          ...mapContentSummary(d, 'audio_story'),
          audioUrl: d.data()?.audioUrl || '',
          transcriptText: d.data()?.transcriptText || '',
          transcriptSegments: d.data()?.transcriptSegments || [],
          words: d.data()?.words || [],
        })),
        homepageConfig: config,
      });
    }

    if (action === 'adminSaveCategory') {
      const id = req.body?.id ? assertSafeDocId(req.body.id) : `cat_${slugify(req.body?.name)}_${Date.now().toString(36)}`;
      const name = String(req.body?.name || '').trim().slice(0, 50);
      if (!name) throw httpError(400, 'INVALID_CATEGORY', 'Category name is required.');
      const payload = {
        id,
        name,
        slug: slugify(name),
        icon: String(req.body?.icon || 'book-open').trim().slice(0, 40),
        coverImage: sanitizeImageUrl(req.body?.coverImage),
        description: String(req.body?.description || '').trim().slice(0, 300),
        displayOrder: Number(req.body?.displayOrder) || 99,
        isActive: req.body?.isActive !== false,
        updatedAtMs: Date.now(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      };
      await db.doc(`${COLLECTIONS.CATEGORIES}/${id}`).set(payload, { merge: true });
      invalidateCachePrefix('sl:');
      return res.json({ category: payload });
    }

    if (action === 'adminDeleteCategory') {
      const id = assertSafeDocId(req.body?.id);
      await db.doc(`${COLLECTIONS.CATEGORIES}/${id}`).delete();
      invalidateCachePrefix('sl:');
      return res.json({ deleted: id });
    }

    if (action === 'adminSaveStory') {
      const id = req.body?.id ? assertSafeDocId(req.body.id) : `st_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const title = String(req.body?.title || '').trim().slice(0, 140);
      const content = String(req.body?.content || '').trim().slice(0, 25000);
      if (!title || !content) throw httpError(400, 'INVALID_STORY', 'Title and content are required.');
      const tags = sanitizeTags(req.body?.tags);
      const nowMs = Date.now();
      const payload = {
        id,
        title,
        slug: slugify(title),
        description: String(req.body?.description || '').trim().slice(0, 500),
        coverImage: sanitizeImageUrl(req.body?.coverImage),
        contentType: 'short_story',
        categoryId: String(req.body?.categoryId || 'cat_motivation').trim(),
        categoryName: String(req.body?.categoryName || 'Motivation').trim().slice(0, 50),
        tags,
        author: String(req.body?.author || 'LexiQuest Editorial').trim().slice(0, 80),
        difficulty: VALID_DIFFICULTIES.has(req.body?.difficulty) ? req.body.difficulty : 'beginner',
        readingDurationMin: Number(req.body?.readingDurationMin) || estimateReadingMinutes(content),
        content,
        hindiSummary: String(req.body?.hindiSummary || '').trim().slice(0, 1500),
        words: sanitizeWords(req.body?.words),
        audioUrl: sanitizeAudioUrl(req.body?.audioUrl),
        published: req.body?.published !== false,
        featured: Boolean(req.body?.featured),
        trending: Boolean(req.body?.trending),
        updatedAtMs: nowMs,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      };
      if (!req.body?.id) payload.createdAtMs = nowMs;
      await db.doc(`${COLLECTIONS.STORIES}/${id}`).set(payload, { merge: true });
      await syncTagsIndex(tags);
      invalidateCachePrefix('sl:');
      return res.json({ story: payload });
    }

    if (action === 'adminDeleteStory') {
      const id = assertSafeDocId(req.body?.id);
      await db.doc(`${COLLECTIONS.STORIES}/${id}`).delete();
      invalidateCachePrefix('sl:');
      return res.json({ deleted: id });
    }

    if (action === 'adminSaveSeries') {
      const id = req.body?.id ? assertSafeDocId(req.body.id) : `ser_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const title = String(req.body?.title || '').trim().slice(0, 140);
      if (!title) throw httpError(400, 'INVALID_SERIES', 'Series title is required.');
      const tags = sanitizeTags(req.body?.tags);
      const nowMs = Date.now();
      const payload = {
        id,
        title,
        slug: slugify(title),
        description: String(req.body?.description || '').trim().slice(0, 1000),
        coverImage: sanitizeImageUrl(req.body?.coverImage),
        bannerImage: sanitizeImageUrl(req.body?.bannerImage || req.body?.coverImage),
        contentType: 'series',
        categoryId: String(req.body?.categoryId || 'cat_motivation').trim(),
        categoryName: String(req.body?.categoryName || 'Motivation').trim().slice(0, 50),
        tags,
        author: String(req.body?.author || 'LexiQuest Editorial').trim().slice(0, 80),
        difficulty: VALID_DIFFICULTIES.has(req.body?.difficulty) ? req.body.difficulty : 'beginner',
        readingDurationMin: Number(req.body?.readingDurationMin) || 5,
        unlockMode: req.body?.unlockMode === 'sequential' ? 'sequential' : 'all',
        published: req.body?.published !== false,
        featured: Boolean(req.body?.featured),
        trending: Boolean(req.body?.trending),
        updatedAtMs: nowMs,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      };
      if (!req.body?.id) {
        payload.createdAtMs = nowMs;
        payload.totalEpisodes = 0;
      }
      await db.doc(`${COLLECTIONS.SERIES}/${id}`).set(payload, { merge: true });
      await syncTagsIndex(tags);
      invalidateCachePrefix('sl:');
      return res.json({ series: payload });
    }

    if (action === 'adminDeleteSeries') {
      const id = assertSafeDocId(req.body?.id);
      const eps = await db.collection(COLLECTIONS.EPISODES).where('seriesId', '==', id).get();
      const batch = db.batch();
      batch.delete(db.doc(`${COLLECTIONS.SERIES}/${id}`));
      eps.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
      invalidateCachePrefix('sl:');
      return res.json({ deleted: id });
    }

    if (action === 'adminSaveEpisode') {
      const seriesId = assertSafeDocId(req.body?.seriesId, 'INVALID_SERIES_ID', 'Series ID is required.');
      const id = req.body?.id ? assertSafeDocId(req.body.id) : `ep_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const title = String(req.body?.title || '').trim().slice(0, 140);
      const content = String(req.body?.content || '').trim().slice(0, 30000);
      if (!title || !content) throw httpError(400, 'INVALID_EPISODE', 'Episode title and content are required.');
      const nowMs = Date.now();
      const payload = {
        id,
        seriesId,
        episodeNumber: Math.max(1, Number(req.body?.episodeNumber) || 1),
        title,
        thumbnail: sanitizeImageUrl(req.body?.thumbnail),
        description: String(req.body?.description || '').trim().slice(0, 500),
        content,
        hindiSummary: String(req.body?.hindiSummary || '').trim().slice(0, 1500),
        words: sanitizeWords(req.body?.words),
        audioUrl: sanitizeAudioUrl(req.body?.audioUrl),
        durationSec: Number(req.body?.durationSec) || estimateReadingMinutes(content) * 60,
        published: req.body?.published !== false,
        releaseDate: String(req.body?.releaseDate || '').trim().slice(0, 32),
        updatedAtMs: nowMs,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      };
      if (!req.body?.id) payload.createdAtMs = nowMs;
      await db.doc(`${COLLECTIONS.EPISODES}/${id}`).set(payload, { merge: true });

      const epSnap = await db.collection(COLLECTIONS.EPISODES).where('seriesId', '==', seriesId).get();
      await db.doc(`${COLLECTIONS.SERIES}/${seriesId}`).set({ totalEpisodes: epSnap.size, updatedAtMs: nowMs }, { merge: true });
      invalidateCachePrefix('sl:');
      return res.json({ episode: payload });
    }

    if (action === 'adminDeleteEpisode') {
      const id = assertSafeDocId(req.body?.id);
      const seriesId = assertSafeDocId(req.body?.seriesId);
      await db.doc(`${COLLECTIONS.EPISODES}/${id}`).delete();
      const epSnap = await db.collection(COLLECTIONS.EPISODES).where('seriesId', '==', seriesId).get();
      await db.doc(`${COLLECTIONS.SERIES}/${seriesId}`).set({ totalEpisodes: epSnap.size, updatedAtMs: Date.now() }, { merge: true });
      invalidateCachePrefix('sl:');
      return res.json({ deleted: id });
    }

    if (action === 'adminSaveNovel') {
      const id = req.body?.id ? assertSafeDocId(req.body.id) : `nov_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const title = String(req.body?.title || '').trim().slice(0, 140);
      if (!title) throw httpError(400, 'INVALID_NOVEL', 'Novel title is required.');
      const tags = sanitizeTags(req.body?.tags);
      const nowMs = Date.now();
      const payload = {
        id,
        title,
        slug: slugify(title),
        description: String(req.body?.description || '').trim().slice(0, 1200),
        coverImage: sanitizeImageUrl(req.body?.coverImage),
        contentType: 'novel',
        categoryId: String(req.body?.categoryId || 'cat_life_lessons').trim(),
        categoryName: String(req.body?.categoryName || 'Life Lessons').trim().slice(0, 50),
        tags,
        author: String(req.body?.author || 'LexiQuest Editorial').trim().slice(0, 80),
        difficulty: VALID_DIFFICULTIES.has(req.body?.difficulty) ? req.body.difficulty : 'intermediate',
        readingDurationMin: Number(req.body?.readingDurationMin) || 20,
        published: req.body?.published !== false,
        featured: Boolean(req.body?.featured),
        trending: Boolean(req.body?.trending),
        updatedAtMs: nowMs,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      };
      if (!req.body?.id) {
        payload.createdAtMs = nowMs;
        payload.totalChapters = 0;
      }
      await db.doc(`${COLLECTIONS.NOVELS}/${id}`).set(payload, { merge: true });
      await syncTagsIndex(tags);
      invalidateCachePrefix('sl:');
      return res.json({ novel: payload });
    }

    if (action === 'adminDeleteNovel') {
      const id = assertSafeDocId(req.body?.id);
      const chs = await db.collection(COLLECTIONS.CHAPTERS).where('novelId', '==', id).get();
      const batch = db.batch();
      batch.delete(db.doc(`${COLLECTIONS.NOVELS}/${id}`));
      chs.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
      invalidateCachePrefix('sl:');
      return res.json({ deleted: id });
    }

    if (action === 'adminSaveChapter') {
      const novelId = assertSafeDocId(req.body?.novelId, 'INVALID_NOVEL_ID', 'Novel ID is required.');
      const id = req.body?.id ? assertSafeDocId(req.body.id) : `ch_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const title = String(req.body?.title || '').trim().slice(0, 140);
      const content = String(req.body?.content || '').trim().slice(0, 50000);
      if (!title || !content) throw httpError(400, 'INVALID_CHAPTER', 'Chapter title and content are required.');
      const nowMs = Date.now();
      const payload = {
        id,
        novelId,
        chapterNumber: Math.max(1, Number(req.body?.chapterNumber) || 1),
        title,
        description: String(req.body?.description || '').trim().slice(0, 500),
        content,
        hindiSummary: String(req.body?.hindiSummary || '').trim().slice(0, 1500),
        words: sanitizeWords(req.body?.words),
        audioUrl: sanitizeAudioUrl(req.body?.audioUrl),
        durationSec: Number(req.body?.durationSec) || estimateReadingMinutes(content) * 60,
        published: req.body?.published !== false,
        updatedAtMs: nowMs,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      };
      if (!req.body?.id) payload.createdAtMs = nowMs;
      await db.doc(`${COLLECTIONS.CHAPTERS}/${id}`).set(payload, { merge: true });

      const chSnap = await db.collection(COLLECTIONS.CHAPTERS).where('novelId', '==', novelId).get();
      await db.doc(`${COLLECTIONS.NOVELS}/${novelId}`).set({ totalChapters: chSnap.size, updatedAtMs: nowMs }, { merge: true });
      invalidateCachePrefix('sl:');
      return res.json({ chapter: payload });
    }

    if (action === 'adminDeleteChapter') {
      const id = assertSafeDocId(req.body?.id);
      const novelId = assertSafeDocId(req.body?.novelId);
      await db.doc(`${COLLECTIONS.CHAPTERS}/${id}`).delete();
      const chSnap = await db.collection(COLLECTIONS.CHAPTERS).where('novelId', '==', novelId).get();
      await db.doc(`${COLLECTIONS.NOVELS}/${novelId}`).set({ totalChapters: chSnap.size, updatedAtMs: Date.now() }, { merge: true });
      invalidateCachePrefix('sl:');
      return res.json({ deleted: id });
    }

    if (action === 'adminSaveAudioStory') {
      const id = req.body?.id ? assertSafeDocId(req.body.id) : `aud_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const title = String(req.body?.title || '').trim().slice(0, 140);
      const transcriptText = String(req.body?.transcriptText || '').trim().slice(0, 30000);
      const audioUrl = sanitizeAudioUrl(req.body?.audioUrl);
      if (!title || (!audioUrl && !transcriptText)) {
        throw httpError(400, 'INVALID_AUDIO_STORY', 'Title and either an audio URL or transcript text are required.');
      }
      const tags = sanitizeTags(req.body?.tags);
      const durationSec = Math.max(30, Number(req.body?.durationSec) || estimateReadingMinutes(transcriptText) * 60);
      const rawSegments = Array.isArray(req.body?.transcriptSegments) ? req.body.transcriptSegments : [];
      const transcriptSegments = rawSegments
        .filter((s) => s && typeof s.text === 'string')
        .map((s) => ({
          startSec: Math.max(0, Number(s.startSec) || 0),
          endSec: Math.max(0, Number(s.endSec) || 0),
          text: s.text.trim().slice(0, 500),
        }))
        .filter((s) => s.text);

      const nowMs = Date.now();
      const payload = {
        id,
        title,
        slug: slugify(title),
        description: String(req.body?.description || '').trim().slice(0, 600),
        coverImage: sanitizeImageUrl(req.body?.coverImage),
        contentType: 'audio_story',
        categoryId: String(req.body?.categoryId || 'cat_motivation').trim(),
        categoryName: String(req.body?.categoryName || 'Motivation').trim().slice(0, 50),
        tags,
        author: String(req.body?.author || 'LexiQuest Editorial').trim().slice(0, 80),
        narrator: String(req.body?.narrator || 'LexiVoice').trim().slice(0, 80),
        difficulty: VALID_DIFFICULTIES.has(req.body?.difficulty) ? req.body.difficulty : 'beginner',
        readingDurationMin: Math.max(1, Math.round(durationSec / 60)),
        durationSec,
        audioUrl,
        transcriptText,
        transcriptSegments,
        words: sanitizeWords(req.body?.words),
        published: req.body?.published !== false,
        featured: Boolean(req.body?.featured),
        trending: Boolean(req.body?.trending),
        updatedAtMs: nowMs,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      };
      if (!req.body?.id) payload.createdAtMs = nowMs;
      await db.doc(`${COLLECTIONS.AUDIO}/${id}`).set(payload, { merge: true });
      await syncTagsIndex(tags);
      invalidateCachePrefix('sl:');
      return res.json({ audioStory: payload });
    }

    if (action === 'adminDeleteAudioStory') {
      const id = assertSafeDocId(req.body?.id);
      await db.doc(`${COLLECTIONS.AUDIO}/${id}`).delete();
      invalidateCachePrefix('sl:');
      return res.json({ deleted: id });
    }

    if (action === 'adminSaveHomepageConfig') {
      const featuredItems = Array.isArray(req.body?.featuredItems)
        ? req.body.featuredItems
            .filter((i) => i && VALID_TYPES.has(i.contentType) && i.contentId)
            .map((i, idx) => ({ contentId: String(i.contentId), contentType: i.contentType, order: idx }))
        : [];
      const trendingItems = Array.isArray(req.body?.trendingItems)
        ? req.body.trendingItems
            .filter((i) => i && VALID_TYPES.has(i.contentType) && i.contentId)
            .map((i, idx) => ({ contentId: String(i.contentId), contentType: i.contentType, order: idx }))
        : [];
      const popularCategoryIds = Array.isArray(req.body?.popularCategoryIds)
        ? req.body.popularCategoryIds.map((c) => String(c))
        : [];
      const sv = req.body?.sectionVisibility || {};
      const payload = {
        featuredItems,
        trendingItems,
        popularCategoryIds,
        sectionVisibility: {
          hero: sv.hero !== false,
          contentTypes: sv.contentTypes !== false,
          categories: sv.categories !== false,
          featured: sv.featured !== false,
          continueReading: sv.continueReading !== false,
          trending: sv.trending !== false,
        },
        updatedAtMs: Date.now(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      };
      await db.doc(`${COLLECTIONS.FEATURED}/homepage_config`).set(payload, { merge: true });
      invalidateCachePrefix('sl:');
      return res.json({ homepageConfig: payload });
    }

    throw httpError(400, 'UNKNOWN_ACTION', `Unknown action: ${action}`);
  };
}

module.exports = { createStoryLibraryHandler };
