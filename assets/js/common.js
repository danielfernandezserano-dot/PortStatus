// PortStatus — utilidades compartidas por todas las páginas
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export const esc = (s) => String(s ?? '')
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;').replaceAll("'", '&#39;');

export const fmtNum = (n) => {
  n = Number(n);
  if (!Number.isFinite(n)) return '–';
  if (n >= 10000) return (n / 1000).toFixed(n >= 100000 ? 0 : 1).replace('.0', '') + 'k';
  return n.toLocaleString('es-ES');
};
export const fmtPct = (v, d = 1) => (v == null || !Number.isFinite(+v) ? '–' : (+v).toFixed(d) + '%');

export function timeAgo(iso) {
  if (!iso) return '–';
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return '–';
  const s = Math.max(0, (Date.now() - t) / 1000);
  if (s < 60) return 'hace ' + Math.max(1, Math.floor(s)) + ' s';
  const m = s / 60; if (m < 60) return 'hace ' + Math.floor(m) + ' min';
  const h = m / 60; if (h < 24) return 'hace ' + Math.floor(h) + ' h';
  const d = h / 24; if (d < 30) return 'hace ' + Math.floor(d) + ' d';
  const mo = d / 30; if (mo < 12) return 'hace ' + Math.floor(mo) + ' mes' + (mo >= 2 ? 'es' : '');
  return 'hace ' + Math.floor(mo / 12) + ' año' + (mo >= 24 ? 's' : '');
}

export function fmtDate(iso, opts = { day: 'numeric', month: 'short', year: 'numeric' }) {
  if (!iso) return '–';
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return '–';
  return d.toLocaleDateString('es-ES', opts);
}

export function fmtDateTime(iso) {
  if (!iso) return '–';
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return '–';
  return d.toLocaleString('es-ES', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export async function loadJSON(path) {
  const r = await fetch(path, { cache: 'no-store' });
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  return r.json();
}

/* ---------- localStorage ---------- */
export const store = {
  get(key, fallback) {
    try { const v = localStorage.getItem('ps_' + key); return v == null ? fallback : JSON.parse(v); }
    catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem('ps_' + key, JSON.stringify(value)); return true; } catch { return false; }
  },
};

/* ---------- modal ---------- */
export function openModal({ title, sub = '', html = '', wide = false }) {
  let dlg = $('#ps-modal');
  if (!dlg) {
    dlg = document.createElement('dialog');
    dlg.id = 'ps-modal';
    dlg.className = 'modal';
    document.body.appendChild(dlg);
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener('close', () => { document.body.style.overflow = ''; });
  }
  dlg.style.width = wide ? 'min(860px,94vw)' : '';
  dlg.innerHTML = `
    <div class="modal-in">
      <div class="modal-head">
        <div><h3>${esc(title)}</h3>${sub ? `<div class="sub">${sub}</div>` : ''}</div>
        <button class="modal-x" aria-label="Cerrar" type="button">✕</button>
      </div>
      <div class="modal-body">${html}</div>
    </div>`;
  dlg.querySelector('.modal-x').addEventListener('click', () => dlg.close());
  if (!dlg.open) dlg.showModal();
  document.body.style.overflow = 'hidden';
  dlg.querySelector('.modal-body').scrollTop = 0;
  return dlg;
}

/* ---------- header / footer ---------- */
const NAV = [
  ['index.html', 'Inicio'],
  ['lab.html', 'Lab'],
  ['fps.html', 'FPS'],
  ['mods.html', 'Mods'],
  ['news.html', 'Noticias'],
];

export function renderChrome(active) {
  const header = $('#site-header');
  if (header) {
    header.className = 'site-header';
    header.innerHTML = `
      <div class="wrap header-in">
        <a class="logo" href="index.html" aria-label="PortStatus, inicio">
          <span class="logo-mark">PS</span><span class="full">Port<em>Status</em></span>
        </a>
        <nav class="nav" aria-label="Principal">
          ${NAV.map(([href, label]) => `<a href="${href}" class="${href === active ? 'active' : ''}">${label}</a>`).join('')}
        </nav>
        <div class="header-right">
          <span class="live-dot" title="Datos actualizados"><i></i><span id="hd-updated">En vivo</span></span>
          <a class="btn btn-primary btn-sm" href="lab.html#report">Reportar prueba</a>
        </div>
      </div>`;
  }
  const footer = $('#site-footer');
  if (footer) {
    footer.className = 'site-footer';
    footer.innerHTML = `
      <div class="wrap footer-grid">
        <div class="footer-brand">
          <a class="logo" href="index.html"><span class="logo-mark">PS</span><span>Port<em>Status</em></span></a>
          <p>Sitio hecho por fans. No está afiliado ni respaldado por Rockstar Games, Take-Two ni Microsoft.
          Grand Theft Auto y sus marcas pertenecen a sus dueños. Aquí no se alojan ni se enlazan archivos, claves ni ejecutables filtrados del juego.</p>
          <p>Datos públicos del tracker comunitario, refrescados por GitHub Actions. Proyecto estático publicado gratis con GitHub Pages.</p>
        </div>
        <div class="footer-links">
          <div><h5>Secciones</h5>
            <a href="index.html#carrera">La carrera</a>
            <a href="index.html#mods">Mods</a>
            <a href="index.html#noticias">Noticias</a>
            <a href="index.html#metodologia">Metodología</a>
          </div>
          <div><h5>Herramientas</h5>
            <a href="lab.html">PortStatus Lab</a>
            <a href="fps.html">Estimador de FPS</a>
            <a href="mods.html">Catálogo de mods</a>
            <a href="news.html">Archivo de noticias</a>
          </div>
          <div><h5>Proyecto</h5>
            <a href="data/tracker.json" target="_blank" rel="noopener">tracker.json</a>
            <a href="data/mods.json" target="_blank" rel="noopener">mods.json</a>
            <a href="https://github.com" target="_blank" rel="noopener">Código en GitHub</a>
          </div>
        </div>
      </div>`;
  }
}

/* reveal on scroll */
export function initReveal() {
  if (!('IntersectionObserver' in window)) { $$('.reveal').forEach((el) => el.classList.add('in')); return; }
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }, { rootMargin: '0px 0px -40px 0px' });
  $$('.reveal').forEach((el) => io.observe(el));
}

