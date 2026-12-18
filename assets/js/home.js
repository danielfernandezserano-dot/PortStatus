// PortStatus — página de inicio
import {
  MILESTONES, TRACKS, GROUNDWORK, STABILITY,
  scoreEffort, overall, byStars,
} from './scoring.js';
import {
  $, $$, esc, fmtNum, timeAgo, fmtDate, loadJSON, openModal,
  renderChrome, initReveal, tierClass, gpuTags, repoUrl, avatarHtml, OS_ICONS,
  STAGE_ES, STAGE_DESC_ES, TRACK_LABEL_ES, TRACK_DESC_ES,
} from './common.js';

renderChrome('index.html');
initReveal();

const state = { tracker: null, mods: null, gpu: 'all', sort: 'score', q: '', showAll: false, ranked: [], all: [] };
const PAGE = 12;

const [tracker, mods] = await Promise.all([loadJSON('data/tracker.json'), loadJSON('data/mods.json')]);
state.tracker = tracker; state.mods = mods;

/* memoria (VRAM / RAM) sacada del texto de la build, si aparece */
function memInfo(e) {
  const txt = [e.summary || '', ...(e.highlights || []), ...(e.blockers || [])].join(' ');
  const vm = txt.match(/(\d+(?:[.,]\d+)?)\s*GB\s+(?:of\s+|de\s+)?(?:video memory|vídeo|video|VRAM|graphics memory)/i);
  const rm = txt.match(/(\d+(?:[.,]\d+)?)\s*GB\s+(?:of\s+|de\s+)RAM/i) || txt.match(/(\d+(?:[.,]\d+)?)\s*GB\s+(?:system\s+)?RAM/i);
  const vram = vm ? +vm[1].replace(',', '.') : null;
  const ram = rm ? +rm[1].replace(',', '.') : null;
  if (vram == null && ram == null) return null;
  return {
    vram, ram,
    label: `${vram != null ? vram + ' GB de vídeo' : '–'} | ${ram != null ? ram + ' GB de RAM' : '–'}`,
    pct: vram != null ? Math.min(100, (vram / 16) * 100) : Math.min(100, (ram / 32) * 100),
  };
}

function featureChips(e, s) {
  const chips = [];
  const fps = e.gta?.fps;
  if (fps != null) chips.push(`⚡ ${(+fps).toFixed(0)} fps de media`);
  if (e.gta?.render != null) chips.push(`◈ Fidelidad gráfica ${Math.round(e.gta.render * 100)}%`);
  const mem = memInfo(e);
  if (mem) chips.push(`▤ ${mem.label}`);
  if (chips.length < 3 && e.gta?.stability != null) chips.push(`✓ Estabilidad ${Math.round((typeof e.gta.stability === 'number' ? e.gta.stability : 0) * 100)}%`);
  if (chips.length < 3 && e.gpu?.length) chips.push(`🖥 ${e.gpu.join(' · ')}`);
  return chips.slice(0, 3);
}

const updatedEl = $('#updated-ago');
if (updatedEl) updatedEl.textContent = timeAgo(tracker.updated);
const hd = $('#hd-updated'); if (hd) hd.textContent = 'Datos ' + timeAgo(tracker.updated);

/* =========================================================
   HERO: respuesta, countdown y progreso global
   ========================================================= */
const ov = overall(tracker.efforts);
const ovScore = ov.score;
const answerWord = $('#answer-word');
const answerState = $('#answer-state');
const reached = ov.furthest?.key || 'groundwork';

if (reached === 'complete') { answerWord.textContent = 'Sí.'; answerState.textContent = 'Completo'; }
else if (reached === 'playable') { answerWord.textContent = 'Casi.'; answerState.textContent = 'Jugable'; answerState.className = 'pill-state'; }
else if (reached === 'world') { answerWord.textContent = 'A medias.'; answerState.textContent = 'En el mundo'; answerState.className = 'pill-state mid'; }
else if (reached === 'menu' || reached === 'boots' || reached === 'loads') { answerWord.textContent = 'Todavía no.'; answerState.textContent = STAGE_ES[reached] || 'Arrancando'; answerState.className = 'pill-state mid'; }
else { answerWord.textContent = 'Todavía no.'; answerState.textContent = 'Cimientos'; answerState.className = 'pill-state low'; }

