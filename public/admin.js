/* Admin: edits /site.json and saves it back to the GitHub repo through
   the Worker API. The password is kept only in sessionStorage. */
(function () {
  "use strict";
  var settings = null;
  var password = sessionStorage.getItem("admin_pw") || "";

  function $(sel, root) { return (root || document).querySelector(sel); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  function num(v, fallback) { var n = parseFloat(v); return isFinite(n) ? n : fallback; }
  function field(label, inner) {
    return '<label>' + esc(label) + "</label>" + inner;
  }
  function textInput(value, attrs) {
    return '<input type="text" value="' + esc(value || "") + '" ' + (attrs || "") + ">";
  }
  function moveButtons(list, i, rerender) {
    return '<button type="button" class="btn ghost small" data-act="up" data-i="' + i + '" ' + (i === 0 ? "disabled" : "") + '>上移</button>' +
      '<button type="button" class="btn ghost small" data-act="down" data-i="' + i + '" ' + (i === list.length - 1 ? "disabled" : "") + '>下移</button>' +
      '<button type="button" class="btn danger small" data-act="del" data-i="' + i + '">删除</button>';
  }
  function bindListTools(container, list, rerender) {
    container.querySelectorAll("[data-act]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var i = parseInt(btn.getAttribute("data-i"), 10);
        var act = btn.getAttribute("data-act");
        if (act === "up" && i > 0) { var t = list[i - 1]; list[i - 1] = list[i]; list[i] = t; }
        if (act === "down" && i < list.length - 1) { var u = list[i + 1]; list[i + 1] = list[i]; list[i] = u; }
        if (act === "del") { if (confirm("确定删除这一项吗？保存后生效。")) list.splice(i, 1); else return; }
        rerender();
      });
    });
  }

  function processImage(file) {
    return new Promise(function (resolve, reject) {
      if (!file) return reject(new Error("没有文件"));
      if (file.size > 8 * 1024 * 1024) return reject(new Error("图片超过 8MB，换张小一点的"));
      var reader = new FileReader();
      reader.onload = function () {
        var img = new Image();
        img.onload = function () {
          var max = 1200, w = img.width, h = img.height;
          var scale = Math.min(1, max / Math.max(w, h));
          var canvas = document.createElement("canvas");
          canvas.width = Math.round(w * scale);
          canvas.height = Math.round(h * scale);
          canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
          var url = canvas.toDataURL("image/jpeg", 0.82);
          if (url.length > 900000) return reject(new Error("压完还是太大，换张小一点的图片"));
          resolve(url);
        };
        img.onerror = function () { reject(new Error("读不出这张图片")); };
        img.src = reader.result;
      };
      reader.onerror = function () { reject(new Error("读文件失败")); };
      reader.readAsDataURL(file);
    });
  }

  function renderHero() {
    var h = settings.hero;
    var box = $("#heroForm");
    box.innerHTML =
      field("大标题", textInput(h.title, 'data-k="title"')) +
      field("介绍文字", '<textarea data-k="intro">' + esc(h.intro) + "</textarea>") +
      field("头像下面的一行小字", textInput(h.avatarCaption, 'data-k="avatarCaption"')) +
      field("头像大小（像素）", '<input type="number" min="80" max="400" step="10" value="' + esc(h.avatarSize) + '" data-k="avatarSize">') +
      '<label>头像图片</label><div class="row"><div class="narrow"><img id="avatarPreview" src="' + esc(h.avatar) + '" alt="" style="width:72px;height:72px;object-fit:cover;border-radius:8px"></div><div><input type="file" id="avatarFile" accept="image/*"><p class="hint">不选就保持现在的头像。</p></div></div>';
    box.querySelectorAll("[data-k]").forEach(function (input) {
      input.addEventListener("input", function () {
        var k = input.getAttribute("data-k");
        h[k] = k === "avatarSize" ? num(input.value, 220) : input.value;
      });
    });
    var file = $("#avatarFile");
    file.addEventListener("change", function () {
      if (!file.files[0]) return;
      processImage(file.files[0]).then(function (url) {
        h.avatar = url;
        $("#avatarPreview").src = url;
      }).catch(function (e) { alert(e.message); file.value = ""; });
    });
  }

  function renderLinks() {
    var box = $("#linksForm");
    var html = "<h3>首页链接行（X / RSS 那一行）</h3>";
    settings.hero.links.forEach(function (l, i) {
      html += '<div class="item"><div class="row">' +
        field("显示文字", textInput(l.label, 'data-li="' + i + '" data-k="label"')) +
        field("链接", textInput(l.url, 'data-li="' + i + '" data-k="url"')) +
        field("后缀小字", textInput(l.handle, 'data-li="' + i + '" data-k="handle"')) +
        '</div><div class="tools"><label style="margin:0"><input type="checkbox" data-li="' + i + '" data-k="visible" ' + (l.visible === false ? "" : "checked") + '> 显示</label>' + moveButtons(settings.hero.links, i) + "</div></div>";
    });
    html += '<button type="button" class="btn ghost small" id="addLink">+ 添加链接</button>';
    html += "<h3>联系方式（显示在首页链接行后面）</h3>";
    settings.contacts.forEach(function (c, i) {
      html += '<div class="item"><div class="row">' +
        field("名称", textInput(c.label, 'data-ci="' + i + '" data-k="label"')) +
        field("链接", textInput(c.url, 'data-ci="' + i + '" data-k="url"')) +
        field("字号", '<input type="number" min="12" max="30" value="' + esc(c.fontSize || 16) + '" data-ci="' + i + '" data-k="fontSize">') +
        field("颜色", '<input type="color" value="' + esc(c.color || "#fafafa") + '" data-ci="' + i + '" data-k="color">') +
        '</div><div class="tools"><label style="margin:0"><input type="checkbox" data-ci="' + i + '" data-k="visible" ' + (c.visible === false ? "" : "checked") + '> 显示</label>' + moveButtons(settings.contacts, i) + "</div></div>";
    });
    html += '<button type="button" class="btn ghost small" id="addContact">+ 添加联系方式</button>';
    box.innerHTML = html;
    box.querySelectorAll("[data-li]").forEach(function (input) {
      input.addEventListener("input", function () {
        var l = settings.hero.links[parseInt(input.getAttribute("data-li"), 10)];
        var k = input.getAttribute("data-k");
        l[k] = input.type === "checkbox" ? input.checked : input.value;
      });
    });
    box.querySelectorAll("[data-ci]").forEach(function (input) {
      input.addEventListener("input", function () {
        var c = settings.contacts[parseInt(input.getAttribute("data-ci"), 10)];
        var k = input.getAttribute("data-k");
        if (k === "fontSize") c[k] = num(input.value, 16);
        else if (k === "visible") c[k] = input.checked;
        else c[k] = input.value;
      });
    });
    bindListTools(box, settings.hero.links, renderLinks);
    bindListTools(box, settings.contacts, renderLinks);
    $("#addLink").addEventListener("click", function () { settings.hero.links.push({ label: "新链接", url: "", handle: "" }); renderLinks(); });
    $("#addContact").addEventListener("click", function () { settings.contacts.push({ label: "联系方式", url: "", fontSize: 16, color: "#fafafa" }); renderLinks(); });
  }

  function renderNav() {
    var box = $("#navForm");
    var html = "";
    settings.nav.forEach(function (n, i) {
      html += '<div class="item"><div class="row">' +
        field("显示文字", textInput(n.label, 'data-ni="' + i + '" data-k="label"')) +
        field("链接地址", textInput(n.href, 'data-ni="' + i + '" data-k="href"')) +
        '</div><div class="tools"><label style="margin:0"><input type="checkbox" data-ni="' + i + '" data-k="visible" ' + (n.visible === false ? "" : "checked") + '> 显示</label>' + moveButtons(settings.nav, i) + "</div></div>";
    });
    html += '<button type="button" class="btn ghost small" id="addNav">+ 添加导航</button>';
    box.innerHTML = html;
    box.querySelectorAll("[data-ni]").forEach(function (input) {
      input.addEventListener("input", function () {
        var n = settings.nav[parseInt(input.getAttribute("data-ni"), 10)];
        var k = input.getAttribute("data-k");
        n[k] = input.type === "checkbox" ? input.checked : input.value;
      });
    });
    bindListTools(box, settings.nav, renderNav);
    $("#addNav").addEventListener("click", function () { settings.nav.push({ label: "新导航", href: "/" }); renderNav(); });
  }

  function renderHub() {
    var box = $("#hubForm");
    var html = "<p class='hint'>点分享页的入口会打开这里填的链接。github 收藏那一项先连着现在的星标页，二级页以后再按你说的改。</p>";
    settings.hub.forEach(function (e, i) {
      html += '<div class="item"><div class="row">' +
        field("显示文字", textInput(e.label, 'data-hi="' + i + '" data-k="label"')) +
        field("链接地址", textInput(e.href, 'data-hi="' + i + '" data-k="href"')) +
        field("字号", '<input type="number" min="16" max="40" value="' + esc(e.fontSize || 26) + '" data-hi="' + i + '" data-k="fontSize">') +
        field("颜色", '<input type="color" value="' + esc(e.color || "#fafafa") + '" data-hi="' + i + '" data-k="color">') +
        '</div><div class="tools"><label style="margin:0"><input type="checkbox" data-hi="' + i + '" data-k="visible" ' + (e.visible === false ? "" : "checked") + '> 显示</label>' + moveButtons(settings.hub, i) + "</div></div>";
    });
    html += '<button type="button" class="btn ghost small" id="addHub">+ 添加入口</button>';
    box.innerHTML = html;
    box.querySelectorAll("[data-hi]").forEach(function (input) {
      input.addEventListener("input", function () {
        var e = settings.hub[parseInt(input.getAttribute("data-hi"), 10)];
        var k = input.getAttribute("data-k");
        if (k === "fontSize") e[k] = num(input.value, 26);
        else if (k === "visible") e[k] = input.checked;
        else e[k] = input.value;
      });
    });
    bindListTools(box, settings.hub, renderHub);
    $("#addHub").addEventListener("click", function () { settings.hub.push({ id: "entry" + Date.now(), label: "新入口", href: "/" }); renderHub(); });
  }

  function renderPages() {
    var box = $("#pagesForm");
    var html = "";
    [["pages", "导航里的页面"], ["sections", "分享入口里的页面"]].forEach(function (pair) {
      var group = pair[0];
      html += "<h3>" + esc(pair[1]) + "</h3>";
      Object.keys(settings[group] || {}).forEach(function (key) {
        var p = settings[group][key];
        html += '<div class="item">' + field("标题（" + key + "）", textInput(p.title, 'data-g="' + group + '" data-key="' + key + '" data-k="title"')) +
          field("正文", '<textarea data-g="' + group + '" data-key="' + key + '" data-k="text">' + esc(p.text) + "</textarea>") + "</div>";
      });
    });
    box.innerHTML = html;
    box.querySelectorAll("[data-g]").forEach(function (input) {
      input.addEventListener("input", function () {
        settings[input.getAttribute("data-g")][input.getAttribute("data-key")][input.getAttribute("data-k")] = input.value;
      });
    });
  }

  function renderTheme() {
    var t = settings.theme;
    var box = $("#themeForm");
    var swatches = ["#000000", "#0a0a0a", "#111111", "#1c1917", "#0f172a", "#ffffff"].map(function (c) {
      return '<button type="button" data-sw="' + c + '" style="background:' + c + '" aria-label="' + c + '"></button>';
    }).join("");
    box.innerHTML =
      field("背景颜色", '<input type="color" id="bgColor" value="' + esc(t.background || "#000000") + '">') +
      '<div class="swatches">' + swatches + "</div>" +
      '<label>背景图片（自定义上传，不选就是纯色背景）</label>' +
      '<div class="row"><div><input type="file" id="bgFile" accept="image/*"></div><div class="narrow"><button type="button" class="btn ghost small" id="bgClear">去掉背景图</button></div></div>' +
      '<p class="hint" id="bgNote">' + (t.backgroundImage ? "已有一张背景图。" : "现在没有背景图。") + "</p>" +
      field("文字颜色", '<input type="color" id="textColor" value="' + esc(t.textColor || "#fafafa") + '">') +
      field("次要文字颜色", '<input type="color" id="mutedColor" value="' + esc(t.mutedColor || "#a3a3a3") + '">') +
      field("字体", '<select id="fontFamily"><option value="system">系统默认</option><option value="serif">衬线</option><option value="sans">无衬线</option><option value="mono">等宽</option></select>') +
      field("正文字号（像素）", '<input type="number" id="fontSize" min="13" max="20" value="' + esc(t.fontSize || 16) + '">') +
      field("导航字号（像素）", '<input type="number" id="navFontSize" min="13" max="22" value="' + esc(t.navFontSize || 16) + '">') +
      field("控件整体大小", '<input type="range" id="controlScale" min="0.8" max="1.3" step="0.05" value="' + esc(t.controlScale || 1) + '"> <span id="controlScaleVal">' + esc(t.controlScale || 1) + "</span>") +
      field("页脚文字", textInput(t.footerText, 'id="footerText"'));
    $("#fontFamily").value = t.fontFamily || "system";
    box.querySelectorAll("[data-sw]").forEach(function (b) {
      b.addEventListener("click", function () { t.background = b.getAttribute("data-sw"); $("#bgColor").value = t.background; });
    });
    $("#bgColor").addEventListener("input", function (e) { t.background = e.target.value; });
    $("#textColor").addEventListener("input", function (e) { t.textColor = e.target.value; });
    $("#mutedColor").addEventListener("input", function (e) { t.mutedColor = e.target.value; });
    $("#fontFamily").addEventListener("change", function (e) { t.fontFamily = e.target.value; });
    $("#fontSize").addEventListener("input", function (e) { t.fontSize = num(e.target.value, 16); });
    $("#navFontSize").addEventListener("input", function (e) { t.navFontSize = num(e.target.value, 16); });
    $("#controlScale").addEventListener("input", function (e) { t.controlScale = num(e.target.value, 1); $("#controlScaleVal").textContent = e.target.value; });
    $("#footerText").addEventListener("input", function (e) { t.footerText = e.target.value; });
    var file = $("#bgFile");
    file.addEventListener("change", function () {
      if (!file.files[0]) return;
      processImage(file.files[0]).then(function (url) {
        t.backgroundImage = url;
        $("#bgNote").textContent = "背景图已选好，保存后生效。";
      }).catch(function (e) { alert(e.message); file.value = ""; });
    });
    $("#bgClear").addEventListener("click", function () { t.backgroundImage = ""; file.value = ""; $("#bgNote").textContent = "背景图已去掉，保存后生效。"; });
  }

  var CONTROLS = [
    ["domain", "顶部域名"], ["nav", "导航栏"], ["hero-avatar", "头像"],
    ["hero-caption", "头像小字"], ["hero-title", "大标题"], ["hero-intro", "介绍文字"],
    ["hero-links", "链接行"], ["hub-title", "分享标题"], ["hub-entry", "分享入口"],
    ["section-title", "页面标题"], ["section-text", "页面正文"], ["footer", "页脚"]
  ];
  function renderStyles() {
    settings.styles = settings.styles || {};
    var box = $("#stylesForm");
    var html = "";
    CONTROLS.forEach(function (pair) {
      var id = pair[0], st = settings.styles[id] || {};
      html += '<div class="item"><div class="row">' +
        '<div><strong>' + esc(pair[1]) + '</strong><p class="hint" style="margin:4px 0 0">字号留空就是默认大小。</p></div>' +
        field("字号", '<input type="number" min="10" max="140" placeholder="默认" value="' + esc(st.fontSize || "") + '" data-sid="' + id + '" data-k="fontSize">') +
        field("颜色", '<input type="color" value="' + esc(st.color || "#fafafa") + '" data-sid="' + id + '" data-k="color">') +
        field("对齐", '<select data-sid="' + id + '" data-k="align"><option value="">默认</option><option value="left">居左</option><option value="center">居中</option><option value="right">居右</option></select>') +
        '</div><label style="margin:10px 0 0"><input type="checkbox" data-sid="' + id + '" data-k="visible" ' + (st.visible === false ? "" : "checked") + '> 显示这个控件</label></div>';
    });
    box.innerHTML = html;
    box.querySelectorAll("[data-sid]").forEach(function (input) {
      var id = input.getAttribute("data-sid");
      var k = input.getAttribute("data-k");
      if (k === "align") input.value = (settings.styles[id] || {}).align || "";
      input.addEventListener("input", function () {
        var st = settings.styles[id] = settings.styles[id] || {};
        if (k === "fontSize") { var v = num(input.value, 0); if (v) st.fontSize = v; else delete st.fontSize; }
        else if (k === "visible") st.visible = input.checked;
        else st[k] = input.value;
      });
    });
  }

  function renderAll() {
    renderHero(); renderLinks(); renderNav(); renderHub(); renderPages(); renderTheme(); renderStyles();
  }

  function showEditor() {
    $("#loginCard").hidden = true;
    $("#editor").hidden = false;
    renderAll();
  }

  function setStatus(el, msg, ok) {
    el.textContent = msg;
    el.className = "status" + (ok === true ? " ok" : ok === false ? " err" : "");
  }

  function tryLogin(pw, silent) {
    var status = $("#loginStatus");
    if (!silent) setStatus(status, "登录中…");
    return fetch("/api/admin/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password: pw })
    }).then(function (r) {
      if (!r.ok) throw new Error("密码不对");
      return r.json();
    }).then(function () {
      password = pw;
      sessionStorage.setItem("admin_pw", pw);
      return fetch("/site.json", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (data) {
        settings = data;
        showEditor();
      });
    }).catch(function (e) {
      sessionStorage.removeItem("admin_pw");
      if (!silent) setStatus(status, e.message === "密码不对" ? "密码不对，请重试。" : "登录失败，稍后再试。", false);
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    $("#loginBtn").addEventListener("click", function () {
      var pw = $("#password").value;
      if (!pw) { setStatus($("#loginStatus"), "先输入密码。", false); return; }
      tryLogin(pw, false);
    });
    $("#password").addEventListener("keydown", function (e) {
      if (e.key === "Enter") $("#loginBtn").click();
    });
    $("#saveBtn").addEventListener("click", function () {
      var btn = $("#saveBtn");
      var status = $("#saveStatus");
      btn.disabled = true;
      setStatus(status, "保存中…");
      fetch("/api/admin/save", {
        method: "POST",
        headers: { "content-type": "application/json", "x-admin-password": password },
        body: JSON.stringify({ password: password, settings: settings })
      }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
        .then(function (res) {
          if (!res.ok) throw new Error(res.j.error || "保存失败");
          setStatus(status, "已保存，正在重新部署，约 1 分钟后线上更新。", true);
        })
        .catch(function (e) { setStatus(status, "保存失败：" + e.message, false); })
        .finally(function () { btn.disabled = false; });
    });
    $("#previewBtn").addEventListener("click", function () { window.open("/", "_blank"); });
    $("#logoutBtn").addEventListener("click", function () {
      sessionStorage.removeItem("admin_pw");
      password = "";
      location.reload();
    });
    if (password) {
      $("#password").value = password;
      tryLogin(password, true);
    }
  });
})();
