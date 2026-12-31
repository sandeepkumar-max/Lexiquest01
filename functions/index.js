const { onRequest } = require('firebase-functions/v2/https');
const { defineSecret, defineString } = require('firebase-functions/params');
const { setGlobalOptions, logger } = require('firebase-functions');
const admin = require('firebase-admin');
const crypto = require('node:crypto');
const { createStoryLibraryHandler } = require('./storyLibrary');

admin.initializeApp();
setGlobalOptions({ region: 'asia-south1', maxInstances: 20, timeoutSeconds: 20, memory: '256MiB' });

const GEMINI_API_KEY = defineSecret('GEMINI_API_KEY');
const REVENUECAT_WEBHOOK_SECRET = defineSecret('REVENUECAT_WEBHOOK_SECRET');
const REVENUECAT_SECRET_API_KEY = defineSecret('REVENUECAT_SECRET_API_KEY');
const GEMINI_MODEL = defineString('GEMINI_MODEL', { default: 'gemini-3.5-flash-lite' });
const ADMIN_EMAIL = defineString('ADMIN_EMAIL', { default: '' });
const ALLOWED_ORIGINS = defineString('ALLOWED_ORIGINS', { default: '' });
const REVENUECAT_ENTITLEMENT_ID = 'LexiQuest Premium';
const db = admin.firestore();
const FREE_AI_LIMIT = 10;
const FREE_DICTIONARY_LIMIT = 10;
const DICTIONARY_BONUS = 10;
const DOC_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;
let verifierKeys = { expiresAt: 0, byId: new Map() };

function assertSafeDocId(value, code = 'INVALID_ID', message = 'Invalid identifier.') {
  const id = String(value || '').trim();
  if (!DOC_ID_RE.test(id)) throw httpError(400, code, message);
  return id;
}

// Lightweight sliding-window rate limiter per Cloud Function instance
const MAX_RATE_KEYS = 2000;
const rateBuckets = new Map();

function enforceRateLimit(key, maxRequests, windowMs) {
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  if (!bucket || now >= bucket.resetAt) {
    if (rateBuckets.size >= MAX_RATE_KEYS) {
      const oldest = rateBuckets.keys().next().value;
      if (oldest !== undefined) rateBuckets.delete(oldest);
    }
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }
  bucket.count += 1;
  if (bucket.count > maxRequests) {
    const retryAfterSec = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
    const err = httpError(429, 'RATE_LIMITED', 'Too many requests. Please slow down and try again shortly.');
    err.retryAfterSec = retryAfterSec;
    throw err;
  }
}

function getClientIp(req) {
  const fwd = String(req.get('x-forwarded-for') || '').split(',')[0].trim();
  return fwd || req.ip || 'unknown';
}

// Lightweight per-instance TTL cache (reduces repeated Firestore reads on warm Cloud Function instances)
const MAX_CACHE_ENTRIES = 500;
const memoryCache = new Map();

function getCache(key) {
  const hit = memoryCache.get(key);
  if (!hit) return null;
  if (Date.now() >= hit.expiresAt) {
    memoryCache.delete(key);
    return null;
  }
  return hit.value;
}

function setCache(key, value, ttlMs) {
  if (memoryCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = memoryCache.keys().next().value;
    if (oldestKey !== undefined) memoryCache.delete(oldestKey);
  }
  memoryCache.set(key, { value, expiresAt: Date.now() + ttlMs });
}

function invalidateCachePrefix(prefix) {
  for (const key of memoryCache.keys()) {
    if (key.startsWith(prefix)) memoryCache.delete(key);
  }
}

const indiaDay = () => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit'
}).format(new Date());

const DEFAULT_ALLOWED_ORIGINS = new Set([
  'capacitor://localhost',
  'http://localhost',
  'https://localhost',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
]);

function cors(req, res) {
  const origin = req.get('origin');
  const extraOrigins = String(ALLOWED_ORIGINS.value() || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);
  if (origin && (DEFAULT_ALLOWED_ORIGINS.has(origin) || extraOrigins.includes(origin))) {
    res.set('Access-Control-Allow-Origin', origin);
    res.set('Vary', 'Origin');
  }
  res.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  res.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('X-Frame-Options', 'DENY');
  res.set('Referrer-Policy', 'no-referrer');
  res.set('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') { res.status(204).send(''); return true; }
  return false;
}