$('#ov-score').textContent = Math.floor(ovScore);
$('#ov-furthest').textContent = STAGE_ES[ov.furthest?.key] || '–';
$('#ov-testers').textContent = fmtNum(mods.testers);
const rankedCount = ov.ranked.filter((r) => r.effort.tier === 'tracked').length;
$('#ov-builds').textContent = rankedCount;
requestAnimationFrame(() => { $('#ov-fill').style.width = Math.max(2, ovScore) + '%'; });

// líder
if (ov.leader) {
  const le = ov.leader.effort;
  $('#ov-leader').innerHTML = `
    <span class="ov-crown">♛ Líder</span>
    ${avatarHtml(le.name, 'sm')}
    <b>${esc(le.name)}</b>
    <span class="tag ${tierClass(ov.leader.reached)}">✓ ${esc(STAGE_ES[ov.leader.reached] || ov.leader.reachedLabel)}</span>`;
}

// separadores de la barra
$('#ov-segs').innerHTML = MILESTONES.filter((m) => m.at > 0 && m.at < 100)
  .map((m) => `<i class="${m.at <= ovScore ? 'on' : ''}" style="left:${m.at}%"></i>`).join('');

// pins: hasta 6 builds repartidas por la barra (separadas para que no se solapen)
const pins = [];
for (const s of ov.ranked) {
  if (pins.length >= 6) break;
  if (!pins.length || pins[pins.length - 1].score - s.score >= 3) pins.push(s);
}
$('#ov-pins').innerHTML = pins.map((s, i) => {
  const e = s.effort;
  const left = Math.max(2, Math.min(98.5, s.score));
  return `<button class="ov-pin ${i === 0 ? 'lead' : ''} ${left > 80 ? 'edge' : ''}" type="button" data-id="${esc(e.id)}" style="left:${left}%" aria-label="${esc(e.name)}: ${s.score.toFixed(1).replace('.0', '')}%">
    <span class="tagl">${esc(e.name)} | ${s.score.toFixed(1).replace('.0', '')}%</span>
    ${avatarHtml(e.name, 'xs')}
  </button>`;
}).join('');
$$('#ov-pins .ov-pin').forEach((b) => b.addEventListener('click', () => {
  const e = tracker.efforts.find((x) => x.id === b.dataset.id);
  if (e) openBuildModal(e);
}));

// hitos bajo la barra, en dos filas escalonadas
const MS_ES = { loads: 'Exe en marcha', boots: 'Primer frame', menu: 'Menú principal', world: 'En el mundo', playable: 'Jugable', complete: 'Completo' };
$('#ov-ms').innerHTML = ['loads', 'boots', 'menu', 'world', 'playable', 'complete'].map((key) => {
  const m = MILESTONES.find((x) => x.key === key);
  if (!m) return '';
  const row = ['loads', 'menu', 'playable'].includes(key) ? 'r1' : 'r2';
  if (key === 'complete') return `<div class="ov-ms-item last ${row}"><b>100%</b><span><i></i>${MS_ES[key]}</span></div>`;
  return `<div class="ov-ms-item ${row}" style="left:${m.at}%"><b>${m.at}%</b><span><i></i>${MS_ES[key]}</span></div>`;
}).join('');

// chips del líder
$('#ov-chips').innerHTML = ov.leader
  ? featureChips(ov.leader.effort, ov.leader).map((c) => `<span class="ov-chip">${esc(c)}</span>`).join('')
  : '';

/* countdown */
const exe = tracker.exe || {};
const cdLabel = $('#cd-label'), cdNote = $('#cd-note');
function tickClock() {
  const target = exe.status === 'released' ? new Date(exe.releasedAt || exe.expectedAt).getTime() : new Date(exe.expectedAt || exe.expected).getTime();
  if (!Number.isFinite(target)) { cdNote.textContent = 'Fecha por confirmar.'; return; }
  const now = Date.now();
  const diff = exe.status === 'released' ? now - target : target - now;
  const abs = Math.abs(diff);
  const d = Math.floor(abs / 86400000);
  const h = Math.floor((abs % 86400000) / 3600000);
  const m = Math.floor((abs % 3600000) / 60000);
  const s = Math.floor((abs % 60000) / 1000);
  $('#cd-d').textContent = String(d).padStart(2, '0');
  $('#cd-h').textContent = String(h).padStart(2, '0');
  $('#cd-m').textContent = String(m).padStart(2, '0');
  $('#cd-s').textContent = String(s).padStart(2, '0');
}
if (exe.status === 'released') {
  cdLabel.textContent = 'Tiempo desde que salió el ejecutable';
  cdNote.innerHTML = `Salió el ${esc(fmtDate(exe.releasedAt, { day: 'numeric', month: 'short', year: 'numeric' }))}${exe.by ? ' · filtrado por ' + esc(exe.by) : ''}. ${exe.source ? `<a class="link-arrow" href="${esc(exe.source)}" target="_blank" rel="noopener">Fuente →</a>` : ''}`;
} else {
  cdLabel.textContent = 'Cuenta atrás para el ejecutable';
  cdNote.textContent = exe.timeAnnounced ? 'Fecha anunciada.' : 'Fecha estimada, aún sin confirmar.';
}
tickClock(); setInterval(tickClock, 1000);

