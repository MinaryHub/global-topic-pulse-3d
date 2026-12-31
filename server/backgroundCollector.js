// Continuous Background Collector Daemon & Serverless waitUntil SWR Helper
// Keeps EN & KO global snapshots and Top-36 priority deep hub briefings perpetually warm.

let started = false;
let collectorMode = process.env.VERCEL ? 'SERVERLESS_SWR_CRON' : 'STANDBY';
let bgCyclesCompleted = 0;
let bgDeepWarmsCompleted = 0;
let lastBgCycleAt = null;
let lastBgDurationMs = null;
let snapshotCycleRunning = false;
let deepCycleRunning = false;
let shardCursor = 0;
let deepHubCursor = 0;

/**
 * Registers background revalidation promises with Vercel's request context waitUntil
 * when deployed on Serverless, or runs safely detached on persistent Node hosts.
 */
export function triggerServerlessBackgroundWarm(promise) {
  const safePromise = Promise.resolve(promise).catch(() => null);
  try {
    const ctxSymbol = Symbol.for('@vercel/request-context');
    const ctx = globalThis[ctxSymbol]?.get?.();
    if (ctx && typeof ctx.waitUntil === 'function') {
      ctx.waitUntil(safePromise);
      return true;
    }
  } catch {
    // Ignore when outside Vercel runtime
  }
  return false;
}

/**
 * Starts continuous non-blocking background collection loops (using .unref() timers so
 * Node exits cleanly on shutdown):
 *  - t+150ms: Startup full EN + KO snapshot warm
 *  - t+8s:    Initial Top-6 priority deep-hub + weather warm
 *  - Every 90s: Rolling 4-shard global sweep (EN + KO)
 *  - Every 45s: Rotating 4-hub deep briefing + weather warm across Top-36 global hubs
 */
export function startBackgroundCollector({
  warmSnapshotsFn,
  warmDeepHubFn,
  priorityHubs = [],
} = {}) {
  if (started || process.env.VERCEL) return;
  started = true;
  collectorMode = 'CONTINUOUS_DAEMON';

  const runSnapshotCycle = async (shardIndex = null) => {
    if (snapshotCycleRunning || typeof warmSnapshotsFn !== 'function') return;
    snapshotCycleRunning = true;
    const t0 = Date.now();
    try {
      await warmSnapshotsFn(shardIndex);
      bgCyclesCompleted += 1;
      lastBgCycleAt = new Date().toISOString();
      lastBgDurationMs = Date.now() - t0;
    } catch {
      // Keep collector resilient across transient upstream blips
    } finally {
      snapshotCycleRunning = false;
    }
  };

  const runDeepBatch = async (batchSize = 4) => {
    if (deepCycleRunning || typeof warmDeepHubFn !== 'function' || priorityHubs.length === 0) {
      return;
    }
    deepCycleRunning = true;
    try {
      const batch = [];
      for (let i = 0; i < Math.min(batchSize, priorityHubs.length); i++) {
        batch.push(priorityHubs[deepHubCursor % priorityHubs.length]);
        deepHubCursor = (deepHubCursor + 1) % priorityHubs.length;
      }
      for (const meta of batch) {
        await warmDeepHubFn(meta).catch(() => null);
        bgDeepWarmsCompleted += 1;
      }
    } finally {
      deepCycleRunning = false;
    }
  };

  // 1. Immediate post-boot full EN + KO snapshot warm
  const bootTimer = setTimeout(() => {
    runSnapshotCycle(null);
  }, 150);
  bootTimer.unref?.();

  // 2. Early Top-6 priority deep-hub warm shortly after boot
  const earlyDeepTimer = setTimeout(() => {
    runDeepBatch(6);
  }, 8_000);
  earlyDeepTimer.unref?.();

  // 3. Continuous rolling 4-shard global sweep every 90s
  const shardInterval = setInterval(() => {
    const targetShard = shardCursor;
    shardCursor = (shardCursor + 1) % 4;
    runSnapshotCycle(targetShard);
  }, 90_000);
  shardInterval.unref?.();

  // 4. Continuous rotating Top-36 deep hub + weather warm every 45s
  const deepInterval = setInterval(() => {
    runDeepBatch(4);
  }, 45_000);
  deepInterval.unref?.();
}

export function getCollectorTelemetry() {
  return {
    collectorMode,
    bgCyclesCompleted,
    bgDeepWarmsCompleted,
    lastBgCycleAt,
    lastBgDurationMs,
  };
}
