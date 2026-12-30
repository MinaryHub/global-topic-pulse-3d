// Dual-Layer Pre-Aggregated Snapshot Store (L1 Memory + L2 Upstash Redis / Vercel KV or /tmp Disk)
// + Organic Momentum Scorer & 24-Bucket Rolling Time-Series Velocity (Δ%) Engine
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const REDIS_URL = (process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '').replace(
  /\/+$/,
  ''
);
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '';
const HAS_REDIS = Boolean(REDIS_URL && REDIS_TOKEN);

const DISK_STORE_PATH = path.join(os.tmpdir(), 'pulse3d-store-v190.json');
const DISK_TMP_PATH = path.join(os.tmpdir(), 'pulse3d-store-v190.tmp');

export const SNAPSHOT_FRESH_TTL_MS = 4 * 60 * 1000; // 240s fresh window (<100ms serve)
export const SNAPSHOT_STALE_MAX_MS = 30 * 60 * 1000; // 1800s stale-while-revalidate window
const MAX_HISTORY_BUCKETS = 24;
const BUCKET_MIN_INTERVAL_MS = 3 * 60 * 1000;

const memSnapshots = new Map(); // lang -> { ts, payload }
let historyRing = []; // [{ ts, hubs: { [hubId]: { score, vol, fp, rank } } }]
let cronMeta = {
  lastCronAt: null,
  lastShardSweep: null,
  lastCronDurationMs: null,
};
let diskHydrated = false;
let redisHistoryHydrated = false;

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function parseTrafficNumber(raw) {
  const s = String(raw || '').trim().toUpperCase();
  if (!s) return 0;
  const m = s.match(/([0-9]+(?:\.[0-9]+)?)\s*([KMB])?/);
  if (!m) return 0;
  const base = parseFloat(m[1]) || 0;
  const mult = m[2] === 'B' ? 1_000_000_000 : m[2] === 'M' ? 1_000_000 : m[2] === 'K' ? 1_000 : 1;
  return Math.round(base * mult);
}

function shortFingerprint(text = '') {
  return String(text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '')
    .slice(0, 28);
}

// Upstash / Vercel KV REST helper (zero npm dependencies, native fetch)
async function kvRequest(commandArray) {
  if (!HAS_REDIS) return null;
  try {
    const resp = await fetch(REDIS_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${REDIS_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(commandArray),
      signal: AbortSignal.timeout(2200),
    });
    if (!resp.ok) return null;
    const data = await resp.json().catch(() => null);
    return data?.result ?? null;
  } catch {
    return null;
  }
}