/* =========================================================
   CARRERA: leaderboard
   ========================================================= */
function buildLadderSegments(reachedKey) {
  const order = ['loads', 'boots', 'menu', 'world', 'playable'];
  const idx = order.indexOf(reachedKey);
  return order.map((_, i) => `<i class="${reachedKey === 'complete' || i <= idx ? 'on' : ''}"></i>`).join('');
}

function osPills(e) {
  const text = JSON.stringify(e).toLowerCase();
  const list = ['Windows'];
  if (text.includes('linux')) list.push('Linux');
  if (text.includes('macos') || text.includes('mac os')) list.push('macOS');
  return list.map((o) => `<span class="os-pill">${OS_ICONS[o] || ''}${o}</span>`).join('');
}

function cardHtml(s, rank) {
  const e = s.effort;
  const repo = repoUrl(e.repo);
  const fps = s.playable && e.gta?.fps != null ? +e.gta.fps : null;
  const render = s.playable && e.gta?.render != null ? Math.round(e.gta.render * 100) : null;
  const mem = memInfo(e);
  const stage = STAGE_ES[s.reached] || s.reachedLabel;
  return `
    <article class="card hoverable build-card" data-id="${esc(e.id)}" tabindex="0" role="button" aria-label="Ver detalle de ${esc(e.name)}">
      <div class="bc-head">
        <div class="rank">${e.nuked ? '✕' : rank}</div>
        ${avatarHtml(e.name, 'md')}
        <div class="bc-id">
          <h3>${esc(e.name)} ${e.nuked ? '<span class="tag danger">Retirado</span>' : ''}</h3>
          <div class="sub">${repo ? `<a href="${esc(repo)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">${esc(e.repo)}</a>` : 'Build privada'}</div>
        </div>
        <div class="bc-score-box">
          <div class="bc-score">${s.score.toFixed(1).replace('.0', '')}<small>%</small></div>
          <div class="bc-state">${esc(stage)}</div>
        </div>
      </div>

      <div class="bc-meta">
        <div class="bc-tags">${osPills(e)}${gpuTags(e.gpu)}</div>
        <div class="bc-stats">
          <span>★ ${fmtNum(e.stats?.stars || 0)}</span>
          ${e.stats?.forks ? `<span>⑂ ${fmtNum(e.stats.forks)}</span>` : ''}
        </div>
      </div>

      <div class="bc-steps">
        <div class="bc-steps-bar">${buildLadderSegments(s.reached)}</div>
        <div class="bc-steps-labels"><span>Exe en marcha</span><span>Primer frame</span><span>Menú principal</span><span>En el mundo</span><span>Jugable</span></div>
      </div>

      <div class="bc-metrics">
        <div class="bm">
          <div class="bm-top"><span>⚡ Tasa de fotogramas</span><b>${fps != null ? fps.toFixed(1) + ' fps' : '–'}</b></div>
          <div class="bm-bar"><i style="width:${fps != null ? Math.min(100, (fps / 30) * 100) : 0}%"></i></div>
        </div>
        <div class="bm">
          <div class="bm-top"><span>◈ Fidelidad gráfica</span><b>${render != null ? render + '%' : '–'}</b></div>
          <div class="bm-bar"><i style="width:${render != null ? render : 0}%"></i></div>
        </div>
        <div class="bm">
          <div class="bm-top"><span>▤ Uso de memoria</span><b>${mem ? mem.label : '–'}</b></div>
          <div class="bm-bar"><i style="width:${mem ? mem.pct : 0}%"></i></div>
        </div>
      </div>

      <div class="bc-actions">
        <a class="btn btn-primary btn-sm" href="lab.html?build=${encodeURIComponent(e.id)}#report" onclick="event.stopPropagation()">Informar de una prueba</a>
        <button class="btn btn-sm bc-outline-blue" type="button" data-stats>▤ Estadísticas ▾</button>
        <a class="btn btn-sm bc-outline-teal" href="fps.html?build=${encodeURIComponent(e.id)}" onclick="event.stopPropagation()">⚡ Calcular mis FPS</a>
        <span class="bc-actions-right">
          <a class="bc-claim" href="lab.html#nominate" onclick="event.stopPropagation()">↻ Reclamar</a>
          ${repo ? `<a class="btn btn-sm bc-gh" href="${esc(repo)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">GitHub ↗</a>` : ''}
        </span>
      </div>
    </article>`;
}

