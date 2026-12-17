// PortStatus — archivo de noticias
import { $, $$, esc, fmtDate, loadJSON, renderChrome, initReveal, openModal } from './common.js';

renderChrome('news.html');
initReveal();

const tracker = await loadJSON('data/tracker.json');
const news = [...(tracker.news || [])].sort((a, b) => new Date(b.publishedAt || b.date) - new Date(a.publishedAt || a.date));

const catClass = (c) => ({ Takedown: 'takedown', Release: 'release', Lab: 'lab', Leak: 'leak', Safety: 'scam', Security: 'takedown', Legal: 'takedown', Mods: 'lab', Port: 'release' }[c] || '');
const state = { cat: 'all', q: '' };

const cats = [...new Set(news.map((n) => n.category).filter(Boolean))];
$('#news-cats').innerHTML = `<span class="control-label">Categoría</span>
  <button class="chip on" data-val="all">Todas · ${news.length}</button>
  ${cats.map((c) => `<button class="chip" data-val="${esc(c)}">${esc(c)} · ${news.filter((n) => n.category === c).length}</button>`).join('')}`;
$$('#news-cats .chip').forEach((chip) => chip.addEventListener('click', () => {
  $$('#news-cats .chip').forEach((c) => c.classList.remove('on'));
  chip.classList.add('on');
  state.cat = chip.dataset.val;
  render();
}));

function openArticle(n) {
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

function render() {
  const q = state.q.trim().toLowerCase();
  const list = news.filter((n) => {
    if (state.cat !== 'all' && n.category !== state.cat) return false;
    if (q && !`${n.title} ${n.dek || ''} ${(n.body || []).join(' ')}`.toLowerCase().includes(q)) return false;
    return true;
  });
  const grid = $('#news-grid');
  grid.innerHTML = list.length ? list.map((n) => `
    <article class="card hoverable news-card" data-news="${esc(n.id)}" tabindex="0" role="button">
      <div class="nc-meta"><span class="cat ${catClass(n.category)}">${esc(n.category || 'Noticia')}</span><span>${esc(fmtDate(n.publishedAt || n.date))}</span></div>
      <h3>${esc(n.title)}</h3>
      <p>${esc(n.dek || '')}</p>
    </article>`).join('') : '<div class="empty" style="grid-column:1/-1">Ninguna noticia coincide con la búsqueda.</div>';
  $$('#news-grid .news-card').forEach((el) => {
    const open = () => { const n = news.find((x) => x.id === el.dataset.news); if (n) openArticle(n); };
    el.addEventListener('click', open);
    el.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); open(); } });
  });
}

$('#news-search').addEventListener('input', (e) => { state.q = e.target.value; render(); });
render();
