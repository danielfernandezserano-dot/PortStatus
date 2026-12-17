// PortStatus — catálogo de mods
import { $, $$, esc, fmtNum, timeAgo, loadJSON, renderChrome, initReveal, repoUrl, openModal } from './common.js';

renderChrome('mods.html');
initReveal();

const data = await loadJSON('data/mods.json');
const CAT = { launchers: 'Launchers', menus: 'Mod menus', multiplayer: 'Multijugador', hooks: 'Script hooks', graphics: 'Gráficos', fixes: 'Arreglos', fun: 'Diversión', other: 'Otros' };
const mods = data.mods || [];

$('#mods-count').textContent = mods.length;
$('#mods-testers').textContent = fmtNum(data.testers || 0);
$('#mods-updated').textContent = timeAgo(data.updated);

const state = { q: '', sort: 'trending', cat: 'all' };

/* ---------- pick del día ---------- */
const pick = mods.find((m) => m.id === data.pick?.id) || mods[0];
if (pick) {
  $('#pick-slot').innerHTML = `
    <div class="card" style="display:flex;gap:20px;flex-wrap:wrap;align-items:center;border-color:rgba(124,92,255,.4);background:linear-gradient(120deg,rgba(124,92,255,.12),rgba(34,211,238,.06))">
      <div style="flex:1;min-width:240px">
        <div class="kicker" style="margin-bottom:8px">Pick del día · ${esc(CAT[pick.category] || pick.category)}</div>
        <h3 style="margin:0 0 6px;font-size:24px;letter-spacing:-.02em">${esc(pick.name)}</h3>
        <p style="margin:0;color:var(--muted);font-size:14px">${esc(pick.gh?.lead || pick.gh?.description || 'Sin descripción.')}</p>
      </div>
      <div style="display:flex;gap:22px;flex-wrap:wrap">
        <div class="om"><b>${fmtNum(pick.gh?.stars || 0)}</b><span>Estrellas</span></div>
        <div class="om"><b>${fmtNum(pick.likes || 0)}</b><span>Me gusta</span></div>
        <div class="om"><b>${esc(pick.gh?.licence || '—')}</b><span>Licencia</span></div>
      </div>
      ${repoUrl(pick.repo) ? `<a class="btn btn-primary" href="${esc(repoUrl(pick.repo))}" target="_blank" rel="noopener">Ver código ↗</a>` : ''}
    </div>`;
}

/* ---------- chips de categorías ---------- */
const cats = Object.keys(CAT).map((key) => ({ key, n: mods.filter((m) => (m.category || 'other') === key).length })).filter((c) => c.n > 0);
$('#mod-cats').innerHTML = `<div class="control-group" data-cats>
  <span class="control-label">Categoría</span>
  <button class="chip on" data-val="all">Todas · ${mods.length}</button>
  ${cats.map((c) => `<button class="chip" data-val="${c.key}">${esc(CAT[c.key])} · ${c.n}</button>`).join('')}
</div>`;
$$('#mod-cats .chip').forEach((chip) => chip.addEventListener('click', () => {
  $$('#mod-cats .chip').forEach((c) => c.classList.remove('on'));
  chip.classList.add('on');
  state.cat = chip.dataset.val;
  render();
}));

/* ---------- render ---------- */
function worksHtml(m) {
  const list = (m.works || []).filter((w) => w.n > 0).slice(0, 4);
  if (!list.length) return '<span class="tag">Sin respuestas aún</span>';
  return list.map((w) => {
    const verdict = w.n >= 3 ? (w.yes / w.n >= 0.75 ? '✓' : '✗') : '';
    return `<span class="tag">${esc(w.name)} ${w.yes}/${w.n} ${verdict}${w.dev ? ' · dev' : ''}</span>`;
  }).join('');
}

function modCard(m) {
  const repo = repoUrl(m.repo);
  const desc = m.gh?.lead || m.gh?.description || 'Sin descripción.';
  return `<a class="card hoverable mod-card" href="${esc(repo || '#')}" target="_blank" rel="noopener">
    <div class="mc-top">
      <h3>${esc(m.name)}</h3>
      <span class="bc-score" style="font-size:15px">★ ${fmtNum(m.gh?.stars || 0)}</span>
    </div>
    <div class="mc-tags">
      <span class="tag">${esc(CAT[m.category] || m.category || 'Otros')}</span>
      ${m.gh?.licence ? `<span class="tag">${esc(m.gh.licence)}</span>` : ''}
      ${m.gh?.language ? `<span class="tag">${esc(m.gh.language)}</span>` : ''}
      ${m.gh?.release?.tag ? `<span class="tag st-playable">${esc(m.gh.release.tag)}</span>` : ''}
    </div>
    <p>${esc(desc)}</p>
    <div class="works">${worksHtml(m)}</div>
    <div class="mc-foot">
      <span>♥ ${fmtNum(m.likes || 0)}${m.today ? ` · +${m.today} hoy` : ''}</span>
      <span>${m.gh?.pushedAt ? 'actualizado ' + timeAgo(m.gh.pushedAt) : ''}</span>
    </div>
  </a>`;
}

function render() {
  const q = state.q.trim().toLowerCase();
  let list = mods.filter((m) => {
    if (state.cat !== 'all' && (m.category || 'other') !== state.cat) return false;
    if (q && !`${m.name} ${m.repo} ${m.gh?.lead || ''} ${m.gh?.description || ''} ${m.gh?.language || ''}`.toLowerCase().includes(q)) return false;
    return true;
  });
  const num = (v) => Number(v) || 0;
  const time = (v) => new Date(v || 0).getTime() || 0;
  if (state.sort === 'trending') list.sort((a, b) => num(b.trending) - num(a.trending) || num(b.gh?.stars) - num(a.gh?.stars));
  else if (state.sort === 'likes') list.sort((a, b) => num(b.likes) - num(a.likes));
  else if (state.sort === 'stars') list.sort((a, b) => num(b.gh?.stars) - num(a.gh?.stars));
  else if (state.sort === 'updated') list.sort((a, b) => time(b.gh?.pushedAt) - time(a.gh?.pushedAt));
  else if (state.sort === 'new') list.sort((a, b) => time(b.createdAt || b.listedAt) - time(a.createdAt || a.listedAt));

  $('#mods-grid').innerHTML = list.length ? list.map(modCard).join('') : '<div class="empty" style="grid-column:1/-1">Ningún mod coincide con la búsqueda.</div>';
}

$('#mod-search').addEventListener('input', (e) => { state.q = e.target.value; render(); });
$('#mod-sort').addEventListener('change', (e) => { state.sort = e.target.value; render(); });
render();