function computeRanked() {
  const scored = tracker.efforts
    .filter((e) => e.tier === 'tracked')
    .map((e) => ({ effort: e, ...scoreEffort(e) }));
  let rank = 0;
  const withRank = scored.map((s) => ({ ...s })).sort((a, b) => {
    if (!!a.effort.nuked !== !!b.effort.nuked) return a.effort.nuked ? 1 : -1;
    return b.score - a.score || byStars(a.effort, b.effort);
  }).map((s) => { if (!s.effort.nuked) { rank++; s.rank = rank; } else s.rank = 0; return s; });
  return withRank;
}

function renderBuilds() {
  const q = state.q.trim().toLowerCase();
  let list = state.ranked.filter((s) => {
    const e = s.effort;
    if (state.gpu !== 'all' && !(e.gpu || []).includes(state.gpu)) return false;
    if (q && !(`${e.name} ${e.repo || ''} ${e.summary || ''}`.toLowerCase().includes(q))) return false;
    return true;
  });
  if (state.sort === 'stars') list = [...list].sort((a, b) => (b.effort.stats?.stars || 0) - (a.effort.stats?.stars || 0));
  else if (state.sort === 'activity') list = [...list].sort((a, b) => (b.effort.stats?.commits7d || 0) - (a.effort.stats?.commits7d || 0) || b.score - a.score);

  const shown = state.showAll ? list : list.slice(0, PAGE);
  const wrap = $('#builds');
  wrap.innerHTML = shown.length
    ? shown.map((s) => cardHtml(s, s.rank || '-')).join('')
    : `<div class="empty" style="grid-column:1/-1">Ninguna build coincide con esos filtros.</div>`;
  $$('#builds .build-card').forEach((el) => {
    const open = () => { const e = tracker.efforts.find((x) => x.id === el.dataset.id); if (e) openBuildModal(e); };
    el.addEventListener('click', open);
    el.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); open(); } });
  });
  const more = $('#builds-more');
  more.style.display = list.length > PAGE ? '' : 'none';
  more.textContent = state.showAll ? 'Mostrar menos' : `Mostrar todas las builds (${list.length})`;
}

state.ranked = computeRanked();
state.all = state.ranked;
renderBuilds();

$$('.controls [data-filter]').forEach((group) => {
  const key = group.dataset.filter;
  group.querySelectorAll('.chip').forEach((chip) => chip.addEventListener('click', () => {
    group.querySelectorAll('.chip').forEach((c) => c.classList.remove('on'));
    chip.classList.add('on');
    state[key] = chip.dataset.val;
    state.showAll = false;
    renderBuilds();
  }));
});
$('#build-search').addEventListener('input', (e) => { state.q = e.target.value; state.showAll = false; renderBuilds(); });
$('#builds-more').addEventListener('click', () => { state.showAll = !state.showAll; renderBuilds(); });

