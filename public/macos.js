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

  /* 形状模式的头像下也补信号条：形状是绝对定位的，读它的版式坐标，条跟着幻灯片一起缩放 */
  function addSlideSignalBars() {
    var mount = document.getElementById("ppt-mount");
    if (!mount) return;
    var slides = mount.querySelectorAll(".ppt-slide");
    for (var i = 0; i < slides.length; i++) {
      var slide = slides[i];
      if (!slide.getClientRects().length) continue;
      if (slide.querySelector(".ppt-signal-bars")) continue;
      var av = slide.querySelector('[data-shape-id^="mig-home-avatar"]');
      if (!av || !av.getClientRects().length) continue;
      var w = av.offsetWidth, h = av.offsetHeight;
      if (!w || !h) continue;
      /* 字幕与信号条同行：条顶对齐字幕顶，字幕左对齐（见 site.css） */
      var capShape = slide.querySelector('[data-shape-id^="mig-home-caption"]');
      var barTop = (capShape && capShape.getClientRects().length) ? capShape.offsetTop : (av.offsetTop + h + 4);
      var row = document.createElement("div");
      row.className = "ppt-signal-bars";
      row.setAttribute("aria-hidden", "true");
      row.style.cssText = "position:absolute;left:" + av.offsetLeft + "px;top:" + barTop + "px;width:" + w + "px;display:flex;justify-content:flex-end;align-items:flex-end;pointer-events:none";
      [3, 5, 8, 10, 13].forEach(function (hh) {
        var b = document.createElement("span");
        b.className = "signal-bar";
        b.style.height = hh + "px";
        row.appendChild(b);
      });
      slide.appendChild(row);
    }
  }

  /* 形状模式的 section 页：标题后补英文小字（capycola About 样式），关于页正文下补 𝕏 跳转。
     ppt-render.js 是冻结合同，不动它；这里在渲染结果上后处理，与补信号条同一路数。 */
  var PAGE_EN = { about: "ABOUT", blog: "BLOG", notes: "NOTES" };
  var xlinkPromise = null;
  function getXLink() {
    if (!xlinkPromise) {
      xlinkPromise = fetch("/site.json", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (s) {
        var links = ((s || {}).hero || {}).links || [];
        for (var i = 0; i < links.length; i++) {
          var l = links[i];
          if (l && l.visible !== false && l.url && (l.label === "𝕏" || (l.handle && l.handle.indexOf("Takumi") > -1))) {
            return { href: l.url, label: l.label || "𝕏", handle: l.handle || "", index: i };
          }
        }
        return null;
      }).catch(function () { return null; });
    }
    return xlinkPromise;
  }
  function addSectionExtras() {
    var mount = document.getElementById("ppt-mount");
    if (!mount) return;
    var slides = mount.querySelectorAll(".ppt-slide");
    for (var i = 0; i < slides.length; i++) {
      var slide = slides[i];
      var shapes = slide.querySelectorAll('[data-shape-id^="mig-pages-"]');
      for (var j = 0; j < shapes.length; j++) {
        var sh = shapes[j];
        var id = sh.getAttribute("data-shape-id") || "";
        var m = id.match(/^mig-pages-(about|blog|notes)-title(-m)?$/);
        if (m && !sh.querySelector(".ppt-title-en")) {
          var sp = document.createElement("span");
          sp.className = "ppt-title-en";
          sp.textContent = PAGE_EN[m[1]];
          sh.appendChild(sp);
        }
      }
      if (!slide.getClientRects().length) continue;
      if (slide.querySelector(".ppt-about-xlink")) continue;
      var bodyShape = slide.querySelector('[data-shape-id^="mig-pages-about-text"]');
      if (!bodyShape || !bodyShape.getClientRects().length) continue;
      (function (sl, bs) {
        getXLink().then(function (x) {
          if (!x || !document.contains(sl) || sl.querySelector(".ppt-about-xlink")) return;
          var outer = document.createElement("div");
          outer.className = "ppt-shape ppt-about-xlink";
          outer.style.cssText = "position:absolute;left:" + bs.offsetLeft + "px;top:" + (bs.offsetTop + bs.offsetHeight + 24) + "px;width:" + bs.offsetWidth + "px";
          outer.innerHTML = '<div class="links-row"><a href="' + x.href.replace(/"/g, "&quot;") + '" target="_blank" rel="noopener" data-hero-link-index="' + x.index + '">' +
            x.label.replace(/&/g, "&amp;").replace(/</g, "&lt;") + (x.handle ? " " + x.handle.replace(/&/g, "&amp;").replace(/</g, "&lt;") : "") + "</a></div>";
          sl.appendChild(outer);
          refitSlide(sl);
        });
      })(slide, bodyShape);
    }
  }

  /* 幻灯片高度是 fitSlides 按子元素算的：新元素超出时把 mount 的高度撑开，避免被裁；
     形状可能是固定高度 + 内容溢出，用 scrollHeight 才能量到真实内容底 */
  function refitSlide(sl) {
    var kids = sl.children, nh = 0;
    for (var k = 0; k < kids.length; k++) {
      var kd = kids[k];
      if (!kd.style || kd.style.display === "none") continue;
      var tp = parseFloat(kd.style.top) || kd.offsetTop || 0;
      var hh = Math.max(kd.offsetHeight || 0, kd.scrollHeight || 0, parseFloat(kd.style.height) || 0);
      if (tp + hh > nh) nh = tp + hh;
    }
    var scm = (sl.style.transform || "").match(/scale\(([\d.]+)\)/);
    var sc = scm ? parseFloat(scm[1]) : 1;
    if (nh > 0 && sl.parentElement && sl.parentElement.style) {
      sl.parentElement.style.height = Math.ceil(nh * sc) + "px";
    }
  }

  /* 形状模式的文章列表：ppt-render.js 冻结，只吐标题+摘要行、点行跳 ?post= 详情。
     这里后处理成与回退模式一样的星标式内框卡片、全文直接放列表里，不跳新页。 */
  var postsPromise = null;
  function getPosts() {
    if (!postsPromise) {
      postsPromise = fetch("/site.json", { cache: "no-store" }).then(function (r) { return r.json(); }).catch(function () { return null; });
    }
    return postsPromise;
  }
  function escH(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  /* 正文渲染与折叠：与 site.js 的同名逻辑保持一致（形状模式下 site.js 不加载，双份实现） */
  var POST_LONG = 300, POST_PREVIEW = 180;
  var COPY_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>';
  /* 代码卡片：语言名 + 复制按钮的头栏 + 代码体；lang 与 code 传入时已转义，不再转一次 */
  function codeCardHtml(lang, code) {
    return '<div class="code-card"><div class="code-head"><span class="code-lang">' + lang + '</span>' +
      '<button class="code-copy" type="button" aria-label="复制代码">' + COPY_SVG + "</button></div>" +
      '<pre class="code-body"><code>' + code + "</code></pre></div>";
  }
  /* 图片地址解析：img:N 是文章自带图片库里的短引用（正文里只留短行、图片本体存在 post.images 里），
     图片剥离后 post.images 不在、只留 post.imgHash，就按 /img/<id>/<N>?v=<hash> 单独取图；
     http(s)/data:image 是旧写法与外链，都照旧显示；都不是则当普通文字 */
  function resolveImg(src, images, post) {
    if (src.slice(0, 4) === "img:") {
      var key = src.slice(4);
      if (images && images[key]) return images[key];
      if (post && post.id && post.imgHash && post.imgHash[key]) return "/img/" + post.id + "/" + key + "?v=" + post.imgHash[key];
      return null;
    }
    return /^(https?:|data:image\/)/i.test(src) ? src : null;
  }
  function renderPostText(text, images, post) {
    var links = [];
    var html = escH(text);
    /* 代码围栏最先抽走：```语言\n代码\n```，内容里的链接、缩进、HTML 一律不动，原样放进 <pre>；
       用另一套占位符，渲染完其它内容后再还原，避免行首空格转换污染代码里的缩进（复制会带坏） */
    var codeCards = [];
    html = html.replace(/```([^\n`]*)\n([\s\S]*?)\n?```/g, function (m, lang, code) {
      codeCards.push(codeCardHtml(((lang || "").trim() || "text"), code));
      return "\u0002" + (codeCards.length - 1) + "\u0002";
    });
    /* 图片先于链接处理：![说明](地址) 显示成圆角卡片图 */
    html = html.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, function (m, alt, src) {
      var resolved = resolveImg(src, images, post);
      if (!resolved) return m;
      links.push('<span class="post-img-card"><img class="post-img" src="' + resolved + '" alt="' + alt + '" loading="lazy"></span>');
      return "\u0001" + (links.length - 1) + "\u0001";
    });
    html = html.replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, function (m, t, u) {
      links.push('<a class="post-link" href="' + u + '" target="_blank" rel="noopener">' + t + "</a>");
      return "\u0001" + (links.length - 1) + "\u0001";
    });
    html = html.replace(/https?:\/\/[^\s<\u3000-\u303F\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF\uFF00-\uFFEF]+/g, function (u) {
      var trail = "";
      var tm = u.match(/[.,;:!?。，、；：！？）】」]+$/);
      if (tm) { trail = tm[0]; u = u.slice(0, -tm[0].length); }
      return '<a class="post-link" href="' + u + '" target="_blank" rel="noopener">' + u + "</a>" + trail;
    });
    html = html.replace(/\u0001(\d+)\u0001/g, function (m, i) { return links[+i]; });
    /* 保留行首缩进：HTML 会压掉行首空格，改成不换行空格（段首两个空格是中文排版习惯） */
    html = html.replace(/(^|\n)([ \t]+)/g, function (m, br, sp) {
      var nb = "";
      for (var i = 0; i < sp.length; i++) nb += sp[i] === "\t" ? "&nbsp;&nbsp;&nbsp;&nbsp;" : "&nbsp;";
      return br + nb;
    });
    html = html.replace(/\n/g, "<br>");
    return html.replace(/\u0002(\d+)\u0002/g, function (m, i) { return codeCards[+i]; });
  }
  function takeChars(s, n) { return Array.from(s).slice(0, n).join(""); }
  /* 发布时间：ts 没有就按日期，同一天按原顺序 */
  function postTime(p) {
    if (p && p.ts) return +p.ts || 0;
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String((p && p.date) || ""));
    return m ? new Date(+m[1], +m[2] - 1, +m[3]).getTime() : 0;
  }
  /* 折叠预览也要把链接渲染成蓝色可点链接：按“文字段/链接段”切分后再截断，绝不在链接中间切断、绝不露出 [文字](链接) 原文 */
  function previewHtml(text, budget, images, post) {
    var out = "", used = 0, last = 0;
    var re = /```([^\n`]*)\n([\s\S]*?)\n?```|!\[([^\]]*)\]\(([^)\s]+)\)|\[([^\]]+)\]\((https?:[^)\s]+)\)|(https?:\/\/[^\s<\u3000-\u303F\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF\uFF00-\uFFEF]+)/g;
    var m;
    /* 行首缩进保留：与 renderPostText 同规则，只在真正行首处转换 */
    function indentChunk(h, atStart) {
      var re = atStart ? /(^|\n)([ \t]+)/g : /\n([ \t]+)/g;
      return h.replace(re, function (mm, br, sp) {
        var nb = "";
        for (var i = 0; i < sp.length; i++) nb += sp[i] === "\t" ? "&nbsp;&nbsp;&nbsp;&nbsp;" : "&nbsp;";
        return br + nb;
      });
    }
    function pushText(t, atStart) {
      if (used >= budget) return;
      var take = takeChars(t, budget - used);
      out += indentChunk(escH(take), atStart).replace(/\n/g, "<br>");
      used += Array.from(take).length;
    }
    function pushLink(display, url) {
      if (used >= budget) return;
      var take = takeChars(display, budget - used);
      out += '<a class="post-link" href="' + escH(url) + '" target="_blank" rel="noopener">' + escH(take) + "</a>";
      used += Array.from(take).length;
    }
    /* 预览里的图片不占字数预算，照样显示成卡片 */
    function pushImage(alt, src) {
      if (used >= budget) return;
      var resolved = resolveImg(src, images, post);
      if (!resolved) { pushText("![" + alt + "](" + src + ")", false); return; }
      out += '<span class="post-img-card"><img class="post-img" src="' + escH(resolved) + '" alt="' + escH(alt) + '" loading="lazy"></span>';
    }
    /* 预览里的代码围栏同样显示成卡片，不占字数预算 */
    function pushCode(lang, code) {
      if (used >= budget) return;
      out += codeCardHtml(escH((lang || "").trim() || "text"), escH(code));
    }
    while ((m = re.exec(text))) {
      if (m.index > last) pushText(text.slice(last, m.index), last === 0 || text[last - 1] === "\n");
      if (used >= budget) break;
      if (m[1] !== undefined) { pushCode(m[1], m[2]); }
      else if (m[3] !== undefined) { pushImage(m[3], m[4]); }
      else if (m[5] !== undefined) { pushLink(m[5], m[6]); }
      else {
        var u = m[7], trail = "";
        var tm = u.match(/[.,;:!?。，、；：！？）】」]+$/);
        if (tm) { trail = tm[0]; u = u.slice(0, -tm[0].length); }
        pushLink(u, u);
        if (trail) pushText(trail, false);
      }
      last = re.lastIndex;
    }
    if (last < text.length) pushText(text.slice(last), last === 0 || text[last - 1] === "\n");
    return out;
  }
  function postCardBody(p) {
    var txt = p.text || "";
    if (!txt) return "";
    /* 折叠按可见字数算：图片标记只算说明文字，代码围栏不算字数，短文+图/代码不折叠 */
    var chars = Array.from(txt.replace(/```[^\n`]*\n[\s\S]*?\n?```/g, "").replace(/!\[([^\]]*)\]\([^)\s]+\)/g, "$1"));
    if (chars.length > POST_LONG) {
      return '<div class="post-card-text post-card-preview">' + previewHtml(txt, POST_PREVIEW, p.images, p) + "……</div>" +
        '<div class="post-card-text post-card-full" hidden>' + renderPostText(txt, p.images, p) + "</div>" +
        '<button class="post-more" type="button">展开全文</button>';
    }
    return '<div class="post-card-text">' + renderPostText(txt, p.images, p) + "</div>";
  }
  function setPostCard(card, expand) {
    var prev = card.querySelector(".post-card-preview");
    var full = card.querySelector(".post-card-full");
    var more = card.querySelector(".post-more");
    if (!full || !more) return;
    if (prev) prev.hidden = expand;
    full.hidden = !expand;
    more.textContent = expand ? "收起" : "展开全文";
    var sl = card.closest(".ppt-slide");
    if (sl) refitSlide(sl);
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
  function expandShapePosts() {
    var allRows = document.querySelectorAll(".ppt-posts a.post-row");
    var rows = [];
    for (var ri = 0; ri < allRows.length; ri++) {
      var sl0 = allRows[ri].closest(".ppt-slide");
      if (!sl0 || sl0.getClientRects().length) rows.push(allRows[ri]);
    }
    if (!rows.length) return;
    getPosts().then(function (s) {
      if (!s) return;
      var postsById = {};
      ["blog", "notes"].forEach(function (kind) {
        (((s.posts || {})[kind]) || []).forEach(function (p) { if (p && p.id) postsById[p.id] = p; });
      });
      var slides = [];
      for (var i = 0; i < rows.length; i++) {
        var row = rows[i];
        if (!document.contains(row)) continue;
        var m = (row.getAttribute("href") || "").match(/post=([^&]+)/);
        var p = m && postsById[decodeURIComponent(m[1])];
        if (!p) continue;
        var art = document.createElement("article");
        art.className = "post-card";
        art.id = "post-" + p.id;
        art.innerHTML = (p.pinned ? '<span class="post-pin">置顶</span>' : "") +
          (p.date ? '<p class="post-card-date">' + escH(p.date) + "</p>" : "") +
          '<h3 class="post-card-title">' + escH(p.title || "(无标题)") + "</h3>" + postCardBody(p);
        row.parentNode.replaceChild(art, row);
        var sl = art.closest(".ppt-slide");
        if (sl && slides.indexOf(sl) === -1) slides.push(sl);
      }
      /* 新发布的在上面：置顶最前，其余按发布时间倒序（与回退模式一致，稳定排序） */
      document.querySelectorAll(".ppt-posts").forEach(function (box) {
        var kids = [];
        for (var ci = 0; ci < box.children.length; ci++) kids.push(box.children[ci]);
        kids.sort(function (a, b) {
          var pa = postsById[(a.id || "").replace(/^post-/, "")];
          var pb = postsById[(b.id || "").replace(/^post-/, "")];
          return (((pb && pb.pinned) ? 1 : 0) - ((pa && pa.pinned) ? 1 : 0)) || (postTime(pb) - postTime(pa));
        });
        kids.forEach(function (c) { box.appendChild(c); });
      });
      slides.forEach(function (sl) { refitSlide(sl); });
      var q = new URLSearchParams(location.search);
      var targetId = q.get("post") || "";
      if (!targetId) { var hm = (location.hash || "").match(/^#post-(.+)$/); if (hm) targetId = decodeURIComponent(hm[1]); }
      if (targetId) {
        var card = document.getElementById("post-" + targetId);
        if (card) {
          card.classList.add("post-card-target");
          setPostCard(card, true);
          if (card.scrollIntoView) setTimeout(function () { card.scrollIntoView({ block: "start" }); }, 0);
        }
      }
    });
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
    t.textContent = (ht && ht.textContent.trim()) || "Takumi";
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
    addSlideSignalBars();
    addSectionExtras();
    expandShapePosts();
  }
  if (typeof window !== "undefined") window.__macosRefresh = refreshExtras;
  /* 站内 SPA 路由（2026-11-30）：首页/列表页/分享页之间切换不再整页重载——
     只换 <main> 骨架（窗口、代码画布、头像原地不动），内容由 site.js 的
     render() 就地重画，数据就是内存里已有的 __SITE__，零下载、零重启动；
     慢网上切页不再先顶旧页、再分段画。星标页也一样：只换窗口里的整块
     内容（活节点暂存复用、抽屉监听不丢），不用整页重载。形状模式、后台、
     外链一律不拦截，走整页加载；模板取不到就回退整页加载，绝不把用户晾住。 */
  /* 后台查新：条件请求查 /site.json 的 ETag，没变只回 304（零字节），
     真变了才下载全文、就地重画当前页——一直不刷新的人，切页、回前台、
     每 5 分钟都会自动跟上新内容，不用手动刷新。 */
  /* 星标页控制器：SPA 到达 /stars 时接管渲染（整页加载时页内行内脚本先画
     首屏，两套渲染 markup 逐字一致、互不干扰；行内脚本只在整页加载时跑，
     SPA 到达后由这里接管，抽屉监听挂在活节点上、随节点暂存复用） */
  var starsDATA = null, starsCurrent = "全部", starsShowCounts = true, starsScrollWired = false;
  function starsEsc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function starsSameJSON(a, b) { try { return JSON.stringify(a) === JSON.stringify(b); } catch (e) { return false; } }
  function starsApplySettings(s) {
    var st = (s && s.stars) || {}, th = (s && s.theme) || {};
    var root = document.documentElement;
    root.style.setProperty("--page-bg", st.background || th.background || "#fff");
    root.style.setProperty("--page-text", st.textColor || th.textColor || "#111827");
    root.style.setProperty("--page-muted", st.mutedColor || th.mutedColor || "#6b7280");
    root.style.setProperty("--page-card", st.cardBackground || st.background || th.background || "#fff");
    var title = st.title || "GitHub 星标";
    var t = document.getElementById("pageTitle");
    if (t) t.textContent = title;
    document.title = title + " · Takumi";
    var sub = document.getElementById("subTitle");
    if (sub) { if (st.subtitle) { sub.textContent = st.subtitle; sub.hidden = false; } else { sub.hidden = true; } }
    starsShowCounts = st.showCounts !== false;
  }
  function starsRenderCats() {
    if (!starsDATA) return;
    var el = document.getElementById("cats");
    if (!el) return;
    var cats = ["全部"].concat(starsDATA.repos.map(function (r) { return r.category; }).filter(function (c, i, a) { return a.indexOf(c) === i; }));
    el.innerHTML = cats.map(function (c) {
      var n = c === "全部" ? starsDATA.repos.length : starsDATA.repos.filter(function (r) { return r.category === c; }).length;
      return '<a href="#" data-cat="' + starsEsc(c) + '" class="' + (c === starsCurrent ? "active" : "") + '"><span>' + starsEsc(c) + "</span><span>" + n + "</span></a>";
    }).join("");
    el.querySelectorAll("a").forEach(function (a) {
      a.addEventListener("click", function (e) { e.preventDefault(); starsCurrent = a.dataset.cat; starsCloseDrawer(); starsRenderCats(); starsRender(); });
    });
  }
  function starsRender() {
    if (!starsDATA) return;
    var countEl = document.getElementById("count");
    if (countEl) {
      countEl.hidden = !starsShowCounts;
      if (starsShowCounts) countEl.textContent = "共 " + starsDATA.repos.length + " 个 · 更新于 " + new Date(starsDATA.last_synced_at).toLocaleString("zh-CN");
    }
    var list = document.getElementById("list");
    if (!list) return;
    var repos = starsDATA.repos.filter(function (r) { return starsCurrent === "全部" || r.category === starsCurrent; });
    list.innerHTML = repos.map(function (r) {
      var owner = r.full_name.split("/")[0];
      return '<a class="card" href="' + starsEsc(r.html_url) + '" target="_blank" rel="noopener"><img class="avatar" src="https://github.com/' + encodeURIComponent(owner) + '.png" alt="" loading="lazy" onerror="this.style.display=\'none\'"><div class="body"><h2>' + starsEsc(r.full_name) + "</h2><p>" + starsEsc(r.zh_summary) + "</p>" + (r.description ? '<p class="orig">' + starsEsc(r.description) + "</p>" : "") + '<div class="meta">' + starsEsc(r.category) + " · " + starsEsc(r.language || "—") + " · ★ " + Number(r.stars).toLocaleString() + "</div></div></a>";
    }).join("");
  }
  function starsCloseDrawer() {
    var d = document.getElementById("drawer");
    if (!d) return;
    d.classList.remove("open"); d.style.top = ""; d.style.height = "";
    var o = document.getElementById("overlay");
    if (o) o.hidden = true;
  }
  function starsSyncDrawer() {
    var d = document.getElementById("drawer");
    var bodyEl = document.querySelector(".macos-body");
    if (!d || !bodyEl || !d.classList.contains("open")) return;
    var br = bodyEl.getBoundingClientRect();
    var top = Math.max(0, -br.top);
    d.style.top = top + "px";
    d.style.height = Math.max(0, Math.min(window.innerHeight, br.height - top)) + "px";
  }
  function starsWire(nodes) {
    var header = null, overlay = null;
    nodes.forEach(function (n) {
      if (n.tagName === "HEADER") header = n;
      if (n.id === "overlay") overlay = n;
    });
    var btn = header && header.querySelector("#menuBtn");
    if (btn && !btn.__starsWired) {
      btn.__starsWired = true;
      btn.addEventListener("click", function () {
        var d = document.getElementById("drawer");
        if (d) d.classList.add("open");
        var o = document.getElementById("overlay");
        if (o) o.hidden = false;
        starsSyncDrawer();
      });
    }
    if (overlay && !overlay.__starsWired) {
      overlay.__starsWired = true;
      overlay.addEventListener("click", starsCloseDrawer);
    }
    if (!starsScrollWired) {
      starsScrollWired = true;
      window.addEventListener("scroll", starsSyncDrawer, { passive: true });
      window.addEventListener("resize", starsSyncDrawer);
    }
  }
  function starsShow(seed) {
    if (!starsDATA) starsDATA = seed || (typeof window !== "undefined" && window.__STARS__) || null;
    var snapSettings = (typeof window !== "undefined" && window.__SITE__) || null;
    if (snapSettings) starsApplySettings(snapSettings);
    starsRenderCats();
    starsRender();
    try {
      fetch("stars.json").then(function (r) { return r.ok ? r.json() : null; }).then(function (fresh) {
        if (fresh && !starsSameJSON(fresh, starsDATA)) { starsDATA = fresh; starsRenderCats(); starsRender(); }
      }).catch(function () {});
    } catch (e) {}
    try {
      fetch("/site.json", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (st) {
        if (st && (!snapSettings || !starsSameJSON(st, snapSettings))) starsApplySettings(st);
      }).catch(function () {});
    } catch (e) {}
  }
  if (typeof window !== "undefined") window.__starsShow = starsShow;

  var spaEtag = null;
  var spaChecking = false;
  function spaCheckFresh() {
    if (!spaSettings() || spaChecking) return;
    if (document.body.classList.contains("ppt-active")) return;
    spaChecking = true;
    var headers = {};
    if (spaEtag) headers["If-None-Match"] = spaEtag;
    fetch("/site.json", { cache: "no-store", headers: headers }).then(function (r) {
      var et = r.headers.get("ETag");
      if (et) spaEtag = et;
      if (r.status === 304 || !r.ok) return null;
      return r.json();
    }).then(function (data) {
      spaChecking = false;
      if (!data) return;
      var old = window.__SITE__ || {};
      if (JSON.stringify(data) === JSON.stringify(old)) return;
      /* 只更新内存快照，不重画正在看的页面；变化影响到当前页才出提示，
         由读者自己点，绝不在阅读中途把页面重画、把展开的文章合上 */
      var before = spaPageSlice(old);
      var after = spaPageSlice(data);
      window.__SITE__ = data;
      if (after && before && JSON.stringify(after) !== JSON.stringify(before)) spaShowPill();
    }).catch(function () { spaChecking = false; });
  }
  /* 当前页相关的那部分数据：只比较它，别的页面的变化不打扰正在看的人 */
  function spaPageSlice(data) {
    var p = location.pathname.replace(/\.html$/, "");
    var q = new URLSearchParams(location.search);
    if (p === "/") return { hero: data.hero, hub: data.hub, hubTitle: data.hubTitle, nav: data.nav, blocks: data.blocks, theme: data.theme, styles: data.styles };
    if (p === "/shares") return { hub: data.hub, hubTitle: data.hubTitle, nav: data.nav };
    if (p === "/section") {
      var k = q.get("page") || q.get("section") || "";
      var o = { nav: data.nav, page: (data.pages || {})[k] };
      if (q.get("page") === "blog" || q.get("page") === "notes") o.posts = ((data.posts || {})[q.get("page")]) || [];
      else o.section = (data.sections || {})[k];
      return o;
    }
    return null;
  }
  var spaPill = null;
  function spaShowPill() {
    if (spaPill) { spaPill.hidden = false; return; }
    var b = document.createElement("button");
    b.type = "button";
    b.className = "spa-fresh-pill";
    b.setAttribute("aria-live", "polite");
    b.style.cssText = "position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:60;padding:8px 14px;border-radius:999px;border:1px solid rgba(255,119,102,.55);background:rgba(20,20,20,.92);color:#fafafa;font:13px/1.4 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;cursor:pointer;box-shadow:0 6px 24px rgba(0,0,0,.5)";
    b.textContent = "有新内容，点击查看";
    b.addEventListener("click", function () {
      b.hidden = true;
      var y = window.scrollY;
      var s = spaSettings();
      if (s) window.__takumi.render(s);
      if (window.__macosRefresh) { try { window.__macosRefresh(); } catch (e) {} }
      window.scrollTo(0, y);
    });
    document.body.appendChild(b);
    spaPill = b;
  }
  function spaHidePill() { if (spaPill) spaPill.hidden = true; }
  var SPA_PAGES = { "/": true, "/section": true, "/shares": true, "/stars": true };
  var spaCache = {}; /* pathname -> Promise<{main, header, footer}> 三页模板 */
  var spaSeq = 0;
  var spaScroll = {}; /* url -> scrollY，后退时恢复 */
  var spaCurrentPath = location.pathname.replace(/\.html$/, ""); /* 当前装进 DOM 的是哪个模板 */
  var spaSiteHeader = null; /*  detached header.site（去星标页时暂存，回来原样装回） */
  var spaStarsFrag = null; /* 星标页活节点 [header, .sub, drawer, overlay, main]（去别页时暂存） */
  var spaStarsSeed = null; /* 模板里内联的 __STARS__ 快照（SPA 首达时当首屏数据） */
  var spaStarsLoading = null;
  var spaTakumiLoading = null;
  function spaSettings() {
    var tk = window.__takumi;
    if (!tk || typeof tk.render !== "function" || typeof tk.merge !== "function") return null;
    return tk.merge(tk.DEFAULTS, window.__SITE__ || {});
  }
  function spaCleanPath(href) {
    try {
      var u = new URL(href, location.href);
      if (u.origin !== location.origin) return null;
      var p = u.pathname.replace(/\.html$/, "");
      return { path: p, search: u.search, hash: u.hash, url: p + u.search + u.hash };
    } catch (e) { return null; }
  }
  /* 星标页整页加载时 site.js 从没进来过（没有 #ppt-mount，走不到回退渲染）：
     离开星标页去三页之前，先动态补一个 site.js，之后 __takumi 常驻 */
  function spaEnsureTakumi() {
    if (window.__takumi && window.__takumi.render) return Promise.resolve(true);
    if (spaTakumiLoading) return spaTakumiLoading;
    spaTakumiLoading = new Promise(function (resolve) {
      if (window.__takumi) { resolve(true); return; }
      var s = document.createElement("script");
      s.src = "/site.js";
      s.onload = function () { resolve(!!window.__takumi); };
      s.onerror = function () { resolve(false); };
      (document.head || document.documentElement).appendChild(s);
    });
    spaTakumiLoading.then(function (ok) { if (!ok) spaTakumiLoading = null; });
    return spaTakumiLoading;
  }
  function spaTemplateFor(path) {
    if (spaCache[path]) return spaCache[path];
    var pr = fetch(path, { credentials: "same-origin" }).then(function (r) {
      if (!r.ok) throw new Error("http " + r.status);
      return r.text();
    }).then(function (html) {
      var doc = new DOMParser().parseFromString(html, "text/html");
      var m = doc.querySelector("main");
      if (!m) throw new Error("no main");
      m.querySelectorAll("script").forEach(function (s) { s.remove(); });
      var h = doc.querySelector("header.site");
      if (h) h.querySelectorAll("script").forEach(function (s) { s.remove(); });
      var f = doc.querySelector("footer.site");
      if (f) f.querySelectorAll("script").forEach(function (s) { s.remove(); });
      return { main: m, header: h, footer: f };
    });
    spaCache[path] = pr;
    pr.catch(function () { delete spaCache[path]; });
    return pr;
  }
  /* 星标模板：取 body 直属的 5 个节点（header/.sub/抽屉/浮层/main），连同
     内联的 __STARS__ 快照一起带回来；节点只建一次，之后暂存复用，监听不丢 */
  function spaStarsFragment() {
    if (spaStarsFrag) return Promise.resolve(spaStarsFrag);
    if (spaStarsLoading) return spaStarsLoading;
    spaStarsLoading = fetch("/stars", { credentials: "same-origin" }).then(function (r) {
      if (!r.ok) throw new Error("http " + r.status);
      return r.text();
    }).then(function (html) {
      var doc = new DOMParser().parseFromString(html, "text/html");
      var nodes = [];
      doc.querySelectorAll("body > header, body > .sub, body > nav.drawer, body > .overlay, body > main").forEach(function (n) { nodes.push(n); });
      if (!nodes.length) throw new Error("no stars fragment");
      var sm = /<script id="stars-snapshot">window\.__STARS__=([\s\S]*?);<\/script>/.exec(html);
      if (sm) { try { spaStarsSeed = JSON.parse(sm[1]); } catch (e) {} }
      spaStarsFrag = nodes;
      starsWire(nodes);
      return nodes;
    });
    spaStarsLoading.catch(function () { spaStarsLoading = null; });
    return spaStarsLoading;
  }
  /* 离开星标页：把 5 个活节点按文档顺序摘下来暂存（监听挂在节点上，不丢） */
  function spaDetachStars() {
    var bodyEl = document.querySelector(".macos-body");
    if (!bodyEl) return;
    var nodes = [];
    Array.prototype.slice.call(bodyEl.childNodes).forEach(function (n) {
      if (n.nodeType !== 1) return;
      var isH = n.tagName === "HEADER" && !n.classList.contains("site");
      var isSub = !!n.classList && n.classList.contains("sub");
      var isDrawer = !!n.classList && n.classList.contains("drawer");
      var isOverlay = !!n.classList && n.classList.contains("overlay");
      var isMain = n.tagName === "MAIN";
      if (isH || isSub || isDrawer || isOverlay || isMain) nodes.push(n);
    });
    nodes.forEach(function (n) { n.remove(); });
    if (nodes.length) spaStarsFrag = nodes;
  }
  function spaGo(target, opts) {
    opts = opts || {};
    var seq = ++spaSeq;
    var isStars = target.path === "/stars";
    var doPush = function () {
      if (!opts.push) return;
      spaScroll[location.pathname + location.search + location.hash] = window.scrollY;
      try { history.pushState({ spa: true }, "", target.url); } catch (e) {}
    };
    var afterNav = function () {
      var ovs = document.querySelectorAll(".search-overlay");
      ovs.forEach(function (ov) { ov.hidden = true; });
      spaHidePill();
      var hasTarget = /(^|[?&])post=/.test(target.search) || /^#post-/.test(target.hash);
      if (!hasTarget) window.scrollTo(0, opts.y != null ? opts.y : 0);
      spaCheckFresh();
    };
    if (isStars) {
      if (target.path === spaCurrentPath) { doPush(); starsShow(spaStarsSeed); afterNav(); return; }
      spaStarsFragment().then(function (nodes) {
        if (seq !== spaSeq) return;
        var bodyEl = document.querySelector(".macos-body");
        if (!bodyEl) { location.href = target.url; return; }
        var hdr = bodyEl.querySelector("header.site");
        if (hdr) { spaSiteHeader = hdr; hdr.remove(); }
        var live = bodyEl.querySelector("main");
        if (live) live.remove();
        nodes.forEach(function (n) { bodyEl.appendChild(n); });
        var foot = document.querySelector("footer.site");
        if (foot) foot.hidden = true;
        document.body.classList.add("stars-page");
        spaCurrentPath = "/stars";
        doPush();
        starsShow(spaStarsSeed);
        afterNav();
      }, function () { if (seq === spaSeq) location.href = target.url; });
      return;
    }
    var applyThree = function (tpl) {
      if (seq !== spaSeq) return;
      var bodyEl = document.querySelector(".macos-body");
      if (spaCurrentPath === "/stars") {
        spaDetachStars();
        document.body.classList.remove("stars-page");
        var foot0 = document.querySelector("footer.site");
        if (foot0) foot0.hidden = false;
      }
      if (tpl && bodyEl) {
        var liveH = bodyEl.querySelector("header.site");
        if (!liveH) {
          if (spaSiteHeader) bodyEl.insertBefore(spaSiteHeader, bodyEl.firstChild);
          else if (tpl.header) { var hc = tpl.header.cloneNode(true); bodyEl.insertBefore(hc, bodyEl.firstChild); spaSiteHeader = hc; }
        }
        var live = bodyEl.querySelector("main");
        if (live) live.replaceWith(tpl.main.cloneNode(true));
        else bodyEl.appendChild(tpl.main.cloneNode(true));
        if (tpl.footer && !document.querySelector("footer.site")) {
          var win = document.querySelector(".macos-window");
          if (win) win.appendChild(tpl.footer.cloneNode(true));
        }
        spaCurrentPath = target.path;
      }
      spaEnsureTakumi().then(function () {
        if (seq !== spaSeq) return;
        var settings = spaSettings();
        if (!settings) { location.href = target.url; return; }
        doPush();
        window.__takumi.render(settings);
        if (window.__macosRefresh) { try { window.__macosRefresh(); } catch (e) {} }
        afterNav();
      });
    };
    if (target.path === spaCurrentPath) { applyThree(null); return; }
    spaTemplateFor(target.path).then(applyThree, function () { if (seq === spaSeq) location.href = target.url; });
  }
  var spaRouterOn = false;
  function setupSpaRouter() {
    if (spaRouterOn) return;
    if (!spaSettings() && !document.body.classList.contains("stars-page")) return;
    spaRouterOn = true;
    try { if ("scrollRestoration" in history) history.scrollRestoration = "manual"; } catch (e) {}
    document.addEventListener("visibilitychange", function () { if (!document.hidden) spaCheckFresh(); });
    setInterval(spaCheckFresh, 5 * 60 * 1000);
    document.addEventListener("click", function (e) {
      if (e.defaultPrevented) return;
      if (e.button !== undefined && e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
      if (!a) return;
      if (a.target === "_blank" || a.hasAttribute("download")) return;
      if (!spaSettings() && !document.body.classList.contains("stars-page")) return;
      if (document.body.classList.contains("ppt-active") || document.querySelector("#ppt-mount .ppt-slide")) return;
      var t = spaCleanPath(a.getAttribute("href"));
      if (!t || !SPA_PAGES[t.path]) return;
      /* 同页纯锚点（非 #post-）让浏览器默认处理 */
      var curKey = location.pathname.replace(/\.html$/, "") + location.search;
      if (t.path + t.search === curKey && t.hash && !/^#post-/.test(t.hash)) return;
      e.preventDefault();
      spaGo(t, { push: true });
    });
    window.addEventListener("popstate", function () {
      if (!spaSettings() && !document.body.classList.contains("stars-page")) return;
      if (document.body.classList.contains("ppt-active")) return;
      var t = spaCleanPath(location.href);
      if (!t || !SPA_PAGES[t.path]) return;
      var key = location.pathname + location.search + location.hash;
      spaGo(t, { push: false, y: spaScroll[key] || 0 });
    });
  }

  function init() {
    if (done) return;
    done = true;
    /* 前进/后退缓存（bfcache）恢复的是冻结的旧 DOM，不重新跑脚本：直接重载，拿到当前版本 */
    try { window.addEventListener("pageshow", function (e) { if (e.persisted) location.reload(); }); } catch (e) {}
    /* 壳版本自检：HTML 若是缓存里的旧版（壳版本与 shell-ver.json 对不上），重载一次自愈；每会话最多一次 */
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
    setupSpaRouter();
    addSlideSignalBars();
    addSectionExtras();
    expandShapePosts();
    setTimeout(addSlideSignalBars, 1500);
    setTimeout(addSectionExtras, 1500);
    setTimeout(expandShapePosts, 1500);
  }

  var resizeTimer = null;
  window.addEventListener("resize", function () {
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { addSlideSignalBars(); addSectionExtras(); expandShapePosts(); }, 200);
  });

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
