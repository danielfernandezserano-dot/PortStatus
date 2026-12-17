// PortStatus — refresco diario de datos con la API de GitHub (sin claves extra).
// Actualiza estrellas, forks, issues y último push de builds, herramientas y mods.
// Uso: GITHUB_TOKEN=... node scripts/refresh.mjs
import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const TOKEN = process.env.GITHUB_TOKEN || '';
const API = 'https://api.github.com';
const LIMIT = 6; // peticiones en paralelo

const read = async (rel) => JSON.parse(await fs.readFile(path.join(ROOT, rel), 'utf8'));
const write = async (rel, obj) => fs.writeFile(path.join(ROOT, rel), JSON.stringify(obj));

const headers = {
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
  'User-Agent': 'PortStatus-refresh',
  ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}),
};

const cache = new Map();
async function repoInfo(fullName) {
  if (!fullName || !fullName.includes('/')) return null;
  if (cache.has(fullName)) return cache.get(fullName);
  let out = null;
  try {
    const r = await fetch(`${API}/repos/${fullName}`, { headers });
    if (r.ok) {
      const j = await r.json();
      out = {
        stars: j.stargazers_count ?? 0,
        forks: j.forks_count ?? 0,
        openIssues: j.open_issues_count ?? 0,
        pushedAt: j.pushed_at || null,
        archived: !!j.archived,
        status: 200,
        description: j.description || null,
        language: j.language || null,
      };
    } else {
      out = { status: r.status };
    }
  } catch (e) {
    out = { status: 0, error: String(e) };
  }
  cache.set(fullName, out);
  return out;
}

async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) { const idx = i++; out[idx] = await fn(items[idx], idx); }
  }));
  return out;
}

let changed = 0;

/* ---------- tracker.json ---------- */
const tracker = await read('data/tracker.json');
const effortRepos = [...new Set([
  ...tracker.efforts.map((e) => e.repo),
  ...(tracker.tools || []).map((t) => t.repo),
].filter((r) => typeof r === 'string' && r.includes('/')))];

const infos = await mapLimit(effortRepos, LIMIT, async (r) => [r, await repoInfo(r)]);
const byRepo = new Map(infos);

for (const e of tracker.efforts) {
  const info = byRepo.get(e.repo);
  if (!info) continue;
  e.stats = e.stats || {};
  if (info.status === 200) {
    if (e.stats.stars !== info.stars || e.stats.forks !== info.forks || e.stats.pushedAt !== info.pushedAt ||
        e.stats.openIssues !== info.openIssues || e.stats.archived !== info.archived) changed++;
    e.stats.stars = info.stars; e.stats.forks = info.forks; e.stats.openIssues = info.openIssues;
    e.stats.pushedAt = info.pushedAt; e.stats.archived = info.archived; e.stats.missing = false;
  } else if (info.status === 404 || info.status === 451) {
    if (!e.stats.missing) changed++;
    e.stats.missing = true; e.stats.missingStatus = info.status;
  }
}
for (const t of tracker.tools || []) {
  const info = byRepo.get(t.repo);
  if (info?.status === 200) {
    t.stats = { ...(t.stats || {}), stars: info.stars, pushedAt: info.pushedAt };
  }
}

/* ---------- mods.json ---------- */
const mods = await read('data/mods.json');
const modRepos = (mods.mods || []).map((m) => m.repo).filter((r) => typeof r === 'string' && r.includes('/'));
await mapLimit(modRepos, LIMIT, async (r) => {
  const info = await repoInfo(r);
  const m = mods.mods.find((x) => x.repo === r);
  if (!m || !m.gh || info?.status !== 200) return;
  if (m.gh.stars !== info.stars || m.gh.pushedAt !== info.pushedAt || m.gh.forks !== info.forks) changed++;
  m.gh.stars = info.stars; m.gh.forks = info.forks; m.gh.pushedAt = info.pushedAt;
  if (info.description && !m.gh.description) m.gh.description = info.description;
});

const now = new Date().toISOString();
if (changed > 0 || process.env.FORCE_UPDATE === '1') {
  tracker.updated = now;
  mods.updated = now;
  await write('data/tracker.json', tracker);
  await write('data/mods.json', mods);
  console.log(`PortStatus refresh: ${changed} cambios aplicados en ${effortRepos.length + modRepos.length} repos.`);
} else {
  console.log('PortStatus refresh: sin cambios.');
}