/* ---------- modal de build ---------- */
function openBuildModal(e) {
  const s = scoreEffort(e);
  const gta = e.gta || {};
  const gw = e.groundwork || null;
  const repo = repoUrl(e.repo);

  const gwHtml = gw ? `
    <h4>Cimientos (0–10%)</h4>
    ${GROUNDWORK.map((g) => {
      const v = Math.max(0, Math.min(1, +gw[g.key] || 0));
      return `<div>
        <div style="display:flex;justify-content:space-between;font-size:12.5px;color:var(--muted);margin-bottom:4px"><span>${esc(g.label)} <span style="color:var(--dim)">(${Math.round(g.weight * 100)}%)</span></span><b>${Math.round(v * 100)}%</b></div>
        <div class="bar thin" style="margin-top:0"><i style="width:${Math.round(v * 100)}%"></i></div>
      </div>`;
    }).join('')}` : '';

  const ladderHtml = `
    <h4>Escalera de entrada</h4>
    <div class="row-list" style="gap:6px">
      ${['loads', 'boots', 'menu', 'world', 'playable'].map((key) => {
        const v = typeof gta[key] === 'number' ? gta[key] : (gta[key] === true ? 1 : 0);
        const m = MILESTONES.find((x) => x.key === key);
        const mark = v >= 1 ? '<span class="tag st-playable">✓ Sí</span>' : v > 0 ? '<span class="tag st-low">Parcial</span>' : '<span class="tag">No</span>';
        return `<div class="row" style="padding:9px 12px"><div class="r-main"><b>${esc(STAGE_ES[key] || m.label)}</b><span>${esc(STAGE_DESC_ES[key] || m.desc)}</span></div>${mark}</div>`;
      }).join('')}
    </div>`;

  const tracksHtml = s.playable ? `
    <h4>Calidad de juego (50–100%)</h4>
    <div class="kv">
      <div class="b"><b>${Math.round((s.tracks.story || 0) * 100)}%</b><span>Historia</span></div>
      <div class="b"><b>${Math.round((s.tracks.render || 0) * 100)}%</b><span>Renderizado</span></div>
      <div class="b"><b>${gta.fps != null ? (+gta.fps).toFixed(1) + ' fps' : '–'}</b><span>Rendimiento</span></div>
      <div class="b"><b>${Math.round((s.tracks.stability || 0) * 100)}%</b><span>Estabilidad</span></div>
    </div>` : `<div class="note blue">Las pistas de calidad solo cuentan cuando la build llega a <b>Jugable</b>.</div>`;

  const html = `
    <div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap">
      <div style="font-size:34px;font-weight:850;letter-spacing:-.03em">${s.score.toFixed(1)}%</div>
      <span class="tag ${tierClass(s.reached)}">${esc(STAGE_ES[s.reached] || s.reachedLabel)}</span>
      ${gpuTags(e.gpu)}
      ${e.approach ? `<span class="tag">${esc(e.approach)}</span>` : ''}
      ${e.nuked ? '<span class="tag danger">Retirado por DMCA</span>' : ''}
    </div>
    <div class="bar"><i style="width:${Math.min(100, s.score)}%"></i></div>
    ${e.summary ? `<p>${esc(e.summary)}</p>` : ''}
    <div class="kv">
      <div class="b"><b>${fmtNum(e.stats?.stars || 0)}</b><span>Estrellas</span></div>
      <div class="b"><b>${fmtNum(e.stats?.forks || 0)}</b><span>Forks</span></div>
      <div class="b"><b>${fmtNum(e.stats?.commits7d || 0)}</b><span>Commits 7d</span></div>
    </div>
    ${e.highlights?.length ? `<h4>Qué funciona</h4><ul>${e.highlights.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>` : ''}
    ${e.blockers?.length ? `<h4>Qué lo bloquea</h4><ul>${e.blockers.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>` : ''}
    ${gwHtml}
    ${ladderHtml}
    ${tracksHtml}
    <div style="display:flex;gap:10px;flex-wrap:wrap;padding-top:4px">
      ${repo ? `<a class="btn btn-primary btn-sm" href="${esc(repo)}" target="_blank" rel="noopener">Ver repositorio ↗</a>` : ''}
      ${e.proof?.url ? `<a class="btn btn-sm" href="${esc(e.proof.url)}" target="_blank" rel="noopener">${esc(e.proof.label || 'Prueba')} ↗</a>` : ''}
      <a class="btn btn-sm" href="fps.html?build=${encodeURIComponent(e.id)}">Estimar FPS en mi PC ⚡</a>
    </div>`;

  openModal({ title: e.name, sub: `${esc(e.repo || 'Build privada')} · actualizado ${e.stats?.pushedAt ? timeAgo(e.stats.pushedAt) : 'sin fecha'}`, html, wide: true });
}

/* =========================================================
   QUÉ CAMBIÓ
   ========================================================= */
const KIND = { new: 'k-new', score: 'k-score', gone: 'k-gone', claim: 'k-claim', nuked: 'k-gone', dmca: 'k-gone', leader: 'k-score' };
$('#changes-feed').innerHTML = (tracker.changes || []).slice(0, 10).map((c) => `
  <div class="feed-item">
    <time datetime="${esc(c.date)}">${esc(fmtDate(c.date, { day: 'numeric', month: 'short' }))}</time>
    <span class="dot-kind ${KIND[c.kind] || ''}" title="${esc(c.kind)}"></span>
    <span>${esc(c.text)}</span>
  </div>`).join('') || '<div class="empty">Sin cambios recientes.</div>';

/* =========================================================
   MINI ESCALERA + METODOLOGÍA
   ========================================================= */
const SHORT = { groundwork: 'Cimientos', loads: 'Exe corre', boots: 'Primer frame', menu: 'Menú', world: 'En el mundo', playable: 'Jugable', complete: 'Completo' };
$('#ladder-mini').innerHTML = MILESTONES.map((m) => `<div class="step"><b>${m.at}%</b><span>${SHORT[m.key]}</span></div>`).join('');
$('#ladder-full').innerHTML = MILESTONES.map((m) => `<div class="step"><b>${m.at}%</b><span>${SHORT[m.key]}</span><small>${esc(STAGE_DESC_ES[m.key] || m.desc)}</small></div>`).join('');
$('#tracks-info').innerHTML = TRACKS.map((t) => `<li><b>${esc(TRACK_LABEL_ES[t.key] || t.label)} (${Math.round(t.weight * 100)}%)</b>: ${esc(TRACK_DESC_ES[t.key] || t.desc)}</li>`).join('') +
  `<li><b>Estabilidad</b>: desde “crasheos constantes” hasta “estable”.</li>`;

const flagged = tracker.flagged || [];
const scamCount = flagged.reduce((a, f) => a + (f.count || 0), 0);
$('#scam-note').innerHTML = `<b>No hay descarga.</b> PortStatus no aloja ni enlaza archivos del juego. Se han detectado ${scamCount || 'varios'} repos falsos que prometen “instaladores para PC”: son malware. Si ves una build fuera de su repositorio oficial, desconfía.`;

/* =========================================================
   WATCHLIST
   ========================================================= */
const watch = tracker.efforts
  .filter((e) => e.tier !== 'tracked')
  .map((e) => ({ effort: e, ...scoreEffort(e) }))
  .sort((a, b) => (b.effort.stats?.stars || 0) - (a.effort.stats?.stars || 0));
$('#watchlist-list').innerHTML = watch.slice(0, 18).map(({ effort: e }) => {
  const repo = repoUrl(e.repo);
  return `<div class="row">
    <div class="r-main"><b>${esc(e.name)}</b><span>${esc(e.summary || e.approach || 'Proyecto en observación')}</span></div>
    <div style="display:flex;gap:6px;flex-wrap:wrap">${gpuTags(e.gpu)}</div>
    <span class="r-num">★ ${fmtNum(e.stats?.stars || 0)}</span>
    ${repo ? `<a class="btn btn-sm" href="${esc(repo)}" target="_blank" rel="noopener">GitHub ↗</a>` : ''}
  </div>`;
}).join('') || '<div class="empty">Sin proyectos en observación.</div>';

/* =========================================================
   MODS (preview)
   ========================================================= */
const CAT_LABEL = { launchers: 'Launchers', menus: 'Mod menus', multiplayer: 'Multijugador', hooks: 'Script hooks', graphics: 'Gráficos', fixes: 'Arreglos', fun: 'Diversión', other: 'Otros' };
const modList = [...(mods.mods || [])].sort((a, b) => (b.trending || 0) - (a.trending || 0) || (b.gh?.stars || 0) - (a.gh?.stars || 0));
function modCard(m) {
  const repo = repoUrl(m.repo);
  const works = (m.works || []).slice(0, 3).map((w) => `<span class="tag">${esc(w.name)} ${w.n ? `${w.yes}/${w.n}` : ''}</span>`).join('');
  return `<a class="card hoverable mod-card" href="${esc(repo || '#')}" target="_blank" rel="noopener">
    <div class="mc-top">
      <h3>${esc(m.name)}</h3>
      <span class="bc-score" style="font-size:15px">★ ${fmtNum(m.gh?.stars || 0)}</span>
    </div>
    <div class="mc-tags">
      <span class="tag">${esc(CAT_LABEL[m.category] || m.category)}</span>
      ${m.gh?.language ? `<span class="tag">${esc(m.gh.language)}</span>` : ''}
      ${m.gh?.licence ? `<span class="tag">${esc(m.gh.licence)}</span>` : ''}
    </div>
    <p>${esc(m.gh?.lead || m.gh?.description || 'Sin descripción.')}</p>
    ${works ? `<div class="works">${works}</div>` : ''}
    <div class="mc-foot"><span>♥ ${fmtNum(m.likes || 0)}</span><span>${m.gh?.pushedAt ? 'actualizado ' + timeAgo(m.gh.pushedAt) : ''}</span></div>
  </a>`;
}
$('#mods-preview').innerHTML = modList.slice(0, 6).map(modCard).join('') || '<div class="empty">Sin mods.</div>';

/* =========================================================
   NOTICIAS (preview) + modal
   ========================================================= */
const catClass = (c) => ({ Takedown: 'takedown', Release: 'release', Lab: 'lab', Leak: 'leak', Safety: 'scam', Security: 'takedown', Legal: 'takedown', Mods: 'lab', Port: 'release' }[c] || '');
const newsList = [...(tracker.news || [])].sort((a, b) => new Date(b.publishedAt || b.date) - new Date(a.publishedAt || a.date));

export function openNewsModal(n) {
  const sources = (n.sources || []).map((s) => `<li>${s.url ? `<a class="link-arrow" href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title || s.outlet || s.url)} ↗</a>` : esc(s.title || '')}</li>`).join('');
  const html = `
    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
      <span class="cat ${catClass(n.category)}">${esc(n.category || 'Noticia')}</span>
      <span style="font-size:12.5px;color:var(--dim)">${esc(fmtDate(n.publishedAt || n.date))}</span>
    </div>
    ${(n.body || []).map((p) => `<p>${esc(p)}</p>`).join('')}
    ${sources ? `<h4>Fuentes</h4><ul>${sources}</ul>` : ''}`;
  openModal({ title: n.title, sub: esc(n.dek || ''), html, wide: true });
}

