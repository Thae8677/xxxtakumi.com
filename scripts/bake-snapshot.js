#!/usr/bin/env node
/* 烘焙首屏快照：把当前 public/site.json（与 stars.json）以 window.__SITE__ /
   window.__STARS__ 内联进各页 <head>，让首屏不用等网络请求就能同步渲染，
   刷新/跳转不再黑屏。后台仍会拉新数据校验，变了才重渲染。
   幂等：重复跑只替换旧快照标签，不重复插入。每次推送前必须跑一次。 */
const fs = require("fs");
const path = require("path");
const { stripImages } = require("./strip-images");
const dir = path.join(__dirname, "..", "public");

function escJson(obj) {
  return JSON.stringify(obj).replace(/</g, "\\u003c");
}
function bake(file, id, varName, obj) {
  const p = path.join(dir, file);
  let html = fs.readFileSync(p, "utf8");
  const tag = '<script id="' + id + '">window.' + varName + "=" + escJson(obj) + ";</script>";
  const re = new RegExp('<script id="' + id + '">[\\s\\S]*?</script>');
  if (re.test(html)) html = html.replace(re, () => tag);
  else html = html.replace("</head>", tag + "\n</head>");
  fs.writeFileSync(p, html);
  console.log(file, id, "baked", Buffer.byteLength(tag), "bytes");
}

const site = stripImages(JSON.parse(fs.readFileSync(path.join(dir, "site.json"), "utf8")));
const stars = JSON.parse(fs.readFileSync(path.join(dir, "stars.json"), "utf8"));
for (const f of ["index.html", "section.html", "shares.html"]) bake(f, "site-snapshot", "__SITE__", site);
bake("stars.html", "site-snapshot", "__SITE__", site);
bake("stars.html", "stars-snapshot", "__STARS__", stars);
