// PortStatus — PortStatus Lab (builds + reportes locales)
import { scoreEffort, byStars } from './scoring.js';
import { GPUS, CPUS } from './hardware.js';
import {
  $, $$, esc, fmtNum, timeAgo, loadJSON, store, renderChrome, initReveal, tierClass, gpuTags, repoUrl, STAGE_ES,
} from './common.js';

renderChrome('lab.html');
initReveal();

const [tracker, mods] = await Promise.all([loadJSON('data/tracker.json'), loadJSON('data/mods.json')]);

const scored = tracker.efforts
  .filter((e) => e.tier === 'tracked')
  .map((e) => ({ effort: e, ...scoreEffort(e) }))
  .sort((a, b) => (!!a.effort.nuked - !!b.effort.nuked) || b.score - a.score || byStars(a.effort, b.effort));

$('#lab-builds').textContent = scored.length;
$('#lab-testers').textContent = fmtNum(mods.testers);

/* ---------- selects de hardware ---------- */
const buildSel = $('#rf-build');
buildSel.innerHTML = '<option value="">Elige una build…</option>' +
  scored.map((s) => `<option value="${esc(s.effort.id)}">${esc(s.effort.name)} (${s.score.toFixed(1).replace('.0', '')}%)</option>`).join('');
const preBuild = new URLSearchParams(location.search).get('build');
if (preBuild && [...buildSel.options].some((o) => o.value === preBuild)) buildSel.value = preBuild;

const gpuSel = $('#rf-gpu');
const vendors = [...new Set(GPUS.map((g) => g.vendor))];
gpuSel.innerHTML = '<option value="">Elige tu tarjeta…</option>' + vendors.map((v) =>
  `<optgroup label="${esc(v)}">${GPUS.filter((g) => g.vendor === v).map((g) => `<option value="${esc(g.name)}">${esc(g.name)}${g.vendor !== 'NVIDIA' ? '' : ''}</option>`).join('')}</optgroup>`).join('');

const cpuSel = $('#rf-cpu');
cpuSel.innerHTML = '<option value="">No estoy seguro</option>' + CPUS.map((c) => `<option value="${esc(c.name)}">${esc(c.name)}</option>`).join('');

/* ---------- grid de builds ---------- */
const grid = $('#lab-grid');
function renderGrid(q = '') {
  const query = q.trim().toLowerCase();
  const list = scored.filter((s) => !query || `${s.effort.name} ${s.effort.repo || ''}`.toLowerCase().includes(query));
  grid.innerHTML = list.length ? list.map((s, i) => {
    const e = s.effort;
    const repo = repoUrl(e.repo);
    const fps = s.playable && e.gta?.fps != null ? ` · ${(+e.gta.fps).toFixed(1)} fps` : '';
    return `<article class="card build-card" style="cursor:default">
      <div class="bc-top">
        <div class="rank ${i === 0 && !e.nuked ? 'r1' : ''}">${e.nuked ? '✕' : i + 1}</div>
        <div class="bc-title">
          <h3>${esc(e.name)} ${e.nuked ? '<span class="tag danger">Retirado</span>' : ''}</h3>
          <div class="sub">${repo ? `<a href="${esc(repo)}" target="_blank" rel="noopener">${esc(e.repo)}</a>` : 'Build privada'}</div>
        </div>
        <div class="bc-score">${s.score.toFixed(1).replace('.0', '')}%</div>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        <span class="tag ${tierClass(s.reached)}">${esc(STAGE_ES[s.reached] || s.reachedLabel)}${fps}</span>
        ${gpuTags(e.gpu)}
      </div>
      <div class="bar thin" style="margin-top:0"><i style="width:${Math.min(100, s.score)}%"></i></div>
      <div class="bc-foot">
        <div class="stats"><span>★ <b>${fmtNum(e.stats?.stars || 0)}</b></span><span>push <b>${e.stats?.pushedAt ? timeAgo(e.stats.pushedAt) : '–'}</b></span></div>
        <button class="btn btn-sm btn-primary" type="button" data-report="${esc(e.id)}">Reportar prueba</button>
      </div>
    </article>`;
  }).join('') : '<div class="empty" style="grid-column:1/-1">Ninguna build coincide.</div>';

  $$('#lab-grid [data-report]').forEach((b) => b.addEventListener('click', () => {
    buildSel.value = b.dataset.report;
    document.getElementById('report').scrollIntoView({ behavior: 'smooth' });
    setTimeout(() => $('#rf-reached').focus(), 450);
  }));
}
renderGrid();
$('#lab-search').addEventListener('input', (e) => renderGrid(e.target.value));

/* ---------- reportes locales ---------- */
const REACHED = ['No arranca', 'Exe corre', 'Primer frame', 'Menú principal', 'En el mundo', 'Jugable'];
let reports = store.get('lab_reports', []);
let nominations = store.get('lab_nominations', []);