function httpError(status, code, message) {
  const error = new Error(message);
  error.status = status; error.code = code;
  return error;
}

async function requireUser(req) {
  const header = String(req.get('authorization') || '');
  if (!header.startsWith('Bearer ')) throw httpError(401, 'AUTH_REQUIRED', 'Please sign in again.');
  return admin.auth().verifyIdToken(header.slice(7));
}

function isUnlimitedUser(token) {
  const verifiedAdminEmail = token.email_verified === true && !!ADMIN_EMAIL.value() && token.email === ADMIN_EMAIL.value();
  return token.admin === true || token.premium === true || verifiedAdminEmail;
}

function safeBearerEquals(authHeader, expectedSecret) {
  const expected = `Bearer ${String(expectedSecret || '')}`;
  const actual = String(authHeader || '');
  const a = Buffer.from(actual, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length || b.length <= 7) return false;
  return crypto.timingSafeEqual(a, b);
}

function isAnonymousOrInvalidRcId(id) {
  const clean = String(id || '').trim();
  return !clean || clean.startsWith('$RCAnonymousID:') || clean.length > 128;
}

async function syncUserPremiumFromRevenueCat(uid) {
  if (isAnonymousOrInvalidRcId(uid)) {
    return { skipped: true, premium: false };
  }

  let userRecord;
  try {
    userRecord = await admin.auth().getUser(uid);
  } catch (err) {
    if (err?.code === 'auth/user-not-found') {
      return { skipped: true, premium: false };
    }
    throw httpError(502, 'AUTH_LOOKUP_FAILED', 'Could not look up user account.');
  }

  let rcResponse;
  try {
    rcResponse = await fetch(`https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(uid)}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${REVENUECAT_SECRET_API_KEY.value()}`,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(8_000),
    });
  } catch (err) {
    const isTimeout = err?.name === 'TimeoutError' || err?.name === 'AbortError';
    throw httpError(
      isTimeout ? 504 : 502,
      isTimeout ? 'REVENUECAT_TIMEOUT' : 'REVENUECAT_UNAVAILABLE',
      'Could not verify subscription with RevenueCat.'
    );
  }

  if (!rcResponse.ok) {
    throw httpError(502, 'REVENUECAT_ERROR', `RevenueCat verification failed (${rcResponse.status}).`);
  }

  const rcData = await rcResponse.json().catch(() => null);
  const ent = rcData?.subscriber?.entitlements?.[REVENUECAT_ENTITLEMENT_ID];
  const expiresAtMs = ent?.expires_date ? Date.parse(ent.expires_date) : null;
  const isActive = Boolean(ent && (ent.expires_date === null || (Number.isFinite(expiresAtMs) && expiresAtMs > Date.now())));

  const existing = userRecord.customClaims || {};
  if (isActive) {
    if (existing.premium !== true) {
      await admin.auth().setCustomUserClaims(uid, { ...existing, premium: true });
    }
  } else if (Object.prototype.hasOwnProperty.call(existing, 'premium')) {
    const nextClaims = { ...existing };
    delete nextClaims.premium;
    await admin.auth().setCustomUserClaims(uid, nextClaims);
  }

  return { skipped: false, premium: isActive };
}

function usageFrom(data, unlimited) {
  const today = indiaDay();
  const aiUsed = data?.ai?.date === today ? Number(data.ai.used || 0) : 0;
  const dictionary = data?.dictionary?.date === today ? data.dictionary : {};
  const used = Number(dictionary.used || 0);
  const bonus = Number(dictionary.bonus || 0);
  const dictionaryLimit = FREE_DICTIONARY_LIMIT + bonus;
  return {
    ai: { used: aiUsed, limit: FREE_AI_LIMIT, remaining: unlimited ? -1 : Math.max(0, FREE_AI_LIMIT - aiUsed), unlimited },
    dictionary: { used, limit: dictionaryLimit, bonus, remaining: unlimited ? -1 : Math.max(0, dictionaryLimit - used), unlimited },
  };
}

const usageRef = uid => db.doc(`private_usage/${uid}`);

async function readUsage(uid, unlimited) {
  const snapshot = await usageRef(uid).get();
  return usageFrom(snapshot.exists ? snapshot.data() : {}, unlimited);
}

