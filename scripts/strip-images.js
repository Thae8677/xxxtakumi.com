/* 图片剥离（bake 脚本共用）：正文图片本体（data URI）不进页面快照与
   /site.json 响应，只留 12 位内容哈希；浏览器按 /img/<id>/<key>?v=<hash>
   单独取图、可缓存。Worker 里有一份同逻辑的异步版（sha256Hex），改动时两边同步。
   后台保存仍写完整 data URI（full=1 取回），头像不动。 */
const crypto = require("crypto");
function stripImages(settings) {
  const posts = (settings && settings.posts) || {};
  for (const kind of ["blog", "notes"]) {
    for (const p of posts[kind] || []) {
      if (!p || !p.images) continue;
      const h = {};
      for (const k of Object.keys(p.images)) {
        h[k] = crypto.createHash("sha256").update(String(p.images[k])).digest("hex").slice(0, 12);
      }
      p.imgHash = h;
      delete p.images;
    }
  }
  const secs = (settings && settings.sections) || {};
  for (const k of Object.keys(secs)) {
    for (const p of (secs[k] && secs[k].items) || []) {
      if (!p || !p.images) continue;
      const h = {};
      for (const kk of Object.keys(p.images)) {
        h[kk] = crypto.createHash("sha256").update(String(p.images[kk])).digest("hex").slice(0, 12);
      }
      p.imgHash = h;
      delete p.images;
    }
  }
  return settings;
}
module.exports = { stripImages };
