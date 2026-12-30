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
const VERCEL_TOKEN = process.env.VERCEL_DEPLOY_TOKEN || process.env.VERCEL_TOKEN;

if (!VERCEL_TOKEN) {
  console.error('Error: VERCEL_TOKEN (or VERCEL_DEPLOY_TOKEN) environment variable is required.');
  process.exit(1);
}

let resolvedTeamId = process.env.VERCEL_TEAM_ID || '';

async function vercelApi(endpoint, { method = 'GET', body, includeTeam = true } = {}) {
  let url = `${API}${endpoint}`;
  if (includeTeam && resolvedTeamId) {
    const sep = url.includes('?') ? '&' : '?';
    url += `${sep}teamId=${encodeURIComponent(resolvedTeamId)}`;
  }
  const resp = await fetch(url, {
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

async function resolveTeamContext() {
  if (resolvedTeamId) {
    console.log(`Using configured Vercel teamId: ${resolvedTeamId}`);
    return;
  }

  const teamsResp = await vercelApi('/v2/teams?limit=10', { includeTeam: false });
  if (teamsResp.ok && Array.isArray(teamsResp.data?.teams) && teamsResp.data.teams.length > 0) {
    const preferred =
      teamsResp.data.teams.find((t) => t.slug === 'knoxxrs-projects') || teamsResp.data.teams[0];
    if (preferred?.id) {
      resolvedTeamId = preferred.id;
      console.log(`Detected Vercel teamId via /v2/teams: ${resolvedTeamId} (${preferred.slug || preferred.name || 'team'})`);
      return;
    }
  }

  const projResp = await vercelApi('/v9/projects?limit=5', { includeTeam: false });
  if (projResp.ok && Array.isArray(projResp.data?.projects)) {
    const teamProj = projResp.data.projects.find(
      (p) => typeof p?.accountId === 'string' && p.accountId.startsWith('team_')
    );
    if (teamProj?.accountId) {
      resolvedTeamId = teamProj.accountId;
      console.log(`Detected Vercel teamId via /v9/projects: ${resolvedTeamId}`);
      return;
    }
  }

  console.log('No Vercel teamId detected; proceeding with personal account scope.');
}

async function ensurePublicAccess(projectName) {
  try {
    await vercelApi(`/v9/projects/${encodeURIComponent(projectName)}`, {
      method: 'PATCH',
      body: { ssoProtection: null },
    });
  } catch {
    // Non-fatal: primary production .vercel.app alias remains public even if PATCH is restricted
  }
}

async function ensureProject() {
  const check = await vercelApi(`/v9/projects/${encodeURIComponent(PROJECT_NAME)}`);
  if (check.ok) {
    console.log(`Using existing Vercel project: ${PROJECT_NAME}`);
    await ensurePublicAccess(PROJECT_NAME);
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
    if (created.status === 403) {
      console.error(
        `Permission denied (403) creating Vercel project "${PROJECT_NAME}"` +
          (resolvedTeamId ? ` under team ${resolvedTeamId}` : '') +
          '. The configured Vercel token lacks project:create permission on the target account/team. ' +
          'Issue a Full Account (or team-wide) token at https://vercel.com/account/tokens or create the project in the Vercel Dashboard first.'
      );
    }
    console.error(`Failed to create Vercel project (${created.status}):`, JSON.stringify(created.data));
    process.exit(1);
  }
  await ensurePublicAccess(PROJECT_NAME);
  return created.data;
}

async function syncEnvironmentVariables() {
  const optionalKeys = (process.env.VERCEL_SYNC_ENV_KEYS || '')
    .split(',')
    .map((k) => k.trim())
    .filter(Boolean);

  const envEntries = optionalKeys
    .map((key) => ({ key, value: process.env[key] || '' }))
    .filter((e) => e.value);

  if (envEntries.length === 0) {
    console.log('Zero API keys required — skipping env var sync.');
    return;
  }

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

await resolveTeamContext();
await ensureProject();
await syncEnvironmentVariables();
const deployment = await createAndAwaitDeployment();

const projInfo = await vercelApi(`/v9/projects/${encodeURIComponent(PROJECT_NAME)}`);
const aliases = projInfo.data?.targets?.production?.alias || [];
const primaryDomain = aliases[0] || deployment.url;

console.log('VERCEL_DEPLOY_READY');
console.log(`PUBLIC_URL=https://${primaryDomain}`);
console.log(`ALL_ALIASES=${JSON.stringify(aliases)}`);
