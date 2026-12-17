// PortStatus — estimador de FPS
import { GPUS, CPUS } from './hardware.js';
import { readSamples, machine, fitHardware, estimate, backtest, confidence, pooled, nEff } from './fps-estimate.js';
import { $, $$, esc, fmtNum, timeAgo, loadJSON, renderChrome, initReveal } from './common.js';

renderChrome('fps.html');
initReveal();

const [payload, tracker] = await Promise.all([loadJSON('data/samples.json'), loadJSON('data/tracker.json')]);
const samples = readSamples(payload);
const allSamples = samples.builds.flatMap((b) => b.modes.on);
const totalRows = allSamples.filter((s) => s.inWorld).length;
const hw = fitHardware(samples.builds);

$('#sample-count').textContent = fmtNum(totalRows);
$('#sample-updated').textContent = 'actualizado ' + timeAgo(new Date(payload.at || Date.now()).toISOString());

/* ---------- selects ---------- */
const gpuSel = $('#fps-gpu');
const vendors = [...new Set(GPUS.map((g) => g.vendor))];
gpuSel.innerHTML = '<option value="">Elige tu gráfica…</option>' + vendors.map((v) =>
  `<optgroup label="${esc(v)}">${GPUS.filter((g) => g.vendor === v).map((g) => `<option value="${esc(g.name)}">${esc(g.name)}</option>`).join('')}</optgroup>`).join('');
const cpuSel = $('#fps-cpu');
cpuSel.innerHTML = '<option value="">No estoy seguro</option>' + CPUS.map((c) => `<option value="${esc(c.name)}">${esc(c.name)}</option>`).join('');

const buildSel = $('#fps-build');
const buildsSorted = [...samples.builds].map((b) => ({ ...b, n: b.modes.on.filter((s) => s.inWorld).length }))
  .filter((b) => b.n > 0).sort((a, b) => b.n - a.n);
buildSel.innerHTML = buildsSorted.map((b) => `<option value="${esc(b.id)}">${esc(b.name)} (${b.n} pruebas)</option>`).join('');

const params = new URLSearchParams(location.search);
const wantedBuild = params.get('build');
if (wantedBuild && buildsSorted.some((b) => b.id === wantedBuild)) buildSel.value = wantedBuild;
if (params.get('gpu') && GPUS.some((g) => g.name === params.get('gpu'))) gpuSel.value = params.get('gpu');
else { const d = GPUS.find((g) => g.name === 'RTX 4070'); if (d) gpuSel.value = d.name; }
if (params.get('cpu') && CPUS.some((c) => c.name === params.get('cpu'))) cpuSel.value = params.get('cpu');
if (params.get('ram')) $('#fps-ram').value = params.get('ram');
if (params.get('os')) $('#fps-os').value = params.get('os');

