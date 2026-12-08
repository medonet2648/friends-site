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
  function waNumber() { return String(D.phone || "").replace(/[^0-9]/g, ""); }

  function waUrl(msg) {
    var num = waNumber();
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
  function all(sel, rootEl) {
    return Array.prototype.slice.call((rootEl || document).querySelectorAll(sel));
  }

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

  /* ---------------- رسمة الجهاز (أيقونة ذهبية بسيطة) ---------------- */
  var ART = {
    device: '<svg viewBox="0 0 200 130" width="200" height="130" fill="none" aria-hidden="true">' +
      '<ellipse cx="100" cy="116" rx="46" ry="6" class="fl2" opacity=".12"/>' +
      '<rect x="62" y="46" width="76" height="46" rx="7" class="sbody" stroke="url(#artg)" stroke-width="2.2"/>' +
      '<path d="M78 58h44M78 68h26" class="st2" stroke-width="2" opacity=".35" stroke-linecap="round"/>' +
      '<circle cx="80" cy="82" r="2.6" class="flhi"/><circle cx="90" cy="82" r="2.6" class="fl2" opacity=".45"/>' +
      '<path d="M84 46V30M116 46V30" stroke="url(#artg)" stroke-width="2.6" stroke-linecap="round"/>' +
      '<circle cx="84" cy="27" r="3.2" class="flhi"/><circle cx="116" cy="27" r="3.2" class="flhi"/>' +
      '<g class="st2" stroke-width="1.8" stroke-linecap="round" opacity=".5"><path d="M140 62a20 20 0 0 1 0 26"/><path d="M150 54a31 31 0 0 1 0 42"/></g>' +
      '<path d="M92 92v12M108 92v12M70 106h60" stroke="url(#artg)" stroke-width="2.4" stroke-linecap="round"/>' +
      '</svg>',
    accessory: '<svg viewBox="0 0 200 130" width="200" height="130" fill="none" aria-hidden="true">' +
      '<ellipse cx="100" cy="114" rx="42" ry="6" class="fl2" opacity=".12"/>' +
      '<rect x="66" y="44" width="68" height="52" rx="9" class="sbody" stroke="url(#artg)" stroke-width="2.2"/>' +
      '<path d="M86 44v-12M114 44v-12" stroke="url(#artg)" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M84 62h32" class="st2" stroke-width="2" opacity=".4" stroke-linecap="round"/>' +
      '<circle cx="100" cy="78" r="4" class="flhi"/>' +
      '<path d="M134 70c18 0 24 10 24 20s-8 14-16 14" stroke="url(#artg)" stroke-width="2.4" stroke-linecap="round"/>' +
      '<path d="M66 70c-18 0-24 10-24 20s8 14 16 14" stroke="url(#artg)" stroke-width="2.4" stroke-linecap="round"/>' +
      '</svg>'
  };

  function artFor(type) {
    return type === "accessory" ? ART.accessory : ART.device;
  }

  function boot(data) {
    D = data;

    /* ---------------- SEO ---------------- */
    var seo = D.seo || {};
    if (seo.title) {
      document.title = seo.title;
      ["ogTitle", "twTitle"].forEach(function (id) {
        var el = document.getElementById(id);
        if (el) el.setAttribute("content", seo.title);
      });
    }
    if (seo.description) {
      var md = document.querySelector('meta[name="description"]');
      if (md) md.setAttribute("content", seo.description);
      ["ogDesc", "twDesc"].forEach(function (id) {
        var el = document.getElementById(id);
        if (el) el.setAttribute("content", seo.description);
      });
    }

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
    all(".stat").forEach(function (stat, i) {
      var item = trust[i];
      if (!item) return;
      var tEl = q(stat, ".js-trust-title");
      var dEl = q(stat, ".js-trust-desc");
      if (tEl && item.title) tEl.textContent = item.title;
      if (dEl && item.desc) dEl.textContent = item.desc;
    });

    /* شريط الميزات تحت الهيدر (شحن لأى مكان …) */
    var strip = document.getElementById("featStrip");
    var stripIn = document.getElementById("featStripIn");
    if (strip && stripIn) {
      var feats = (T.features || []).filter(function (f) { return f && String(f).trim(); });
      stripIn.innerHTML = "";
      feats.forEach(function (f) {
        var s = document.createElement("span");
        s.className = "feat";
        s.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
        var t = document.createElement("span");
        t.textContent = f;
        s.appendChild(t);
        stripIn.appendChild(s);
      });
      strip.hidden = !feats.length;
    }

    /* ---------------- سلايدر الهيرو ---------------- */
    var hero = D.hero || {};
    var slides = (hero.slides || []).filter(function (sl) { return sl && (sl.title || sl.image); });
    var slider = document.getElementById("heroSlider");
    var fallback = document.getElementById("heroFallback");
    if (slider && slides.length) {
      var track = document.getElementById("hsTrack");
      var dots = document.getElementById("hsDots");
      track.innerHTML = "";
      dots.innerHTML = "";
      var cur = 0;
      function go(i) {
        cur = (i + slides.length) % slides.length;
        track.style.transform = "translateX(" + (cur * 100) + "%)";
        all(".hs-dot", dots).forEach(function (d, k) { d.classList.toggle("on", k === cur); });
      }
      slides.forEach(function (sl, i) {
        var el = document.createElement("div");
        el.className = "hs-slide";
        if (sl.image) {
          var im = document.createElement("img");
          im.src = sl.image;
          im.alt = "";
          im.loading = i === 0 ? "eager" : "lazy";
          el.appendChild(im);
        }
        var body = document.createElement("div");
        body.className = "wrap";
        var inner = document.createElement("div");
        inner.className = "hs-body";
        if (sl.title) {
          var h2 = document.createElement("h2");
          h2.innerHTML = richText(sl.title);
          inner.appendChild(h2);
        }
        if (sl.desc) {
          var p = document.createElement("p");
          p.textContent = sl.desc;
          inner.appendChild(p);
        }
        var a = document.createElement("a");
        a.className = "btn btn-gold";
        a.href = sl.href || "#services";
        a.textContent = sl.btn || "اكتشف خدماتنا الآن";
        inner.appendChild(a);
        body.appendChild(inner);
        el.appendChild(body);
        track.appendChild(el);

        var d = document.createElement("button");
        d.className = "hs-dot" + (i === 0 ? " on" : "");
        d.type = "button";
        d.setAttribute("aria-label", "شريحة " + (i + 1));
        d.addEventListener("click", function () { go(i); });
        dots.appendChild(d);
      });
      var prevBtn = document.getElementById("hsPrev");
      var nextBtn = document.getElementById("hsNext");
      prevBtn.addEventListener("click", function () { go(cur - 1); });
      nextBtn.addEventListener("click", function () { go(cur + 1); });
      if (slides.length < 2) { prevBtn.hidden = true; nextBtn.hidden = true; dots.hidden = true; }
      if (slides.length > 1) {
        var timer = setInterval(function () {
          if (!document.hidden) go(cur + 1);
        }, 6000);
        slider.addEventListener("mouseenter", function () { clearInterval(timer); });
      }
      slider.hidden = false;
      if (fallback) fallback.hidden = true;
    } else if (slider) {
      slider.hidden = true;
    }

    /* ---------------- كروت الميزات (٥) ---------------- */
    var CICON = {
      wifi: '<path d="M4 9a13 13 0 0 1 16 0"/><path d="M7 12.5a8.5 8.5 0 0 1 10 0"/><path d="M10 16a4 4 0 0 1 4 0"/><circle cx="12" cy="19" r="1.4" fill="currentColor" stroke="none"/>',
      speed: '<path d="M12 20a8 8 0 1 1 8-8"/><path d="M12 12l5-4"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/>',
      shield: '<path d="M12 3l7 3v6c0 4.4-3 7.7-7 9-4-1.3-7-4.6-7-9V6l7-3Z"/><path d="M9 12l2 2 4-4"/>',
      card: '<rect x="2.5" y="5.5" width="19" height="13" rx="2.4"/><path d="M2.5 10h19"/><path d="M6 15h4"/>',
      chart: '<path d="M4 19V6"/><path d="M4 19h16"/><rect x="7" y="12" width="3" height="5" rx=".8"/><rect x="12" y="9" width="3" height="8" rx=".8"/><rect x="17" y="6" width="3" height="11" rx=".8"/>',
      support: '<path d="M4 17v-2a8 8 0 0 1 16 0v2"/><rect x="2.5" y="14" width="4" height="6" rx="1.4"/><rect x="17.5" y="14" width="4" height="6" rx="1.4"/>',
      install: '<rect x="7" y="15" width="10" height="5.4" rx="1.6"/><path d="M8.6 12.6a5 5 0 0 1 6.8 0"/><path d="M6.2 9.9a8.6 8.6 0 0 1 11.6 0"/>',
      box: '<path d="M12 3 3.5 7.5v9L12 21l8.5-4.5v-9L12 3Z"/><path d="M3.5 7.5 12 12l8.5-4.5"/><path d="M12 12v9"/>',
      star: '<path d="m12 3.6 2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 17l-5.2 2.8 1-5.9L3.5 9.8l5.9-.8L12 3.6Z"/>'
    };
    var cards5 = (D.cards || []).filter(function (c) { return c && (c.title || c.desc); }).slice(0, 5);
    var cardsSec = document.getElementById("cards5");
    var cardsGrid = document.getElementById("cards5Grid");
    if (cardsSec && cardsGrid) {
      cardsGrid.innerHTML = "";
      cards5.forEach(function (c) {
        var el = document.createElement("div");
        el.className = "fcard";
        var ic = document.createElement("span");
        ic.className = "fcard-ic";
        ic.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
          (CICON[c.icon] || CICON.wifi) + "</svg>";
        el.appendChild(ic);
        if (c.title) {
          var b = document.createElement("b");
          b.textContent = c.title;
          el.appendChild(b);
        }
        if (c.desc) {
          var sp = document.createElement("span");
          sp.textContent = c.desc;
          el.appendChild(sp);
        }
        if (c.btn) {
          var a = document.createElement("a");
          a.href = c.href || "#services";
          a.textContent = c.btn;
          el.appendChild(a);
        }
        cardsGrid.appendChild(el);
      });
      cardsSec.hidden = !cards5.length;
    }

    /* ---------------- ليه تختارنا ---------------- */
    var W = D.why || {};
    var whySec = document.getElementById("why");
    var whyList = document.getElementById("whyList");
    var whyItems = (W.items || []).filter(function (x) { return x && String(x).trim(); });
    if (whySec && whyList) {
      whyList.innerHTML = "";
      whyItems.forEach(function (x) {
        var li = document.createElement("li");
        li.textContent = x;
        whyList.appendChild(li);
      });
      var wt = q(whySec, ".js-why-title");
      if (wt) wt.textContent = W.title || "ليه تختارنا؟";
      whySec.hidden = !whyItems.length;
    }

    /* ---------------- الخدمات ---------------- */
    var services = D.services || [];
    all("[data-service]").forEach(function (card) {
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

    /* ---------------- الأجهزة والملحقات ---------------- */
    function cardFor(p) {
      var type = p.type === "accessory" ? "accessory" : "device";
      var frame = document.createElement("div");
      frame.className = "frame";

      var card = document.createElement("article");
      card.className = "card";
      card.setAttribute("data-product", p.id || "");
      card.setAttribute("data-type", type);

      var thumb = document.createElement("div");
      thumb.className = "thumb";
      if (p.badge) {
        var badge = document.createElement("span");
        badge.className = "badge";
        badge.textContent = p.badge;
        thumb.appendChild(badge);
      }
      if (p.image) {
        var img = document.createElement("img");
        img.className = "thumb-img";
        img.src = p.image;
        img.alt = p.name || "";
        img.loading = "lazy";
        img.decoding = "async";
        thumb.appendChild(img);
      } else {
        var holder = document.createElement("span");
        holder.className = "art";
        holder.innerHTML = artFor(type);
        thumb.appendChild(holder);
      }
      card.appendChild(thumb);

      var body = document.createElement("div");
      body.className = "card-body";

      var cat = document.createElement("span");
      cat.className = "cat";
      cat.textContent = type === "accessory" ? "ملحقات" : "أجهزة";
      body.appendChild(cat);

      var h3 = document.createElement("h3");
      h3.textContent = p.name || (type === "accessory" ? "ملحق" : "جهاز");
      body.appendChild(h3);

      if (p.spec) {
        var spec = document.createElement("p");
        spec.className = "spec";
        spec.textContent = p.spec;
        body.appendChild(spec);
      }

      var feats = (p.features || []).filter(Boolean);
      if (feats.length) {
        var chips = document.createElement("div");
        chips.className = "chips";
        feats.forEach(function (f) {
          var c = document.createElement("span");
          c.className = "chip";
          c.textContent = f;
          chips.appendChild(c);
        });
        body.appendChild(chips);
      }

      var row = document.createElement("div");
      row.className = "price-row";
      var price = document.createElement("div");
      price.className = "price";
      if (p.price) {
        if (p.priceNote) {
          var note = document.createElement("small");
          note.textContent = p.priceNote;
          price.appendChild(note);
        }
        var b = document.createElement("b");
        b.textContent = p.price;
        price.appendChild(b);
      } else {
        var ask = document.createElement("b");
        ask.className = "ask";
        ask.textContent = "اسأل عن السعر";
        price.appendChild(ask);
      }
      row.appendChild(price);

      var order = document.createElement("a");
      order.className = "order js-order";
      order.href = "#quote";
      order.textContent = "اطلب";
      row.appendChild(order);
      body.appendChild(row);

      card.appendChild(body);
      frame.appendChild(card);

      wire(order, (D.waIntro || "") + " عايز أعرف سعر ومواصفات: " + (p.name || ""));
      return frame;
    }

    var products = (D.products || []).filter(function (p) { return p && (p.name || p.image || p.spec); });
    var devGrid = document.getElementById("devicesGrid");
    var accGrid = document.getElementById("accessoriesGrid");
    var accWrap = document.getElementById("accWrap");
    var devs = products.filter(function (p) { return p.type !== "accessory"; });
    var accs = products.filter(function (p) { return p.type === "accessory"; });

    if (devGrid) {
      devGrid.innerHTML = "";
      devs.forEach(function (p) { devGrid.appendChild(cardFor(p)); });
    }
    if (accGrid && accWrap) {
      accGrid.innerHTML = "";
      accs.forEach(function (p) { accGrid.appendChild(cardFor(p)); });
      accWrap.hidden = !accs.length;
    }
    var productsSection = document.getElementById("products");
    if (productsSection) productsSection.hidden = !products.length;

    /* ---------------- إحنا مين ---------------- */
    var A = D.about || {};
    var aboutSec = document.getElementById("about");
    if (aboutSec) {
      var facts = document.getElementById("aboutFacts");
      var factsData = [
        { icon: "clock", label: "ساعات العمل", value: A.hours },
        { icon: "pin", label: "المنطقة", value: A.area },
        { icon: "truck", label: "الشحن", value: A.shipping }
      ].filter(function (f) { return f.value && String(f.value).trim(); });

      var ICONS = {
        clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7.4V12l3.2 2"/></svg>',
        pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11Z"/><circle cx="12" cy="10" r="2.6"/></svg>',
        truck: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7h10v9H3zM13 10h4l3 3v3h-7"/><circle cx="7" cy="18" r="1.8"/><circle cx="17" cy="18" r="1.8"/></svg>'
      };

      if (facts) {
        facts.innerHTML = "";
        factsData.forEach(function (f) {
          var row = document.createElement("div");
          row.className = "fact";
          var ic = document.createElement("span");
          ic.className = "fact-ic";
          ic.innerHTML = ICONS[f.icon] || ICONS.clock;
          var txt = document.createElement("div");
          var l = document.createElement("small");
          l.textContent = f.label;
          var v = document.createElement("b");
          v.textContent = f.value;
          txt.appendChild(l);
          txt.appendChild(v);
          row.appendChild(ic);
          row.appendChild(txt);
          facts.appendChild(row);
        });
      }

      var aboutText = q(aboutSec, ".js-about-text");
      if (aboutText) {
        var at = (A.text || "").trim();
        aboutText.innerHTML = at ? richText(at) : "";
        aboutText.hidden = !at;
      }
      var aboutTitle = q(aboutSec, ".js-about-title");
      if (aboutTitle) aboutTitle.innerHTML = richText(A.title || "إحنا مين");

      aboutSec.hidden = !(factsData.length || (A.text || "").trim());
    }

    /* ---------------- آراء العملاء ---------------- */
    var quotes = (D.testimonials || []).filter(function (t) { return t && (t.text || t.name); });
    var quotesSec = document.getElementById("testimonials");
    var quotesGrid = document.getElementById("quotesGrid");
    if (quotesSec && quotesGrid) {
      quotesGrid.innerHTML = "";
      quotes.forEach(function (t) {
        var card = document.createElement("figure");
        card.className = "quote";
        var mark = document.createElement("span");
        mark.className = "quote-mark";
        mark.setAttribute("aria-hidden", "true");
        mark.textContent = "”";
        card.appendChild(mark);
        if (t.text) {
          var p = document.createElement("blockquote");
          p.textContent = t.text;
          card.appendChild(p);
        }
        if (t.name) {
          var cap = document.createElement("figcaption");
          cap.textContent = t.name;
          card.appendChild(cap);
        }
        quotesGrid.appendChild(card);
      });
      quotesSec.hidden = !quotes.length;
    }

    /* ---------------- الأسئلة الشائعة ---------------- */
    var faqs = (D.faqs || []).filter(function (f) { return f && (f.q || f.a); });
    var faqSec = document.getElementById("faq");
    var faqList = document.getElementById("faqList");
    if (faqSec && faqList) {
      faqList.innerHTML = "";
      faqs.forEach(function (f) {
        var item = document.createElement("details");
        item.className = "faq-item";
        var sum = document.createElement("summary");
        sum.textContent = f.q || "";
        item.appendChild(sum);
        if (f.a) {
          var p = document.createElement("p");
          p.textContent = f.a;
          item.appendChild(p);
        }
        faqList.appendChild(item);
      });
      faqSec.hidden = !faqs.length;
    }

    /* ---------------- نموذج عرض السعر ---------------- */
    var form = document.getElementById("quoteForm");
    var typeSel = document.getElementById("qType");
    if (typeSel) {
      var opts = (D.services || []).map(function (s) { return s.title; }).filter(Boolean);
      opts.push("أجهزة", "ملحقات", "استفسار آخر");
      typeSel.innerHTML = "";
      opts.forEach(function (o) {
        var opt = document.createElement("option");
        opt.value = o;
        opt.textContent = o;
        typeSel.appendChild(opt);
      });
    }
    /* لو الزائر مسجل دخول: نملّى الاسم والإيميل تلقائيًا */
    try {
      var tk0 = localStorage.getItem("friends-user-token") || "";
      if (tk0) {
        fetch("https://friends-admin.medonet2648.workers.dev/me", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: tk0 })
        }).then(function (r) { return r.json(); }).then(function (d) {
          var nm = document.getElementById("qName");
          if (d && d.user && d.user.name && nm && !nm.value) nm.value = d.user.name;
        }).catch(function () {});
      }
    } catch (e) {}

    if (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var msgEl = document.getElementById("quoteMsg");
        var name = (document.getElementById("qName").value || "").trim();
        var type = typeSel ? typeSel.value : "";
        var place = (document.getElementById("qPlace").value || "").trim();
        var details = (document.getElementById("qDetails").value || "").trim();

        if (!name) {
          if (msgEl) { msgEl.className = "msg err"; msgEl.textContent = "اكتب اسمك الأول."; }
          return;
        }
        var lines = [D.waIntro || "السلام عليكم، جاي من موقع FRIENDS.", "طلب عرض سعر:", "الاسم: " + name];
        if (type) lines.push("النوع: " + type);
        if (place) lines.push("المكان: " + place);
        if (details) lines.push("التفاصيل: " + details);

        var url = waUrl(lines.join("\n"));
        if (!url) {
          if (msgEl) { msgEl.className = "msg err"; msgEl.textContent = "رقم الواتساب لسه ما اتحددش."; }
          return;
        }
        /* نسجّل الطلب على السيرفر كمان (لو الشبكة سمحت) عشان يظهر فى «حسابى» */
        try {
          var payload = { name: name, type: type, place: place, details: details };
          var tk = "";
          try { tk = localStorage.getItem("friends-user-token") || ""; } catch (e) {}
          if (tk) payload.token = tk;
          fetch("https://friends-admin.medonet2648.workers.dev/quote", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
          }).catch(function () {});
        } catch (e) {}

        if (msgEl) { msgEl.className = "msg ok"; msgEl.textContent = "بنفتح واتساب…"; }
        var win = window.open(url, "_blank", "noopener");
        if (!win) window.location.href = url;
        if (msgEl) msgEl.textContent = "لو واتساب مفتحش، دوس «اطلب على واتساب» فوق.";
      });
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
      /* آخر ٣ مستجدات + «عرض الكل» */
      var moreBtn = document.getElementById("postsMore");
      var allPosts = Array.prototype.slice.call(postsGrid.children);
      if (moreBtn) {
        if (allPosts.length > 3) {
          allPosts.forEach(function (el, i) { if (i >= 3) el.classList.add("post-hidden"); });
          moreBtn.hidden = false;
          moreBtn.addEventListener("click", function () {
            allPosts.forEach(function (el) { el.classList.remove("post-hidden"); });
            moreBtn.hidden = true;
          });
        } else {
          moreBtn.hidden = true;
        }
      }
      postsSection.hidden = !postsGrid.children.length;
    }

    /* ---------------- أزرار الواتساب العامة ---------------- */
    all(".js-wa").forEach(function (a) {
      wire(a, D.waIntro);
    });

    /* ---------------- السوشيال (فيسبوك / ماسنجر) ---------------- */
    var soc = D.social || {};
    var links = { facebook: (soc.facebook || "").trim(), messenger: (soc.messenger || "").trim() };
    Object.keys(links).forEach(function (k) {
      var url = links[k];
      all('[data-social="' + k + '"]').forEach(function (el) {
        if (!url) { el.hidden = true; return; }
        el.href = url;
        el.target = "_blank";
        el.rel = "noopener";
        el.hidden = false;
      });
    });
    var topSoc = document.getElementById("topSoc");
    if (topSoc) {
      var anyShown = all("[data-social]", topSoc).some(function (a) { return !a.hidden; });
      topSoc.hidden = !anyShown;
    }

    /* ---------------- الرقم (مكان واحد) ---------------- */
    var shown = D.phoneDisplay || D.phone || "";
    all(".js-phone").forEach(function (a) {
      if (!shown) { a.classList.add("hidden"); return; }
      a.classList.remove("hidden");
      if (a.classList.contains("btn")) a.textContent = "اتصل: " + shown;
      a.href = "tel:" + String(D.phone || "").replace(/[^0-9+]/g, "");
      var t = a.querySelector(".js-phone-text");
      if (t) t.textContent = shown;
    });
    all(".js-phone-text").forEach(function (s) {
      if (shown) s.textContent = shown;
    });

    /* ---------------- ساعة الهيدر (تاريخ ووقت القاهرة) ---------------- */
    function initClock() {
      var el = document.getElementById("clockText");
      var elM = document.getElementById("clockTextM");
      if (!el && !elM) return;
      function two(n) { return (n < 10 ? "0" : "") + n; }
      function paintClock() {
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
      paintClock();
      setInterval(paintClock, 15000);
    }

    /* ---------------- حركة وتأثيرات (بدون مكتبات) ---------------- */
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
      var targets = all(".sec-head, .stat, .frame, .cta-box, .post, .hero-actions, .fact, .quote, .faq-item, .quote-box");
      if (!reduce) {
        targets.forEach(function (el) { el.classList.add("rv"); });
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
    }

    initFx();
    initClock();

    /* ---------------- PWA ---------------- */
    if ("serviceWorker" in navigator && location.protocol === "https:") {
      window.addEventListener("load", function () {
        navigator.serviceWorker.register("sw.js").catch(function () {});
      });
    }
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

/* الفوتر فيه نفس أزرار السوشيال، فبنخفى الأزرار العائمة لما الفوتر يبان
   عشان ما تغطيش محتواه على الموبايل. */
(function () {
  var fl = document.getElementById("floaters");
  var ft = document.querySelector("footer");
  if (!fl || !ft || !("IntersectionObserver" in window)) return;
  new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      fl.classList.toggle("is-off", e.isIntersecting && e.intersectionRatio > 0.25);
    });
  }, { threshold: [0, 0.25, 0.5] }).observe(ft);
})();
