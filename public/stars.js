/* 星标视图控制器（原 stars.html 行内脚本，单页化后独立成文件）。
   结构与行为不变：快照首屏 + 后台拉取校验 + 分类抽屉 + 翻译切换。 */
let DATA = null, current = '全部', SHOW_COUNTS = true;
function sameJSON(a, b) { try { return JSON.stringify(a) === JSON.stringify(b); } catch (e) { return false; } }
async function load() {
  /* 快照首屏：构建时已把 stars.json/site.json 内联进壳，同步渲染、不等网络；
     之后后台再拉一次，变了才重渲染。 */
  const snap = (typeof window !== 'undefined' && window.__STARS__) || null;
  const snapSettings = (typeof window !== 'undefined' && window.__SITE__) || null;
  if (snap) { DATA = snap; if (snapSettings) applySettings(snapSettings); renderCats(); render(); }
  try {
    const r = await fetch('stars.json'); const fresh = await r.json();
    if (!snap || !sameJSON(fresh, snap)) { DATA = fresh; renderCats(); render(); }
  } catch (e) {}
  try {
    const s = await fetch('/site.json', { cache: 'no-store' }); if (s.ok) {
      const st = await s.json();
      if (!snapSettings || !sameJSON(st, snapSettings)) applySettings(st);
    }
  } catch (e) {}
}
var lastSiteSettings = null;
window.__starsApplyTheme = function () { if (lastSiteSettings) applySettings(lastSiteSettings); };
function applySettings(s) {
  const st = (s && s.stars) || {}, th = (s && s.theme) || {};
  const root = document.documentElement;
  const light = root.getAttribute('data-theme') === 'light';
  const bg = light ? '#f4f4f6' : (st.background || th.background || '#fff');
  const text = light ? '#111114' : (st.textColor || th.textColor || '#111827');
  const muted = light ? '#6e6e76' : (st.mutedColor || th.mutedColor || '#6b7280');
  lastSiteSettings = s;
  root.style.setProperty('--page-bg', bg);
  root.style.setProperty('--page-text', text);
  root.style.setProperty('--page-muted', muted);
  root.style.setProperty('--page-card', light ? (st.cardBackground || '#ffffff') : (st.cardBackground || bg));
  const title = st.title || '我收藏的开源项目';
  document.getElementById('pageTitle').textContent = title;
  /* 单页里只有正处在星标视图时才改标签标题，别抢其它视图的标题 */
  const starsView = document.getElementById('view-stars');
  if (!starsView || !starsView.hidden) document.title = title + ' · Takumi';
  const sub = document.getElementById('subTitle');
  if (st.subtitle) { sub.textContent = st.subtitle; sub.hidden = false; } else { sub.hidden = true; }
  SHOW_COUNTS = st.showCounts !== false;
}
function esc(s) { return String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])) }
function renderCats() {
  const cats = ['全部', ...new Set(DATA.repos.map(r => r.category))];
  document.getElementById('cats').innerHTML = cats.map(c => {
    const n = c === '全部' ? DATA.repos.length : DATA.repos.filter(r => r.category === c).length;
    return `<a href="#" data-cat="${esc(c)}" class="${c === current ? 'active' : ''}"><span>${esc(c)}</span><span>${n}</span></a>`
  }).join('');
  document.querySelectorAll('#cats a').forEach(a => a.addEventListener('click', e => { e.preventDefault(); current = a.dataset.cat; closeDrawer(); renderCats(); render(); }));
}
function isChineseOriginal(s) {
  s = String(s || '');
  var cjk = (s.match(/[\u4e00-\u9fff]/g) || []).length;
  var lat = (s.match(/[A-Za-z]/g) || []).length;
  return cjk > lat;
}
function render() {
  const countEl = document.getElementById('count');
  countEl.hidden = !SHOW_COUNTS;
  if (SHOW_COUNTS) countEl.textContent = '共 ' + DATA.repos.length + ' 个';
  const repos = DATA.repos.filter(r => current === '全部' || r.category === current);
  document.getElementById('list').innerHTML = repos.map(r => {
    const owner = r.full_name.split('/')[0];
    const desc = r.description || '';
    const showTr = !!(r.zh && desc && !isChineseOriginal(desc));
    return `<article class="card${showTr ? ' has-tr' : ''}"><div class="card-main"><img class="avatar" src="https://github.com/${encodeURIComponent(owner)}.png" alt="" loading="lazy" onerror="this.style.display='none'"><div class="body"><h2>${esc(r.full_name)}</h2>${desc ? `<p class="desc" data-orig="${esc(desc)}" data-zh="${esc(r.zh || '')}">${esc(showTr ? r.zh : desc)}</p>` : ''}<div class="meta">${esc(r.category)} · ${esc(r.language || '—')} · ★ ${Number(r.stars).toLocaleString()}</div></div></div><a class="gh-btn" href="${esc(r.html_url)}" target="_blank" rel="noopener" aria-label="在 GitHub 打开"><span>跳转</span><svg viewBox="0 0 10 10" fill="none" aria-hidden="true"><path d="M2 8L8 2M3.5 2H8V6.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></a>${showTr ? '<button type="button" class="tr-btn" aria-pressed="true">原文</button>' : ''}</article>`;
  }).join('');
}
/* 翻译切换：按钮在卡片链接之外，点它不跳转；再点回到原文 */
document.getElementById('list').addEventListener('click', function (e) {
  var b = e.target && e.target.closest ? e.target.closest('.tr-btn') : null;
  if (!b) return;
  var p = b.closest('.card').querySelector('.desc');
  if (!p) return;
  var showingZh = b.getAttribute('aria-pressed') === 'true';
  if (showingZh) { p.textContent = p.getAttribute('data-orig'); b.textContent = '翻译'; b.setAttribute('aria-pressed', 'false'); }
  else { p.textContent = p.getAttribute('data-zh'); b.textContent = '原文'; b.setAttribute('aria-pressed', 'true'); }
  /* 轻触回弹：cocoios 的 starPop，点下给个弹簧反馈 */
  b.classList.remove('just-toggled');
  void b.offsetWidth;
  b.classList.add('just-toggled');
  setTimeout(function () { b.classList.remove('just-toggled'); }, 360);
});
var overlayTimer = null;
function openDrawer() {
  var d = document.getElementById('drawer'); var o = document.getElementById('overlay');
  d.classList.add('open'); o.hidden = false; o.style.opacity = '0';
  clearTimeout(overlayTimer);
  requestAnimationFrame(function () { requestAnimationFrame(function () { o.style.opacity = ''; }); });
  syncDrawer();
}
function closeDrawer() {
  var d = document.getElementById('drawer'); d.classList.remove('open'); d.style.top = ''; d.style.height = '';
  var o = document.getElementById('overlay'); o.style.opacity = '0';
  clearTimeout(overlayTimer);
  overlayTimer = setTimeout(function () { o.hidden = true; o.style.opacity = ''; }, 260);
}
function syncDrawer() {
  var d = document.getElementById('drawer');
  var bodyEl = document.querySelector('.macos-body');
  if (!d || !bodyEl || !d.classList.contains('open')) return;
  var br = bodyEl.getBoundingClientRect();
  /* 悬浮面板：上下左右各留 12px，滚动时贴住可视区 */
  var top = 12 + Math.max(0, -br.top);
  var availBottom = Math.min(br.bottom, window.innerHeight) - 12;
  var height = Math.max(0, Math.min(br.height - top, availBottom - br.top - top));
  d.style.top = top + 'px';
  d.style.height = height + 'px';
}
document.getElementById('menuBtn').addEventListener('click', openDrawer);
document.getElementById('overlay').addEventListener('click', closeDrawer);
window.addEventListener('scroll', syncDrawer, { passive: true });
window.addEventListener('resize', syncDrawer);
window.__stars = { render: render, renderCats: renderCats, applySettings: applySettings, closeDrawer: closeDrawer, load: load };
load();