/* ---------- cálculo ---------- */
let lastTest = null;
function compute() {
  const gpu = gpuSel.value, cpu = cpuSel.value || null, ram = +$('#fps-ram').value || null, os = $('#fps-os').value;
  const build = samples.builds.find((b) => b.id === buildSel.value) || buildsSorted[0];
  const result = $('#fps-result');
  if (!gpu) {
    $('#fps-num').textContent = '–';
    $('#fps-sub').textContent = 'Elige tu gráfica para ver la estimación.';
    $('#fps-range').style.display = 'none'; $('#fps-mid').style.display = 'none';
    $('#fps-meta').innerHTML = ''; $('#fps-extra').innerHTML = ''; $('#fps-backtest').innerHTML = '';
    return;
  }
  const me = machine({ gpu, cpu, ram, os });
  if (!me.g) { $('#fps-sub').textContent = 'Esa gráfica no está en la tabla de hardware.'; return; }
  const list = build?.modes?.on || [];
  const est = estimate(list, me, hw, {});
  const test = backtest(list, me, hw);
  lastTest = test;

  if (est.basis === 'none') {
    $('#fps-num').textContent = '–';
    $('#fps-sub').textContent = `Aún no hay suficientes pruebas en ${build.name} para tu tipo de PC. Prueba otra build o mira los pasos de abajo.`;
    $('#fps-range').style.display = 'none'; $('#fps-mid').style.display = 'none';
    $('#fps-meta').innerHTML = ''; $('#fps-extra').innerHTML = ''; $('#fps-backtest').innerHTML = '';
    return;
  }

  const conf = confidence(est, test);
  const confLabel = { high: 'Confianza alta', medium: 'Confianza media', low: 'Confianza baja' }[conf] || 'Confianza baja';
  const confColor = conf === 'high' ? 'st-playable' : conf === 'medium' ? 'st-menu' : 'st-low';
  const basisTxt = { near: 'PCs muy parecidos al tuyo', brand: 'misma marca de gráfica', wide: 'todos los reportes, ajustados a tu hardware' }[est.basis];

  $('#fps-num').textContent = est.fps.toFixed(1);
  $('#fps-sub').innerHTML = `Rango probable: <b>${est.lo.toFixed(1)} – ${est.hi.toFixed(1)} fps</b> · <span class="tag ${confColor}">${confLabel}</span> · basado en ${basisTxt}`;

  // gauge 0..60
  const max = 60;
  const pct = (v) => Math.max(0, Math.min(100, (v / max) * 100));
  const range = $('#fps-range'), mid = $('#fps-mid');
  range.style.display = 'block'; mid.style.display = 'block';
  range.style.left = pct(est.lo) + '%';
  range.style.width = Math.max(1.5, pct(est.hi) - pct(est.lo)) + '%';
  mid.style.left = `calc(${pct(est.fps)}% - 1.5px)`;

  $('#fps-meta').innerHTML = `
    <div class="om"><b>${est.reports}</b><span>Reportes usados</span></div>
    <div class="om"><b>${est.close}</b><span>PCs parecidos</span></div>
    <div class="om"><b>${est.exact}</b><span>Con tu gráfica exacta</span></div>
    <div class="om"><b>${Math.round((est.at30 || 0) * 100)}%</b><span>A 30 fps o más</span></div>`;

  const notes = [];
  if (est.vramOut > 0.1) notes.push(`El ${Math.round(est.vramOut * 100)}% de los testers parecidos se quedó sin VRAM.`);
  if (est.ramOut > 0.1) notes.push(`El ${Math.round(est.ramOut * 100)}% se quedó sin RAM.`);
  if (est.low) notes.push(`FPS mínimo típico (1% low): ${est.low.toFixed(1)}.`);
  $('#fps-extra').innerHTML = notes.length ? `<div class="note blue">${notes.map(esc).join(' ')}</div>` : '';

  // backtest
  const bt = $('#fps-backtest');
  if (test?.enough) {
    bt.innerHTML = `
      <div class="kicker" style="margin-bottom:12px">Precisión medida para tu caso</div>
      <p style="margin:0 0 14px;color:var(--muted);font-size:13.5px">Se ocultaron ${test.n} testers reales ${test.scope === 'near' ? 'con PCs parecidos al tuyo' : 'de esta build'} y se adivinó su FPS con los demás reportes.</p>
      <div class="kv">
        <div class="b"><b>${(test.miss * 100).toFixed(0)}%</b><span>Error típico (mediana)</span></div>
        <div class="b"><b>${Math.round(test.within20 * 100)}%</b><span>Aciertos dentro del ±20%</span></div>
        <div class="b"><b>${Math.round(test.inRange * 100)}%</b><span>Rango probable acertado</span></div>
      </div>`;
  } else {
    bt.innerHTML = `<div class="kicker" style="margin-bottom:10px">Precisión</div><p style="margin:0;color:var(--muted);font-size:13.5px">No hay suficientes pruebas parecidas para medir la precisión en este caso. Tómate el número con cautela: la confianza es baja.</p>`;
  }
}

['#fps-gpu', '#fps-cpu', '#fps-ram', '#fps-os', '#fps-build'].forEach((sel) => $(sel).addEventListener('change', compute));
compute();
