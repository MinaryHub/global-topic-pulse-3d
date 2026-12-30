import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

try {
  process.loadEnvFile?.(path.join(ROOT_DIR, '.env'));
} catch {
  // Ignore missing .env when env vars are already exported
}

const API = 'https://api.vercel.com';
const PROJECT_NAME = process.env.VERCEL_PROJECT_NAME || 'global-topic-pulse-3d';
const VERCEL_TOKEN = process.env.VERCEL_TOKEN;

if (!VERCEL_TOKEN) {
  console.error('Error: VERCEL_TOKEN environment variable is required.');
  process.exit(1);
}

async function vercelApi(endpoint, { method = 'GET', body } = {}) {
  const resp = await fetch(`${API}${endpoint}`, {
    method,
    headers: {
      Authorization: `Bearer ${VERCEL_TOKEN}`,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await resp.json().catch(() => ({}));
  return { ok: resp.ok, status: resp.status, data };
}

function collectDeploymentFiles() {
  const rootFiles = [
    'package.json',
    'vercel.json',
    'index.html',
    'tsconfig.json',
    'vite.config.ts',
    'server.js',
  ];
  const recursiveDirs = ['api', 'src', 'public'];
  const collected = [];

  const pushFile = (absPath) => {
    const rel = path.relative(ROOT_DIR, absPath).split(path.sep).join('/');
    const buf = fs.readFileSync(absPath);
    collected.push({
      file: rel,
      data: buf.toString('base64'),
      encoding: 'base64',
    });
  };

  for (const name of rootFiles) {
    const abs = path.join(ROOT_DIR, name);
    if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
      pushFile(abs);
    }
  }

  const walk = (dirPath) => {
    if (!fs.existsSync(dirPath)) return;
    for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
      if (entry.name.startsWith('.')) continue;
      const full = path.join(dirPath, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile()) {
        pushFile(full);
      }
    }
  };

  for (const dir of recursiveDirs) {
    walk(path.join(ROOT_DIR, dir));
  }

  return collected;
}

async function ensureProject() {
  const check = await vercelApi(`/v9/projects/${encodeURIComponent(PROJECT_NAME)}`);
  if (check.ok) {
    console.log(`Using existing Vercel project: ${PROJECT_NAME}`);
    return check.data;
  }
  if (check.status !== 404) {
    console.error(`Failed to query Vercel project (${check.status}):`, JSON.stringify(check.data));
    process.exit(1);
  }

  console.log(`Creating Vercel project: ${PROJECT_NAME}`);
  const created = await vercelApi('/v9/projects', {
    method: 'POST',
    body: {
      name: PROJECT_NAME,
      framework: 'vite',
      buildCommand: 'npm run build',
      outputDirectory: 'dist',
      installCommand: 'npm install',
    },
  });
  if (!created.ok) {
    console.error(`Failed to create Vercel project (${created.status}):`, JSON.stringify(created.data));
    process.exit(1);
  }
  return created.data;
}

async function syncEnvironmentVariables() {
  const envEntries = [
    { key: 'VITE_GOOGLE_MAPS_API_KEY', value: process.env.VITE_GOOGLE_MAPS_API_KEY || '' },
    { key: 'VITE_GOOGLE_MAPS_MAP_ID', value: process.env.VITE_GOOGLE_MAPS_MAP_ID || 'DEMO_MAP_ID' },
    { key: 'GOOGLE_MAPS_API_KEY', value: process.env.GOOGLE_MAPS_API_KEY || '' },
  ].filter((e) => e.value);

  for (const { key, value } of envEntries) {
    const res = await vercelApi(`/v10/projects/${encodeURIComponent(PROJECT_NAME)}/env?upsert=true`, {
      method: 'POST',
      body: {
        key,
        value,
        type: 'encrypted',
        target: ['production', 'preview', 'development'],
      },
    });
    if (!res.ok) {
      console.error(`Failed to upsert env var ${key} (${res.status}):`, JSON.stringify(res.data));
      process.exit(1);
    }
    console.log(`Upserted Vercel env var: ${key}`);
  }
}

async function createAndAwaitDeployment() {
  const files = collectDeploymentFiles();
  console.log(`Uploading ${files.length} source files to Vercel production...`);

  const created = await vercelApi('/v13/deployments?skipAutoDetectionConfirmation=1', {
    method: 'POST',
    body: {
      name: PROJECT_NAME,
      project: PROJECT_NAME,
      target: 'production',
      files,
      projectSettings: {
        framework: 'vite',
        buildCommand: 'npm run build',
        outputDirectory: 'dist',
        installCommand: 'npm install',
      },
    },
  });

  if (!created.ok || !created.data?.id) {
    console.error(`Deployment creation failed (${created.status}):`, JSON.stringify(created.data));
    process.exit(1);
  }

  const depId = created.data.id;
  console.log(`Deployment created: ${depId} (status: ${created.data.readyState || 'QUEUED'})`);

  for (let i = 0; i < 45; i++) {
    await new Promise((r) => setTimeout(r, 4000));
    const poll = await vercelApi(`/v13/deployments/${encodeURIComponent(depId)}`);
    if (!poll.ok) {
      console.error(`Failed to check deployment status (${poll.status})`);
      process.exit(1);
    }
    const state = poll.data?.readyState;
    console.log(`Build state [${i + 1}/45]: ${state}`);

    if (state === 'READY') {
      return poll.data;
    }
    if (state === 'ERROR' || state === 'CANCELED') {
      const ev = await vercelApi(`/v3/deployments/${encodeURIComponent(depId)}/events`);
      const lines = Array.isArray(ev.data)
        ? ev.data
            .map((e) => e?.payload?.text || e?.text)
            .filter(Boolean)
            .slice(-30)
        : [];
      console.error('Vercel build failed. Last log lines:\n' + lines.join('\n'));
      process.exit(1);
    }
  }

  console.error('Timed out waiting for Vercel deployment to reach READY.');
  process.exit(1);
}

await ensureProject();
await syncEnvironmentVariables();
const deployment = await createAndAwaitDeployment();

const projInfo = await vercelApi(`/v9/projects/${encodeURIComponent(PROJECT_NAME)}`);
const aliases = projInfo.data?.targets?.production?.alias || [];
const primaryDomain = aliases[0] || deployment.url;

console.log('VERCEL_DEPLOY_READY');
console.log(`PUBLIC_URL=https://${primaryDomain}`);
console.log(`ALL_ALIASES=${JSON.stringify(aliases)}`);
