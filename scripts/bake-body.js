#!/usr/bin/env node
/* 正文壳快照（bake-body.js）：首屏直接画出成品页，不等 JS 下载。
   原理：用无头浏览器真实跑一遍各页，把渲染完的 body（含 macOS 窗口壳）
   烘进静态 HTML；section.html 一个文件对应 blog/notes/about 三种内容，
   壳只烘一份空壳，三种正文另存为 window.__SEC_SNAP__，由行内小脚本按
   ?page= 同步填入（解析时执行，不等 defer 脚本）。
   顺序：先跑 bake-snapshot.js（JSON 快照），再跑本脚本；推送前两者都要跑。
   幂等：重复跑只替换旧壳与旧 __SEC_SNAP__，不重复插入；烘出的壳里已去掉
   代码背景（macos.js 启动时重建，首帧即画满整块代码；有防重复守卫），
   头像 src 保留在壳里（首屏即成品，不等 JS 填入才出照片）。 */
const fs = require("fs");
const path = require("path");
const http = require("http");
const { stripImages } = require("./strip-images");
const { chromium } = require("/home/hatch/workspace/cases/personal-website/ppt-rebuild-tests/harness/node_modules/playwright");

const dir = path.join(__dirname, "..", "public");
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml" };

function serve() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const url = decodeURIComponent(req.url.split("?")[0]);
      /* 烘焙时的本地服务要和线上 Worker 一致：/site.json 发剥离版（否则重校验会
         用完整数据重渲染、把图片字节又烘进壳里），/img/ 现场解 data URI 出图 */
      if (url === "/site.json") {
        fs.readFile(path.join(dir, "site.json"), "utf8", (err, txt) => {
          if (err) { res.writeHead(404); res.end(); return; }
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify(stripImages(JSON.parse(txt))));
        });
        return;
      }
      const imgM = /^\/img\/([A-Za-z0-9_-]+)\/([A-Za-z0-9_-]+)$/.exec(url);
      if (imgM) {
        fs.readFile(path.join(dir, "site.json"), "utf8", (err, txt) => {
          let found = null;
          if (!err) {
            try {
              const s = JSON.parse(txt);
              for (const kind of ["blog", "notes"]) {
                for (const p of (s.posts && s.posts[kind]) || []) {
                  if (p && p.id === imgM[1] && p.images && p.images[imgM[2]]) { found = p.images[imgM[2]]; break; }
                }
                if (found) break;
              }
            } catch (e) { /* fall through to 404 */ }
          }
          const dm = /^data:image\/(\w+);base64,(.+)$/.exec(String(found || ""));
          if (!dm) { res.writeHead(404); res.end(); return; }
          res.writeHead(200, { "Content-Type": "image/" + dm[1] });
          res.end(Buffer.from(dm[2], "base64"));
        });
        return;
      }
      if (url === "/takumi.gif") {
        fs.readFile(path.join(dir, "takumi-ae86-blink.b64"), "utf8", (err, txt) => {
          if (err) { res.writeHead(404); res.end(); return; }
          res.writeHead(200, { "Content-Type": "image/gif" });
          res.end(Buffer.from(txt.replace(/\s/g, ""), "base64"));
        });
        return;
      }
      let fp = path.join(dir, url === "/" ? "index.html" : url);
      fs.readFile(fp, (err, data) => {
        if (err) { res.writeHead(404); res.end(); return; }
        res.writeHead(200, { "Content-Type": MIME[path.extname(fp)] || "application/octet-stream" });
        res.end(data);
      });
    });
    srv.listen(0, "127.0.0.1", () => resolve({ srv, port: srv.address().port }));
  });
}

function escJson(obj) {
  return JSON.stringify(obj).replace(/</g, "\\u003c");
}

/* 壳里去掉易变的东西：代码背景（JS 重建，首帧即满）、
   上轮烘的 section 填充脚本（本轮重新追加，避免越烘越多）。
   头像 src 保留：首屏直接出照片，不等 JS 填入。 */
