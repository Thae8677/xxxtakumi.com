/* xxxtakumi.com Worker: serves static files from ./public and the
   password-protected admin API. Secrets (set by the owner in the
   Cloudflare dashboard, never in this repo):
   - ADMIN_PASSWORD: the admin page password
   - GITHUB_TOKEN: fine-grained token, this repo only, Contents read+write
   KV binding ANALYTICS_KV holds one key, "analytics": a daily snapshot of
   Cloudflare zone traffic, written by an external scheduled job through
   the Cloudflare API, never by this Worker.
*/
const OWNER = "Thae8677";
const REPO = "xxxtakumi.com";
const BRANCH = "main";
const SETTINGS_PATH = "public/site.json";
const STARS_PATH = "public/stars.json";
const STARRED_USER = "Thae8677";

/* Same classification as scripts/refresh_stars.py: order matters,
   skills are checked before general agent keywords. */
const STAR_KEYWORDS = [
  ["AI Agent 技能", ["skill", "skills", "agent skill"]],
  ["AI Agent 平台与应用", ["agent", "llm", "deepseek", "grok", "claude", "chatgpt", "mika", "operit"]],
  ["图像与视频处理", ["video", "image", "face", "deepfake", "drama", "pose"]],
  ["金融数据服务", ["stock", "a股", "financial", "quant", "trading"]],
  ["信息聚合与推送", ["news", "telegram", "search", "radar", "aggregator"]],
  ["账号搜索工具", ["sherlock", "username", "osint"]],
  ["应用与网络工具", ["android", "proxy", "v2ray", "vpn", "desktop", "app", "tool"]],
];

function classifyRepo(repo) {
  const text = [repo.description || "", repo.language || "", ...(repo.topics || [])].join(" ").toLowerCase();
  for (const [category, words] of STAR_KEYWORDS) {
    if (words.some((w) => text.includes(w))) return category;
  }
  const topics = repo.topics || [];
  return topics[0] || "其他";
}

