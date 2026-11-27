/* Custom GrapesJS component types for xxxtakumi.com.
   Loaded by the visual editor and by the temporary blocks probe page.
   Exposes window.defineCustomBlocks(editor). Classes match /site.css so
   the canvas renders exactly like the published page. */
(function () {
  "use strict";

  function hasClass(el, name) {
    return !!el && !!el.classList && el.classList.contains(name);
  }

  window.defineCustomBlocks = function (editor) {
    var dc = editor.DomComponents;

    // A share-hub entry: <a class="hub-row"><span>label</span><span class="arrow">›</span></a>
    dc.addType("hub-entry", {
      extend: "link",
      isComponent: function (el) {
        if (el.tagName === "A" && hasClass(el, "hub-row")) return { type: "hub-entry" };
        return undefined;
      },
      model: {
        defaults: {
          tagName: "a",
          classes: ["hub-row"],
          attributes: { href: "/shares.html" },
          components: '<span>分享入口</span><span class="arrow">›</span>',
        },
      },
    });

    // The hero block: avatar frame + caption + title + intro. Children stay text-editable.
    dc.addType("hero-block", {
      isComponent: function (el) {
        if (hasClass(el, "hero")) return { type: "hero-block" };
        return undefined;
      },
      model: {
        defaults: {
          tagName: "div",
          classes: ["hero"],
          droppable: true,
          components:
            '<div><div class="avatar-frame">' +
            '<span class="corner tl"></span><span class="corner tr"></span><span class="corner bl"></span><span class="corner br"></span>' +
            "</div>" +
            '<div class="avatar-caption">@TAKUMI</div></div>' +
            "<h1>Takumi</h1>" +
            "<p>介绍文字</p>",
        },
      },
    });

    // The share section wrapper holding hub entries.
    dc.addType("hub-section", {
      isComponent: function (el) {
        if (el.tagName === "SECTION" && hasClass(el, "hub")) return { type: "hub-section" };
        return undefined;
      },
      model: {
        defaults: {
          tagName: "section",
          classes: ["hub"],
          droppable: "[data-gjs-type=hub-entry]",
          components:
            "<h2>分享</h2>" +
            '<a class="hub-row" href="/shares.html"><span>分享入口</span><span class="arrow">›</span></a>',
        },
      },
    });

    var bm = editor.BlockManager;
    bm.add("hero-block", {
      label: "头像区",
      category: "我的网站",
      content: { type: "hero-block" },
    });
    bm.add("hub-section", {
      label: "分享区",
      category: "我的网站",
      content: { type: "hub-section" },
    });
    bm.add("hub-entry", {
      label: "分享入口",
      category: "我的网站",
      content: { type: "hub-entry" },
    });
  };
})();
