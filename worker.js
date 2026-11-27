/* xxxtakumi.com Worker: serves static files from ./public and the
   password-protected admin API. Secrets (set by the owner in the
   Cloudflare dashboard, never in this repo):
   - ADMIN_PASSWORD: the admin page password
   - GITHUB_TOKEN: fine-grained token, this repo only, Contents read+write
*/
const OWNER = "Thae8677";
const REPO = "xxxtakumi.com";
const BRANCH = "main";
const SETTINGS_PATH = "public/site.json";

function b64encode(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

async function sha256Hex(str) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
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
    if (url.pathname === "/api/admin/ping") {
      return jsonResponse({ ok: true, hasPassword: Boolean(env.ADMIN_PASSWORD), hasToken: Boolean(env.GITHUB_TOKEN) });
    }
    if (url.pathname.startsWith("/api/")) {
      return jsonResponse({ ok: false, error: "没有这个接口" }, 404);
    }
    const res = await env.ASSETS.fetch(request);
    // Settings must never be cached, so admin edits show up immediately.
    if (url.pathname === "/site.json") {
      const fresh = new Response(res.body, res);
      fresh.headers.set("cache-control", "no-store");
      return fresh;
    }
    return res;
  },
};