const CLEAN_FN = `(() => {
  var bg = document.getElementById("code-bg"); if (bg) bg.innerHTML = "";
  /* .code-scrim 留在壳里：首屏就有深色底，JS 随后只往空壳里填 canvas，不整块闪 */
  var ap = document.getElementById("sec-snap-apply"); if (ap) ap.remove();
  /* 搜索浮层是运行时生成的，绝不能烘进壳里：否则每次烘焙都会多攒一个（已攒到 20 个） */
  document.querySelectorAll(".search-overlay").forEach(function (el) { el.remove(); });
  document.querySelectorAll(".post-card-target").forEach(function (el) { el.classList.remove("post-card-target"); });
  /* 回退渲染启动时会摘掉 #ppt-mount；壳里必须把它留回去，否则下次 boot 找不到挂载点、整页不渲染 */
  if (!document.getElementById("ppt-mount")) { var mt = document.createElement("div"); mt.id = "ppt-mount"; mt.hidden = true; document.body.insertBefore(mt, document.body.firstChild); }
  return document.body.innerHTML;
})()`;

const SHELL_CLEAN_FN = `(() => {
  var t = document.getElementById("secTitle"); if (t) t.innerHTML = "";
  var x = document.getElementById("secText"); if (x) x.textContent = "";
  var l = document.getElementById("postList"); if (l) { l.innerHTML = ""; l.hidden = true; }
  var m = document.getElementById("postMeta"); if (m) m.hidden = true;
  var bg = document.getElementById("code-bg"); if (bg) bg.innerHTML = "";
  /* .code-scrim 留在壳里：首屏就有深色底，JS 随后只往空壳里填 canvas，不整块闪 */
  var ap = document.getElementById("sec-snap-apply"); if (ap) ap.remove();
  /* 搜索浮层是运行时生成的，绝不能烘进壳里：否则每次烘焙都会多攒一个（已攒到 20 个） */
  document.querySelectorAll(".search-overlay").forEach(function (el) { el.remove(); });
  /* 回退渲染启动时会摘掉 #ppt-mount；壳里必须把它留回去，否则下次 boot 找不到挂载点、整页不渲染 */
  if (!document.getElementById("ppt-mount")) { var mt = document.createElement("div"); mt.id = "ppt-mount"; mt.hidden = true; document.body.insertBefore(mt, document.body.firstChild); }
  return document.body.innerHTML;
})()`;

function replaceBody(file, bodyHtml) {
  const p = path.join(dir, file);
  const html = fs.readFileSync(p, "utf8");
  const m = html.match(/<body[^>]*>/);
  if (!m) throw new Error(file + ": no <body>");
  const start = m.index + m[0].length;
  const end = html.lastIndexOf("</body>");
  const out = html.slice(0, start) + "\n" + bodyHtml + "\n" + html.slice(end);
  fs.writeFileSync(p, out);
  console.log(file, "body snapshot baked", Buffer.byteLength(bodyHtml), "bytes");
}