/* small helpers reused across pages */
export const STAGE_ES = {
  groundwork: 'Cimientos', loads: 'Exe corre', boots: 'Primer frame', menu: 'Menú principal',
  world: 'En el mundo', playable: 'Jugable', complete: 'Completo',
};
export const STAGE_DESC_ES = {
  groundwork: 'Loader, librerías del sistema, traducción de shaders y capa gráfica, construidos antes de que exista el ejecutable.',
  loads: 'El ejecutable de GTA VI se carga, sus imports se resuelven y su propio código empieza a correr.',
  boots: 'El juego dibuja sus primeros frames reales: logos, pantalla de carga o intro.',
  menu: 'Se llega a la pantalla de título o a los primeros menús y responden al mando.',
  world: 'El modo historia carga el mundo del juego y lo dibuja, aunque sea con fallos.',
  playable: 'Controlas un personaje en el mundo: te mueves y funcionan el HUD o el menú de pausa.',
  complete: 'El juego entero se puede terminar, con aspecto de consola, a 30 FPS o más y sin crasheos.',
};
export const TRACK_LABEL_ES = {
  story: 'Progreso de historia', render: 'Renderizado', perf: 'Rendimiento', stability: 'Estabilidad',
};
export const TRACK_DESC_ES = {
  story: 'Cómo de lejos llegas en la historia.',
  render: 'Cómo de cerca está la imagen de la consola.',
  perf: 'FPS medios ÷ 30, en un PC concreto.',
  stability: 'Desde crasheos constantes hasta sesiones largas estables.',
};

export function tierClass(reached) {
  if (reached === 'playable' || reached === 'complete') return 'st-playable';
  if (reached === 'world') return 'st-world';
  if (reached === 'menu') return 'st-menu';
  return 'st-low';
}

export function gpuTags(gpu = []) {
  return (gpu || []).map((g) => {
    const cls = g === 'NVIDIA' ? 'gpu-nvidia' : g === 'AMD' ? 'gpu-amd' : g === 'Intel' ? 'gpu-intel' : '';
    const icon = g === 'NVIDIA' ? '🟩' : g === 'AMD' ? '🟥' : g === 'Intel' ? '🟦' : '⬜';
    return `<span class="tag ${cls}">${icon} ${esc(g)}</span>`;
  }).join('');
}

export function osTags(effort) {
  // El tracker no guarda SO por build; se deduce de los repos o se deja fuera.
  const notes = [];
  const text = JSON.stringify(effort).toLowerCase();
  if (text.includes('linux')) notes.push('Linux');
  if (text.includes('windows') || notes.length === 0) notes.push('Windows');
  return notes.map((o) => `<span class="tag">${esc(o)}</span>`).join('');
}

export function repoUrl(repo) {
  if (!repo || !repo.includes('/')) return null;
  return 'https://github.com/' + repo;
}
