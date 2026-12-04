/* macOS 窗口 + 终端代码背景（概念视频 v13 全量上站，2026-11-30）
   纯表现层：不动 site.json 数据、不动 ppt-render.js、不动后台合同。
   等 PPTRender.boot() 结算后再搭窗口——回退渲染与形状渲染两种模式都覆盖。 */
(function () {
  /* 外面的经典代码：K&R、Quake III、Hoare、Bentley、Linux 内核、Python——不是本站的代码 */
  var FIXED = [["c", "// classic code · K&R / Quake / Linux"]];
  var BLOCK = [
    [["c", "// K&R · The C Programming Language"]],
    [["pre", "#include"], ["s", " <stdio.h>"]],
    [["t", "int"], ["f", " main"], ["p", "(void) {"]],
    [["p", "  printf("], ["s", '"hello, world\\n"'], ["p", ");"]],
    [["p", "  return "], ["n", "0"], ["p", ";"]],
    [["p", "}"]],
    [["c", "// K&R · strcpy"]],
    [["t", "void"], ["f", " strcpy"], ["p", "("], ["t", "char"], ["p", " *s, "], ["t", "char"], ["p", " *t) {"]],
    [["p", "  while (*s++ = *t++);"]],
    [["p", "}"]],
    [["c", "// Quake III · fast inverse square root"]],
    [["t", "float"], ["f", " Q_rsqrt"], ["p", "("], ["t", "float"], ["p", " number) {"]],
    [["t", "long"], ["p", " i;"]],
    [["t", "float"], ["p", " x2, y;"]],
    [["p", "  x2 = number * "], ["n", "0.5F"], ["p", ";"]],
    [["p", "  y  = number;"]],
    [["p", "  i  = *("], ["t", "long"], ["p", " *) &y;"]],
    [["p", "  i  = "], ["n", "0x5f3759df"], ["p", " - (i >> "], ["n", "1"], ["p", ");"]],
    [["p", "  y  = *("], ["t", "float"], ["p", " *) &i;"]],
    [["p", "  y  = y * ("], ["n", "1.5F"], ["p", " - (x2 * y * y));"]],
    [["p", "  return y;"]],
    [["p", "}"]],
    [["c", "// Hoare · quicksort"]],
    [["t", "void"], ["f", " quicksort"], ["p", "("], ["t", "int"], ["p", " a[], "], ["t", "int"], ["p", " lo, "], ["t", "int"], ["p", " hi) {"]],
    [["p", "  int i = lo, j = hi, x = a[(lo+hi)/"], ["n", "2"], ["p", "];"]],
    [["p", "  do {"]],
    [["p", "    while (a[i] < x) i++;"]],
    [["p", "    while (a[j] > x) j--;"]],
    [["k", "if"], ["p", " (i <= j) {"]],
    [["p", "      int t = a[i]; a[i] = a[j];"]],
    [["p", "      a[j] = t;"]],
    [["p", "      i++; j--;"]],
    [["p", "    }"]],
    [["p", "  } while (i <= j);"]],
    [["k", "if"], ["p", " (lo < j) "], ["f", "quicksort"], ["p", "(a, lo, j);"]],
    [["k", "if"], ["p", " (i < hi) "], ["f", "quicksort"], ["p", "(a, i, hi);"]],
    [["p", "}"]],
    [["c", "// Bentley · binary search"]],
    [["t", "int"], ["p", " lo = "], ["n", "0"], ["p", ", hi = n - "], ["n", "1"], ["p", ";"]],
    [["k", "while"], ["p", " (lo <= hi) {"]],
    [["p", "  int mid = lo + (hi - lo) / "], ["n", "2"], ["p", ";"]],
    [["k", "if"], ["p", " (x < a[mid]) hi = mid - "], ["n", "1"], ["p", ";"]],
    [["k", "else if"], ["p", " (x > a[mid]) lo = mid + "], ["n", "1"], ["p", ";"]],
    [["k", "else return"], ["p", " mid;"]],
    [["p", "}"]],
    [["k", "return"], ["p", " -"], ["n", "1"], ["p", ";"]],
    [["c", "// Linux · remove list entry"]],
    [["t", "void"], ["f", " remove"], ["p", "("], ["t", "struct node"], ["p", " **p,"]],
    [["p", "    "], ["t", "struct node"], ["p", " *e) {"]],
    [["p", "  while (*p != e) p = &(*p)->next;"]],
    [["p", "  *p = e->next;"]],
    [["p", "}"]],
    [["c", "# Python · quicksort"]],
    [["k", "def"], ["f", " quicksort"], ["p", "(a):"]],
    [["k", "if"], ["p", " len(a) <= "], ["n", "1"], ["p", ": "], ["k", "return"], ["p", " a"]],
    [["p", "  p = a[len(a) // "], ["n", "2"], ["p", "]"]],
    [["k", "return"], ["f", " quicksort"], ["p", "([x for x in a if x < p]) \\"]],
    [["p", "  + [x for x in a if x == p] \\"]],
    [["p", "  + "], ["f", "quicksort"], ["p", "([x for x in a if x > p])"]],
    [["c", "// Dijkstra · relax"]],
    [["k", "if"], ["p", " (dist[u] + w < dist[v])"]],
    [["p", "  dist[v] = dist[u] + w;"]],
    [["c", "# Unix · pipeline"]],
    [["sh", "$ "], ["p", "ps aux | sort -nrk "], ["n", "3"], ["p", " | head"]],
    [["sh", "$ "], ["p", "git log --oneline -"], ["n", "20"], ["p", " | grep fix"]],
    [["c", "// ── classic code ──"]]
  ];

  function lineEl(segs) {
    var div = document.createElement("div");
    div.className = "term-line";
    segs.forEach(function (seg) {
      var sp = document.createElement("span");
      sp.className = "tok-" + seg[0];
      sp.textContent = seg[1];
      div.appendChild(sp);
    });
    return div;
  }

  /* 打字流改画布绘制（2026-11-30）：DOM 版每 20ms 改一次节点，长页面滚下去后 Safari 会跟着挪位置；
     画布版只改像素、不动页面结构，外观与节奏不变，自滚动失去触发条件 */
  var TOK = { k: "#c678dd", t: "#56b6c2", f: "#61afef", s: "#98c379", n: "#d19a66", c: "#7f848e", p: "#abb2bf", pre: "#ff7b72", sh: "#98c379" };
  var MONO = "ui-monospace,SFMono-Regular,Menlo,Consolas,monospace";
  var LH = 29.4; /* 14px * 2.1，与 #term 的 font 一致 */
  var term, cv, ctx, idx = 0;
  var lines = [];

  function lineTotal(segs) {
    var n = 0;
    for (var i = 0; i < segs.length; i++) n += segs[i][1].length;
    return n;
  }

  function drawTerm() {
    if (!cv || !ctx) return;
    var w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return;
    ctx.clearRect(0, 0, w, h);
    var maxLines = Math.max(1, Math.floor(h / LH));
    var vis = lines.slice(-maxLines);
    for (var i = 0; i < vis.length; i++) {
      var ln = vis[i];
      var top = h - (vis.length - i) * LH;
      var x = 0, left = ln.shown;
      for (var s = 0; s < ln.segs.length && left > 0; s++) {
        var seg = ln.segs[s];
        var txt = seg[1].slice(0, left);
        left -= seg[1].length;
        if (!txt) continue;
        ctx.font = (seg[0] === "c" ? "italic " : "") + (seg[0] === "sh" ? "700 " : "") + "14px " + MONO;
        ctx.fillStyle = TOK[seg[0]] || "#abb2bf";
        ctx.fillText(txt, x, top + 19);
        x += ctx.measureText(txt).width;
      }
      /* 正在打的行末画闪烁光标 */
      if (i === vis.length - 1 && ln.shown < ln.total && Math.floor(Date.now() / 500) % 2 === 0) {
        ctx.font = "14px " + MONO;
        ctx.fillStyle = "#9ecb9e";
        ctx.fillText("▋", x, top + 19);
      }
    }
  }

  function sizeCanvas() {
    if (!cv) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return;
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    ctx = cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawTerm();
  }

  function typeLine(segs, done) {
    var ln = { segs: segs, shown: 0, total: lineTotal(segs) };
    lines.push(ln);
    drawTerm();
    (function step() {
      if (ln.shown >= ln.total) { setTimeout(done, 130); return; }
      ln.shown++;
      drawTerm();
      setTimeout(step, 20);
    })();
  }

  function loop() {
    typeLine(BLOCK[idx], function () {
      idx = (idx + 1) % BLOCK.length;
      while (lines.length > 34) lines.shift();
      loop();
    });
  }

  function buildBg(host) {
    if (!host) return;
    var existing = document.getElementById("code-bg");
    if (existing && existing.querySelector("canvas")) return;
    /* 正文壳快照里已烘了一个空的 #code-bg（黑底）+ .code-scrim，首屏先有深色底、不闪白；
       这里直接往空壳里填 canvas/veil，不再新建，避免背景整块后出现 */
    var bg = existing;
    if (!bg) {
      bg = document.createElement("div");
      bg.id = "code-bg";
      host.insertBefore(bg, host.firstChild);
    } else {
      bg.innerHTML = "";
    }
    term = document.createElement("div");
    term.id = "term";
    var fixed = lineEl(FIXED);
    fixed.className += " term-fixed";
    term.appendChild(fixed);
    cv = document.createElement("canvas");
    cv.className = "term-stream";
    term.appendChild(cv);
    lines = BLOCK.map(function (segs) { return { segs: segs, shown: lineTotal(segs), total: lineTotal(segs) }; });
    bg.appendChild(term);
    var veil = document.createElement("div");
    veil.className = "veil";
    bg.appendChild(veil);
    if (!host.querySelector(".code-scrim")) {
      var scrim = document.createElement("div");
      scrim.className = "code-scrim";
      host.insertBefore(scrim, bg.nextSibling);
    }
    sizeCanvas();
    window.addEventListener("resize", sizeCanvas);
    loop();
  }

  /* 形状模式已休眠：补信号条/英文小字/𝕏跳转、形状内文章卡片等函数已删，
     回退渲染（site.js）是唯一渲染路径；展开/收起委托仍在下面 init 里。 */
  function setPostCard(card, expand) {
    var prev = card.querySelector(".post-card-preview");
    var full = card.querySelector(".post-card-full");
    var more = card.querySelector(".post-more");
    if (!full || !more) return;
    if (prev) prev.hidden = expand;
    full.hidden = !expand;
    more.textContent = expand ? "收起" : "展开全文";
    /* 收起后卡片变矮：下一帧（浏览器自己的滚动锚定结算完）再把页面跳回卡片顶，不用人手动往上滑；
       不用 scrollIntoView：幻灯片有缩放变换时它算不准，改按可视位置直接算滚动量，两种模式都准 */
    if (!expand) {
      requestAnimationFrame(function () {
        if (!document.contains(card)) return;
        var cr = card.getBoundingClientRect();
        window.scrollTo(0, window.scrollY + cr.top - 16);
      });
    }
  }

  function buildWindow() {
    if (document.querySelector(".macos-window")) return null;
    var mount = document.getElementById("ppt-mount");
    var slide = mount && mount.querySelector(".ppt-slide");
    var pptMode = !!slide && document.body.classList.contains("ppt-active");
    var win = document.createElement("div");
    win.className = "macos-window";
    var bar = document.createElement("div");
    bar.className = "macos-titlebar";
    bar.setAttribute("aria-hidden", "true");
    ["tl-close", "tl-min", "tl-max"].forEach(function (cls) {
      var d = document.createElement("span");
      d.className = "tl-dot " + cls;
      bar.appendChild(d);
    });
    var ht = document.getElementById("heroTitle");
    var t = document.createElement("span");
    t.className = "macos-title";
    t.textContent = (ht && ht.textContent.trim().replace(/ı/g, "i")) || "Takumi";
    bar.appendChild(t);
    var body = document.createElement("div");
    body.className = "macos-body";
    win.appendChild(bar);
    win.appendChild(body);
    if (pptMode) {
      /* 形状模式：窗口包住幻灯片；页脚形状在幻灯片里，壳页脚仍由 body.ppt-active 藏着，不动它 */
      mount.parentNode.insertBefore(win, mount);
      body.appendChild(mount);
      return body;
    }
    var header = document.querySelector("header.site");
    var main = document.querySelector("main");
    var footer = document.querySelector("footer.site");
    if (document.body.classList.contains("stars-page")) {
      /* 星标页：没有壳 header/main/footer，整页包进同一个窗口（抽屉/浮层是 fixed 定位，不受窗口裁切影响） */
      document.body.insertBefore(win, document.body.firstChild);
      var kids = [];
      for (var ni = 0; ni < document.body.childNodes.length; ni++) {
        if (document.body.childNodes[ni] !== win) kids.push(document.body.childNodes[ni]);
      }
      for (var ki = 0; ki < kids.length; ki++) body.appendChild(kids[ki]);
      return body;
    }
    if (!header || !main || !footer) return null;
    header.parentNode.insertBefore(win, header);
    body.appendChild(header);
    body.appendChild(main);
    win.appendChild(footer);
    return body;
  }

  var done = false;
  /* 首屏不再设门控：快照让首屏同步渲染，门控的黑底反而造成刷新/跳转时黑一下。
     后台校验发现数据变了会重渲染，重渲染后用它补一次窗口内的增强（信号条、卡片展开等）。 */
  function refreshExtras() {
    /* 形状模式已休眠，无事可补；保留钩子给 ppt-render 重渲染后调用。 */
  }
  if (typeof window !== "undefined") window.__macosRefresh = refreshExtras;

  function init() {
    if (done) return;
    done = true;
    /* iOS 上 :active 按压态只对有触摸监听的页面生效：挂一个空的 touchstart，让卡片等非按钮元素被点时也有按压缩放 */
    try { document.addEventListener("touchstart", function () {}, { passive: true }); } catch (e) {}
    /* 预取：手指按下/鼠标移到站内链接上时，先把目标文档拉进缓存，真正点下去的整页加载少一次往返；只预取一次、省流量模式跳过、外链不预取 */
    try {
      var prefetched = {};
      var saveData = false;
      try { saveData = !!(navigator.connection && navigator.connection.saveData); } catch (e2) {}
      function warm(a) {
        try {
          var u = new URL(a.getAttribute("href"), location.href);
          if (u.origin !== location.origin) return;
          var key = u.pathname + u.search;
          if (prefetched[key]) return;
          prefetched[key] = 1;
          fetch(u.pathname + u.search, { credentials: "same-origin" }).catch(function () {});
        } catch (e3) {}
      }
      document.addEventListener("touchstart", function (e) {
        if (saveData) return;
        var a = e.target && e.target.closest ? e.target.closest('a[href^="/"]') : null;
        if (a) warm(a);
      }, { passive: true });
      document.addEventListener("mouseover", function (e) {
        if (saveData) return;
        var a = e.target && e.target.closest ? e.target.closest('a[href^="/"]') : null;
        if (a) warm(a);
      }, { passive: true });
    } catch (e) {}
    /* 壳版本自检：HTML 若是缓存里的旧版（壳版本与 shell-ver.json 对不上），重载一次自愈；每会话最多一次 */
    function shellVerCheck() {
      try {
        if (window.__SHELL_VER__) {
          fetch("/shell-ver.json", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
            if (!j || !j.v) return;
            if (j.v !== window.__SHELL_VER__ && !sessionStorage.getItem("shell-ver-reloaded")) {
              sessionStorage.setItem("shell-ver-reloaded", "1");
              location.reload();
            } else if (j.v === window.__SHELL_VER__) { sessionStorage.removeItem("shell-ver-reloaded"); }
          }).catch(function () {});
        }
      } catch (e) {}
    }
    /* bfcache 恢复：只在壳版本真的变了时重载（参考 cocoios 的 pageshow 只做同步、不重载），壳没变就不闪屏 */
    try { window.addEventListener("pageshow", function (e) { if (e.persisted) shellVerCheck(); }); } catch (e) {}
    shellVerCheck();
    var body = buildWindow();
    /* 正文壳快照：静态 HTML 里已带 .macos-window 时 buildWindow 返回 null，
       直接复用现成的 .macos-body，后面照样补代码背景、点展开/复制等委托 */
    if (!body) body = document.querySelector(".macos-body");
    if (!body) { return; }
    buildBg(body);
    /* 长文卡片的展开/收起：委托在 document 上，回退与形状两种渲染都覆盖 */
    document.addEventListener("click", function (e) {
      var more = e.target && e.target.closest ? e.target.closest(".post-more") : null;
      if (!more) return;
      var card = more.closest(".post-card");
      if (!card) return;
      var full = card.querySelector(".post-card-full");
      if (full) setPostCard(card, full.hidden);
    });
    /* 代码卡片的复制：读 <code> 的原文（已解码，和发布时写的代码一致，缩进是真空格） */
    document.addEventListener("click", function (e) {
      var btn = e.target && e.target.closest ? e.target.closest(".code-copy") : null;
      if (!btn) return;
      var card = btn.closest(".code-card");
      var codeEl = card && card.querySelector("code");
      if (!codeEl) return;
      var text = codeEl.textContent || "";
      var done = function () {
        var old = btn.innerHTML;
        btn.innerHTML = "已复制";
        btn.classList.add("done");
        setTimeout(function () { btn.innerHTML = old; btn.classList.remove("done"); }, 1500);
      };
      var fallback = function () {
        var ta = document.createElement("textarea");
        ta.value = text;
        ta.style.cssText = "position:fixed;opacity:0";
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand("copy"); } catch (err) {}
        document.body.removeChild(ta);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, function () { fallback(); done(); });
      } else { fallback(); done(); }
    });
  }


  /* ---- 黑白模式切换（参考 cocoios：data-theme + 跟随系统 + 记忆选择 + 圆形展开动画） ---- */
  var THEME_KEY = "takumi-theme";
  var themeSpinTimer = null, themeSwitchTimer = null, activeViewTransition = null;
  function themeIsDark() { return document.documentElement.getAttribute("data-theme") !== "light"; }
  function syncThemeMeta(mode) {
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", mode === "light" ? "#f4f4f6" : "#000000");
  }
  function commitTheme(mode, persist) {
    document.documentElement.setAttribute("data-theme", mode);
    if (persist) { try { localStorage.setItem(THEME_KEY, mode); } catch (e) {} }
    syncThemeMeta(mode);
    document.querySelectorAll(".theme-btn").forEach(function (b) {
      b.setAttribute("aria-label", mode === "light" ? "切换为深色外观" : "切换为浅色外观");
    });
    if (typeof window.__takumiApplyTheme === "function") { try { window.__takumiApplyTheme(); } catch (e) {} }
    if (typeof window.__starsApplyTheme === "function") { try { window.__starsApplyTheme(); } catch (e) {} }
  }
  function applyTheme(mode, btn) {
    var reduced = false;
    try { reduced = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
    if (reduced) { commitTheme(mode, true); return; }
    if (btn) {
      clearTimeout(themeSpinTimer);
      btn.classList.remove("spinning");
      void btn.offsetWidth;
      btn.classList.add("spinning");
      themeSpinTimer = setTimeout(function () { btn.classList.remove("spinning"); }, 380);
    }
    var rect = btn ? btn.getBoundingClientRect() : null;
    var x = rect ? rect.left + rect.width / 2 : window.innerWidth - 36;
    var y = rect ? rect.top + rect.height / 2 : 28;
    var endRadius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    if (document.startViewTransition) {
      clearTimeout(themeSwitchTimer);
      document.documentElement.classList.remove("theme-switching");
      if (activeViewTransition && typeof activeViewTransition.skipTransition === "function") {
        try { activeViewTransition.skipTransition(); } catch (e) {}
      }
      document.documentElement.style.setProperty("--vt-x", x.toFixed(1) + "px");
      document.documentElement.style.setProperty("--vt-y", y.toFixed(1) + "px");
      document.documentElement.style.setProperty("--vt-end", (endRadius + 160).toFixed(1) + "px");
      var vt = document.startViewTransition(function () { commitTheme(mode, true); });
      activeViewTransition = vt;
      if (vt && vt.finished) {
        vt.finished.catch(function () {}).finally(function () { if (activeViewTransition === vt) activeViewTransition = null; });
      }
      return;
    }
    /* 无 View Transitions API 时的回退：新主题色从按钮处圆形展开 */
    clearTimeout(themeSwitchTimer);
    document.documentElement.classList.add("theme-switching");
    themeSwitchTimer = setTimeout(function () { document.documentElement.classList.remove("theme-switching"); }, 620);
    var ripple = document.createElement("div");
    ripple.className = "theme-ripple";
    ripple.style.background = mode === "light" ? "#f4f4f6" : "#000000";
    ripple.style.setProperty("--rx", x.toFixed(1) + "px");
    ripple.style.setProperty("--ry", y.toFixed(1) + "px");
    document.body.appendChild(ripple);
    requestAnimationFrame(function () {
      ripple.style.clipPath = "circle(" + endRadius.toFixed(1) + "px at " + x.toFixed(1) + "px " + y.toFixed(1) + "px)";
    });
    setTimeout(function () {
      commitTheme(mode, true);
      ripple.style.opacity = "0";
      setTimeout(function () { if (ripple.parentNode) ripple.parentNode.removeChild(ripple); }, 350);
    }, 600);
  }
  document.addEventListener("click", function (e) {
    var b = e.target && e.target.closest ? e.target.closest(".theme-btn") : null;
    if (!b) return;
    applyTheme(themeIsDark() ? "light" : "dark", b);
  });
  /* 未手动选过时跟随系统；一旦手动选过，系统变化不再覆盖 */
  try {
    if (!localStorage.getItem(THEME_KEY) && window.matchMedia) {
      var sysDark = matchMedia("(prefers-color-scheme: dark)");
      var onSysTheme = function (ev) {
        try { if (localStorage.getItem(THEME_KEY)) return; } catch (e) { return; }
        commitTheme(ev.matches ? "dark" : "light", false);
      };
      if (sysDark.addEventListener) sysDark.addEventListener("change", onSysTheme);
      else if (sysDark.addListener) sysDark.addListener(onSysTheme);
    }
  } catch (e) {}

  function start() {
    try {
      if (window.PPTRender && typeof window.PPTRender.boot === "function") {
        var p = window.PPTRender.boot();
        if (p && typeof p.then === "function") { p.then(init, init); return; }
      }
    } catch (e) { /* fall through to init */ }
    init();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
