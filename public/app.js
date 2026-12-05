/* 单页路由（学 cocoios：hash 路由 + 页内换显示 + 逐条浮现 + 滑动导航标）。
   整个文档只加载一次：点导航只是换显示、重排内容，窗口和代码背景只建一次，
   再也不会整页重载。旧的 /section?page=、/shares、/stars 链接由 Worker 301 到这里。 */
(function () {
  "use strict";
  var reduced = false;
  try { reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
  var VIEWS = { home: "view-home", section: "view-section", shares: "view-shares", stars: "view-stars", favorites: "view-favorites" };
  /* 绝不拿快照旧数据渲染：settings 只接受新拉到的数据，快照只留在壳里不用。 */
  var settings = null;
  var current = { route: "home", page: "", section: "", post: "" };
  var booted = false;
  var thumbTimer = 0;
  var revalidating = false;

  function sameJSON(a, b) { try { return JSON.stringify(a) === JSON.stringify(b); } catch (e) { return false; } }

  /* hash 形式：#about | #blog | #notes | #shares | #stars | #section/<key> | #app/<项目id>，深链加 ?post=<id> */
  function parseHash() {
    var h = (location.hash || "").replace(/^#/, "");
    var parts = h.split("?");
    var segs = (parts[0] || "").split("/");
    var q = {};
    if (parts[1]) parts[1].split("&").forEach(function (kv) {
      var p = kv.split("=");
      q[decodeURIComponent(p[0] || "")] = decodeURIComponent(p[1] || "");
    });
    var r = { route: "home", page: "", section: "", post: q.post || "", app: "" };
    var first = segs[0] || "";
    if (first === "section" && segs[1]) { r.route = "section"; r.section = segs[1]; }
    else if (first === "about" || first === "blog" || first === "notes") { r.route = "section"; r.page = first; }
    else if (first === "shares") r.route = "shares";
    else if (first === "stars") r.route = "stars";
    else if (first === "favorites") r.route = "favorites";
    else if (first === "app" && segs[1]) { r.route = "app"; r.app = decodeURIComponent(segs[1]); }
    else if (first.indexOf("post-") === 0) { r.route = "__post__"; r.post = first.slice(5); }
    return r;
  }

  function routeOpts(r) { return { page: r.page, section: r.section, post: r.post }; }

  function render() {
    if (!settings || !window.__takumi) return;
    window.__takumi.render(window.__takumi.merge(window.__takumi.DEFAULTS, settings), routeOpts(current));
  }

  /* 滑动导航标：cocoios 的 positionThumb / updateNavThumb 原样——量活动链接的位置，
     用 transform 滑过去；首次和窗口变化时瞬时到位，不带过渡。 */
  function positionThumb(active, instant) {
    var thumb = document.getElementById("navThumb");
    if (!thumb) return;
    if (!active || !active.offsetWidth) { thumb.style.opacity = "0"; return; }
    var firstPaint = !thumb.classList.contains("is-ready");
    if (firstPaint || instant || reduced) thumb.classList.add("is-instant");
    thumb.style.width = active.offsetWidth + "px";
    thumb.style.transform = "translate3d(" + active.offsetLeft + "px, 0, 0)";
    thumb.style.opacity = "1";
    if (firstPaint || instant || reduced) {
      void thumb.offsetWidth;
      requestAnimationFrame(function () {
        thumb.classList.remove("is-instant");
        thumb.classList.add("is-ready");
      });
    }
  }
  function syncThumb(instant) {
    cancelAnimationFrame(thumbTimer);
    thumbTimer = requestAnimationFrame(function () {
      thumbTimer = 0;
      var nav = document.querySelector("nav.main");
      var active = nav && nav.querySelector("a.current");
      positionThumb(active, Boolean(instant));
    });
  }

  /* 逐条浮现：cocoios 的 entranceParts 原样——先摘类、定延迟、强制重排、再加类重播。 */
  function cascade(view) {
    if (reduced || !view) return;
    var slow = view.querySelectorAll(".hero > *, #secTitle, #postMeta, #favTitle");
    var fast = view.querySelectorAll(".post-card, .hub-row, .app-row, .fav-empty");
    var i;
    for (i = 0; i < slow.length; i++) {
      var s = slow[i];
      s.classList.remove("stagger-in");
      s.style.setProperty("--stagger", Math.min(i * 60, 180) + "ms");
    }
    for (i = 0; i < fast.length; i++) {
      var f = fast[i];
      f.classList.remove("stagger-in");
      f.style.setProperty("--stagger", Math.min(i * 24, 200) + "ms");
    }
    void view.offsetWidth;
    for (i = 0; i < slow.length; i++) slow[i].classList.add("stagger-in");
    for (i = 0; i < fast.length; i++) fast[i].classList.add("stagger-in");
    /* 星标卡片用自己的 cardIn 级联：把动画清掉重播一次 */
    if (view.id === "view-stars") {
      var cards = view.querySelectorAll("#list .card");
      for (i = 0; i < cards.length; i++) cards[i].style.animation = "none";
      void view.offsetWidth;
      for (i = 0; i < cards.length; i++) cards[i].style.animation = "";
    }
  }

  function show(r, opts) {
    /* 旧式深链 #post-<id>：按数据找到它在哪页，换成标准 hash，不再触发一次 hashchange */
    if (r.route === "__post__" && settings) {
      var found = null;
      ["blog", "notes"].forEach(function (kind) {
        (((settings.posts || {})[kind]) || []).forEach(function (p) {
          if (p && p.id === r.post) found = kind;
        });
      });
      if (found) {
        r = { route: "section", page: found, section: "", post: r.post };
        try { history.replaceState(null, "", "#" + found + "?post=" + encodeURIComponent(r.post)); } catch (e) {}
      } else {
        r = { route: "home", page: "", section: "", post: "" };
      }
    }
    /* 项目详情 #app/<id>：底层先摆好它所在的栏目页，再在上面开详情弹窗；找不到就回首页 */
    var openAppId = null;
    /* 非详情路由清掉“弹窗回收藏页”标记，免得之后从别处开弹窗关错地方 */
    if (r.route !== "app") { try { window.__takumiAppReturn = null; } catch (e) {} }
    if (r.route === "app") {
      var hit = (settings && window.__takumi && window.__takumi.findApp) ? window.__takumi.findApp(settings, r.app) : null;
      if (hit) {
        openAppId = r.app;
        if (current.route === "favorites") {
          /* 从收藏页点卡片：弹窗盖在收藏页上，关掉回到收藏页 */
          try { window.__takumiAppReturn = "#favorites"; } catch (e) {}
          r = { route: "favorites", page: "", section: "", post: "" };
        } else {
          try { window.__takumiAppReturn = null; } catch (e) {}
          r = { route: "section", page: "", section: hit.col, post: "" };
        }
      } else {
        try { window.__takumiAppReturn = null; } catch (e) {}
        r = { route: "home", page: "", section: "", post: "" };
      }
    }
    current = r;
    var activeId = VIEWS[r.route] || VIEWS.home;
    Object.keys(VIEWS).forEach(function (key) {
      var el = document.getElementById(VIEWS[key]);
      if (el) el.hidden = VIEWS[key] !== activeId;
    });
    render();
    if (r.route === "stars" && window.__stars) window.__stars.applySettings(settings);
    if (r.route === "stars" && window.__stars && window.__stars.fitCards) window.__stars.fitCards();
    if (window.__takumi && window.__takumi.closeSearch) window.__takumi.closeSearch();
    /* 详情弹窗跟路由走：进 #app/<id> 就开，离了就关（关是弹窗自己的退出动画，不动历史） */
    if (openAppId) {
      if (window.__takumi && window.__takumi.openApp) window.__takumi.openApp(openAppId);
    } else if (window.__takumi && window.__takumi.closeApp) {
      window.__takumi.closeApp();
    }
    var view = document.getElementById(activeId);
    /* 星标卡片浮现只在切页进入时：首次加载与刷新不带 .entered，卡片直接摆好、不播开场动画 */
    var starsView = document.getElementById("view-stars");
    if (starsView) starsView.classList.toggle("entered", r.route === "stars" && (!opts || opts.animate !== false));
    syncThumb(false);
    /* 进场动画只在切页时播：首次加载与刷新直接摆好（本站没有开场动画）；详情弹窗打开时底层列表不重播 */
    if ((!opts || opts.animate !== false) && !openAppId) cascade(view);
    if (!r.post && !openAppId) window.scrollTo(0, 0);
  }

  function onHash() { show(parseHash()); }

  /* 后台改了内容：拉一次剥离版，变了才重渲染当前视图（节点守卫保证没变的节点不动） */
  function revalidate() {
    if (revalidating || typeof fetch !== "function" || !settings) return;
    revalidating = true;
    fetch("/site.json", { cache: "no-store" }).then(function (res) {
      return res.ok ? res.json() : null;
    }).then(function (fresh) {
      revalidating = false;
      if (!fresh || sameJSON(fresh, settings)) return;
      settings = fresh;
      render();
      if (current.route === "stars" && window.__stars) window.__stars.applySettings(settings);
    }).catch(function () { revalidating = false; });
  }

  function go(hash) {
    var h = String(hash || "").replace(/^#/, "");
    if (("#" + h) === location.hash) { show(parseHash()); return; }
    location.hash = h;
  }

  /* 详情弹窗用 replace：开弹窗不产生新历史记录，关弹窗（或按后退）直接回到弹窗前的页面，
     不会在“上一个弹窗”里来回跳（cocoios 详情弹窗同一做法）。 */
  function replace(hash) {
    var h = String(hash || "").replace(/^#/, "");
    try { history.replaceState(null, "", "#" + h); } catch (e) { location.hash = h; return; }
    show(parseHash());
  }

  window.__spaRouter = {
    go: go,
    replace: replace,
    current: function () { return current; },
    syncThumb: function (instant) { syncThumb(instant); },
    revalidate: revalidate
  };
  window.__spaGo = go;
  window.__spaReplace = replace;

  function boot() {
    if (booted) return;
    booted = true;
    /* 加载幕布第二格点亮：脚本已跑到、快照数据在手；首渲染完撤幕布 */
    var __veil = document.getElementById("loadingVeil");
    if (__veil && __veil.className.indexOf(" s2") < 0) __veil.className += " s2";
    var veilHiding = false;
    function hideVeil() {
      var v = document.getElementById("loadingVeil");
      if (!v || veilHiding) return;
      /* 幕布至少停 400ms：脚本跑得比首绘快，不留够时间字根本画不出来、等于没实现 */
      var wait = Math.max(0, 400 - (Date.now() - (window.__veilBorn || 0)));
      if (wait > 0) { veilHiding = true; setTimeout(function () { veilHiding = false; hideVeil(); }, wait); return; }
      if (v.parentNode) v.parentNode.removeChild(v);
    }
    /* 本站没有开场动画：首次加载与刷新都直接摆好，不播进场动画；切页动画不受影响 */
    function afterFirst() {
      syncThumb(true);
      hideVeil();
    }
    /* 旧式查询串 ?page= / ?section=（直接打开的旧链接）：换成 hash，不再走一次加载 */
    try {
      var q = new URLSearchParams(location.search);
      var pg = q.get("page") || q.get("section");
      if (pg && !location.hash) {
        var h = (pg === "about" || pg === "blog" || pg === "notes") ? "#" + pg : "#section/" + pg;
        history.replaceState(null, "", h);
      }
    } catch (e) {}
    /* 先拉新数据再首渲染：网慢也不拿旧快照兜底，幕布（“内容正在赶来”）盖着等到新数据；
       拉取失败就隔 2.5 秒重试，绝不画旧页面。window.__freshLoading 告诉 6 秒兜底别摘幕布。 */
    var firstDone = false;
    function firstRender() {
      if (firstDone) return;
      firstDone = true;
      show(parseHash(), { animate: false });
      afterFirst();
    }
    window.__freshLoading = true;
    function loadFresh() {
      fetch("/site.json", { cache: "no-store" }).then(function (res) {
        return res.ok ? res.json() : null;
      }).then(function (fresh) {
        if (!fresh) throw new Error("empty");
        settings = fresh;
        window.__freshLoading = false;
        firstRender();
      }).catch(function () {
        var v = document.getElementById("loadingVeil");
        if (v) {
          var line = v.querySelector(".load-line");
          if (line && line.firstChild && line.firstChild.nodeType === 3) line.firstChild.textContent = "网络连接失败，正在重试";
        }
        setTimeout(loadFresh, 2500);
      });
    }
    if (typeof fetch === "function") {
      loadFresh();
    } else {
      window.__freshLoading = false;
      firstRender();
    }
    window.addEventListener("hashchange", onHash);
    window.addEventListener("resize", function () { syncThumb(true); });
    window.addEventListener("orientationchange", function () { syncThumb(true); });
    window.addEventListener("pageshow", function (e) { if (e.persisted) syncThumb(true); });
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) return;
      revalidate();
      if (window.__stars && window.__stars.reload) window.__stars.reload();
    });
    /* 首渲染前已拉过一次新数据，不必在 boot 里再拉一次（回前台时 visibilitychange 还会拉）。 */
  }


  /* 脚本在 body 末尾同步加载：壳已解析完，立即渲染、赶在首次绘制前；只有壳还没好时才等 DOMContentLoaded */
  if (document.readyState === "loading" && !document.getElementById("view-home")) {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