$('#news-preview').innerHTML = newsList.slice(0, 4).map((n) => `
  <article class="card hoverable news-card" data-news="${esc(n.id)}" tabindex="0" role="button">
    <div class="nc-meta"><span class="cat ${catClass(n.category)}">${esc(n.category || 'Noticia')}</span><span>${esc(fmtDate(n.publishedAt || n.date))}</span></div>
    <h3>${esc(n.title)}</h3>
    <p>${esc(n.dek || '')}</p>
  </article>`).join('');
$$('#news-preview .news-card').forEach((el) => {
  const open = () => { const n = newsList.find((x) => x.id === el.dataset.news); if (n) openNewsModal(n); };
  el.addEventListener('click', open);
  el.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); open(); } });
});

/* =========================================================
   TOOLKIT
   ========================================================= */
const tools = [...(tracker.tools || [])].sort((a, b) => (b.stats?.stars || 0) - (a.stats?.stars || 0));
const toolsList = $('#tools-list');
let toolsOpen = false;
function renderTools() {
  const list = toolsOpen ? tools : tools.slice(0, 6);
  toolsList.innerHTML = list.map((t) => {
    const repo = repoUrl(t.repo);
    return `<div class="row">
      <div class="r-main"><b>${esc(t.name)} <span class="tag">${esc(t.kind || 'Herramienta')}</span></b><span>${esc(t.desc || '')}</span></div>
      <span class="r-num">★ ${fmtNum(t.stats?.stars || 0)}</span>
      <span style="font-size:12px;color:var(--dim)">${t.stats?.pushedAt ? timeAgo(t.stats.pushedAt) : ''}</span>
      ${repo ? `<a class="btn btn-sm" href="${esc(repo)}" target="_blank" rel="noopener">GitHub ↗</a>` : ''}
    </div>`;
  }).join('');
  $('#tools-toggle').textContent = toolsOpen ? 'Ver menos' : `Ver las ${tools.length} herramientas`;
}
renderTools();
$('#tools-toggle').addEventListener('click', () => { toolsOpen = !toolsOpen; renderTools(); });