async function kvGetJson(key) {
  const raw = await kvRequest(['GET', key]);
  if (typeof raw !== 'string' || !raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function kvSetJson(key, value, ttlSec = 3600) {
  if (!HAS_REDIS) return false;
  try {
    const serialized = JSON.stringify(value);
    const res = await kvRequest(['SET', key, serialized, 'EX', String(ttlSec)]);
    return res === 'OK';
  } catch {
    return false;
  }
}

function hydrateFromDiskOnce() {
  if (diskHydrated) return;
  diskHydrated = true;
  try {
    if (!fs.existsSync(DISK_STORE_PATH)) return;
    const parsed = JSON.parse(fs.readFileSync(DISK_STORE_PATH, 'utf-8'));
    if (Array.isArray(parsed?.historyRing)) {
      historyRing = parsed.historyRing.slice(-MAX_HISTORY_BUCKETS);
    }
    if (parsed?.cronMeta && typeof parsed.cronMeta === 'object') {
      cronMeta = { ...cronMeta, ...parsed.cronMeta };
    }
    if (parsed?.snapshots && typeof parsed.snapshots === 'object') {
      for (const lang of ['en', 'ko']) {
        const entry = parsed.snapshots[lang];
        if (entry?.payload && typeof entry.ts === 'number') {
          memSnapshots.set(lang, entry);
        }
      }
    }
  } catch {
    // Ignore corrupted or unavailable /tmp file
  }
}

function persistToDiskSafe() {
  try {
    const snapshots = {};
    for (const [lang, entry] of memSnapshots.entries()) {
      snapshots[lang] = entry;
    }
    const serialized = JSON.stringify({
      version: '1.9.0',
      savedAt: Date.now(),
      cronMeta,
      historyRing: historyRing.slice(-MAX_HISTORY_BUCKETS),
      snapshots,
    });
    fs.writeFileSync(DISK_TMP_PATH, serialized, 'utf-8');
    fs.renameSync(DISK_TMP_PATH, DISK_STORE_PATH);
  } catch {
    // Read-only filesystem safe no-op
  }
}

async function hydrateHistoryFromRedisOnce() {
  if (!HAS_REDIS || redisHistoryHydrated) return;
  redisHistoryHydrated = true;
  const remote = await kvGetJson('pulse3d:v190:history');
  if (Array.isArray(remote?.historyRing) && remote.historyRing.length > historyRing.length) {
    historyRing = remote.historyRing.slice(-MAX_HISTORY_BUCKETS);
  }
  if (remote?.cronMeta && typeof remote.cronMeta === 'object') {
    cronMeta = { ...cronMeta, ...remote.cronMeta };
  }
}

export async function getStoredSnapshot(lang = 'en') {
  hydrateFromDiskOnce();
  const now = Date.now();

  // 1. L1 In-Memory (<1ms)
  const mem = memSnapshots.get(lang);
  if (mem?.payload && typeof mem.ts === 'number') {
    return {
      payload: mem.payload,
      ts: mem.ts,
      ageMs: Math.max(0, now - mem.ts),
      layer: 'MEMORY_L1',
    };
  }

  // 2. L2 Upstash Redis / Vercel KV (<25ms)
  if (HAS_REDIS) {
    const remote = await kvGetJson(`pulse3d:v190:snap:${lang}`);
    if (remote?.payload && typeof remote.ts === 'number') {
      memSnapshots.set(lang, { ts: remote.ts, payload: remote.payload });
      return {
        payload: remote.payload,
        ts: remote.ts,
        ageMs: Math.max(0, now - remote.ts),
        layer: 'UPSTASH_REDIS',
      };
    }
  }

  return null;
}

export async function saveStoredSnapshot(lang = 'en', payload, opts = {}) {
  hydrateFromDiskOnce();
  const ts = Date.now();
  memSnapshots.set(lang, { ts, payload });

  if (opts.isCron) {
    cronMeta = {
      lastCronAt: new Date(ts).toISOString(),
      lastShardSweep: opts.shard ?? 'all',
      lastCronDurationMs: opts.durationMs ?? cronMeta.lastCronDurationMs,
    };
  }

  persistToDiskSafe();

  if (HAS_REDIS) {
    await Promise.all([
      kvSetJson(`pulse3d:v190:snap:${lang}`, { ts, payload }, 3600),
      kvSetJson(
        'pulse3d:v190:history',
        { historyRing: historyRing.slice(-MAX_HISTORY_BUCKETS), cronMeta },
        86400
      ),
    ]);
  }
}

export function recordCronSweepMeta({ shard = 'all', durationMs = 0 } = {}) {
  hydrateFromDiskOnce();
  cronMeta = {
    lastCronAt: new Date().toISOString(),
    lastShardSweep: shard,
    lastCronDurationMs: durationMs,
  };
  persistToDiskSafe();
}

export function getBackendName() {
  return HAS_REDIS ? 'UPSTASH_REDIS' : 'EDGE_TMP_CACHE';
}

export function getEngineTelemetry(optionalPlugins = []) {
  hydrateFromDiskOnce();
  const now = Date.now();
  const enEntry = memSnapshots.get('en');
  const koEntry = memSnapshots.get('ko');
  return {
    backend: getBackendName(),
    lastCronAt: cronMeta.lastCronAt,
    lastShardSweep: cronMeta.lastShardSweep,
    lastCronDurationMs: cronMeta.lastCronDurationMs,
    historySnapshots: historyRing.length,
    freshTtlSec: Math.round(SNAPSHOT_FRESH_TTL_MS / 1000),
    swrTtlSec: Math.round(SNAPSHOT_STALE_MAX_MS / 1000),
    targetLatency: '<100ms',
    shardCount: 4,
    snapshotAgeSec: {
      en: enEntry?.ts ? Math.round((now - enEntry.ts) / 1000) : null,
      ko: koEntry?.ts ? Math.round((now - koEntry.ts) / 1000) : null,
    },
    optionalPlugins,
  };
}

// Organic freshness-decay + publisher-diversity + cross-source + log10-traffic buzz scorer (46..99)
export function computeOrganicBuzzScore({ primaryNews = [], trends = [], snsCombined = [], rankedRaw = [] }) {
  const now = Date.now();
  const topSlice = rankedRaw.slice(0, 8);
  let freshnessSum = 0;
  let ultraFreshCount = 0;
  let freshestMin = 720;
  const publishers = new Set();

  for (const item of topSlice) {
    const pubMs = Date.parse(item?.publishedAt || '');
    const ageHours = Number.isFinite(pubMs) ? Math.max(0.05, (now - pubMs) / 3600_000) : 14;
    const ageMin = ageHours * 60;
    if (ageMin < freshestMin) freshestMin = ageMin;
    if (ageHours < 1.5) ultraFreshCount += 1;
    freshnessSum += Math.exp(-ageHours / 7.5);
    const pub = String(item?.publisher || '').trim().toLowerCase();
    if (pub) publishers.add(pub);
  }

  let maxTraffic = 0;
  for (const t of trends) {
    const n = parseTrafficNumber(t?.traffic);
    if (n > maxTraffic) maxTraffic = n;
  }

  const trafficBonus = maxTraffic > 0 ? Math.min(18, Math.round(Math.log10(maxTraffic + 10) * 3.4)) : 0;
  const diversityScore = Math.min(12, publishers.size * 1.8);
  const freshnessScore = Math.min(26, freshnessSum * 3.7);
  const volumeScore = Math.min(10, primaryNews.length * 0.8 + snsCombined.length * 1.2 + trends.length * 0.7);
  const crossSourceBonus = primaryNews.length > 0 && trends.length + snsCombined.length > 0 ? 5 : 0;
  const ultraFreshBonus = Math.min(6, ultraFreshCount * 2);
  // Subtle deterministic freshness tie-breaker so hubs spread organically across 46..99
  const freshnessTie = Math.round(Math.max(0, 3 - freshestMin / 120));

  const rawScore =
    34 +
    freshnessScore +
    diversityScore +
    trafficBonus +
    volumeScore +
    crossSourceBonus +
    ultraFreshBonus +
    freshnessTie;

  return clamp(Math.round(rawScore), 46, 99);
}

// Compute 24-bucket rolling time-series velocity (Δ%) and rank momentum for every hub
export async function computeAndRecordVelocity(hubs, { recordBucket = false, isCronRun = false } = {}) {
  hydrateFromDiskOnce();
  await hydrateHistoryFromRedisOnce();

  const now = Date.now();
  const lastBucket = historyRing.length > 0 ? historyRing[historyRing.length - 1] : null;
  const shouldAppend =
    historyRing.length === 0 ||
    isCronRun ||
    (recordBucket && (!lastBucket || now - lastBucket.ts >= 45_000)) ||
    (lastBucket && now - lastBucket.ts >= BUCKET_MIN_INTERVAL_MS);

  // Pick best historical reference bucket (prefer one >= 45s old, else earliest bucket)
  let refBucket = null;
  for (let i = historyRing.length - 1; i >= 0; i--) {
    if (now - historyRing[i].ts >= 45_000) {
      refBucket = historyRing[i];
      break;
    }
  }
  if (!refBucket && historyRing.length >= 2) {
    refBucket = historyRing[0];
  }

  // First pass: calculate velocity for each hub
  const enriched = hubs.map((hub) => {
    const topItem = hub.topTopic || hub.previewTopics?.[0];
    const pubMs = Date.parse(topItem?.publishedAt || '');
    const topAgeHours = Number.isFinite(pubMs) ? Math.max(0.05, (now - pubMs) / 3600_000) : 12;

    const previewFreshCount = (hub.previewTopics || []).filter((p) => {
      const ms = Date.parse(p?.publishedAt || '');
      return Number.isFinite(ms) && now - ms < 90 * 60 * 1000;
    }).length;

    const trafficNum = parseTrafficNumber(topItem?.traffic);
    const trafficBoost =
      trafficNum >= 200_000
        ? 62
        : trafficNum >= 50_000
          ? 44
          : trafficNum >= 10_000
            ? 30
            : trafficNum >= 2_000
              ? 18
              : 0;

    const breakingBoost =
      topAgeHours < 0.75 ? 36 : topAgeHours < 2.0 ? 22 : topAgeHours < 4.5 ? 12 : 4;
    const densityBoost = previewFreshCount * 11;
    const crossBoost = (hub.counts?.trends || 0) > 0 && (hub.counts?.news || 0) > 0 ? 12 : 0;
    const instantAccelPct = clamp(
      Math.round(breakingBoost + densityBoost + trafficBoost + crossBoost + (hub.buzzScore - 62) * 0.45),
      4,
      165
    );

    const fp = shortFingerprint(hub.topTopic?.originalTitle || hub.topTrendTitle || hub.leadHeadline);
    const currentComposite = hub.buzzScore + Math.min(20, Math.round(Math.log10(trafficNum + 10) * 3.5));

    const prev = refBucket?.hubs?.[hub.id] || null;
    let deltaPct = instantAccelPct;
    let isNewLead = topAgeHours < 1.25 && (previewFreshCount >= 1 || trafficBoost >= 18);
    let prevRank = prev?.rank ?? null;

    if (prev) {
      isNewLead = prev.fp !== fp && topAgeHours < 4.5;
      const scoreDeltaPct = Math.round(
        ((currentComposite - prev.score) / Math.max(25, prev.score)) * 100
      );
      deltaPct = clamp(
        Math.round(scoreDeltaPct * 0.65 + instantAccelPct * 0.55 + (isNewLead ? 28 : 0)),
        -35,
        320
      );
    }

    let surgeState = 'STEADY';
    if (isNewLead && deltaPct >= 25) {
      surgeState = 'NEW';
    } else if (deltaPct >= 45) {
      surgeState = 'SURGING';
    } else if (deltaPct >= 18) {
      surgeState = 'RISING';
    }

    const momentumScore = Math.round(
      hub.buzzScore + Math.min(12, Math.max(0, deltaPct * 0.08)) + (isNewLead ? 4 : 0)
    );

    return {
      ...hub,
      momentumScore,
      velocity: {
        deltaPct,
        rankDelta: 0,
        surgeState,
        isNewLead,
      },
      _velMeta: { fp, currentComposite, prevRank },
    };
  });

  // Sort by momentumScore desc, buzzScore desc, deltaPct desc and assign ranks 1..N
  enriched.sort((a, b) => {
    if (b.momentumScore !== a.momentumScore) return b.momentumScore - a.momentumScore;
    if (b.buzzScore !== a.buzzScore) return b.buzzScore - a.buzzScore;
    return (b.velocity?.deltaPct || 0) - (a.velocity?.deltaPct || 0);
  });

  const bucketHubs = {};
  const finalHubs = enriched.map((hub, idx) => {
    const rank = idx + 1;
    const prevRank = hub._velMeta.prevRank;
    const rankDelta = typeof prevRank === 'number' ? prevRank - rank : 0;
    bucketHubs[hub.id] = {
      score: hub._velMeta.currentComposite,
      vol: hub.counts?.total || 0,
      fp: hub._velMeta.fp,
      rank,
    };
    const { _velMeta, ...cleanHub } = hub;
    return {
      ...cleanHub,
      rank,
      velocity: {
        ...cleanHub.velocity,
        rankDelta,
      },
    };
  });

  if (shouldAppend && finalHubs.length > 0) {
    historyRing.push({ ts: now, hubs: bucketHubs });
    if (historyRing.length > MAX_HISTORY_BUCKETS) {
      historyRing = historyRing.slice(-MAX_HISTORY_BUCKETS);
    }
  }

  return {
    hubs: finalHubs,
    historySnapshots: historyRing.length,
  };
}
