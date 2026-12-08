/* =========================================================
   FRIENDS — تشغيل الموقع
   (مش محتاج تعدّل هنا؛ البيانات كلها فى site-data.js)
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
    } else {
      link.href = "#contact";
      link.classList.add("is-off");
      link.title = "رقم الواتساب لسه ما اتحددش";
    }
  }

  /* ---------------- كروت الأجهزة ---------------- */
  var missing = [];

  Array.prototype.forEach.call(document.querySelectorAll("[data-product]"), function (card) {
    var id = card.getAttribute("data-product");
    var p = (D.products || []).filter(function (x) { return x.id === id; })[0] || {};
    function q(sel) { return card.querySelector(sel); }

    var catEl = q(".cat");
    var nameEl = q(".js-name");
    if (p.name) {
      nameEl.textContent = p.name;
      nameEl.classList.remove("ph");
    } else if (catEl && catEl.textContent.trim()) {
      /* مفيش موديل محدد: الكارت بيورى نوع الجهاز بدل ما يبقى فاضى */
      nameEl.textContent = catEl.textContent.trim();
      nameEl.classList.remove("ph");
      catEl.classList.add("hidden");
    } else {
      missing.push("اسم جهاز (" + id + ")");
    }

    var specEl = q(".js-spec");
    if (p.spec) { specEl.textContent = p.spec; } else { specEl.classList.add("hidden"); }

    var featsEl = q(".js-features");
    var feats = p.features || [];
    featsEl.innerHTML = "";
    feats.forEach(function (f) {
      var s = document.createElement("span");
      s.className = "chip";
      s.textContent = f;
      featsEl.appendChild(s);
    });
    if (!feats.length) featsEl.classList.add("hidden");

    var priceEl = q(".js-price");
    var noteEl = q(".js-price-note");
    if (p.price) {
      priceEl.textContent = p.price;
      priceEl.classList.remove("ph", "ask");
      if (p.priceNote) { noteEl.textContent = p.priceNote; noteEl.classList.remove("hidden"); }
    } else {
      /* مفيش سعر: بدل ما يبقى فاضى بنكتب اسأل عن السعر */
      priceEl.textContent = "اسأل عن السعر";
      priceEl.classList.remove("ph");
      priceEl.classList.add("ask");
      noteEl.classList.add("hidden");
    }

    var badgeEl = q(".js-badge");
    if (p.badge) {
      badgeEl.textContent = p.badge;
      badgeEl.classList.remove("hidden");
    }

    var order = q(".js-order");
    var label = p.name || (catEl ? catEl.textContent.trim() : id);
    wire(order, (D.waIntro || "") + " عايز أعرف سعر ومواصفات: " + label);
  });

  /* ---------------- كروت الخدمات ---------------- */
  Array.prototype.forEach.call(document.querySelectorAll("[data-service]"), function (card) {
    var title = card.getAttribute("data-service");
    wire(card.querySelector(".js-order"), (D.waIntro || "") + " عايز خدمة: " + title);
  });

  /* ---------------- أزرار الواتساب العامة ---------------- */
  Array.prototype.forEach.call(document.querySelectorAll(".js-wa"), function (a) {
    wire(a, D.waIntro);
  });

  /* ---------------- الرقم (مكان واحد) ---------------- */
  var shown = D.phoneDisplay || D.phone || "";
  Array.prototype.forEach.call(document.querySelectorAll(".js-phone"), function (a) {
    if (!shown) { a.classList.add("hidden"); return; }
    if (a.classList.contains("btn")) a.textContent = "اتصل: " + shown;
    a.href = "tel:" + String(D.phone || "").replace(/[^0-9+]/g, "");
    var t = a.querySelector(".js-phone-text");
    if (t) t.textContent = shown;
  });
  Array.prototype.forEach.call(document.querySelectorAll(".js-phone-text"), function (s) {
    if (shown) s.textContent = shown;
  });

  /* ---------------- تنبيه فى الكونسول بس (مش بيظهر للزوار) ---------------- */
  if (!D.phone) missing.push("رقم الواتساب");
  if (missing.length && window.console && console.info) {
    console.info("[FRIENDS] ناقص قبل النشر:", missing.join(" · "));
  }
})();