async function consume(uid, kind, unlimited) {
  if (unlimited) return readUsage(uid, true);
  const today = indiaDay();
  return db.runTransaction(async tx => {
    const ref = usageRef(uid); const snapshot = await tx.get(ref);
    const existing = snapshot.exists ? snapshot.data() : {};
    const current = usageFrom(existing, false);
    const limit = kind === 'ai' ? FREE_AI_LIMIT : current.dictionary.limit;
    const used = kind === 'ai' ? current.ai.used : current.dictionary.used;
    if (used >= limit) throw httpError(429, `${kind.toUpperCase()}_LIMIT_REACHED`, kind === 'ai' ? 'Today\'s free AI limit is complete.' : 'Today\'s dictionary searches are complete.');
    const next = {
      ...existing,
      [kind]: kind === 'ai'
        ? { date: today, used: used + 1 }
        : { date: today, used: used + 1, bonus: current.dictionary.bonus },
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    };
    tx.set(ref, next, { merge: true });
    return usageFrom(next, false);
  });
}

async function refund(uid, kind, unlimited) {
  if (unlimited) return;
  const today = indiaDay();
  await db.runTransaction(async tx => {
    const ref = usageRef(uid); const snapshot = await tx.get(ref);
    if (!snapshot.exists) return;
    const existing = snapshot.data(); const current = usageFrom(existing, false);
    const used = kind === 'ai' ? current.ai.used : current.dictionary.used;
    if (used < 1) return;
    tx.set(ref, {
      [kind]: kind === 'ai' ? { date: today, used: used - 1 } : { date: today, used: used - 1, bonus: current.dictionary.bonus },
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    }, { merge: true });
  });
}

function handler(fn, options = {}) {
  const { rateLimit, ...fnOptions } = options;
  return onRequest({ ...fnOptions, secrets: fnOptions.secrets || [] }, async (req, res) => {
    if (cors(req, res)) return;
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' });
    try {
      if (rateLimit) {
        enforceRateLimit(`ip:${req.path}:${getClientIp(req)}`, rateLimit.max, rateLimit.windowMs);
      }
      await fn(req, res);
    }
    catch (error) {
      const status = error.status || 500;
      if (error.retryAfterSec) res.set('Retry-After', String(error.retryAfterSec));
      if (status >= 500) logger.error(error);
      res.status(status).json({ error: error.message || 'Something went wrong.', code: error.code || 'SERVER_ERROR' });
    }
  });
}

exports.syncPremium = handler(async (req, res) => {
  const token = await requireUser(req);
  enforceRateLimit(`uid:syncPremium:${token.uid}`, 10, 60_000);
  const result = await syncUserPremiumFromRevenueCat(token.uid);
  res.json({ premium: result.premium });
}, { secrets: [REVENUECAT_SECRET_API_KEY], rateLimit: { max: 20, windowMs: 60_000 } });

exports.revenuecatWebhook = onRequest(
  { secrets: [REVENUECAT_WEBHOOK_SECRET, REVENUECAT_SECRET_API_KEY] },
  async (req, res) => {
    if (req.method !== 'POST') return res.status(405).send('Method not allowed');
    if (!safeBearerEquals(req.get('authorization'), REVENUECAT_WEBHOOK_SECRET.value())) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    try {
      const event = req.body?.event || req.body || {};
      const candidateIds = new Set();

      if (event.type === 'TRANSFER') {
        if (Array.isArray(event.transferred_from)) {
          for (const id of event.transferred_from) candidateIds.add(String(id || '').trim());
        }
        if (Array.isArray(event.transferred_to)) {
          for (const id of event.transferred_to) candidateIds.add(String(id || '').trim());
        }
      } else {
        if (event.app_user_id) candidateIds.add(String(event.app_user_id).trim());
        if (event.original_app_user_id) candidateIds.add(String(event.original_app_user_id).trim());
      }

      for (const uid of candidateIds) {
        await syncUserPremiumFromRevenueCat(uid);
      }

      return res.status(200).json({ ok: true });
    } catch (error) {
      logger.error('RevenueCat webhook sync failed', error);
      const status = error?.status && error.status >= 500 ? error.status : 502;
      return res.status(status).json({ error: error?.message || 'Webhook processing failed' });
    }
  }
);

