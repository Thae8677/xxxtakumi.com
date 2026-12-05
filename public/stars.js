/* 星标视图控制器（原 stars.html 行内脚本，单页化后独立成文件）。
   结构与行为不变：快照首屏 + 后台拉取校验 + 分类胶囊条 + 翻译切换。 */
let DATA = null, current = '全部', SHOW_COUNTS = true, JUMP_LABEL = '跳转';
function sameJSON(a, b) { try { return JSON.stringify(a) === JSON.stringify(b); } catch (e) { return false; } }
async function load() {
  /* 先拉新数据再首渲染：快照是构建时的数据，旧列表先渲染再换新会闪一下旧页面；幕布盖着等，拉不到（超时 2.5 秒）才用快照兜底。 */
  const snap = (typeof window !== 'undefined' && window.__STARS__) || null;
  const snapSettings = (typeof window !== 'undefined' && window.__SITE__) || null;
  var freshStars = null;
  try {
    freshStars = await Promise.race([
      fetch('stars.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
      new Promise(function (res) { setTimeout(function () { res(null); }, 2500); })
    ]);
  } catch (e) { freshStars = null; }
  if (freshStars) DATA = freshStars;
  else if (snap) DATA = snap;
  /* 标题/色板只用新数据：快照里的 settings 是旧的，拿它 applySettings 会闪一下旧标题；新数据在下面那次 site.json 拉取里应用，进星标页时 app.js 也会用新 settings 应用一次。 */
  if (DATA) { renderCats(); render(); }
  await reloadStarsData();
  try {
    const s = await fetch('/site.json', { cache: 'no-store' }); if (s.ok) {
      const st = await s.json();
      if (!snapSettings || !sameJSON(st, snapSettings)) applySettings(st);
    }
  } catch (e) {}
}
/* 星标数跟着实际刷新：每次都绕过缓存拉最新 stars.json，变了才重渲染（没变不重渲染，翻译切换状态不受影响） */
async function reloadStarsData() {
  try {
    const r = await fetch('stars.json', { cache: 'no-store' }); const fresh = await r.json();
    if (!sameJSON(fresh, DATA)) { DATA = fresh; renderCats(); render(); if (window.__takumi && window.__takumi.refreshSearch) { try { window.__takumi.refreshSearch(); } catch (e) {} } }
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
  JUMP_LABEL = st.jumpLabel || '跳转';
  document.querySelectorAll('#list .gh-btn span').forEach(function (el) { el.textContent = JUMP_LABEL; });
  syncCatThumb(true);
}
function topStarred(n) {
  if (!DATA || !Array.isArray(DATA.repos)) return [];
  return DATA.repos.slice().sort(function (a, b) { return (b.stars || 0) - (a.stars || 0); }).slice(0, n || 3);
}
function esc(s) { return String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])) }
/* 分类胶囊条：横排胶囊 + 滑动标（导航拇指同款机制），点选筛卡、自动滚入可视区 */
function renderCats() {
  const cats = ['全部', ...new Set(DATA.repos.map(r => r.category))];
  const track = document.getElementById('catTrack');
  track.querySelectorAll('.chip').forEach(function (x) { x.remove(); });
  cats.forEach(function (c) {
    const n = c === '全部' ? DATA.repos.length : DATA.repos.filter(r => r.category === c).length;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip' + (c === current ? ' is-active' : '');
    b.dataset.cat = c;
    b.setAttribute('aria-pressed', c === current ? 'true' : 'false');
    b.innerHTML = '<span>' + esc(c) + '</span><span class="n">' + n + '</span>';
    b.addEventListener('click', function () { selectCat(c); });
    track.appendChild(b);
  });
  syncCatThumb(true);
}
function selectCat(c) {
  current = c;
  document.querySelectorAll('#catTrack .chip').forEach(function (b) {
    const on = b.dataset.cat === c;
    b.classList.toggle('is-active', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  syncCatThumb(false);
  render();
  const active = document.querySelector('#catTrack .chip.is-active');
  if (active) active.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', inline: 'center', block: 'nearest' });
}
function reducedMotion() { return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
function syncCatThumb(instant) {
  const thumb = document.getElementById('catThumb');
  const active = document.querySelector('#catTrack .chip.is-active');
  if (!thumb || !active) return;
  if (instant) thumb.style.transition = 'none';
  thumb.style.width = active.offsetWidth + 'px';
  thumb.style.transform = 'translate3d(' + active.offsetLeft + 'px,0,0)';
  if (instant) { void thumb.offsetWidth; thumb.style.transition = ''; }
}
function isChineseOriginal(s) {
  s = String(s || '');
  var cjk = (s.match(/[\u4e00-\u9fff]/g) || []).length;
  var lat = (s.match(/[A-Za-z]/g) || []).length;
  return cjk > lat;
}
/* 卡片文字自适应：名字与底行缩到一行放得下为止，介绍超过 3 行才缩小（下限 12px，不影响看）；视图藏着时量不到尺寸，跳过，等切进来再量 */
/* 星标数缩写：不满 1000 显示原数，大了用 x.xk，再大用 x.xm（去掉 .0） */
function fmtStars(n) {
  n = Number(n) || 0;
  var trim1 = function (v) { return v.toFixed(1).replace(/\.0$/, ""); };
  if (n < 1000) return String(n);
  if (n < 1000000) {
    if (n / 1000 >= 999.95) return trim1(n / 1000000) + "m";
    return trim1(n / 1000) + "k";
  }
  return trim1(n / 1000000) + "m";
}
function fitText(el, min, mode) {
  el.style.fontSize = "";
  var base = parseFloat(getComputedStyle(el).fontSize) || 14;
  if (mode === "line") {
    /* 单行：缩到放得下为止，不换行（卡片已加宽、空白已收紧，真实数据都放得下） */
    var size = base, guard = 0;
    while (el.scrollWidth > el.clientWidth + 1 && size > min && guard++ < 20) { size -= 0.5; el.style.fontSize = size + "px"; }
    if (size === base) el.style.fontSize = "";
  } else {
    /* 介绍：超过 3 行只降一档（基准减 2px，不低于 12px），全文都显示，各卡字号最多两种、排版协调 */
    var lh = parseFloat(getComputedStyle(el).lineHeight) || base * 1.6;
    if (el.scrollHeight / lh > 3.05) el.style.fontSize = Math.max(12, base - 2) + "px";
  }
}
function fitCardsIfVisible() {
  var v = document.getElementById("view-stars");
  if (!v || v.hidden) return;
  document.querySelectorAll("#view-stars .card").forEach(function (card) {
    var repo = card.querySelector(".repo");
    if (repo) fitText(repo, 13, "line");
    var desc = card.querySelector(".desc");
    if (desc) fitText(desc, 12, "lines");
    var meta = card.querySelector(".meta");
    if (meta) fitText(meta, 10, "line");
  });
}
function render() {
  const countEl = document.getElementById('count');
  countEl.hidden = !SHOW_COUNTS;
  if (SHOW_COUNTS) countEl.textContent = '共 ' + DATA.repos.length + ' 个';
  const repos = DATA.repos.filter(r => current === '全部' || r.category === current);
  document.getElementById('list').innerHTML = repos.map(r => {
    const owner = r.full_name.split('/')[0];
    const slashAt = r.full_name.indexOf('/');
    const repo = slashAt >= 0 ? r.full_name.slice(slashAt + 1) : r.full_name;
    const desc = r.description || '';
    const showTr = !!(r.zh && desc && !isChineseOriginal(desc));
    return `<article class="card" data-repo="${esc(r.full_name)}"><div class="card-main"><img class="avatar" src="https://github.com/${encodeURIComponent(owner)}.png" alt="" loading="lazy" onerror="this.style.display='none'"><div class="body"><h2><span class="repo">${esc(repo)}</span><span class="author">作者名：${esc(owner)}</span></h2>${desc ? `<p class="desc" data-orig="${esc(desc)}" data-zh="${esc(r.zh || '')}">${esc(showTr ? r.zh : desc)}</p>` : ''}<div class="card-foot"><div class="meta">${esc(r.category)} · ${esc(r.language || '—')} · ★ ${fmtStars(r.stars)}</div>${showTr ? '<button type="button" class="tr-btn" aria-pressed="true">原文</button>' : ''}</div></div></div><a class="gh-btn" href="${esc(r.html_url)}" target="_blank" rel="noopener" aria-label="在 GitHub 打开"><span>${esc(JUMP_LABEL)}</span><svg viewBox="0 0 10 10" fill="none" aria-hidden="true"><path d="M2 8L8 2M3.5 2H8V6.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></a></article>`;
  }).join('');
  fitCardsIfVisible();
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
  fitCardsIfVisible();
  /* 轻触回弹：cocoios 的 starPop，点下给个弹簧反馈 */
  b.classList.remove('just-toggled');
  void b.offsetWidth;
  b.classList.add('just-toggled');
  setTimeout(function () { b.classList.remove('just-toggled'); }, 360);
});
/* 胶囊标只跟布局走：尺寸变化时立即重定位，不带过渡；卡片自适应字号防抖重算 */
var fitTimer = null;
function refitSoon() { clearTimeout(fitTimer); fitTimer = setTimeout(fitCardsIfVisible, 150); }
window.addEventListener('resize', function () { syncCatThumb(true); refitSoon(); });
window.addEventListener('orientationchange', function () { syncCatThumb(true); refitSoon(); });
/* 从搜索点进来：切到“全部”分类，滚到对应卡片并闪一下 */
function jumpToRepo(fullName) {
  if (!DATA || !DATA.repos || !DATA.repos.some(function (r) { return r.full_name === fullName; })) return false;
  selectCat('全部');
  setTimeout(function () {
    var card = null;
    document.querySelectorAll('#list .card').forEach(function (c) { if (c.getAttribute('data-repo') === fullName) card = c; });
    if (!card) return;
    card.scrollIntoView({ block: 'center' });
    card.classList.remove('card-flash');
    void card.offsetWidth;
    card.classList.add('card-flash');
    setTimeout(function () { card.classList.remove('card-flash'); }, 1700);
  }, 80);
  return true;
}
window.__stars = { render: render, renderCats: renderCats, applySettings: applySettings, load: load, fitCards: fitCardsIfVisible, reload: reloadStarsData, top: topStarred, jumpTo: jumpToRepo, all: function () { return (DATA && DATA.repos) ? DATA.repos.slice() : []; } };
load();
