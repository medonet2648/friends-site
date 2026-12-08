/* =========================================================
   FRIENDS — لوحة الإدارة
   بتقرا assets/site-data.js من GitHub، بتعدّل عليه، وبتحفظ
   (Commit) على فرع main. مفيش أى توكن مكتوب هنا — التوكن
   بياخده من المستخدم وبيتخزن فى متصفحه بس.
   ========================================================= */
(function () {
  "use strict";

  var OWNER = "medonet2648";
  var REPO = "friends-site";
  var BRANCH = "main";
  var FILE = "assets/site-data.js";
  var API = "https://api.github.com";
  var TOKEN_KEY = "friends-admin-token";
  var THEME_KEY = "friends-theme";

  var $ = function (sel) { return document.querySelector(sel); };
  var root = document.documentElement;

  /* ---------------- الوضع غامق / فاتح ---------------- */
  var themeBtn = $("#themeBtn");
  function paintTheme(theme) {
    root.setAttribute("data-theme", theme);
    var l = themeBtn && themeBtn.querySelector(".lbl");
    if (l) l.textContent = theme === "light" ? "وضع غامق" : "وضع فاتح";
  }
  var savedTheme = null;
  try { savedTheme = localStorage.getItem(THEME_KEY); } catch (e) {}
  paintTheme(savedTheme === "light" ? "light" : "dark");
  if (themeBtn) {
    themeBtn.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "light" ? "dark" : "light";
      paintTheme(next);
      try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
    });
  }

  /* ---------------- التوكن (على الجهاز بس) ---------------- */
  function getToken() { try { return localStorage.getItem(TOKEN_KEY) || ""; } catch (e) { return ""; } }
  function saveToken(t) { try { localStorage.setItem(TOKEN_KEY, t); } catch (e) {} }
  function dropToken() { try { localStorage.removeItem(TOKEN_KEY); } catch (e) {} }

  /* ---------------- نداءات GitHub ---------------- */
  function gh(path, opts) {
    opts = opts || {};
    var headers = {
      "Authorization": "Bearer " + getToken(),
      "Accept": "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28"
    };
    if (opts.body) headers["Content-Type"] = "application/json";
    return fetch(API + path, {
      method: opts.method || "GET",
      headers: headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined
    }).then(function (res) {
      return res.text().then(function (txt) {
        var data = null;
        try { data = txt ? JSON.parse(txt) : null; } catch (e) { data = null; }
        if (!res.ok) {
          var err = new Error((data && data.message) || ("HTTP " + res.status));
          err.status = res.status;
          throw err;
        }
        return data;
      });
    });
  }

  function errText(err) {
    if (!err) return "حصل خطأ غير متوقع.";
    if (err.status === 401) return "التوكن غلط أو منتهى. اعمل توكن جديد والصقه تانى.";
    if (err.status === 403) return "التوكن مش عنده صلاحية الكتابة على المستودع. لازم يكون فيه Contents: Read and write.";
    if (err.status === 404) return "المستودع أو الملف مش موجود، أو التوكن مش شايفه. اتأكد إن التوكن متحدد عليه friends-site.";
    if (err.status === 409) return "فيه تعديل تانى اتعمل على الملف فى نفس الوقت. دوس «تحديث من GitHub» وجرب تانى.";
    if (err.status === 422) return "GitHub رفض الطلب: " + (err.message || "") + " — جرب تحديث الصفحة وجرب تانى.";
    if (!err.status) return "مش قادر أوصل لـ GitHub. اتأكد من النت وجرب تانى.";
    return "حصل خطأ: " + (err.message || "غير معروف") + " (" + err.status + ")";
  }

  /* ---------------- تحويل الملف ---------------- */
  function b64decode(b64) {
    var bin = atob(String(b64).replace(/\s/g, ""));
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder("utf-8").decode(bytes);
  }
  function b64encode(str) {
    var bytes = new TextEncoder().encode(str);
    var bin = "";
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  function parseData(text) {
    var w = {};
    /* الملف بيعمل window.FRIENDS_DATA = {...} — بننفّذه فى صندوق مقفول */
    new Function("window", text + "\n;return window.FRIENDS_DATA;")(w);
    if (!w.FRIENDS_DATA || typeof w.FRIENDS_DATA !== "object") {
      throw new Error("الملف مش فيه FRIENDS_DATA");
    }
    return w.FRIENDS_DATA;
  }

  function serializeData(d) {
    return "/* =========================================================\n" +
      "   FRIENDS — بيانات الموقع\n" +
      "   الملف ده بيتكتب من لوحة الإدارة admin.html، وتقدر تعدّله بإيدك برضه.\n" +
      "   أهم حاجة: الرقم فى phone (صيغة دولية) · price فاضية = «اسأل عن السعر»\n" +
      "   · name فاضية = يظهر نوع الجهاز · texts فيها نصوص الصفحة.\n" +
      "   ========================================================= */\n\n" +
      "window.FRIENDS_DATA = " + JSON.stringify(d, null, 2) + ";\n";
  }

  /* ---------------- الحالة ---------------- */
  var state = { data: null, sha: null, text: "" };

  var loginView = $("#loginView");
  var panelView = $("#panelView");
  var loginMsg = $("#loginMsg");
  var loadMsg = $("#loadMsg");
  var publishMsg = $("#publishMsg");

  function setMsg(el, text, kind) {
    if (!el) return;
    el.className = "msg" + (el === loadMsg ? " msg-block" : "") + (kind ? " " + kind : "");
    el.textContent = text || "";
  }

  /* ---------------- الدخول ---------------- */
  function login() {
    var tok = ($("#tokenInput").value || "").trim();
    if (!tok) { setMsg(loginMsg, "الصق التوكن الأول.", "err"); return; }
    if (!/^(gh[pousr]_|github_pat_)/.test(tok)) {
      setMsg(loginMsg, "ده مش شكل توكن GitHub. التوكن بيبدأ بـ github_pat_ أو ghp_.", "err");
      return;
    }
    var btn = $("#loginBtn");
    btn.disabled = true;
    setMsg(loginMsg, "بجرّب التوكن…", "info");
    saveToken(tok);
    gh("/repos/" + OWNER + "/" + REPO).then(function (repo) {
      if (!repo.permissions || !repo.permissions.push) {
        dropToken();
        throw Object.assign(new Error("no push"), { status: 403 });
      }
      $("#tokenInput").value = "";
      setMsg(loginMsg, "", "");
      showPanel();
      return load();
    }).catch(function (err) {
      dropToken();
      setMsg(loginMsg, errText(err), "err");
    }).then(function () { btn.disabled = false; });
  }

  function showPanel() {
    loginView.hidden = true;
    panelView.hidden = false;
    $("#repoLine").textContent = OWNER + "/" + REPO + " · " + BRANCH;
  }
  function showLogin() {
    panelView.hidden = true;
    loginView.hidden = false;
    setMsg(loginMsg, "", "");
  }

  function logout() {
    dropToken();
    state = { data: null, sha: null, text: "" };
    showLogin();
  }

  /* ---------------- تحميل البيانات ---------------- */
  function load() {
    setMsg(loadMsg, "بجيب البيانات من GitHub…", "info");
    return gh("/repos/" + OWNER + "/" + REPO + "/contents/" + FILE + "?ref=" + BRANCH)
      .then(function (file) {
        var text = b64decode(file.content);
        var data = parseData(text);
        state = { data: data, sha: file.sha, text: text };
        renderForm(data);
        setMsg(loadMsg, "البيانات الحالية محمّلة من المستودع. عدّل اللى تحبه ودوس نشر.", "ok");
      })
      .catch(function (err) {
        setMsg(loadMsg, errText(err), "err");
        if (err.status === 401) logout();
      });
  }

  /* ---------------- بناء الفورم ---------------- */
  function fld(labelText, node, hint) {
    var wrap = document.createElement("div");
    wrap.className = "fld";
    var span = document.createElement("span");
    span.textContent = labelText;
    wrap.appendChild(span);
    wrap.appendChild(node);
    if (hint) {
      var small = document.createElement("small");
      small.innerHTML = hint;
      wrap.appendChild(small);
    }
    return wrap;
  }
  function input(value, opts) {
    var i = document.createElement("input");
    i.type = "text";
    if (opts && opts.ltr) i.dir = "ltr";
    if (opts && opts.ph) i.placeholder = opts.ph;
    i.value = value == null ? "" : value;
    return i;
  }
  function area(value, rows) {
    var t = document.createElement("textarea");
    t.rows = rows || 3;
    t.value = value == null ? "" : value;
    return t;
  }

  function renderTrust(trust) {
    var box = $("#trustRows");
    box.innerHTML = "";
    for (var i = 0; i < 3; i++) {
      var item = trust[i] || { title: "", desc: "" };
      var row = document.createElement("div");
      row.className = "rep-item";
      row.innerHTML = '<div class="rep-head"><b>شريط ' + (i + 1) + "</b></div>";
      row.appendChild(fld("العنوان", input(item.title)));
      row.appendChild(fld("السطر الصغير", input(item.desc)));
      box.appendChild(row);
    }
  }

  var DEFAULT_SERVICES = [
    { id: "install", title: "تركيب شبكة هوائية", desc: "معاينة الموقع، تركيب الأكسس والأبراج، تمديد الكابلات، وضبط التوجيه لأعلى إشارة." },
    { id: "setup", title: "ضبط وتوزيع السرعات", desc: "إعداد الهوت سبوت والمستخدمين والبروفايلات، وتقسيم السرعات على المشتركين." },
    { id: "maintenance", title: "صيانة ودعم", desc: "زيارات دورية، متابعة الأعطال، وتبديل الأجهزة البايظة بدون تعطيل الشبكة." }
  ];

  function renderServices(services) {
    var box = $("#serviceRows");
    box.innerHTML = "";
    if (!services || !services.length) services = DEFAULT_SERVICES;
    services.forEach(function (s, i) {
      var row = document.createElement("div");
      row.className = "rep-item";
      row.setAttribute("data-id", s.id || ("svc" + i));
      row.innerHTML = '<div class="rep-head"><b>خدمة ' + (i + 1) + '</b><span class="n" dir="ltr">' + (s.id || "") + "</span></div>";
      row.appendChild(fld("اسم الخدمة", input(s.title)));
      row.appendChild(fld("الوصف", area(s.desc, 2)));
      box.appendChild(row);
    });
  }

  function typeOf(p) {
    if (p && (p.type === "ap" || p.type === "router" || p.type === "switch")) return p.type;
    if (p && (p.id === "router" || p.id === "switch")) return p.id;
    return "ap";
  }

  function productRow(p, index) {
    p = p || {};
    var row = document.createElement("div");
    row.className = "rep-item prod";
    row.setAttribute("data-id", p.id || "");

    var head = document.createElement("div");
    head.className = "rep-head";
    var b = document.createElement("b");
    b.textContent = "جهاز " + (index + 1);
    var del = document.createElement("button");
    del.type = "button";
    del.className = "del-btn";
    del.textContent = "حذف";
    del.addEventListener("click", function () {
      if (!confirm("تحذف الجهاز ده؟")) return;
      row.parentNode.removeChild(row);
      renumber();
    });
    head.appendChild(b);
    head.appendChild(del);
    row.appendChild(head);

    var typeSel = document.createElement("select");
    [["ap", "أكسس بوينت"], ["router", "راوتر"], ["switch", "سويتش"]].forEach(function (t) {
      var o = document.createElement("option");
      o.value = t[0];
      o.textContent = t[1];
      typeSel.appendChild(o);
    });
    typeSel.value = typeOf(p);
    row.appendChild(fld("نوع الجهاز (شكل الرسمة)", typeSel));

    row.appendChild(fld("اسم الموديل", input(p.name, { ph: "سيبها فاضية ويظهر نوع الجهاز" }),
      "لو سيبتها فاضية، الكارت هيورى نوع الجهاز (أكسس بوينت / راوتر / سويتش)."));

    row.appendChild(fld("وصف سطر واحد", input(p.spec)));

    row.appendChild(fld("كلمات قصيرة", input((p.features || []).join(", "), { ltr: false }),
      "افصل بينهم بفاصلة — مثال: 5GHz, PoE, مقاوم للمياه"));

    var priceWrap = document.createElement("div");
    priceWrap.className = "grid2";
    var priceInput = input(p.price, { ltr: true, ph: "2,850 ج.م" });
    var noteInput = input(p.priceNote, { ph: "يبدأ من" });
    var ask = document.createElement("label");
    ask.className = "chk";
    var askBox = document.createElement("input");
    askBox.type = "checkbox";
    askBox.checked = !p.price;
    ask.appendChild(askBox);
    ask.appendChild(document.createTextNode("اسأل عن السعر (من غير رقم)"));
    askBox.addEventListener("change", function () {
      priceInput.disabled = askBox.checked;
      if (askBox.checked) priceInput.value = "";
    });
    priceInput.disabled = askBox.checked;
    var c1 = fld("السعر", priceInput);
    c1.appendChild(ask);
    priceWrap.appendChild(c1);
    priceWrap.appendChild(fld("ملاحظة السعر", noteInput));
    row.appendChild(priceWrap);

    row.appendChild(fld("شارة (اختيارى)", input(p.badge, { ph: "الأكثر طلبًا" })));

    return row;
  }

  function renumber() {
    Array.prototype.forEach.call(document.querySelectorAll("#productRows .prod"), function (r, i) {
      var b = r.querySelector(".rep-head b");
      if (b) b.textContent = "جهاز " + (i + 1);
    });
  }

  function renderProducts(products) {
    var box = $("#productRows");
    box.innerHTML = "";
    (products || []).forEach(function (p, i) { box.appendChild(productRow(p, i)); });
  }

  function renderForm(d) {
    $("#heroTitle").value = (d.texts && d.texts.heroTitle) || "";
    $("#heroDesc").value = (d.texts && d.texts.heroDesc) || "";
    $("#phone").value = d.phone || "";
    $("#phoneDisplay").value = d.phoneDisplay || "";
    renderTrust((d.texts && d.texts.trust) || []);
    renderServices(d.services || []);
    renderProducts(d.products || []);
  }

  /* ---------------- قراءة الفورم ---------------- */
  function splitFeatures(v) {
    return String(v || "").split(/[,،]/).map(function (s) { return s.trim(); }).filter(Boolean);
  }

  function collect() {
    var trust = [];
    Array.prototype.forEach.call(document.querySelectorAll("#trustRows .rep-item"), function (r) {
      var ins = r.querySelectorAll("input");
      trust.push({ title: ins[0].value.trim(), desc: ins[1].value.trim() });
    });

    var services = [];
    Array.prototype.forEach.call(document.querySelectorAll("#serviceRows .rep-item"), function (r) {
      var ins = r.querySelectorAll("input, textarea");
      services.push({ id: r.getAttribute("data-id"), title: ins[0].value.trim(), desc: ins[1].value.trim() });
    });

    var products = [];
    Array.prototype.forEach.call(document.querySelectorAll("#productRows .prod"), function (r) {
      var sel = r.querySelector("select");
      var inputs = r.querySelectorAll("input[type=text]");
      /* inputs: name, spec, features, price, priceNote, badge  (+ checkbox) */
      var texts = [];
      Array.prototype.forEach.call(r.querySelectorAll("input"), function (i) {
        if (i.type === "text") texts.push(i);
      });
      var priceInput = texts[3];
      var askBox = r.querySelector(".chk input");
      products.push({
        id: r.getAttribute("data-id") || "",
        type: sel.value,
        name: texts[0].value.trim(),
        spec: texts[1].value.trim(),
        features: splitFeatures(texts[2].value),
        price: askBox.checked ? "" : priceInput.value.trim(),
        priceNote: askBox.checked ? "" : texts[4].value.trim(),
        badge: texts[5].value.trim()
      });
    });

    return {
      heroTitle: $("#heroTitle").value,
      heroDesc: $("#heroDesc").value,
      trust: trust,
      phone: ($("#phone").value || "").replace(/[^0-9]/g, ""),
      phoneDisplay: ($("#phoneDisplay").value || "").trim(),
      services: services,
      products: products
    };
  }

  function merge(cur, form) {
    var next = JSON.parse(JSON.stringify(cur || {}));
    next.phone = form.phone;
    next.phoneDisplay = form.phoneDisplay;
    if (!next.texts) next.texts = {};
    next.texts.heroTitle = form.heroTitle;
    next.texts.heroDesc = form.heroDesc;
    next.texts.trust = form.trust.filter(function (t) { return t.title || t.desc; });

    var oldSvc = {};
    (cur.services || []).forEach(function (s) { if (s && s.id) oldSvc[s.id] = s; });
    next.services = form.services.map(function (s) {
      var base = oldSvc[s.id] ? JSON.parse(JSON.stringify(oldSvc[s.id])) : { id: s.id };
      base.id = s.id;
      base.title = s.title;
      base.desc = s.desc;
      return base;
    });

    var oldP = {};
    (cur.products || []).forEach(function (p) { if (p && p.id) oldP[p.id] = p; });
    var used = {};
    next.products = form.products.map(function (p) {
      var base = (p.id && oldP[p.id]) ? JSON.parse(JSON.stringify(oldP[p.id])) : {};
      var id = p.id || newId();
      while (used[id]) id = newId();
      used[id] = true;
      base.id = id;
      base.type = p.type;
      base.name = p.name;
      base.spec = p.spec;
      base.features = p.features;
      base.price = p.price;
      base.priceNote = p.priceNote;
      base.badge = p.badge;
      return base;
    });

    return next;
  }

  function newId() {
    return "dev-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6);
  }

  /* ---------------- النشر ---------------- */
  function publish() {
    if (!state.data) { setMsg(publishMsg, "لسه مفيش بيانات محمّلة.", "err"); return; }

    var form = collect();

    if (!form.phone || !/^[1-9][0-9]{7,14}$/.test(form.phone)) {
      setMsg(publishMsg, "رقم الواتساب لازم يكون صيغة دولية: كود البلد والرقم، من غير + ومن غير صفر فى الأول.", "err");
      return;
    }

    var next = merge(state.data, form);
    var text = serializeData(next);

    if (text === state.text) {
      setMsg(publishMsg, "مفيش أى تغيير عن اللى على GitHub — عدّل حاجة الأول.", "info");
      return;
    }

    var btn = $("#publishBtn");
    btn.disabled = true;
    setMsg(publishMsg, "بنشر على GitHub…", "info");

    gh("/repos/" + OWNER + "/" + REPO + "/contents/" + FILE, {
      method: "PUT",
      body: {
        message: "تحديث بيانات الموقع من لوحة الإدارة",
        content: b64encode(text),
        sha: state.sha,
        branch: BRANCH
      }
    }).then(function (res) {
      state.sha = res.content.sha;
      state.text = text;
      state.data = parseData(text);
      setMsg(publishMsg, "اتنشر ✓ — هيظهر على الموقع خلال دقيقة. (لو مش ظاهر، اعمل تحديث للصفحة بعد شوية)", "ok");
    }).catch(function (err) {
      setMsg(publishMsg, errText(err), "err");
      if (err.status === 401) logout();
    }).then(function () {
      btn.disabled = false;
    });
  }

  /* ---------------- ربط الأحداث ---------------- */
  $("#loginBtn").addEventListener("click", login);
  $("#tokenInput").addEventListener("keydown", function (e) {
    if (e.key === "Enter") { e.preventDefault(); login(); }
  });
  $("#logoutBtn").addEventListener("click", function () {
    if (confirm("تخرج من لوحة الإدارة؟ (التوكن هيتشال من الجهاز)")) logout();
  });
  $("#reloadBtn").addEventListener("click", function () {
    if (!confirm("تجيب البيانات الحالية من GitHub؟ أى تعديل لسه منشرهوش هيضيع.")) return;
    load();
  });
  $("#addProductBtn").addEventListener("click", function () {
    var box = $("#productRows");
    box.appendChild(productRow({ type: "ap", name: "", spec: "", features: [], price: "", priceNote: "", badge: "" }, box.children.length));
    renumber();
  });
  $("#publishBtn").addEventListener("click", publish);
  $("#editForm").addEventListener("submit", function (e) { e.preventDefault(); });

  /* ---------------- نقطة للاختبار/التشخيص ---------------- */
  window.FRIENDS_ADMIN = {
    load: load,
    publish: publish,
    collect: collect,
    getState: function () { return state; }
  };

  /* ---------------- البداية ---------------- */
  if (getToken()) {
    gh("/repos/" + OWNER + "/" + REPO).then(function (repo) {
      if (repo.permissions && repo.permissions.push) { showPanel(); load(); }
      else { dropToken(); showLogin(); }
    }).catch(function () { dropToken(); showLogin(); });
  } else {
    showLogin();
  }
})();