exports.usage = handler(async (req, res) => {
  const token = await requireUser(req);
  enforceRateLimit(`uid:usage:${token.uid}`, 30, 60_000);
  res.json({ usage: await readUsage(token.uid, isUnlimitedUser(token)) });
}, { rateLimit: { max: 40, windowMs: 60_000 } });

exports.ai = handler(async (req, res) => {
  const token = await requireUser(req);
  enforceRateLimit(`uid:ai:${token.uid}`, 20, 60_000);
  const text = String(req.body?.text || '').trim();
  const history = Array.isArray(req.body?.history) ? req.body.history.slice(-2) : [];
  const instruction = String(req.body?.instruction || "You are Lexi, LexiQuest's fast English-learning coach. Reply in the user's language: English for English, Hinglish for Hindi. Be accurate and concise (max two sentences).").slice(0, 4000);
  const maxTokens = Math.min(180, Math.max(60, Number(req.body?.maxTokens) || 120));
  if (!text || text.length > 500) throw httpError(400, 'INVALID_MESSAGE', 'Message must be between 1 and 500 characters.');
  const unlimited = isUnlimitedUser(token);
  const usage = await consume(token.uid, 'ai', unlimited);
  const safeHistory = history
    .filter(item => item && (item.role === 'user' || item.role === 'assistant') && typeof item.content === 'string')
    .map(item => ({ role: item.role, content: item.content.slice(0, 800) }));
  try {
    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${GEMINI_API_KEY.value()}` },
      body: JSON.stringify({
        model: GEMINI_MODEL.value(), max_tokens: maxTokens, temperature: 0.3,
        messages: [
          { role: 'system', content: instruction },
          ...safeHistory, { role: 'user', content: text },
        ],
      }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) throw httpError(502, 'AI_UNAVAILABLE', 'Lexi is temporarily unavailable. Please try again.');
    const body = await response.json(); const content = body?.choices?.[0]?.message?.content?.trim();
    if (!content) throw httpError(502, 'AI_EMPTY_RESPONSE', 'Lexi did not return a reply. Please try again.');
    res.json({ content, usage });
  } catch (error) {
    await refund(token.uid, 'ai', unlimited);
    if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
      throw httpError(504, 'AI_TIMEOUT', 'Lexi took too long to respond. Please try again.');
    }
    throw error;
  }
}, { secrets: [GEMINI_API_KEY], timeoutSeconds: 30, rateLimit: { max: 30, windowMs: 60_000 } });

exports.dictionary = handler(async (req, res) => {
  const token = await requireUser(req);
  enforceRateLimit(`uid:dict:${token.uid}`, 30, 60_000);
  const word = String(req.body?.word || '').trim().toLowerCase();
  if (!/^[a-z][a-z '-]{0,62}$/i.test(word)) throw httpError(400, 'INVALID_WORD', 'Enter a valid English word.');
  const unlimited = isUnlimitedUser(token);
  const usage = await consume(token.uid, 'dictionary', unlimited);
  try {
    const dictCacheKey = `dict:${word}`;
    let entry = getCache(dictCacheKey);
    if (!entry) {
      const cacheRef = db.doc(`dictionary_cache/${encodeURIComponent(word)}`);
      const cached = await cacheRef.get();
      entry = cached.exists ? cached.data()?.entry : null;
      if (!entry) {
        const response = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`, {
          signal: AbortSignal.timeout(8_000),
        });
        if (!response.ok) throw httpError(response.status === 404 ? 404 : 502, response.status === 404 ? 'WORD_NOT_FOUND' : 'DICTIONARY_UNAVAILABLE', response.status === 404 ? `\"${word}\" was not found.` : 'Dictionary is temporarily unavailable.');
        const data = await response.json(); entry = data?.[0];
        if (!entry) throw httpError(404, 'WORD_NOT_FOUND', `\"${word}\" was not found.`);
        await cacheRef.set({ entry, updatedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
      }
      setCache(dictCacheKey, entry, 10 * 60 * 1000);
    }
    res.json({ entry, usage });
  } catch (error) {
    await refund(token.uid, 'dictionary', unlimited);
    if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
      throw httpError(504, 'DICTIONARY_TIMEOUT', 'Dictionary took too long to respond. Please try again.');
    }
    throw error;
  }
});

