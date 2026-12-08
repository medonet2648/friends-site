/* =========================================================
   FRIENDS — صفحة حساب الزائر
   الجلسة توكن بيتحفظ فى المتصفح وبيتبعت للـWorker فى الهيدر.
   ========================================================= */
(function () {
  "use strict";

  var WORKER = "https://friends-admin.medonet2648.workers.dev";
  var TOKEN_KEY = "friends-user-token";
  var token = "";

  function $(s) { return document.querySelector(s); }
  function setMsg(el, text, kind) {
    if (!el) return;
    el.className = "msg" + (kind ? " " + kind : "");
    el.textContent = text || "";
  }

  function getToken() {
    try { return localStorage.getItem(TOKEN_KEY) || ""; } catch (e) { return ""; }
  }
  function saveToken(t) {
    token = t || "";
    try {
      if (t) localStorage.setItem(TOKEN_KEY, t);
      else localStorage.removeItem(TOKEN_KEY);
    } catch (e) {}
  }

  function api(action, payload) {
    var body = Object.assign({}, payload || {});
    if (token) body.token = token;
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
    });
  }

  var STATUS = {
    "new": "جديد",
    "contacted": "تم التواصل",
    "done": "تم",
    "canceled": "ملغى"
  };

  function fmtWhen(iso) {
    if (!iso) return "";
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    try {
      return new Intl.DateTimeFormat("ar-EG", {
        day: "numeric", month: "long", year: "numeric",
        hour: "numeric", minute: "2-digit", timeZone: "Africa/Cairo"
      }).format(d);
    } catch (e) { return d.toISOString().slice(0, 10); }
  }

  function renderQuotes(list) {
    var box = $("#quotesList");
    var empty = $("#quotesEmpty");
    box.innerHTML = "";
    (list || []).forEach(function (q) {
      var card = document.createElement("article");
      card.className = "acct-quote";

      var top = document.createElement("div");
      top.className = "acct-quote-top";
      var t = document.createElement("b");
      t.textContent = q.type || "طلب عرض سعر";
      var st = document.createElement("span");
      st.className = "st st-" + (q.status || "new");
      st.textContent = STATUS[q.status] || "جديد";
      top.appendChild(t);
      top.appendChild(st);
      card.appendChild(top);

      if (q.place) {
        var p = document.createElement("p");
        p.className = "acct-quote-meta";
        p.textContent = "المكان: " + q.place;
        card.appendChild(p);
      }
      if (q.details) {
        var d = document.createElement("p");
        d.className = "acct-quote-body";
        d.textContent = q.details;
        card.appendChild(d);
      }
      var when = fmtWhen(q.at);
      if (when) {
        var tm = document.createElement("time");
        tm.className = "acct-quote-date";
        tm.textContent = when;
        card.appendChild(tm);
      }
      box.appendChild(card);
    });
    empty.hidden = !!(list && list.length);
  }

  function showAuth() {
    $("#authView").hidden = false;
    $("#acctView").hidden = true;
  }

  function showAccount(user) {
    $("#authView").hidden = true;
    $("#acctView").hidden = false;
    $("#acctName").textContent = user.name ? ("أهلًا " + user.name) : "حسابى";
    $("#acctEmail").textContent = user.email || "";
    api("my-quotes").then(function (r) {
      renderQuotes(r.quotes || []);
    }).catch(function () {
      renderQuotes([]);
    });
  }

  function boot() {
    var note = $("#acctNote");
    var hash = (location.hash || "").replace(/^#/, "");
    var params = {};
    hash.split("&").forEach(function (kv) {
      var i = kv.indexOf("=");
      if (i > 0) params[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1));
    });

    if (params.token) {
      saveToken(params.token);
      history.replaceState(null, "", location.pathname);
    }
    if (params.err) {
      note.hidden = false;
      note.textContent = params.err === "google"
        ? "الدخول بجوجل مكتملش. جرب تانى أو استخدم الإيميل."
        : "حصلت مشكلة فى الدخول. جرب تانى.";
    }

    token = getToken();

    /* جوجل متاح؟ */
    api("auth/config").then(function (cfg) {
      if (cfg && cfg.google) {
        $("#googleWrap").hidden = false;
        $("#googleBtn").href = WORKER + "/auth/google";
      }
    }).catch(function () {});

    if (token) {
      api("me").then(function (r) {
        if (r && r.user) showAccount(r.user);
        else { saveToken(""); showAuth(); }
      }).catch(function () { saveToken(""); showAuth(); });
    } else {
      showAuth();
    }

    /* التابات */
    Array.prototype.forEach.call(document.querySelectorAll(".acct-tab"), function (b) {
      b.addEventListener("click", function () {
        var tab = b.getAttribute("data-tab");
        Array.prototype.forEach.call(document.querySelectorAll(".acct-tab"), function (x) {
          x.classList.toggle("on", x === b);
        });
        $("#loginForm").hidden = tab !== "login";
        $("#regForm").hidden = tab !== "register";
      });
    });

    /* دخول */
    $("#loginForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var btn = this.querySelector("button");
      btn.disabled = true;
      setMsg($("#loginMsg"), "بدخل…", "info");
      api("login", {
        email: $("#loginEmail").value.trim(),
        password: $("#loginPass").value
      }).then(function (r) {
        saveToken(r.token);
        showAccount(r.user);
      }).catch(function (err) {
        setMsg($("#loginMsg"), err.message || "مش قادر أدخل.", "err");
      }).then(function () { btn.disabled = false; });
    });

    /* تسجيل */
    $("#regForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var btn = this.querySelector("button");
      btn.disabled = true;
      setMsg($("#regMsg"), "بسجّل…", "info");
      api("signup", {
        name: $("#regName").value.trim(),
        email: $("#regEmail").value.trim(),
        phone: $("#regPhone").value.trim(),
        password: $("#regPass").value
      }).then(function (r) {
        saveToken(r.token);
        showAccount(r.user);
      }).catch(function (err) {
        setMsg($("#regMsg"), err.message || "مش قادر أسجّل.", "err");
      }).then(function () { btn.disabled = false; });
    });

    /* خروج */
    $("#logoutBtn").addEventListener("click", function () {
      api("logout").catch(function () {}).then(function () {
        saveToken("");
        showAuth();
        setMsg($("#loginMsg"), "", "");
      });
    });
  }

  boot();
})();
