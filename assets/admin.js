/* =========================================================
   FRIENDS — لوحة الإدارة
   بتقرا assets/site-data.js، بتعدّل عليه، وبتحفظ (Commit) على
   فرع main عن طريق Worker صغير على Cloudflare. مفيش أى توكن GitHub
   فى المتصفح: كلمة سر واحدة بس، والتوكن محفوظ على السيرفر.
   ========================================================= */
(function () {
  "use strict";

  var OWNER = "medonet2648";
  var REPO = "friends-site";
  var BRANCH = "main";
  var FILE = "assets/site-data.js";
  /* عنوان الـWorker بتاع اللوحة (Cloudflare).
     بيتحط هنا بعد النشر — مثال: https://friends-admin.xxxx.workers.dev */
  var WORKER = "https://friends-admin.medonet2648.workers.dev";
  var PASS_KEY = "friends-admin-pass";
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

  /* ---------------- كلمة السر (على الجهاز بس) ---------------- */
  function getPass() { try { return localStorage.getItem(PASS_KEY) || ""; } catch (e) { return ""; } }
  function savePass(p) { try { localStorage.setItem(PASS_KEY, p); } catch (e) {} }
  function dropPass() { try { localStorage.removeItem(PASS_KEY); } catch (e) {} }

  /* ---------------- نداءات السيرفر (Worker) ----------------
     كل حاجة بتروح للـWorker: /repo /read /write /delete
     وبتبعت كلمة السر مع كل طلب. */
  function worker(action, payload) {
    if (!WORKER) return Promise.reject(Object.assign(new Error("no worker url"), { status: -1 }));
    var body = Object.assign({ password: getPass() }, payload || {});
    return fetch(WORKER + "/" + action, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    }).then(function (res) {
      return res.text().then(function (txt) {
        var data = null;
        try { data = txt ? JSON.parse(txt) : null; } catch (e) { data = null; }
        if (!res.ok) {
          var err = new Error((data && data.error) || ("HTTP " + res.status));
          err.status = res.status;
          throw err;
        }
        return data || {};
      });
    }, function () {
      var err = new Error("network");
      err.status = 0;
      throw err;
    });
  }

  /* نفس النداء بس من غير كلمة السر — لمسار استرجاع كلمة السر */
  function workerNoPass(action, payload) {
    if (!WORKER) return Promise.reject(Object.assign(new Error("no worker url"), { status: -1 }));
    return fetch(WORKER + "/" + action, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload || {})
    }).then(function (res) {
      return res.text().then(function (txt) {
        var data = null;
        try { data = txt ? JSON.parse(txt) : null; } catch (e) { data = null; }
        if (!res.ok) {
          var err = new Error((data && data.error) || ("HTTP " + res.status));
          err.status = res.status;
          throw err;
        }
        return data || {};
      });
    }, function () {
      var err = new Error("network");
      err.status = 0;
      throw err;
    });
  }

  function errText(err) {
    if (!err) return "حصل خطأ غير متوقع.";
    if (err.status === -1) return "السيرفر لسه مش متظبط. كلّم ميدو.";
    if (err.status === 401) return "كلمة السر غلط. اتأكد منها وجرب تانى.";
    if (err.status === 429) return "محاولات كتير. استنى شوية وجرب تانى.";
    if (err.status === 403) return "السيرفر مش قادر يكتب على المستودع — توكن GitHub اللى على السيرفر مش عنده صلاحية الكتابة.";
    if (err.status === 404) return "الملف أو المستودع مش موجود على السيرفر.";
    if (err.status === 409) return "فيه تعديل تانى اتعمل على الملف فى نفس الوقت. دوس «تحديث من GitHub» وجرب تانى.";
    if (err.status === 422) return "GitHub رفض الطلب: " + (err.message || "") + " — جرب تحديث الصفحة وجرب تانى.";
    if (err.status === 0) return "مش قادر أوصل للسيرفر. اتأكد من النت وجرب تانى.";
    if (err.status === 503) return err.message || "السيرفر مش جاهز دلوقتى. جرب تانى بعد شوية.";
    return "حصل خطأ: " + (err.message || "غير معروف") + (err.status ? " (" + err.status + ")" : "");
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
  var passCard = $("#passCard");
  var changePassMsg = $("#changePassMsg");
  var canChangePassword = false;

  function applyCapabilities() {
    if (passCard) passCard.hidden = !canChangePassword;
  }

  function setMsg(el, text, kind) {
    if (!el) return;
    el.className = "msg" + (el === loadMsg ? " msg-block" : "") + (kind ? " " + kind : "");
    el.textContent = text || "";
  }

  /* ---------------- الدخول ---------------- */
  function login() {
    var pass = ($("#passInput").value || "").trim();
    if (!pass) { setMsg(loginMsg, "اكتب كلمة السر الأول.", "err"); return; }
    var btn = $("#loginBtn");
    btn.disabled = true;
    setMsg(loginMsg, "بدخل…", "info");
    savePass(pass);
    worker("repo").then(function (repo) {
      if (!repo.permissions || !repo.permissions.push) {
        dropPass();
        throw Object.assign(new Error("no push"), { status: 403 });
      }
      canChangePassword = !!repo.canChangePassword;
      applyCapabilities();
      $("#passInput").value = "";
      setMsg(loginMsg, "", "");
      showPanel();
      if (repo.recoveryCode) showRecovery("#recNew", "#recNewCode", repo.recoveryCode);
      loadQuotes();
      return load();
    }).catch(function (err) {
      dropPass();
      setMsg(loginMsg, err.status === 401 ? "كلمة السر غلط." : errText(err), "err");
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
    dropPass();
    state = { data: null, sha: null, text: "" };
    showLogin();
  }

  /* ---------------- تحميل البيانات ---------------- */
  function load() {
    setMsg(loadMsg, "بجيب البيانات من GitHub…", "info");
    return worker("read", { path: FILE })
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

  /* ---------------- الصور: ضغط ورفع ---------------- */
  function compressImage(file) {
    return new Promise(function (resolve, reject) {
      if (!file || !/^image\//.test(file.type)) { reject(new Error("الملف مش صورة")); return; }
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var maxDim = 1400;
        var w = img.naturalWidth || img.width;
        var h = img.naturalHeight || img.height;
        if (!w || !h) { URL.revokeObjectURL(url); reject(new Error("مش قادر أقرا مقاس الصورة")); return; }
        if (Math.max(w, h) > maxDim) {
          var sc = maxDim / Math.max(w, h);
          w = Math.round(w * sc); h = Math.round(h * sc);
        }
        var canvas = document.createElement("canvas");
        canvas.width = w; canvas.height = h;
        var ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);

        var LIMIT = 500 * 1024;
        var q = 0.82;
        var data = canvas.toDataURL("image/jpeg", q);
        var bytes = Math.round((data.length - data.indexOf(",") - 1) * 0.75);

        while (bytes > LIMIT && q > 0.4) {
          q -= 0.1;
          data = canvas.toDataURL("image/jpeg", q);
          bytes = Math.round((data.length - data.indexOf(",") - 1) * 0.75);
        }
        var guard = 0;
        while (bytes > LIMIT && guard < 6) {
          guard++;
          w = Math.max(320, Math.round(w * 0.8));
          h = Math.max(240, Math.round(h * 0.8));
          canvas.width = w; canvas.height = h;
          ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);
          data = canvas.toDataURL("image/jpeg", 0.72);
          bytes = Math.round((data.length - data.indexOf(",") - 1) * 0.75);
        }
        URL.revokeObjectURL(url);
        resolve({ dataUrl: data, bytes: bytes, width: w, height: h });
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error("الصيغة مش مدعومة")); };
      img.src = url;
    });
  }

  function newPostId() {
    return "post-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 5);
  }

  function deleteImage(path) {
    return worker("delete", { path: path, message: "مسح صورة مش مستخدمة" })
      .catch(function () { /* لو فشل مسحها مش مشكلة */ });
  }

  function collectImages(d) {
    var out = [];
    [((d && d.posts) || []), ((d && d.products) || []), (((d && d.hero) || {}).slides || [])].forEach(function (list) {
      list.forEach(function (x) { if (x && x.image) out.push(x.image); });
    });
    return out;
  }

  function removedImages(oldD, newD) {
    var oldImgs = collectImages(oldD);
    var newImgs = collectImages(newD);
    var out = [];
    oldImgs.forEach(function (img) {
      if (img.indexOf("assets/uploads/") === 0 && newImgs.indexOf(img) === -1 && out.indexOf(img) === -1) out.push(img);
    });
    return out;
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
    row.setAttribute("data-image", p.image || "");
    row._pending = null;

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

    var groupSel = document.createElement("select");
    [["device", "جهاز"], ["accessory", "ملحق"]].forEach(function (t) {
      var o = document.createElement("option");
      o.value = t[0];
      o.textContent = t[1];
      groupSel.appendChild(o);
    });
    groupSel.value = p.type === "accessory" ? "accessory" : "device";
    row.appendChild(fld("النوع", groupSel));

    row.appendChild(fld("الاسم", input(p.name, { ph: "مثال: KT-708" }),
      "الاسم زى ما هو — لو فاضى الكارت مش هيظهر."));

    row.appendChild(fld("المواصفات", area(p.spec, 3),
      "سطر أو أكتر. لو فاضية مش هتظهر."));

    row.appendChild(fld("كلمات قصيرة", input((p.features || []).join(", ")),
      "افصل بينهم بفاصلة — مثال: 5GHz, PoE, مقاوم للمياه"));

    /* صورة الجهاز */
    var imgWrap = document.createElement("div");
    imgWrap.className = "prev-wrap";
    var prev = document.createElement("img");
    prev.className = "prev" + (p.image ? "" : " none");
    prev.alt = "";
    if (p.image) prev.src = p.image;
    imgWrap.appendChild(prev);

    var fileWrap = document.createElement("div");
    var file = document.createElement("input");
    file.type = "file";
    file.accept = "image/*";
    var clear = document.createElement("button");
    clear.type = "button";
    clear.className = "btn btn-ghost btn-sm";
    clear.textContent = "مسح الصورة";
    clear.hidden = !p.image;
    file.addEventListener("change", function () {
      var f = file.files && file.files[0];
      if (!f) return;
      setMsg(publishMsg, "بضغط الصورة…", "info");
      compressImage(f).then(function (out) {
        row._pending = out;
        prev.src = out.dataUrl;
        prev.classList.remove("none");
        clear.hidden = false;
        setMsg(publishMsg, "الصورة جاهزة (" + Math.round(out.bytes / 1024) + " كيلو) — دوس نشر.", "info");
      }).catch(function (err) {
        setMsg(publishMsg, "مش قادر أقرا الصورة: " + err.message, "err");
      });
    });
    clear.addEventListener("click", function () {
      row._pending = null;
      row.setAttribute("data-image", "");
      prev.removeAttribute("src");
      prev.classList.add("none");
      file.value = "";
      clear.hidden = true;
    });
    fileWrap.appendChild(file);
    fileWrap.appendChild(clear);
    imgWrap.appendChild(fileWrap);
    row.appendChild(fld("الصورة", imgWrap, "اختيارى — لو مفيش صورة بيظهر شكل الجهاز الذهبى."));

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

  var CARD_ICONS = [["wifi","واى فاى"],["speed","سرعة"],["shield","أمان"],["card","دفع"],["chart","إحصائيات"],["support","دعم"],["install","تركيب"],["box","جهاز"],["star","تميّز"]];

  function slideRow(sl, index) {
    sl = sl || {};
    var row = document.createElement("div");
    row.className = "rep-item";
    row.setAttribute("data-image", sl.image || "");
    row._pending = null;

    var head = document.createElement("div");
    head.className = "rep-head";
    var b = document.createElement("b");
    b.textContent = "شريحة " + (index + 1);
    var del = document.createElement("button");
    del.type = "button";
    del.className = "del-btn";
    del.textContent = "حذف";
    del.addEventListener("click", function () {
      if (!confirm("تحذف الشريحة؟")) return;
      row.parentNode.removeChild(row);
    });
    head.appendChild(b);
    head.appendChild(del);
    row.appendChild(head);

    var wrap = document.createElement("div");
    wrap.className = "prev-wrap";
    var prev = document.createElement("img");
    prev.className = "prev" + (sl.image ? "" : " none");
    prev.alt = "";
    if (sl.image) prev.src = sl.image;
    wrap.appendChild(prev);
    var fileWrap = document.createElement("div");
    var file = document.createElement("input");
    file.type = "file";
    file.accept = "image/*";
    file.addEventListener("change", function () {
      var f = file.files && file.files[0];
      if (!f) return;
      compressImage(f).then(function (out) {
        row._pending = out;
        prev.src = out.dataUrl;
        prev.classList.remove("none");
      }).catch(function () {});
    });
    fileWrap.appendChild(file);
    wrap.appendChild(fileWrap);
    row.appendChild(fld("صورة الخلفية", wrap));

    row.appendChild(fld("العنوان", input(sl.title, { ph: "اتصل بالعالم *بسرعة أكبر*" }),
      "حط <code>*نجمتين*</code> حوالين الكلمة اللى عايزها ذهبى."));
    row.appendChild(fld("سطر الوصف", area(sl.desc, 2)));
    var two = document.createElement("div");
    two.className = "grid2";
    two.appendChild(fld("نص الزرار", input(sl.btn, { ph: "اكتشف خدماتنا الآن" })));
    two.appendChild(fld("لينك الزرار", input(sl.href, { ltr: true, ph: "#services" })));
    row.appendChild(two);
    return row;
  }

  function renderSlides(list) {
    var box = $("#slideRows");
    if (!box) return;
    box.innerHTML = "";
    (list || []).forEach(function (sl, i) { box.appendChild(slideRow(sl, i)); });
  }

  function cardRow(c, index) {
    c = c || {};
    var row = document.createElement("div");
    row.className = "rep-item";
    var head = document.createElement("div");
    head.className = "rep-head";
    var b = document.createElement("b");
    b.textContent = "كارت " + (index + 1);
    var del = document.createElement("button");
    del.type = "button";
    del.className = "del-btn";
    del.textContent = "حذف";
    del.addEventListener("click", function () {
      if (!confirm("تحذف الكارت؟")) return;
      row.parentNode.removeChild(row);
    });
    head.appendChild(b);
    head.appendChild(del);
    row.appendChild(head);

    var iconSel = document.createElement("select");
    CARD_ICONS.forEach(function (t) {
      var o = document.createElement("option");
      o.value = t[0];
      o.textContent = t[1];
      iconSel.appendChild(o);
    });
    iconSel.value = c.icon || "wifi";
    row.appendChild(fld("الأيقونة", iconSel));
    row.appendChild(fld("العنوان", input(c.title)));
    row.appendChild(fld("سطر الوصف", input(c.desc)));
    var two = document.createElement("div");
    two.className = "grid2";
    two.appendChild(fld("نص الزرار", input(c.btn, { ph: "تعرف أكثر" })));
    two.appendChild(fld("لينك الزرار", input(c.href, { ltr: true, ph: "#services" })));
    row.appendChild(two);
    return row;
  }

  function renderCards(list) {
    var box = $("#cardRows");
    if (!box) return;
    box.innerHTML = "";
    (list || []).forEach(function (c, i) { box.appendChild(cardRow(c, i)); });
  }

  function newSimpleId(prefix) {
    return prefix + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 5);
  }

  function quoteRow(t, index) {
    t = t || {};
    var row = document.createElement("div");
    row.className = "rep-item";
    row.setAttribute("data-id", t.id || "");

    var head = document.createElement("div");
    head.className = "rep-head";
    var b = document.createElement("b");
    b.textContent = "رأى " + (index + 1);
    var del = document.createElement("button");
    del.type = "button";
    del.className = "del-btn";
    del.textContent = "حذف";
    del.addEventListener("click", function () {
      if (!confirm("تحذف الرأى ده؟")) return;
      row.parentNode.removeChild(row);
      renumberQuotes();
    });
    head.appendChild(b);
    head.appendChild(del);
    row.appendChild(head);

    row.appendChild(fld("اسم العميل", input(t.name, { ph: "اسم صاحب الرأى" })));
    row.appendChild(fld("الرأى", area(t.text, 3)));
    return row;
  }

  function renumberQuotes() {
    Array.prototype.forEach.call(document.querySelectorAll("#quoteRows .rep-item"), function (r, i) {
      var b = r.querySelector(".rep-head b");
      if (b) b.textContent = "رأى " + (i + 1);
    });
  }

  function renderTestimonials(list) {
    var box = $("#quoteRows");
    if (!box) return;
    box.innerHTML = "";
    (list || []).forEach(function (t, i) { box.appendChild(quoteRow(t, i)); });
  }

  function faqRow(f, index) {
    f = f || {};
    var row = document.createElement("div");
    row.className = "rep-item";
    row.setAttribute("data-id", f.id || "");

    var head = document.createElement("div");
    head.className = "rep-head";
    var b = document.createElement("b");
    b.textContent = "سؤال " + (index + 1);
    var del = document.createElement("button");
    del.type = "button";
    del.className = "del-btn";
    del.textContent = "حذف";
    del.addEventListener("click", function () {
      if (!confirm("تحذف السؤال ده؟")) return;
      row.parentNode.removeChild(row);
      renumberFaqs();
    });
    head.appendChild(b);
    head.appendChild(del);
    row.appendChild(head);

    row.appendChild(fld("السؤال", input(f.q, { ph: "السؤال" })));
    row.appendChild(fld("الجواب", area(f.a, 3)));
    return row;
  }

  function renumberFaqs() {
    Array.prototype.forEach.call(document.querySelectorAll("#faqRows .rep-item"), function (r, i) {
      var b = r.querySelector(".rep-head b");
      if (b) b.textContent = "سؤال " + (i + 1);
    });
  }

  function renderFaqs(list) {
    var box = $("#faqRows");
    if (!box) return;
    box.innerHTML = "";
    (list || []).forEach(function (f, i) { box.appendChild(faqRow(f, i)); });
  }

  function fmtWhen(iso) {
    if (!iso) return "";
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    try {
      return new Intl.DateTimeFormat("ar-EG", {
        day: "numeric", month: "long", year: "numeric",
        hour: "numeric", minute: "2-digit", timeZone: "Africa/Cairo"
      }).format(d).replace(/\s*(?:،|في)\s*/, " — ");
    } catch (e) { return d.toISOString().slice(0, 10); }
  }

  function postRow(p, index) {
    p = p || {};
    var row = document.createElement("div");
    row.className = "rep-item post-item";
    row.setAttribute("data-id", p.id || "");
    row.setAttribute("data-image", p.image || "");
    row.setAttribute("data-at", p.at || "");
    row.setAttribute("data-new", p.id ? "" : "1");
    row.setAttribute("data-pinned", p.pinned ? "1" : "");
    if (p.pinned) row.classList.add("is-pinned");
    row._pending = null;

    var head = document.createElement("div");
    head.className = "rep-head";
    var b = document.createElement("b");
    b.textContent = "منشور " + (index + 1);
    var when = document.createElement("span");
    when.className = "rep-when js-when";
    when.textContent = p.at ? fmtWhen(p.at) : "بدون تاريخ (هيتسجل وقت النشر)";
    b.appendChild(when);
    var del = document.createElement("button");
    del.type = "button";
    del.className = "del-btn";
    del.textContent = "حذف";
    del.addEventListener("click", function () {
      if (!confirm("تحذف المنشور ده؟ (الصورة هتتشال من المستودع بعد النشر)")) return;
      row.parentNode.removeChild(row);
      renumberPosts();
    });
    var pin = document.createElement("button");
    pin.type = "button";
    pin.className = "pin-btn" + (p.pinned ? " is-pinned" : "");
    pin.textContent = p.pinned ? "إلغاء التثبيت" : "تثبيت";
    pin.addEventListener("click", function () {
      var on = row.getAttribute("data-pinned") === "1";
      if (!on) {
        Array.prototype.forEach.call(document.querySelectorAll("#postRows .post-item"), function (r) {
          r.setAttribute("data-pinned", "");
          r.classList.remove("is-pinned");
          var other = r.querySelector(".pin-btn");
          if (other) { other.classList.remove("is-pinned"); other.textContent = "تثبيت"; }
        });
      }
      row.setAttribute("data-pinned", on ? "" : "1");
      row.classList.toggle("is-pinned", !on);
      pin.classList.toggle("is-pinned", !on);
      pin.textContent = on ? "تثبيت" : "إلغاء التثبيت";
      if (!on) {
        var box = document.getElementById("postRows");
        box.insertBefore(row, box.firstChild);
      }
      renumberPosts();
      setMsg(publishMsg, on ? "اتشال التثبيت — دوس نشر." : "المنشور اتثبّت وهو أول واحد — دوس نشر.", "info");
    });
    head.appendChild(b);
    head.appendChild(pin);
    head.appendChild(del);
    row.appendChild(head);

    var wrap = document.createElement("div");
    wrap.className = "prev-wrap";
    var prev = document.createElement("img");
    prev.className = "prev" + (p.image ? "" : " none");
    prev.alt = "";
    if (p.image) prev.src = p.image;
    wrap.appendChild(prev);

    var fileWrap = document.createElement("div");
    var file = document.createElement("input");
    file.type = "file";
    file.accept = "image/*";
    file.addEventListener("change", function () {
      var f = file.files && file.files[0];
      if (!f) return;
      setMsg(publishMsg, "بضغط الصورة…", "info");
      compressImage(f).then(function (out) {
        row._pending = out;
        prev.src = out.dataUrl;
        prev.classList.remove("none");
        setMsg(publishMsg, "الصورة جاهزة (" + Math.round(out.bytes / 1024) + " كيلو · " + out.width + "×" + out.height + ") — دوس نشر.", "info");
      }).catch(function (err) {
        setMsg(publishMsg, "مش قادر أقرا الصورة: " + err.message, "err");
      });
    });
    fileWrap.appendChild(file);
    wrap.appendChild(fileWrap);
    row.appendChild(wrap);

    var text = document.createElement("textarea");
    text.rows = 3;
    text.value = p.text || "";
    row.appendChild(fld("نص المنشور (اختيارى)", text));

    var posWrap = document.createElement("div");
    posWrap.className = "fld";
    var lbl = document.createElement("span");
    lbl.textContent = "مكان النص";
    posWrap.appendChild(lbl);
    var posRow = document.createElement("div");
    posRow.className = "pos-row";
    var group = "pos-" + Math.random().toString(36).slice(2, 8);
    var cur = p.position === "above" ? "above" : "below";
    [["below", "النص تحت الصورة"], ["above", "النص فوق الصورة"]].forEach(function (o) {
      var l = document.createElement("label");
      var r = document.createElement("input");
      r.type = "radio";
      r.name = group;
      r.value = o[0];
      r.checked = cur === o[0];
      l.appendChild(r);
      l.appendChild(document.createTextNode(o[1]));
      posRow.appendChild(l);
    });
    posWrap.appendChild(posRow);
    row.appendChild(posWrap);

    return row;
  }

  function renumberPosts() {
    Array.prototype.forEach.call(document.querySelectorAll("#postRows .post-item"), function (r, i) {
      var b = r.querySelector(".rep-head b");
      if (b) b.textContent = "منشور " + (i + 1);
    });
  }

  function renderPosts(posts) {
    var box = $("#postRows");
    box.innerHTML = "";
    (posts || []).slice().sort(function (a, b) {
      var pa = a && a.pinned ? 1 : 0, pb = b && b.pinned ? 1 : 0;
      if (pa !== pb) return pb - pa;
      var ta = (a && a.at) ? (Date.parse(a.at) || 0) : Date.now();
      var tb = (b && b.at) ? (Date.parse(b.at) || 0) : Date.now();
      return tb - ta;
    }).forEach(function (p, i) { box.appendChild(postRow(p, i)); });
  }

  function renderForm(d) {
    d = d || {};
    var T = d.texts || {};
    var A = d.about || {};
    var S = d.social || {};
    var SEO = d.seo || {};
    $("#heroTitle").value = T.heroTitle || "";
    $("#heroDesc").value = T.heroDesc || "";
    $("#featList").value = (T.features || []).join("\n");
    $("#phone").value = d.phone || "";
    $("#phoneDisplay").value = d.phoneDisplay || "";
    $("#fbUrl").value = S.facebook || "";
    $("#msUrl").value = S.messenger || "";
    $("#seoTitle").value = SEO.title || "";
    $("#seoDesc").value = SEO.description || "";
    $("#aboutTitle").value = A.title || "";
    $("#aboutText").value = A.text || "";
    $("#aboutHours").value = A.hours || "";
    $("#aboutArea").value = A.area || "";
    $("#aboutShipping").value = A.shipping || "";
    var H = d.hero || {};
    renderSlides(H.slides || []);
    renderCards(d.cards || []);
    var W = d.why || {};
    if ($("#whyTitle")) $("#whyTitle").value = W.title || "";
    if ($("#whyItems")) $("#whyItems").value = (W.items || []).join("\n");
    renderTrust(T.trust || []);
    renderServices(d.services || []);
    renderProducts(d.products || []);
    renderTestimonials(d.testimonials || []);
    renderFaqs(d.faqs || []);
    renderPosts(d.posts || []);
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
      var texts = [];
      Array.prototype.forEach.call(r.querySelectorAll("input"), function (i) {
        if (i.type === "text") texts.push(i);
      });
      var specArea = r.querySelector("textarea");
      var askBox = r.querySelector(".chk input");
      products.push({
        id: r.getAttribute("data-id") || "",
        type: sel.value === "accessory" ? "accessory" : "device",
        name: texts[0].value.trim(),
        spec: specArea ? specArea.value.trim() : "",
        features: splitFeatures(texts[1].value),
        image: r.getAttribute("data-image") || "",
        price: askBox.checked ? "" : texts[2].value.trim(),
        priceNote: askBox.checked ? "" : texts[3].value.trim(),
        badge: texts[4].value.trim(),
        _row: r
      });
    });

    var testimonials = [];
    Array.prototype.forEach.call(document.querySelectorAll("#quoteRows .rep-item"), function (r) {
      var ins = r.querySelectorAll("input[type=text]");
      var ta = r.querySelector("textarea");
      testimonials.push({
        id: r.getAttribute("data-id") || "",
        name: ins[0].value.trim(),
        text: ta ? ta.value.trim() : ""
      });
    });

    var faqs = [];
    Array.prototype.forEach.call(document.querySelectorAll("#faqRows .rep-item"), function (r) {
      var ins = r.querySelectorAll("input[type=text]");
      var ta = r.querySelector("textarea");
      faqs.push({
        id: r.getAttribute("data-id") || "",
        q: ins[0].value.trim(),
        a: ta ? ta.value.trim() : ""
      });
    });

    var posts = [];
    Array.prototype.forEach.call(document.querySelectorAll("#postRows .post-item"), function (r) {
      var sel = r.querySelector("input[type=radio]:checked");
      var ta = r.querySelector("textarea");
      var at = r.getAttribute("data-at") || "";
      if (!at && r.getAttribute("data-new") === "1") at = new Date().toISOString();
      if (at) r.setAttribute("data-at", at);
      var whenEl = r.querySelector(".js-when");
      if (whenEl) whenEl.textContent = fmtWhen(at);
      posts.push({
        id: r.getAttribute("data-id") || "",
        image: r.getAttribute("data-image") || "",
        text: (ta && ta.value ? ta.value : "").trim(),
        position: sel ? sel.value : "below",
        at: at,
        pinned: r.getAttribute("data-pinned") === "1",
        _row: r
      });
    });

    var slides = [];
    Array.prototype.forEach.call(document.querySelectorAll("#slideRows .rep-item"), function (r) {
      var ins = r.querySelectorAll("input[type=text]");
      var ta = r.querySelector("textarea");
      slides.push({
        image: r.getAttribute("data-image") || "",
        title: ins[0].value.trim(),
        desc: ta ? ta.value.trim() : "",
        btn: ins[1].value.trim(),
        href: ins[2].value.trim(),
        _row: r
      });
    });

    var cards = [];
    Array.prototype.forEach.call(document.querySelectorAll("#cardRows .rep-item"), function (r) {
      var sel = r.querySelector("select");
      var ins = r.querySelectorAll("input[type=text]");
      cards.push({
        icon: sel.value,
        title: ins[0].value.trim(),
        desc: ins[1].value.trim(),
        btn: ins[2].value.trim(),
        href: ins[3].value.trim()
      });
    });

    var whyTitleEl = $("#whyTitle"), whyItemsEl = $("#whyItems");

    return {
      slides: slides,
      cards: cards,
      whyTitle: whyTitleEl ? whyTitleEl.value.trim() : "",
      whyItems: whyItemsEl ? String(whyItemsEl.value || "").split(/\n/).map(function (x) { return x.trim(); }).filter(Boolean) : [],
      heroTitle: $("#heroTitle").value,
      heroDesc: $("#heroDesc").value,
      features: String($("#featList").value || "").split(/\n/).map(function (x) { return x.trim(); }).filter(Boolean),
      trust: trust,
      phone: ($("#phone").value || "").replace(/[^0-9]/g, ""),
      phoneDisplay: ($("#phoneDisplay").value || "").trim(),
      facebook: ($("#fbUrl").value || "").trim(),
      messenger: ($("#msUrl").value || "").trim(),
      seoTitle: ($("#seoTitle").value || "").trim(),
      seoDesc: ($("#seoDesc").value || "").trim(),
      aboutTitle: ($("#aboutTitle").value || "").trim(),
      aboutText: ($("#aboutText").value || "").trim(),
      aboutHours: ($("#aboutHours").value || "").trim(),
      aboutArea: ($("#aboutArea").value || "").trim(),
      aboutShipping: ($("#aboutShipping").value || "").trim(),
      services: services,
      products: products,
      testimonials: testimonials,
      faqs: faqs,
      posts: posts
    };
  }

  function merge(cur, form) {
    var next = JSON.parse(JSON.stringify(cur || {}));
    next.phone = form.phone;
    next.phoneDisplay = form.phoneDisplay;
    if (!next.texts) next.texts = {};
    next.texts.heroTitle = form.heroTitle;
    next.texts.heroDesc = form.heroDesc;
    next.texts.features = form.features;
    next.texts.trust = form.trust.filter(function (t) { return t.title || t.desc; });

    next.hero = next.hero || {};
    next.hero.slides = form.slides.filter(function (s) { return s.image || s.title; }).map(function (s) {
      return { image: s.image || "", title: s.title, desc: s.desc, btn: s.btn, href: s.href };
    });
    next.cards = form.cards.filter(function (c) { return c.title || c.desc; }).slice(0, 5);
    next.why = next.why || {};
    next.why.title = form.whyTitle || "ليه تختارنا؟";
    next.why.items = form.whyItems;

    if (!next.social) next.social = {};
    next.social.facebook = form.facebook;
    next.social.messenger = form.messenger;

    if (!next.seo) next.seo = {};
    next.seo.title = form.seoTitle;
    next.seo.description = form.seoDesc;

    if (!next.about) next.about = {};
    next.about.title = form.aboutTitle;
    next.about.text = form.aboutText;
    next.about.hours = form.aboutHours;
    next.about.area = form.aboutArea;
    next.about.shipping = form.aboutShipping;

    var oldT = {};
    (cur.testimonials || []).forEach(function (t) { if (t && t.id) oldT[t.id] = t; });
    next.testimonials = form.testimonials.map(function (t) {
      var base = (t.id && oldT[t.id]) ? JSON.parse(JSON.stringify(oldT[t.id])) : {};
      base.id = t.id || newSimpleId("q");
      base.name = t.name;
      base.text = t.text;
      return base;
    }).filter(function (t) { return t.text || t.name; });

    var oldF = {};
    (cur.faqs || []).forEach(function (f) { if (f && f.id) oldF[f.id] = f; });
    next.faqs = form.faqs.map(function (f) {
      var base = (f.id && oldF[f.id]) ? JSON.parse(JSON.stringify(oldF[f.id])) : {};
      base.id = f.id || newSimpleId("faq");
      base.q = f.q;
      base.a = f.a;
      return base;
    }).filter(function (f) { return f.q || f.a; });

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
      base.image = p.image || "";
      base.price = p.price;
      base.priceNote = p.priceNote;
      base.badge = p.badge;
      return base;
    });

    var oldPost = {};
    (cur.posts || []).forEach(function (x) { if (x && x.id) oldPost[x.id] = x; });
    var usedPost = {};
    next.posts = form.posts.map(function (p) {
      var base = (p.id && oldPost[p.id]) ? JSON.parse(JSON.stringify(oldPost[p.id])) : {};
      var id = p.id || newPostId();
      while (usedPost[id]) id = newPostId();
      usedPost[id] = true;
      base.id = id;
      base.image = p.image;
      base.text = p.text;
      base.position = p.position === "above" ? "above" : "below";
      base.at = p.at || base.at || "";
      if (p.pinned) base.pinned = true; else delete base.pinned;
      return base;
    }).filter(function (p) { return p.image; });

    return next;
  }

  function newId() {
    return "dev-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6);
  }

  /* ---------------- تغيير كلمة السر ---------------- */
  function changePassword() {
    var cur = ($("#curPass").value || "").trim();
    var np = ($("#newPass").value || "").trim();
    var np2 = ($("#newPass2").value || "").trim();
    if (!cur) { setMsg(changePassMsg, "اكتب كلمة السر الحالية.", "err"); return; }
    if (!np) { setMsg(changePassMsg, "اكتب كلمة السر الجديدة.", "err"); return; }
    if (np.length < 8) { setMsg(changePassMsg, "كلمة السر الجديدة لازم تكون ٨ حروف على الأقل.", "err"); return; }
    if (np !== np2) { setMsg(changePassMsg, "التأكيد مش زى كلمة السر الجديدة.", "err"); return; }
    if (np === cur) { setMsg(changePassMsg, "الجديدة زى القديمة — اختار كلمة سر مختلفة.", "err"); return; }
    var btn = $("#changePassBtn");
    btn.disabled = true;
    setMsg(changePassMsg, "بحفظ…", "info");
    worker("change-password", { password: cur, newPassword: np }).then(function (r) {
      savePass(np);
      $("#curPass").value = "";
      $("#newPass").value = "";
      $("#newPass2").value = "";
      if (r && r.recoveryCode) showRecovery("#recNew", "#recNewCode", r.recoveryCode);
      setMsg(changePassMsg, "كلمة السر اتغيرت ✓ — استخدم الجديدة من المرة الجاية.", "ok");
    }).catch(function (err) {
      if (err.status === 401) setMsg(changePassMsg, "كلمة السر الحالية غلط.", "err");
      else if (err.status === 503) setMsg(changePassMsg, err.message || "تغيير كلمة السر مش متاح دلوقتى.", "err");
      else setMsg(changePassMsg, errText(err), "err");
    }).then(function () { btn.disabled = false; });
  }

  /* ---------------- طلبات عروض السعر ---------------- */
  var QUOTE_STATUS = [["new", "جديد"], ["contacted", "تم التواصل"], ["done", "تم"], ["canceled", "ملغى"]];

  function renderQuotes(list) {
    var box = $("#quotesAdmin");
    if (!box) return;
    box.innerHTML = "";
    if (!list || !list.length) {
      var empty = document.createElement("p");
      empty.className = "adm-lead small";
      empty.textContent = "مفيش طلبات لحد الآن.";
      box.appendChild(empty);
      return;
    }
    list.forEach(function (q) {
      var row = document.createElement("div");
      row.className = "rep-item";
      var head = document.createElement("div");
      head.className = "rep-head";
      var b = document.createElement("b");
      b.textContent = (q.name || "زائر") + " — " + (q.type || "طلب");
      var st = document.createElement("select");
      QUOTE_STATUS.forEach(function (o) {
        var op = document.createElement("option");
        op.value = o[0];
        op.textContent = o[1];
        st.appendChild(op);
      });
      st.value = q.status || "new";
      st.addEventListener("change", function () {
        setMsg($("#quotesMsg"), "بحفظ الحالة…", "info");
        worker("admin/quote-status", { id: q.id, status: st.value }).then(function () {
          setMsg($("#quotesMsg"), "اتحفظت الحالة ✓", "ok");
        }).catch(function (err) {
          setMsg($("#quotesMsg"), errText(err), "err");
        });
      });
      head.appendChild(b);
      head.appendChild(st);
      row.appendChild(head);

      var meta = document.createElement("p");
      meta.className = "adm-lead small";
      meta.textContent = [
        q.email ? ("الإيميل: " + q.email) : "",
        q.phone ? ("موبايل: " + q.phone) : "",
        q.place ? ("المكان: " + q.place) : "",
        q.at ? ("التاريخ: " + fmtWhen(q.at)) : ""
      ].filter(Boolean).join(" · ");
      row.appendChild(meta);

      if (q.details) {
        var d = document.createElement("p");
        d.className = "adm-lead small";
        d.textContent = q.details;
        row.appendChild(d);
      }
      box.appendChild(row);
    });
  }

  function loadQuotes() {
    var msg = $("#quotesMsg");
    setMsg(msg, "بجيب الطلبات…", "info");
    return worker("admin/quotes").then(function (r) {
      renderQuotes(r.quotes || []);
      setMsg(msg, "", "");
    }).catch(function (err) {
      setMsg(msg, errText(err), "err");
    });
  }

  /* ---------------- النشر ---------------- */
  function publish() {
    if (!state.data) { setMsg(publishMsg, "لسه مفيش بيانات محمّلة.", "err"); return; }

    var form = collect();

    if (!form.phone || !/^[1-9][0-9]{7,14}$/.test(form.phone)) {
      setMsg(publishMsg, "رقم الواتساب لازم يكون صيغة دولية: كود البلد والرقم، من غير + ومن غير صفر فى الأول.", "err");
      return;
    }

    var btn = $("#publishBtn");
    btn.disabled = true;

    var uploads = form.posts.filter(function (p) { return p._row && p._row._pending; })
      .concat(form.products.filter(function (p) { return p._row && p._row._pending; }))
      .concat(form.slides.filter(function (s) { return s._row && s._row._pending; }));
    setMsg(publishMsg, uploads.length ? "برفع الصور…" : "بنشر…", "info");

    var chain = Promise.resolve();
    uploads.forEach(function (p) {
      chain = chain.then(function () {
        var row = p._row;
        var pending = row._pending;
        var name = "img-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6) + ".jpg";
        var path = "assets/uploads/" + name;
        setMsg(publishMsg, "برفع الصورة (" + Math.round(pending.bytes / 1024) + " كيلو)…", "info");
        return worker("write", {
          path: path,
          content: pending.dataUrl.split(",")[1],
          message: "رفع صورة من لوحة الإدارة"
        }).then(function () {
          row.setAttribute("data-image", path);
          row._pending = null;
          p.image = path;
        });
      });
    });

    chain.then(function () {
      var next = merge(state.data, form);
      var text = serializeData(next);

      if (text === state.text) {
        setMsg(publishMsg, "مفيش أى تغيير عن اللى على GitHub — عدّل حاجة الأول.", "info");
        return null;
      }

      setMsg(publishMsg, "بحدّث بيانات الموقع…", "info");
      return worker("write", {
        path: FILE,
        content: b64encode(text),
        message: "تحديث بيانات الموقع من لوحة الإدارة"
      }).then(function (res) {
        var gone = removedImages(state.data, next);
        state.sha = res.sha;
        state.text = text;
        state.data = next;
        renderPosts(next.posts || []);
        loadQuotes();
        return Promise.all(gone.map(deleteImage)).then(function () {
          setMsg(publishMsg, "اتنشر ✓ — التحديث بيظهر على الموقع على طول (أى حد فاتح الصفحة هيتحدّث لوحده).", "ok");
        });
      });
    }).catch(function (err) {
      setMsg(publishMsg, errText(err), "err");
      if (err.status === 401) logout();
    }).then(function () {
      btn.disabled = false;
    });
  }

  /* ---------------- ربط الأحداث ---------------- */
  $("#loginBtn").addEventListener("click", login);
  $("#passInput").addEventListener("keydown", function (e) {
    if (e.key === "Enter") { e.preventDefault(); login(); }
  });
  $("#logoutBtn").addEventListener("click", function () {
    if (confirm("تخرج من لوحة الإدارة؟ (كلمة السر هتتشال من الجهاز)")) logout();
  });
  $("#reloadBtn").addEventListener("click", function () {
    if (!confirm("تجيب البيانات الحالية من GitHub؟ أى تعديل لسه منشرهوش هيضيع.")) return;
    load();
  });
  $("#addProductBtn").addEventListener("click", function () {
    var box = $("#productRows");
    box.appendChild(productRow({ type: "device", name: "", spec: "", features: [], image: "", price: "", priceNote: "", badge: "" }, box.children.length));
    renumber();
    box.lastChild.scrollIntoView({ block: "nearest" });
  });
  var addSlideBtn = $("#addSlideBtn");
  if (addSlideBtn) addSlideBtn.addEventListener("click", function () {
    var box = $("#slideRows");
    box.appendChild(slideRow({ image: "", title: "", desc: "", btn: "", href: "" }, box.children.length));
    box.lastChild.scrollIntoView({ block: "nearest" });
  });
  var addCardBtn = $("#addCardBtn");
  if (addCardBtn) addCardBtn.addEventListener("click", function () {
    var box = $("#cardRows");
    box.appendChild(cardRow({ icon: "wifi", title: "", desc: "", btn: "", href: "" }, box.children.length));
    box.lastChild.scrollIntoView({ block: "nearest" });
  });
  $("#addQuoteBtn").addEventListener("click", function () {
    var box = $("#quoteRows");
    box.appendChild(quoteRow({ name: "", text: "" }, box.children.length));
    renumberQuotes();
    box.lastChild.scrollIntoView({ block: "nearest" });
  });
  $("#addFaqBtn").addEventListener("click", function () {
    var box = $("#faqRows");
    box.appendChild(faqRow({ q: "", a: "" }, box.children.length));
    renumberFaqs();
    box.lastChild.scrollIntoView({ block: "nearest" });
  });
  $("#addPostBtn").addEventListener("click", function () {
    var box = $("#postRows");
    box.appendChild(postRow({ id: "", image: "", text: "", position: "below" }, box.children.length));
    renumberPosts();
    box.lastChild.scrollIntoView({ block: "nearest" });
  });
  $("#publishBtn").addEventListener("click", publish);
  var reloadQuotesBtn = $("#reloadQuotesBtn");
  if (reloadQuotesBtn) reloadQuotesBtn.addEventListener("click", loadQuotes);
  $("#changePassBtn").addEventListener("click", changePassword);
  $("#editForm").addEventListener("submit", function (e) { e.preventDefault(); });

  /* ---------------- كود الاسترجاع ---------------- */
  function showRecovery(boxSel, codeSel, code) {
    var box = $(boxSel), el = $(codeSel);
    if (!box || !el) return;
    el.textContent = code;
    box.hidden = false;
    box.scrollIntoView({ block: "nearest" });
  }

  function wireCopy(btnSel, codeSel) {
    var b = $(btnSel), c = $(codeSel);
    if (!b || !c) return;
    b.addEventListener("click", function () {
      var txt = (c.textContent || "").trim();
      if (!txt) return;
      var done = function () {
        var old = b.textContent;
        b.textContent = "اتنسخ ✓";
        setTimeout(function () { b.textContent = old; }, 1500);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(done, function () {});
      } else {
        try {
          var r = document.createRange();
          r.selectNodeContents(c);
          var sel = window.getSelection();
          sel.removeAllRanges();
          sel.addRange(r);
          document.execCommand("copy");
          sel.removeAllRanges();
          done();
        } catch (e) {}
      }
    });
  }
  wireCopy("#recCopy", "#recOutCode");
  wireCopy("#recNewCopy", "#recNewCode");

  var forgotLink = $("#forgotLink");
  if (forgotLink) {
    forgotLink.addEventListener("click", function (e) {
      e.preventDefault();
      var box = $("#resetBox");
      if (box) box.hidden = !box.hidden;
    });
  }

  function doReset() {
    var code = ($("#recCode").value || "").trim();
    var p1 = $("#recPass").value || "";
    var p2 = $("#recPass2").value || "";
    var btn = $("#resetBtn");
    if (!code) { setMsg($("#resetMsg"), "اكتب كود الاسترجاع الأول.", "err"); return; }
    if (p1.length < 8) { setMsg($("#resetMsg"), "كلمة السر الجديدة لازم تكون ٨ حروف على الأقل.", "err"); return; }
    if (p1 !== p2) { setMsg($("#resetMsg"), "التأكيد مش مطابق لكلمة السر.", "err"); return; }
    btn.disabled = true;
    setMsg($("#resetMsg"), "بحفظ…", "info");
    workerNoPass("reset-password", { recoveryCode: code, newPassword: p1 }).then(function (r) {
      savePass(p1);
      $("#recCode").value = "";
      $("#recPass").value = "";
      $("#recPass2").value = "";
      $("#passInput").value = p1;
      if (r && r.recoveryCode) showRecovery("#recOut", "#recOutCode", r.recoveryCode);
      setMsg($("#resetMsg"), "كلمة السر اتغيرت ✓ — احفظ الكود الجديد، وبعدها دوس «دخول» بالباسورد الجديدة.", "ok");
    }).catch(function (err) {
      if (err.status === 401 || err.status === 429 || err.status === 503) {
        setMsg($("#resetMsg"), err.message || errText(err), "err");
      } else {
        setMsg($("#resetMsg"), errText(err), "err");
      }
    }).then(function () { btn.disabled = false; });
  }
  if ($("#resetBtn")) {
    $("#resetBtn").addEventListener("click", doReset);
    $("#recPass2").addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); doReset(); }
    });
  }

  /* ---------------- نقطة للاختبار/التشخيص ---------------- */
  window.FRIENDS_ADMIN = {
    load: load,
    publish: publish,
    collect: collect,
    getState: function () { return state; }
  };

  /* ---------------- البداية ---------------- */
  if (getPass()) {
    worker("repo").then(function (repo) {
      if (repo.permissions && repo.permissions.push) {
        canChangePassword = !!repo.canChangePassword;
        applyCapabilities();
        showPanel();
        loadQuotes();
        load();
      }
      else { dropPass(); showLogin(); }
    }).catch(function () { dropPass(); showLogin(); });
  } else {
    showLogin();
  }
})();