// The AdMob dashboard will call the SSV endpoint after a rewarded-ad unit is created.
// Until it is configured, no client can grant itself dictionary credits.
exports.createRewardSession = handler(async (req, res) => {
  const token = await requireUser(req);
  enforceRateLimit(`uid:reward:${token.uid}`, 5, 60_000);
  if (isUnlimitedUser(token)) throw httpError(400, 'NOT_ELIGIBLE', 'Premium users do not need reward credits.');
  const id = db.collection('reward_sessions').doc().id;
  await db.doc(`reward_sessions/${id}`).set({ uid: token.uid, state: 'pending', createdAt: admin.firestore.FieldValue.serverTimestamp(), expiresAt: Date.now() + 10 * 60 * 1000 });
  res.json({ sessionId: id, bonus: DICTIONARY_BONUS });
}, { rateLimit: { max: 10, windowMs: 60_000 } });

async function getVerifierKey(keyId) {
  if (Date.now() >= verifierKeys.expiresAt) {
    const response = await fetch('https://www.gstatic.com/admob/reward/verifier-keys.json', {
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) throw new Error('Could not load AdMob verifier keys');
    const payload = await response.json();
    verifierKeys = {
      expiresAt: Date.now() + 23 * 60 * 60 * 1000,
      byId: new Map((payload.keys || []).map(key => [String(key.keyId), key.base64])),
    };
  }
  const encoded = verifierKeys.byId.get(String(keyId));
  if (!encoded) throw new Error('Unknown AdMob verifier key');
  return crypto.createPublicKey({ key: Buffer.from(encoded, 'base64'), format: 'der', type: 'spki' });
}

async function verifyAdMobSsv(req) {
  const rawQuery = String(req.originalUrl || '').split('?')[1] || '';
  const signatureIndex = rawQuery.indexOf('&signature=');
  if (signatureIndex < 1) throw new Error('Missing AdMob signature');
  const signedPayload = decodeURIComponent(rawQuery.slice(0, signatureIndex));
  const params = new URLSearchParams(rawQuery);
  const signature = String(params.get('signature') || '').replace(/-/g, '+').replace(/_/g, '/');
  const keyId = params.get('key_id');
  if (!signature || !keyId) throw new Error('Invalid AdMob verification data');
  const valid = crypto.verify('sha256', Buffer.from(signedPayload), await getVerifierKey(keyId), Buffer.from(signature, 'base64'));
  if (!valid) throw new Error('Invalid AdMob signature');
  return params;
}

// Configure this HTTPS URL as the rewarded-ad SSV callback in AdMob after the unit is created.
exports.admobRewardCallback = onRequest(async (req, res) => {
  if (req.method !== 'GET') return res.status(405).send('Method not allowed');
  try {
    const params = await verifyAdMobSsv(req);
    const sessionId = assertSafeDocId(params.get('custom_data'), 'INVALID_SESSION', 'Invalid reward session');
    const uid = assertSafeDocId(params.get('user_id'), 'INVALID_UID', 'Invalid user');
    const transactionId = assertSafeDocId(params.get('transaction_id'), 'INVALID_TX', 'Invalid transaction');

    await db.runTransaction(async tx => {
      const sessionRef = db.doc(`reward_sessions/${sessionId}`);
      const transactionRef = db.doc(`admob_transactions/${transactionId}`);
      const usage = usageRef(uid);
      const [session, seen, usageSnapshot] = await Promise.all([tx.get(sessionRef), tx.get(transactionRef), tx.get(usage)]);
      if (seen.exists) return; // AdMob retries are idempotent.
      if (!session.exists || session.data().uid !== uid || session.data().state !== 'pending' || Number(session.data().expiresAt || 0) < Date.now()) {
        throw new Error('Invalid or expired reward session');
      }
      const current = usageFrom(usageSnapshot.exists ? usageSnapshot.data() : {}, false);
      const today = indiaDay();
      tx.set(usage, {
        dictionary: { date: today, used: current.dictionary.used, bonus: current.dictionary.bonus + DICTIONARY_BONUS },
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      }, { merge: true });
      tx.set(sessionRef, { state: 'rewarded', transactionId, rewardedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
      tx.set(transactionRef, { uid, sessionId, createdAt: admin.firestore.FieldValue.serverTimestamp() });
    });
    res.status(200).send('ok');
  } catch (error) {
    logger.warn('Rejected AdMob SSV callback', error);
    res.status(400).send('invalid reward');
  }
});

function isAdminUser(token) {
  const verifiedAdminEmail = token.email_verified === true && !!ADMIN_EMAIL.value() && token.email === ADMIN_EMAIL.value();
  return token.admin === true || verifiedAdminEmail;
}

exports.dailyStory = handler(async (req, res) => {
  const token = await requireUser(req);
  enforceRateLimit(`uid:story:${token.uid}`, 30, 60_000);
  const action = String(req.body?.action || 'get').trim().toLowerCase();
  const targetDate = /^\d{4}-\d{2}-\d{2}$/.test(String(req.body?.date || '')) ? String(req.body.date) : indiaDay();

  const mapStoryDoc = (docSnap) => {
    const data = docSnap.data() || {};
    const createdAtMs = typeof data.createdAtMs === 'number'
      ? data.createdAtMs
      : (data.createdAt && typeof data.createdAt.toMillis === 'function' ? data.createdAt.toMillis() : 0);
    return {
      id: docSnap.id,
      date: data.date || targetDate,
      title: data.title || 'Daily Story',
      content: data.content || '',
      hindiSummary: data.hindiSummary || '',
      imageUrl: data.imageUrl || '',
      category: data.category || 'Motivation',
      words: Array.isArray(data.words) ? data.words : [],
      source: data.source || 'ai',
      createdAtMs,
    };
  };

  if (action === 'list') {
    const limit = Math.min(50, Math.max(1, Number(req.body?.limit) || 20));
    const cursor = Math.max(0, Number(req.body?.cursor) || 0);
    let allStories = getCache('story:all');
    if (!allStories) {
      const snap = await db.collection('daily_stories').limit(100).get();
      allStories = snap.docs
        .map(mapStoryDoc)
        .filter(s => s.title && s.content)
        .sort((a, b) => {
          if (a.createdAtMs !== b.createdAtMs) return a.createdAtMs - b.createdAtMs;
          return String(a.date).localeCompare(String(b.date)) || String(a.id).localeCompare(String(b.id));
        });
      setCache('story:all', allStories, 5 * 60 * 1000);
    }
    const stories = allStories.slice(cursor, cursor + limit);
    const nextCursor = cursor + stories.length;
    return res.json({
      stories,
      nextCursor: nextCursor < allStories.length ? nextCursor : null,
      hasMore: nextCursor < allStories.length,
      total: allStories.length,
    });
  }

  const ALLOWED_STORY_CATEGORIES = new Set(['Motivation', 'Horror', 'Emotion', 'Mystery', 'Life', 'Comedy']);

  const parseStoryPayload = (body) => {
    const title = String(body?.title || '').trim().slice(0, 120);
    const content = String(body?.content || '').trim().slice(0, 12000);
    const hindiSummary = String(body?.hindiSummary || '').trim().slice(0, 1500);
    const rawCat = String(body?.category || 'Motivation').trim();
    const category = ALLOWED_STORY_CATEGORIES.has(rawCat) ? rawCat : 'Motivation';
    const rawImageUrl = String(body?.imageUrl || '').trim();
    const imageUrl = (/^(https:\/\/|data:image\/)/i.test(rawImageUrl) && rawImageUrl.length <= 450000) ? rawImageUrl : '';
    const rawWords = Array.isArray(body?.words) ? body.words : [];
    const words = rawWords
      .filter(w => w && typeof w.word === 'string' && typeof w.meaning === 'string')
      .map(w => ({ word: w.word.trim().slice(0, 50), meaning: w.meaning.trim().slice(0, 120) }))
      .filter(w => w.word && w.meaning)
      .slice(0, 12);
    if (!title || !content) throw httpError(400, 'INVALID_STORY', 'Story title and content are required.');
    return { title, content, hindiSummary, imageUrl, category, words };
  };

  if (action === 'save') {
    if (!isAdminUser(token)) throw httpError(403, 'FORBIDDEN', 'Only admin can save daily stories.');
    const { title, content, hindiSummary, imageUrl, category, words } = parseStoryPayload(req.body);
    const nowMs = Date.now();
    const storyId = `${targetDate}_${nowMs}`;
    const storyRef = db.doc(`daily_stories/${storyId}`);
    const story = {
      id: storyId,
      date: targetDate,
      title,
      content,
      hindiSummary,
      imageUrl,
      category,
      words,
      source: 'admin',
      createdAtMs: nowMs,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    };
    await storyRef.set(story);
    invalidateCachePrefix('story:');
    return res.json({
      story: { id: storyId, date: targetDate, title, content, hindiSummary, imageUrl, category, words, source: 'admin', createdAtMs: nowMs },
    });
  }

  if (action === 'update') {
    if (!isAdminUser(token)) throw httpError(403, 'FORBIDDEN', 'Only admin can update daily stories.');
    const storyId = assertSafeDocId(req.body?.id, 'INVALID_STORY_ID', 'Valid story id is required.');
    const { title, content, hindiSummary, imageUrl, category, words } = parseStoryPayload(req.body);
    const storyRef = db.doc(`daily_stories/${storyId}`);
    const existingSnap = await storyRef.get();
    if (!existingSnap.exists) {
      throw httpError(404, 'STORY_NOT_FOUND', 'Story not found.');
    }
    const existingData = existingSnap.data() || {};
    const existingDate = existingData.date || targetDate;
    const existingCreatedAtMs = typeof existingData.createdAtMs === 'number'
      ? existingData.createdAtMs
      : (existingData.createdAt && typeof existingData.createdAt.toMillis === 'function' ? existingData.createdAt.toMillis() : Date.now());
    const existingSource = existingData.source || 'admin';
    await storyRef.set({
      id: storyId,
      date: existingDate,
      title,
      content,
      hindiSummary,
      imageUrl,
      category,
      words,
      source: existingSource,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    }, { merge: true });
    invalidateCachePrefix('story:');
    return res.json({
      story: {
        id: storyId,
        date: existingDate,
        title,
        content,
        hindiSummary,
        imageUrl,
        category,
        words,
        source: existingSource,
        createdAtMs: existingCreatedAtMs,
      },
    });
  }

  const dateCacheKey = `story:date:${targetDate}`;
  const cachedStory = getCache(dateCacheKey);
  if (cachedStory) {
    return res.json({ story: cachedStory });
  }

  const storyRef = db.doc(`daily_stories/${targetDate}`);
  const existing = await storyRef.get();
  if (existing.exists) {
    const mapped = mapStoryDoc(existing);
    setCache(dateCacheKey, mapped, 5 * 60 * 1000);
    return res.json({ story: mapped });
  }

  const prompt = `Write a short, inspiring English learning story for Indian learners (110-140 words, simple clear English, 4-5 sentences). Return ONLY valid JSON with keys: "title" (string), "content" (string), "hindiSummary" (1-2 sentence summary in simple Hindi/Hinglish), "words" (array of 4 objects with "word" and "meaning" in Hindi from the story).`;
  const response = await fetch('https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${GEMINI_API_KEY.value()}` },
    body: JSON.stringify({
      model: GEMINI_MODEL.value(),
      max_tokens: 450,
      temperature: 0.7,
      messages: [
        { role: 'system', content: 'You are an English teacher creating short daily reading stories. Output ONLY raw JSON.' },
        { role: 'user', content: prompt },
      ],
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw httpError(502, 'STORY_UNAVAILABLE', 'Could not generate today\'s story.');
  const body = await response.json();
  const raw = String(body?.choices?.[0]?.message?.content || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  const parsed = JSON.parse(raw);
  const story = {
    date: targetDate,
    title: String(parsed.title || 'Daily English Story').slice(0, 120),
    content: String(parsed.content || '').slice(0, 2000),
    hindiSummary: String(parsed.hindiSummary || '').slice(0, 800),
    words: Array.isArray(parsed.words) ? parsed.words.slice(0, 6).map(w => ({ word: String(w.word || ''), meaning: String(w.meaning || '') })) : [],
    source: 'ai',
  };
  await storyRef.set({ ...story, createdAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
  invalidateCachePrefix('story:');
  return res.json({ story });
}, { secrets: [GEMINI_API_KEY], rateLimit: { max: 40, windowMs: 60_000 } });

exports.storyLibrary = handler(
  createStoryLibraryHandler({
    db,
    requireUser,
    isAdminUser,
    enforceRateLimit,
    getCache,
    setCache,
    invalidateCachePrefix,
    assertSafeDocId,
    httpError,
  }),
  { rateLimit: { max: 120, windowMs: 60_000 } }
);