function b64encode(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function b64decode(b64) {
  const bin = atob(b64.replace(/\s/g, ""));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

/* Refresh public/stars.json from the public starred API, keeping the
   existing Chinese summary and category for repos already known. */
async function refreshStars(env) {
  if (!env.GITHUB_TOKEN) throw new Error("服务器还没设置 GitHub 令牌");
  const headers = {
    Authorization: `Bearer ${env.GITHUB_TOKEN}`,
    Accept: "application/vnd.github+json",
    "User-Agent": "xxxtakumi-admin",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  const api = `https://api.github.com/repos/${OWNER}/${REPO}/contents/${STARS_PATH}`;
  const current = await fetch(api + `?ref=${BRANCH}`, { headers });
  if (!current.ok) throw new Error("读星标数据失败 " + current.status);
  const currentJson = await current.json();
  const seed = JSON.parse(b64decode(currentJson.content));
  const known = new Map((seed.repos || []).map((r) => [r.full_name, r]));

  const starred = [];
  for (let page = 1; page <= 10; page++) {
    const res = await fetch(`https://api.github.com/users/${STARRED_USER}/starred?per_page=100&page=${page}`, { headers });
    if (!res.ok) throw new Error("读 GitHub 星标失败 " + res.status);
    const batch = await res.json();
    if (!batch.length) break;
    starred.push(...batch);
    if (batch.length < 100) break;
  }

  const out = [];
  let added = 0;
  for (const repo of starred) {
    const old = known.get(repo.full_name);
    if (old) {
      out.push({ ...old, stars: repo.stargazers_count ?? old.stars, language: repo.language, description: repo.description });
    } else {
      added++;
      out.push({
        category: classifyRepo(repo),
        description: repo.description,
        full_name: repo.full_name,
        html_url: repo.html_url,
        language: repo.language,
        stars: repo.stargazers_count || 0,
        zh_summary: repo.description || "（暂无中文介绍，新星标待人工确认分类）",
      });
    }
  }
  const removed = (seed.repos || []).length - (out.length - added);
  if (JSON.stringify(out) === JSON.stringify(seed.repos || [])) {
    return { ok: true, unchanged: true, total: out.length, added: 0, removed: 0 };
  }
  const data = { last_synced_at: new Date().toISOString(), repos: out, total_count: out.length };
  const put = await fetch(api, {
    method: "PUT",
    headers: { ...headers, "content-type": "application/json" },
    body: JSON.stringify({
      message: "Refresh stars via scheduled worker",
      content: b64encode(JSON.stringify(data, null, 2) + "\n"),
      sha: currentJson.sha,
      branch: BRANCH,
    }),
  });
  if (!put.ok) {
    const errText = await put.text();
    throw new Error("写回仓库失败 " + put.status + " " + errText.slice(0, 120));
  }
  return { ok: true, total: out.length, added, removed };
}

/* Traffic snapshot: query Cloudflare GraphQL Analytics with the read-only
   CF_ANALYTICS_TOKEN secret (set by the owner in the dashboard) and store
   one JSON snapshot in KV. Same queries as the external sync script; the
   Worker cron runs this every 5 hours, and the admin page can trigger it
   manually through /api/admin/refresh-analytics. */
const ANALYTICS_ZONE = "8c53bdbe057f055c2549ad8a2cfd2e1b";

async function gqlAnalytics(token, query, variables) {
  const r = await fetch("https://api.cloudflare.com/client/v4/graphql", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || (j.errors && j.errors.length)) {
    throw new Error("GraphQL " + r.status + " " + JSON.stringify(j.errors || j).slice(0, 200));
  }
  return j.data.viewer.zones[0].g;
}

async function refreshAnalytics(env) {
  const token = env.CF_ANALYTICS_TOKEN;
  if (!token) throw new Error("还没设置 CF_ANALYTICS_TOKEN（在 Cloudflare 控制台给 Worker 加 Secret）");
  const today = new Date();
  const iso = (d) => d.toISOString().slice(0, 10);
  const from190 = new Date(today.getTime() - 189 * 86400000);
  const from30 = new Date(today.getTime() - 29 * 86400000);
  const daily = await gqlAnalytics(
    token,
    `query($zone: String!, $from: String!, $to: String!) { viewer { zones(filter: {zoneTag: $zone}) { g: httpRequests1dGroups(limit: 200, orderBy: [date_ASC], filter: {date_geq: $from, date_leq: $to}) { dimensions { date } sum { requests bytes cachedRequests cachedBytes pageViews threats } } } } }`,
    { zone: ANALYTICS_ZONE, from: iso(from190), to: iso(today) }
  );
  const byPath = await gqlAnalytics(
    token,
    `query($zone: String!, $from: String!, $to: String!) { viewer { zones(filter: {zoneTag: $zone}) { g: httpRequestsAdaptiveGroups(limit: 500, orderBy: [count_DESC], filter: {date_geq: $from, date_leq: $to}) { dimensions { date clientRequestPath } count } } } }`,
    { zone: ANALYTICS_ZONE, from: iso(from30), to: iso(today) }
  );
  const byCountry = await gqlAnalytics(
    token,
    `query($zone: String!, $from: String!, $to: String!) { viewer { zones(filter: {zoneTag: $zone}) { g: httpRequestsAdaptiveGroups(limit: 200, orderBy: [count_DESC], filter: {date_geq: $from, date_leq: $to}) { dimensions { date clientCountryName } count } } } }`,
    { zone: ANALYTICS_ZONE, from: iso(from30), to: iso(today) }
  );
  const days = (daily || []).map((d) => ({
    date: d.dimensions.date,
    requests: d.sum.requests || 0,
    pageViews: d.sum.pageViews || 0,
    bytes: d.sum.bytes || 0,
    cachedRequests: d.sum.cachedRequests || 0,
    threats: d.sum.threats || 0,
  }));
  const isPage = (p) => !p.startsWith("/cdn-cgi") && !/\.(js|css|json|png|jpg|jpeg|gif|svg|ico|woff2?|map|txt|xml)$/i.test(p);
  const pathAgg = {};
  (byPath || []).forEach((r) => {
    const p = r.dimensions.clientRequestPath || "/";
    if (!isPage(p)) return;
    pathAgg[p] = (pathAgg[p] || 0) + (r.count || 0);
  });
  const paths = Object.keys(pathAgg).map((p) => ({ path: p, requests: pathAgg[p] })).sort((a, b) => b.requests - a.requests).slice(0, 12);
  const countryAgg = {};
  (byCountry || []).forEach((r) => {
    const c = r.dimensions.clientCountryName || "??";
    countryAgg[c] = (countryAgg[c] || 0) + (r.count || 0);
  });
  const countries = Object.keys(countryAgg).map((c) => ({ country: c, requests: countryAgg[c] })).sort((a, b) => b.requests - a.requests).slice(0, 10);
  const snapshot = JSON.stringify({ generatedAt: new Date().toISOString(), days, paths, countries });
  await env.ANALYTICS_KV.put("analytics", snapshot);
  return { ok: true, days: days.length, paths: paths.length, countries: countries.length };
}

async function sha256Hex(str) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/* 图片剥离：与 scripts/strip-images.js 同逻辑（Worker 用 sha256Hex），
   正文图片本体不进 /site.json 响应，只留内容哈希；改动时两边同步。 */
async function stripImages(settings) {
  const posts = (settings && settings.posts) || {};
  for (const kind of ["blog", "notes"]) {
    for (const p of posts[kind] || []) {
      if (!p || !p.images) continue;
      const h = {};
      for (const k of Object.keys(p.images)) h[k] = (await sha256Hex(String(p.images[k]))).slice(0, 12);
      p.imgHash = h;
      delete p.images;
    }
  }
  return settings;
}

async function passwordOk(request, env) {
  const secret = env.ADMIN_PASSWORD;
  if (!secret) return false;
  let given = request.headers.get("x-admin-password") || "";
  if (request.method === "POST") {
    try {
      const body = await request.clone().json();
      if (typeof body.password === "string") given = body.password;
    } catch { /* body may be empty or not JSON; fall back to header */ }
  }
  if (!given) return false;
  return (await sha256Hex(given)) === (await sha256Hex(secret));
}

function jsonResponse(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

async function handleSave(request, env) {
  if (!(await passwordOk(request, env))) return jsonResponse({ ok: false, error: "密码不对" }, 401);
  let body;
  try { body = await request.json(); } catch { return jsonResponse({ ok: false, error: "请求不是 JSON" }, 400); }
  const settings = body.settings;
  if (!settings || typeof settings !== "object" || settings.version !== 1) {
    return jsonResponse({ ok: false, error: "设置格式不对" }, 400);
  }
  const text = JSON.stringify(settings, null, 2) + "\n";
  if (text.length > 1500000) return jsonResponse({ ok: false, error: "设置太大，图片请换张小一点的" }, 400);
  if (/<script/i.test(text)) return jsonResponse({ ok: false, error: "内容里不能有 script" }, 400);
  if (!env.GITHUB_TOKEN) return jsonResponse({ ok: false, error: "服务器还没设置 GitHub 令牌" }, 500);

  const api = `https://api.github.com/repos/${OWNER}/${REPO}/contents/${SETTINGS_PATH}`;
  const headers = {
    Authorization: `Bearer ${env.GITHUB_TOKEN}`,
    Accept: "application/vnd.github+json",
    "User-Agent": "xxxtakumi-admin",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  const current = await fetch(api + `?ref=${BRANCH}`, { headers });
  if (!current.ok) return jsonResponse({ ok: false, error: "读仓库失败 " + current.status }, 502);
  const currentJson = await current.json();
  const put = await fetch(api, {
    method: "PUT",
    headers: { ...headers, "content-type": "application/json" },
    body: JSON.stringify({
      message: "Update site settings via admin",
      content: b64encode(text),
      sha: currentJson.sha,
      branch: BRANCH,
    }),
  });
  if (!put.ok) {
    const errText = await put.text();
    return jsonResponse({ ok: false, error: "写回仓库失败 " + put.status + " " + errText.slice(0, 120) }, 502);
  }
  const saved = await put.json();
  return jsonResponse({ ok: true, commit: saved.commit && saved.commit.sha });
}

async function handleVisualSave(request, env) {
  if (!(await passwordOk(request, env))) return jsonResponse({ ok: false, error: "密码不对" }, 401);
  let body;
  try { body = await request.json(); } catch { return jsonResponse({ ok: false, error: "请求不是 JSON" }, 400); }
  const files = body.files;
  const ALLOWED = ["public/index.html", "public/grapes/home.json"];
  if (!Array.isArray(files) || !files.length || files.length > 3) {
    return jsonResponse({ ok: false, error: "文件列表不对" }, 400);
  }
  let total = 0;
  for (const f of files) {
    if (!f || typeof f.path !== "string" || typeof f.content !== "string" || !ALLOWED.includes(f.path)) {
      return jsonResponse({ ok: false, error: "不允许写这个文件" }, 400);
    }
    total += f.content.length;
    // Only the whitelisted /search.js include may appear; no inline or other scripts.
    if (f.path.endsWith(".html") && /<script(?!\s+src="\/search\.js")/i.test(f.content)) {
      return jsonResponse({ ok: false, error: "内容里不能有 script" }, 400);
    }
  }
  if (total > 3000000) return jsonResponse({ ok: false, error: "内容太大，图片请换张小一点的" }, 400);
  if (!env.GITHUB_TOKEN) return jsonResponse({ ok: false, error: "服务器还没设置 GitHub 令牌" }, 500);

  const headers = {
    Authorization: `Bearer ${env.GITHUB_TOKEN}`,
    Accept: "application/vnd.github+json",
    "User-Agent": "xxxtakumi-admin",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  let lastCommit = null;
  for (const f of files) {
    const api = `https://api.github.com/repos/${OWNER}/${REPO}/contents/${f.path}`;
    const current = await fetch(api + `?ref=${BRANCH}`, { headers });
    let sha;
    if (current.ok) {
      sha = (await current.json()).sha;
    } else if (current.status !== 404) {
      return jsonResponse({ ok: false, error: "读仓库失败 " + current.status }, 502);
    }
    const putBody = {
      message: "Update via visual editor",
      content: b64encode(f.content),
      branch: BRANCH,
    };
    if (sha) putBody.sha = sha;
    const put = await fetch(api, {
      method: "PUT",
      headers: { ...headers, "content-type": "application/json" },
      body: JSON.stringify(putBody),
    });
    if (!put.ok) {
      const errText = await put.text();
      return jsonResponse({ ok: false, error: "写回仓库失败 " + put.status + " " + errText.slice(0, 120) }, 502);
    }
    const saved = await put.json();
    lastCommit = saved.commit && saved.commit.sha;
  }
  return jsonResponse({ ok: true, commit: lastCommit });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/admin/login" && request.method === "POST") {
      return (await passwordOk(request, env))
        ? jsonResponse({ ok: true })
        : jsonResponse({ ok: false, error: "密码不对" }, 401);
    }
    if (url.pathname === "/api/admin/save" && request.method === "POST") {
      return handleSave(request, env);
    }
    if (url.pathname === "/api/admin/save-visual" && request.method === "POST") {
      return handleVisualSave(request, env);
    }
    if (url.pathname === "/api/admin/ping") {
      return jsonResponse({ ok: true, hasPassword: Boolean(env.ADMIN_PASSWORD), hasToken: Boolean(env.GITHUB_TOKEN) });
    }
    if (url.pathname === "/api/admin/refresh-stars" && request.method === "POST") {
      if (!(await passwordOk(request, env))) return jsonResponse({ ok: false, error: "密码不对" }, 401);
      try {
        return jsonResponse(await refreshStars(env));
      } catch (e) {
        return jsonResponse({ ok: false, error: String((e && e.message) || e) }, 502);
      }
    }
    if (url.pathname === "/api/admin/refresh-analytics" && request.method === "POST") {
      if (!(await passwordOk(request, env))) return jsonResponse({ ok: false, error: "密码不对" }, 401);
      try {
        return jsonResponse(await refreshAnalytics(env));
      } catch (e) {
        return jsonResponse({ ok: false, error: String((e && e.message) || e) }, 502);
      }
    }
    if (url.pathname === "/api/admin/analytics" && request.method === "GET") {
      if (!(await passwordOk(request, env))) return jsonResponse({ ok: false, error: "密码不对" }, 401);
      try {
        const snap = await env.ANALYTICS_KV.get("analytics", "json");
        if (!snap) return jsonResponse({ ok: false, error: "流量数据还在准备中，每天自动更新一次" }, 404);
        return jsonResponse({ ok: true, snapshot: snap });
      } catch (e) {
        return jsonResponse({ ok: false, error: String((e && e.message) || e) }, 502);
      }
    }
    if (url.pathname.startsWith("/api/")) {
      return jsonResponse({ ok: false, error: "没有这个接口" }, 404);
    }
    /* 浏览器标签图标：头像存在 site.json 的 data URI 里，仓库传不了二进制文件，
       由 Worker 现场解出来当 JPEG 返回，换头像后图标跟着换 */
    if (url.pathname === "/favicon.jpg" && request.method === "GET") {
      try {
        const sj = await env.ASSETS.fetch(new Request(new URL("/site.json", url), request));
        if (!sj.ok) return new Response("not found", { status: 404 });
        const settings = await sj.json();
        const av = settings && settings.hero && settings.hero.avatar;
        const m = /^data:image\/(\w+);base64,(.+)$/.exec(String(av || ""));
        if (!m) return new Response("not found", { status: 404 });
        const bin = atob(m[2].replace(/\s/g, ""));
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return new Response(bytes, { headers: { "Content-Type": "image/" + m[1], "Cache-Control": "public, max-age=86400" } });
      } catch (e) {
        return new Response("not found", { status: 404 });
      }
    }
    /* 文章图片：按 /img/<postId>/<key>?v=<hash> 单独取图。图片本体只存在仓库
       site.json 的 data URI 里，Worker 现场解出来返回；v 是内容哈希，换图换
       地址，浏览器可长缓存。取不到只影响这张图，不影响文字。 */
    if (url.pathname.startsWith("/img/") && request.method === "GET") {
      try {
        const m = /^\/img\/([A-Za-z0-9_-]+)\/([A-Za-z0-9_-]+)$/.exec(url.pathname);
        if (!m) return new Response("not found", { status: 404 });
        const sj = await env.ASSETS.fetch(new Request(new URL("/site.json", url)));
        if (!sj.ok) return new Response("not found", { status: 404 });
        const settings = await sj.json();
        let found = null;
        for (const kind of ["blog", "notes"]) {
          for (const p of (settings.posts && settings.posts[kind]) || []) {
            if (p && p.id === m[1] && p.images && p.images[m[2]]) { found = p.images[m[2]]; break; }
          }
          if (found) break;
        }
        const dm = /^data:image\/(\w+);base64,(.+)$/.exec(String(found || ""));
        if (!dm) return new Response("not found", { status: 404 });
        const bin = atob(dm[2].replace(/\s/g, ""));
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return new Response(bytes, { headers: { "Content-Type": "image/" + dm[1], "Cache-Control": "public, max-age=31536000, immutable" } });
      } catch (e) {
        return new Response("not found", { status: 404 });
      }
    }
    /* 首页拓海/AE86 动图：GIF 二进制仓库传不了，以 base64 文本文件存在
       public/takumi-ae86-blink.b64，Worker 现场解出来当 GIF 返回 */
    if (url.pathname === "/takumi.gif" && request.method === "GET") {
      try {
        const f = await env.ASSETS.fetch(new Request(new URL("/takumi-ae86-blink.b64", url)));
        if (!f.ok) return new Response("not found", { status: 404 });
        const bin = atob((await f.text()).replace(/\s/g, ""));
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return new Response(bytes, { headers: { "Content-Type": "image/gif", "Cache-Control": "public, max-age=31536000, immutable" } });
      } catch (e) {
        return new Response("not found", { status: 404 });
      }
    }
    /* /site.json 默认发剥离版（图片只留哈希、按 /img/ 单独取）：页面与后台校验
       只下几十 KB；?full=1 发完整版，后台编辑保存时用，图片库不丢。
       剥离后的正文算自己的 ETag，条件请求没变回 304（零字节）。 */
    if (url.pathname === "/site.json" && request.method === "GET" && url.searchParams.get("full") !== "1") {
      const raw = await env.ASSETS.fetch(new Request(new URL("/site.json", url)));
      if (!raw.ok) return raw;
      const body = JSON.stringify(await stripImages(await raw.json()));
      const etag = '"' + (await sha256Hex(body)) + '"';
      if (request.headers.get("If-None-Match") === etag) {
        return new Response(null, { status: 304, headers: { ETag: etag, "cache-control": "no-store" } });
      }
      return new Response(body, { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ETag: etag } });
    }
    const res = await env.ASSETS.fetch(request);
    // Settings and the visual-editor project must never be cached.
    if (url.pathname === "/site.json" || url.pathname === "/grapes/home.json") {
      const fresh = new Response(res.body, res);
      fresh.headers.set("cache-control", "no-store");
      return fresh;
    }
    return res;
  },

  async scheduled(event, env, ctx) {
    ctx.waitUntil(
      Promise.all([
        refreshStars(env).then(
          (r) => console.log("stars refresh", JSON.stringify(r)),
          (e) => console.log("stars refresh failed", String((e && e.message) || e))
        ),
        refreshAnalytics(env).then(
          (r) => console.log("analytics refresh", JSON.stringify(r)),
          (e) => console.log("analytics refresh failed", String((e && e.message) || e))
        ),
      ])
    );
  },
};
