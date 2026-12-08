/* =========================================================
   FRIENDS — تشغيل الموقع
   (مش محتاج تعدّل هنا؛ البيانات كلها فى site-data.js
    أو من لوحة الإدارة admin.html)
   ========================================================= */
(function () {
  "use strict";

  var D = window.FRIENDS_DATA || {};
  var root = document.documentElement;

  /* ---------------- الوضع الغامق / الفاتح ---------------- */
  var KEY = "friends-theme";
  var btn = document.getElementById("themeBtn");
  var lbl = btn ? btn.querySelector(".lbl") : null;

  function paint(theme) {
    root.setAttribute("data-theme", theme);
    if (lbl) lbl.textContent = theme === "light" ? "وضع غامق" : "وضع فاتح";
    if (btn) btn.setAttribute("aria-pressed", theme === "light" ? "true" : "false");
  }

  var saved = null;
  try { saved = localStorage.getItem(KEY); } catch (e) {}
  paint(saved === "light" ? "light" : "dark");

  if (btn) {
    btn.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "light" ? "dark" : "light";
      paint(next);
      try { localStorage.setItem(KEY, next); } catch (e) {}
    });
  }

  /* ---------------- واتساب ---------------- */
  function waUrl(msg) {
    var num = String(D.phone || "").replace(/[^0-9]/g, "");
    if (!num) return null;
    return "https://wa.me/" + num + "?text=" + encodeURIComponent(msg || D.waIntro || "");
  }

  function wire(link, msg) {
    if (!link) return;
    var url = waUrl(msg);
    if (url) {
      link.href = url;
      link.target = "_blank";
      link.rel = "noopener";
      link.classList.remove("is-off");
    } else {
      link.href = "#contact";
      link.classList.add("is-off");
      link.title = "رقم الواتساب لسه ما اتحددش";
    }
  }

  function q(rootEl, sel) { return rootEl ? rootEl.querySelector(sel) : null; }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  /* *كلمة* تبقى ذهبى · سطر جديد يبقى <br> */
  function richText(s) {
    return esc(s)
      .replace(/\*([^*\n]+)\*/g, '<span class="g">$1</span>')
      .replace(/\n/g, "<br>");
  }

  function boot(data) {
  D = data;

  /* ---------------- نصوص الصفحة ---------------- */
  var T = D.texts || {};

  if (T.heroTitle) {
    var h1 = q(document, ".js-hero-title");
    if (h1) h1.innerHTML = richText(T.heroTitle);
  }
  if (T.heroDesc) {
    var lede = q(document, ".js-hero-desc");
    if (lede) lede.textContent = T.heroDesc;
  }
  var trust = T.trust || [];
  Array.prototype.forEach.call(document.querySelectorAll(".stat"), function (stat, i) {
    var item = trust[i];
    if (!item) return;
    var tEl = q(stat, ".js-trust-title");
    var dEl = q(stat, ".js-trust-desc");
    if (tEl && item.title) tEl.textContent = item.title;
    if (dEl && item.desc) dEl.textContent = item.desc;
  });

  /* ---------------- الخدمات ---------------- */
  var services = D.services || [];
  Array.prototype.forEach.call(document.querySelectorAll("[data-service]"), function (card) {
    var id = card.getAttribute("data-service");
    var svc = services.filter(function (s) { return s.id === id; })[0] || null;
    var title = svc && svc.title ? svc.title : "";
    var desc = svc && svc.desc ? svc.desc : "";

    var tEl = q(card, ".js-svc-title");
    var dEl = q(card, ".js-svc-desc");
    if (tEl && title) tEl.textContent = title;
    if (dEl && desc) dEl.textContent = desc;
    if (!title && tEl) title = tEl.textContent;

    wire(q(card, ".js-order"), (D.waIntro || "") + " عايز خدمة: " + title);
  });

  /* ---------------- الأجهزة ----------------
     الكروت التلاتة اللى فى index.html بتستخدم كقوالب حسب النوع،
     وبعدها بنبنى الكروت من البيانات (عشان تقدر تزوّد أو تمسح جهاز). */
  var grid = q(document, "#products .grid-3");
  var templates = {};
  Array.prototype.forEach.call(document.querySelectorAll("[data-product]"), function (card) {
    var type = card.getAttribute("data-type") || "ap";
    if (!templates[type]) templates[type] = card.closest(".frame") || card;
  });
  var fallback = templates.ap || templates.router || templates.switch || null;

  function fillCard(card, p) {
    var catEl = q(card, ".cat");
    var nameEl = q(card, ".js-name");
    if (p.name) {
      nameEl.textContent = p.name;
      nameEl.classList.remove("ph");
    } else if (catEl && catEl.textContent.trim()) {
      /* مفيش موديل محدد: الكارت بيورى نوع الجهاز بدل ما يبقى فاضى */
      nameEl.textContent = catEl.textContent.trim();
      nameEl.classList.remove("ph");
      catEl.classList.add("hidden");
    }

    var specEl = q(card, ".js-spec");
    if (p.spec) { specEl.textContent = p.spec; specEl.classList.remove("hidden"); }
    else { specEl.classList.add("hidden"); }

    var featsEl = q(card, ".js-features");
    var feats = p.features || [];
    featsEl.innerHTML = "";
    feats.forEach(function (f) {
      var s = document.createElement("span");
      s.className = "chip";
      s.textContent = f;
      featsEl.appendChild(s);
    });
    if (!feats.length) featsEl.classList.add("hidden");
    else featsEl.classList.remove("hidden");

    var priceEl = q(card, ".js-price");
    var noteEl = q(card, ".js-price-note");
    if (p.price) {
      priceEl.textContent = p.price;
      priceEl.classList.remove("ph", "ask");
      if (p.priceNote) { noteEl.textContent = p.priceNote; noteEl.classList.remove("hidden"); }
      else { noteEl.classList.add("hidden"); }
    } else {
      priceEl.textContent = "اسأل عن السعر";
      priceEl.classList.remove("ph");
      priceEl.classList.add("ask");
      noteEl.classList.add("hidden");
    }

    var badgeEl = q(card, ".js-badge");
    if (p.badge) {
      if (!badgeEl) {
        badgeEl = document.createElement("span");
        badgeEl.className = "badge js-badge";
        var thumb = q(card, ".thumb");
        if (thumb) thumb.insertBefore(badgeEl, thumb.firstChild);
      }
      badgeEl.textContent = p.badge;
      badgeEl.classList.remove("hidden");
    } else if (badgeEl) {
      badgeEl.classList.add("hidden");
    }

    var label = p.name || (catEl ? catEl.textContent.trim() : "") || "جهاز";
    wire(q(card, ".js-order"), (D.waIntro || "") + " عايز أعرف سعر ومواصفات: " + label);
  }

  var products = D.products || [];
  if (grid && fallback) {
    var built = document.createDocumentFragment();
    products.forEach(function (p) {
      var tpl = templates[p.type] || fallback;
      var node = tpl.cloneNode(true);
      var card = node.querySelector("[data-product]") || node;
      card.setAttribute("data-product", p.id || "");
      card.setAttribute("data-type", p.type || "ap");
      fillCard(card, p);
      built.appendChild(node);
    });
    grid.innerHTML = "";
    grid.appendChild(built);
  }

  /* تاريخ النشر بالعربى: «٨ ديسمبر ٢٠٢٦ — ١٠:٤٦ م» */
  function fmtWhen(iso) {
    if (!iso) return "";
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    try {
      var out = new Intl.DateTimeFormat("ar-EG", {
        day: "numeric", month: "long", year: "numeric",
        hour: "numeric", minute: "2-digit", timeZone: "Africa/Cairo"
      }).format(d);
      return out.replace(/\s*(?:،|في)\s*/, " — ");
    } catch (e) {
      return d.toISOString().slice(0, 10);
    }
  }

  /* ---------------- المنشورات ----------------
     القسم كله بيتخفى لو مفيش منشورات. */
  /* الترتيب: المثبّت الأول، وبعده الأحدث فالأقدم */
  var posts = (D.posts || []).slice().sort(function (a, b) {
    var pa = a && a.pinned ? 1 : 0, pb = b && b.pinned ? 1 : 0;
    if (pa !== pb) return pb - pa;
    var ta = (a && a.at) ? (Date.parse(a.at) || 0) : 0;
    var tb = (b && b.at) ? (Date.parse(b.at) || 0) : 0;
    return tb - ta;
  });
  var postsSection = document.getElementById("posts");
  var postsGrid = document.getElementById("postsGrid");

  if (postsSection && postsGrid) {
    postsGrid.innerHTML = "";
    posts.forEach(function (p) {
      if (!p || !p.image) return;

      var fig = document.createElement("figure");
      fig.className = "post" + (p.pinned ? " pinned" : "");

      if (p.pinned) {
        var pinMark = document.createElement("span");
        pinMark.className = "post-pin";
        pinMark.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 3h6l-1 6 3 3v2H7v-2l3-3-1-6Z"/><path d="M12 14v7"/></svg><span>مثبّت</span>';
        fig.appendChild(pinMark);
      }

      var media = document.createElement("div");
      media.className = "post-media";
      var img = document.createElement("img");
      img.src = p.image;
      img.alt = (p.text || "من شغلنا").slice(0, 90);
      img.loading = "lazy";
      img.decoding = "async";
      img.addEventListener("load", function () { img.classList.add("loaded"); });
      img.addEventListener("error", function () { img.classList.add("failed"); });
      if (img.complete && img.naturalWidth) img.classList.add("loaded");
      media.appendChild(img);

      var cap = document.createElement("figcaption");
      cap.className = "post-text";
      if (p.text) cap.textContent = p.text;

      if (p.position === "above") {
        fig.appendChild(cap);
        fig.appendChild(media);
      } else {
        fig.appendChild(media);
        fig.appendChild(cap);
      }

      var when = fmtWhen(p.at);
      if (when) {
        var t = document.createElement("time");
        t.className = "post-date";
        t.dateTime = p.at;
        t.textContent = when;
        fig.appendChild(t);
      }

      postsGrid.appendChild(fig);
    });
    postsSection.hidden = !postsGrid.children.length;
  }

  /* ---------------- أزرار الواتساب العامة ---------------- */
  Array.prototype.forEach.call(document.querySelectorAll(".js-wa"), function (a) {
    wire(a, D.waIntro);
  });

  /* ---------------- الرقم (مكان واحد) ---------------- */
  var shown = D.phoneDisplay || D.phone || "";
  Array.prototype.forEach.call(document.querySelectorAll(".js-phone"), function (a) {
    if (!shown) { a.classList.add("hidden"); return; }
    a.classList.remove("hidden");
    if (a.classList.contains("btn")) a.textContent = "اتصل: " + shown;
    a.href = "tel:" + String(D.phone || "").replace(/[^0-9+]/g, "");
    var t = a.querySelector(".js-phone-text");
    if (t) t.textContent = shown;
  });
  Array.prototype.forEach.call(document.querySelectorAll(".js-phone-text"), function (s) {
    if (shown) s.textContent = shown;
  });

  /* ---------------- حركة وتأثيرات (بدون مكتبات) ---------------- */
  /* ---------------- ساعة الهيدر (تاريخ ووقت القاهرة) ---------------- */
  function initClock() {
    var el = document.getElementById("clockText");
    var elM = document.getElementById("clockTextM");
    if (!el && !elM) return;
    function two(n) { return (n < 10 ? "0" : "") + n; }
    function paint() {
      var now = new Date();
      var txt;
      try {
        var wd = new Intl.DateTimeFormat("ar-EG", { weekday: "long", timeZone: "Africa/Cairo" }).format(now);
        var dt = new Intl.DateTimeFormat("ar-EG", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Cairo" }).format(now);
        var tm = new Intl.DateTimeFormat("ar-EG", { hour: "numeric", minute: "2-digit", timeZone: "Africa/Cairo" }).format(now);
        txt = wd + " " + dt + " — " + tm;
      } catch (e) {
        var h = now.getHours() % 12; if (h === 0) h = 12;
        txt = now.getFullYear() + "-" + two(now.getMonth() + 1) + "-" + two(now.getDate()) + " — " + h + ":" + two(now.getMinutes());
      }
      if (el) el.textContent = txt;
      if (elM) elM.textContent = txt;
    }
    paint();
    setInterval(paint, 15000);
  }

  function initFx() {
    var reduce = false;
    try { reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) {}

    var head = document.querySelector("header.top");

    var top = document.getElementById("toTop");
    if (!top) {
      top = document.createElement("button");
      top.id = "toTop";
      top.type = "button";
      top.setAttribute("aria-label", "لفوق");
      top.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
      document.body.appendChild(top);
      top.addEventListener("click", function () {
        try { window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" }); }
        catch (e) { window.scrollTo(0, 0); }
      });
    }

    /* ظهور تدريجى: بنضيف .rv بالجافاسكريبت بس، فلو الجافاسكريبت واقف
       المحتوى بيظهر عادى من غير أى حركة */
    var targets = Array.prototype.slice.call(
      document.querySelectorAll(".sec-head, .stat, .frame, .cta-box, .post, .hero-actions")
    );
    if (!reduce) {
      Array.prototype.forEach.call(targets, function (el) { el.classList.add("rv"); });
    }

    function inView(el) {
      var r = el.getBoundingClientRect();
      var h = window.innerHeight || document.documentElement.clientHeight || 800;
      return r.top < h - 40 && r.bottom > 0;
    }

    function update() {
      var y = window.pageYOffset || document.documentElement.scrollTop || document.body.scrollTop || 0;
      if (head) head.classList.toggle("is-stuck", y > 12);
      top.classList.toggle("show", y > 600);
      if (reduce || !targets.length) return;
      for (var i = targets.length - 1; i >= 0; i--) {
        if (targets[i].classList.contains("in")) { targets.splice(i, 1); continue; }
        if (inView(targets[i])) targets[i].classList.add("in");
      }
    }

    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update, { passive: true });
    setInterval(update, 400);

    /* عدّاد أرقام: بيشتغل على أى عنصر عليه data-count (مفيش أرقام فى الصفحة دلوقتى) */
    if (reduce) return;
    Array.prototype.forEach.call(document.querySelectorAll("[data-count]"), function (el) {
      var to = parseInt(el.getAttribute("data-count"), 10);
      if (isNaN(to)) return;
      var t0 = null, dur = 900;
      function step(ts) {
        if (t0 === null) t0 = ts;
        var k = Math.min(1, (ts - t0) / dur);
        el.textContent = String(Math.round(to * (1 - Math.pow(1 - k, 3))));
        if (k < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    });
  }

  /* ---------------- تنبيه فى الكونسول بس (مش بيظهر للزوار) ---------------- */
  if (!D.phone && window.console && console.info) {
    console.info("[FRIENDS] ناقص قبل النشر: رقم الواتساب");
  }

  initFx();
  initClock();
  }  /* نهاية boot */

  /* ---------------- تحميل البيانات ----------------
     بنجيب site-data.js بطلب جديد كل مرة (query فريد + no-store) عشان أى
     نشر من اللوحة يظهر فورًا من غير hard refresh. لو الطلب فشل (نت واقف
     أو الملف مفتوح من الجهاز) بنرجع للنسخة اللى اتحمّلت بالسكربت العادى. */
  function parseData(txt) {
    var i = txt.indexOf("{"), j = txt.lastIndexOf("}");
    if (i < 0 || j <= i) throw new Error("bad data");
    return JSON.parse(txt.slice(i, j + 1));
  }

  var started = false;
  function start(data) {
    if (started) return;
    started = true;
    boot(data && typeof data === "object" ? data : {});
  }

  if (window.fetch) {
    fetch("assets/site-data.js?t=" + Date.now(), { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.text(); })
      .then(function (txt) { start(parseData(txt)); })
      .catch(function () { start(window.FRIENDS_DATA || {}); });
  } else {
    start(window.FRIENDS_DATA || {});
  }
})();