function injectSecSnap(file, snap) {
  const p = path.join(dir, file);
  let html = fs.readFileSync(p, "utf8");
  const tag = '<script id="sec-snapshot">window.__SEC_SNAP__=' + escJson(snap) + ";</script>";
  const re = /<script id="sec-snapshot">[\s\S]*?<\/script>/;
  if (re.test(html)) html = html.replace(re, () => tag);
  else html = html.replace("</head>", tag + "\n</head>");
  const apply = '<script id="sec-snap-apply">\n/* 正文先刷：按 ?page= 把烘焙好的标题/正文/列表同步填进壳里，不等脚本下载；boot 随后会原样重渲染。 */\n(function(){try{var q=new URLSearchParams(location.search);var k=q.get("page")||"";var s=window.__SEC_SNAP__&&window.__SEC_SNAP__[k];if(!s)return;var t=document.getElementById("secTitle");if(t)t.innerHTML=s.title;var x=document.getElementById("secText");if(x)x.textContent=s.text;var l=document.getElementById("postList");if(l){l.innerHTML=s.list;l.hidden=!!s.listHidden;}var m=document.getElementById("postMeta");if(m)m.hidden=!!s.metaHidden;if(s.tabTitle)document.title=s.tabTitle;var want="/section?page="+k;document.querySelectorAll("nav.main a[data-nav-index]").forEach(function(a){var h=(a.getAttribute("href")||"").replace(/\\.html(\\?|$)/,"$1");if(h===want)a.classList.add("current");else a.classList.remove("current");});}catch(e){}})();\n</script>';
  html = html.replace(/<script id="sec-snap-apply">[\s\S]*?<\/script>\n?/, "");
  html = html.replace("</body>", apply + "\n</body>");
  fs.writeFileSync(p, html);
  console.log(file, "sec snapshot baked", Object.keys(snap).join(","));
}

(async () => {
  const { srv, port } = await serve();
  const base = "http://127.0.0.1:" + port;
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1180, height: 820 }, colorScheme: "dark" });
  try {
    // 首页与分享页：整页 body 快照（单视图）。
    for (const [route, file, ready] of [
      ["/", "index.html", ".macos-window"],
      ["/shares.html", "shares.html", "#hubList > *"],
    ]) {
      const p = await ctx.newPage();
      await p.goto(base + route, { waitUntil: "domcontentloaded" });
      await p.waitForSelector(ready, { timeout: 15000 });
      await p.waitForTimeout(400);
      const bodyHtml = await p.evaluate(CLEAN_FN);
      await p.close();
      replaceBody(file, bodyHtml);
    }
    // section.html：先抓三种正文，再抓空壳。
    const snap = {};
    for (const k of ["blog", "notes", "about"]) {
      const p = await ctx.newPage();
      await p.goto(base + "/section.html?page=" + k, { waitUntil: "domcontentloaded" });
      await p.waitForSelector(".macos-window", { timeout: 15000 });
      await p.waitForTimeout(400);
      snap[k] = await p.evaluate(() => {
        const t = document.getElementById("secTitle");
        const x = document.getElementById("secText");
        const l = document.getElementById("postList");
        const m = document.getElementById("postMeta");
        return {
          title: t ? t.innerHTML : "",
          text: x ? x.textContent : "",
          list: l ? l.innerHTML : "",
          listHidden: l ? !!l.hidden : true,
          metaHidden: m ? !!m.hidden : true,
          tabTitle: document.title,
        };
      });
      await p.close();
    }
    {
      const p = await ctx.newPage();
      await p.goto(base + "/section.html?page=notes", { waitUntil: "domcontentloaded" });
      await p.waitForSelector(".macos-window", { timeout: 15000 });
      await p.waitForTimeout(400);
      const shell = await p.evaluate(SHELL_CLEAN_FN);
      await p.close();
      replaceBody("section.html", shell);
    }
    injectSecSnap("section.html", snap);
    /* 壳版本戳：macos.js 用它和 shell-ver.json 比对，HTML 是缓存旧版时重载自愈 */
    const ver = "bake-" + Date.now();
    fs.writeFileSync(path.join(dir, "shell-ver.json"), JSON.stringify({ v: ver }) + "\n");
    for (const f of ["index.html", "section.html", "shares.html"]) {
      const p = path.join(dir, f);
      let html = fs.readFileSync(p, "utf8");
      html = html.replace(/<script id="shell-ver">[\s\S]*?<\/script>\n?/, "");
      const marker = '<script id="shell-ver">window.__SHELL_VER__ = ' + JSON.stringify(ver) + ";</script>\n";
      html = html.replace("</head>", marker + "</head>");
      fs.writeFileSync(p, html);
    }
    console.log("shell-ver stamped", ver);
  } finally {
    await b.close();
    srv.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