function renderReports() {
  const wrap = $('#my-reports');
  $('#lab-mine').textContent = reports.length;
  const withFps = reports.filter((r) => +r.fps > 0);
  $('#lab-avg').textContent = withFps.length ? (withFps.reduce((a, r) => a + +r.fps, 0) / withFps.length).toFixed(1) + ' fps' : '–';
  wrap.innerHTML = reports.length ? reports.slice().reverse().map((r) => `
    <div class="row">
      <div class="r-main">
        <b>${esc(r.buildName)} · ${esc(REACHED[r.reached] || '–')}${+r.fps > 0 ? ` · ${(+r.fps).toFixed(1)} fps` : ''}</b>
        <span>${esc(r.gpu)}${r.cpu ? ' · ' + esc(r.cpu) : ''} · ${esc(r.ram)} GB · ${esc(r.os)} · RT ${r.rt === 'on' ? 'on' : 'off'} · ${timeAgo(r.at)}</span>
        ${r.notes ? `<span style="color:var(--muted)">${esc(r.notes)}</span>` : ''}
      </div>
      <button class="btn btn-sm btn-ghost" type="button" data-del="${esc(r.id)}">Borrar</button>
    </div>`).join('') : '<div class="empty">Aún no has enviado reportes. ¡Sé el primero!</div>';
  $$('#my-reports [data-del]').forEach((b) => b.addEventListener('click', () => {
    reports = reports.filter((r) => r.id !== b.dataset.del);
    store.set('lab_reports', reports);
    renderReports();
  }));
}
renderReports();

$('#report-form').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const ok = $('#rf-ok');
  const buildId = buildSel.value;
  const gpu = gpuSel.value;
  const reached = +$('#rf-reached').value;
  const fps = $('#rf-fps').value === '' ? null : +$('#rf-fps').value;
  const fail = (msg) => { ok.className = 'form-ok show'; ok.style.cssText = 'display:block;background:rgba(248,113,113,.12);border-color:rgba(248,113,113,.35);color:#fecaca'; ok.textContent = msg; };
  if (!buildId) return fail('Elige la build que probaste.');
  if (!gpu) return fail('Elige tu tarjeta gráfica.');
  if (reached >= 4 && !(fps > 0)) return fail('Si llegó al mundo o es jugable, indica los FPS medios.');
  const build = tracker.efforts.find((e) => e.id === buildId);
  reports.push({
    id: 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    buildId, buildName: build?.name || buildId,
    gpu, cpu: cpuSel.value, ram: +$('#rf-ram').value, os: $('#rf-os').value, rt: $('#rf-rt').value,
    upscaler: $('#rf-upscaler').value, reached, fps,
    fidelity: +$('#rf-fidelity').value,
    vram: $('#rf-vram').value === '' ? null : +$('#rf-vram').value,
    ramUsed: $('#rf-ramused').value === '' ? null : +$('#rf-ramused').value,
    notes: $('#rf-notes').value.trim().slice(0, 400),
    at: new Date().toISOString(),
  });
  store.set('lab_reports', reports);
  renderReports();
  ok.className = 'form-ok show';
  ok.style.cssText = '';
  ok.textContent = `Reporte guardado para ${build?.name || buildId}. ¡Gracias, tester!`;
  ev.target.reset();
});

/* ---------- nominaciones locales ---------- */
function renderNoms() {
  $('#my-nominations').innerHTML = nominations.slice().reverse().map((n) => `
    <div class="row">
      <div class="r-main"><b>${esc(n.name || n.repo)}</b><span>${esc(n.repo)}${n.why ? ' · ' + esc(n.why) : ''}</span></div>
      <span class="tag st-low">En revisión</span>
      <button class="btn btn-sm btn-ghost" type="button" data-delnom="${esc(n.id)}">Borrar</button>
    </div>`).join('');
  $$('#my-nominations [data-delnom]').forEach((b) => b.addEventListener('click', () => {
    nominations = nominations.filter((n) => n.id !== b.dataset.delnom);
    store.set('lab_nominations', nominations);
    renderNoms();
  }));
}
renderNoms();

$('#nominate-form').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const ok = $('#nf-ok');
  const repo = $('#nf-repo').value.trim();
  const fail = (msg) => { ok.className = 'form-ok show'; ok.style.cssText = 'display:block;background:rgba(248,113,113,.12);border-color:rgba(248,113,113,.35);color:#fecaca'; ok.textContent = msg; };
  const m = repo.match(/^https?:\/\/(www\.)?github\.com\/([\w.-]+)\/([\w.-]+)\/?$/i);
  if (!m) return fail('Solo se aceptan enlaces a repositorios de GitHub (https://github.com/usuario/repo).');
  nominations.push({
    id: 'n' + Date.now().toString(36),
    repo: `${m[2]}/${m[3]}`,
    name: ($('#nf-name').value.trim() || m[3]).slice(0, 60),
    why: $('#nf-why').value.trim().slice(0, 300),
    at: new Date().toISOString(),
  });
  store.set('lab_nominations', nominations);
  renderNoms();
  ok.className = 'form-ok show'; ok.style.cssText = '';
  ok.textContent = 'Nominación guardada en tu navegador.';
  ev.target.reset();
});
