/**
 * FRIENDS — Worker بسيط للوحة الإدارة
 * ------------------------------------------------------------
 * ليه؟ عشان ميدو يدخل بكلمة سر واحدة، ومفيش توكن GitHub فى متصفحه خالص.
 * التوكن بيتحفظ هنا كـ secret على Cloudflare (GITHUB_TOKEN)، وكلمة السر
 * كمان سر (ADMIN_PASSWORD). اللوحة بتكلم الـWorker بس.
 *
 * المسارات:
 *   GET  /health          → { ok: true }  (للتأكد إن الـWorker شغال)
 *   POST /repo            → { ok, permissions: { push: true } }
 *   POST /read            → { content (base64), sha }
 *   POST /write           → { sha }        (commit على GitHub)
 *   POST /delete          → { ok: true }
 *   POST /change-password → { ok: true, recoveryCode }  (hash + salt فى KV، مش النص)
 *   POST /reset-password  → { ok: true, recoveryCode }  (بكود الاسترجاع، من غير كلمة السر)
 *
 * كل POST بياخد JSON فيه password + الحقول المطلوبة.
 * المتغيرات (vars): OWNER, REPO, BRANCH, ALLOWED_ORIGIN
 * الأسرار (secrets): GITHUB_TOKEN, ADMIN_PASSWORD
 * ------------------------------------------------------------
 */

const MAX_BODY = 3 * 1024 * 1024; // 3 ميجا — الصور بتتصغّر فى المتصفح قبل الرفع

/* المسارات المسموح للوحة تكتبها — أى حاجة تانية مرفوضة */
const ALLOWED = [
  /^assets\/site-data\.js$/,
  /^assets\/uploads\/[A-Za-z0-9._-]{1,80}\.(jpg|jpeg|png|webp)$/
];

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";
    const cors = corsHeaders(origin, env);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }

    if (url.pathname === "/health" || url.pathname === "/") {
      return json({ ok: true, service: "friends-admin", time: new Date().toISOString() }, 200, cors);
    }

    if (request.method !== "POST") {
      return json({ error: "استخدم POST للطلبات." }, 405, cors);
    }

    let body;
    try {
      const raw = await request.text();
      if (raw.length > MAX_BODY) {
        return json({ error: "الطلب كبير أوى." }, 413, cors);
      }
      body = raw ? JSON.parse(raw) : {};
    } catch (e) {
      return json({ error: "الطلب مش JSON صح." }, 400, cors);
    }

    const kvOk = !!(env.KV && typeof env.KV.get === "function");
    if (!env.GITHUB_TOKEN || (!env.ADMIN_PASSWORD && !kvOk)) {
      return json({ error: "السيرفر مش متظبط: ناقص ADMIN_PASSWORD أو GITHUB_TOKEN." }, 500, cors);
    }

    const action = url.pathname.replace(/^\/+/, "").replace(/\/+$/, "");
    const ip = request.headers.get("CF-Connecting-IP") || "unknown";

    /* استرجاع كلمة السر: مسار مستقل — مش محتاج كلمة السر الحالية،
       عشان كده بيتعامل قبل بوابة الباسورد وليه حمايته الخاصة. */
    if (action === "reset-password") {
      return await handleReset(body, env, kvOk, ip, cors);
    }

    if (tooManyTries(ip)) {
      return json({ error: "محاولات دخول كتير. استنى شوية وجرب تانى." }, 429, cors);
    }

    /* كلمة السر: سجل الـhash اللى فى KV الأول، وبعده السر الأصلى —
       لكن لو حصل تغيير قبل كده والسجل مش موجود: بنرفض (فشل مغلق). */
    const given = typeof body.password === "string" ? body.password : body.oldPassword;
    let stored = null, changed = false;
    if (kvOk) {
      try {
        stored = await env.KV.get("admin_password");
        changed = !!(await env.KV.get("password_changed"));
      } catch (e) { stored = null; }
    }
    if (!stored && changed) {
      return json({ error: "كلمة السر اتغيرت قبل كده ومحفوظها مش موجود على السيرفر — لازم reset من إعدادات السيرفر." }, 503, cors);
    }
    const okPass = stored ? await verifyRecord(given, stored)
      : (env.ADMIN_PASSWORD ? await checkPassword(given, env.ADMIN_PASSWORD) : false);
    if (!okPass) {
      noteFailure(ip);
      await sleep(500);
      return json({ error: "كلمة السر غلط." }, 401, cors);
    }
    noteSuccess(ip);

    try {
      if (action === "repo") {
        const repo = await gh(env, `/repos/${owner(env)}/${repoName(env)}`);
        /* لو مفيش كود استرجاع محفوظ، بنولّد واحد ونعرضه فى اللوحة مرة واحدة
           عشان يبقى عنده طريقة يسترجع بيها من أول يوم. */
        let recoveryCode = null;
        if (kvOk) {
          try {
            const existing = await env.KV.get("recovery_hash");
            if (!existing) recoveryCode = await newRecoveryCode(env);
          } catch (e) { recoveryCode = null; }
        }
        return json({ ok: true, permissions: repo.permissions || { push: true }, canChangePassword: kvOk, recoveryCode }, 200, cors);
      }

      if (action === "read") {
        const path = checkPath(body.path);
        const file = await gh(env, contentsUrl(env, path) + `?ref=${encodeURIComponent(branch(env))}`);
        return json({ ok: true, content: file.content, sha: file.sha }, 200, cors);
      }

      if (action === "write") {
        const path = checkPath(body.path);
        const content = String(body.content || "");
        if (!content) return json({ error: "مفيش محتوى للرفع." }, 400, cors);
        const message = cleanMessage(body.message);
        let sha = body.sha || null;
        if (!sha) {
          try {
            const cur = await gh(env, contentsUrl(env, path) + `?ref=${encodeURIComponent(branch(env))}`);
            sha = cur && cur.sha ? cur.sha : null;
          } catch (e) {
            if (e.status !== 404) throw e; // 404 = ملف جديد
          }
        }
        const payload = { message, content, branch: branch(env) };
        if (sha) payload.sha = sha;
        const res = await gh(env, contentsUrl(env, path), { method: "PUT", body: payload });
        return json({ ok: true, sha: res && res.content ? res.content.sha : null }, 200, cors);
      }

      if (action === "delete") {
        const path = checkPath(body.path);
        const message = cleanMessage(body.message) || "مسح ملف من لوحة الإدارة";
        let sha = body.sha || null;
        if (!sha) {
          const cur = await gh(env, contentsUrl(env, path) + `?ref=${encodeURIComponent(branch(env))}`);
          sha = cur.sha;
        }
        await gh(env, contentsUrl(env, path), { method: "DELETE", body: { message, sha, branch: branch(env) } });
        return json({ ok: true }, 200, cors);
      }

      if (action === "change-password") {
        if (!kvOk) {
          return json({ error: "تغيير كلمة السر مش متاح دلوقتى (مفيش مخزن مربوط بالسيرفر)." }, 503, cors);
        }
        const np = String(body.newPassword || "");
        if (np.length < 8) {
          return json({ error: "كلمة السر الجديدة لازم تكون ٨ حروف على الأقل." }, 400, cors);
        }
        if (np.length > 128) {
          return json({ error: "كلمة السر الجديدة طويلة أوى (أقصى ١٢٨ حرف)." }, 400, cors);
        }
        if (typeof given === "string" && given === np) {
          return json({ error: "الجديدة زى القديمة — اختار كلمة سر مختلفة." }, 400, cors);
        }
        const rec = await hashPassword(np);
        await env.KV.put("admin_password", JSON.stringify(rec));
        await env.KV.put("password_changed", "1");
        const recoveryCode = await newRecoveryCode(env);
        await env.KV.put("reset_guard", JSON.stringify({ fails: 0 }));
        return json({ ok: true, recoveryCode }, 200, cors);
      }

      return json({ error: "مسار غير معروف." }, 404, cors);
    } catch (err) {
      const status = err && err.status ? err.status : 500;
      return json({ error: ghErrorAr(status, err && err.message), status }, status >= 400 && status < 600 ? status : 500, cors);
    }
  }
};

/* ---------------- مساعدات ---------------- */

function owner(env) { return env.OWNER || "medonet2648"; }
function repoName(env) { return env.REPO || "friends-site"; }
function branch(env) { return env.BRANCH || "main"; }

function contentsUrl(env, path) {
  return `/repos/${owner(env)}/${repoName(env)}/contents/${path.split("/").map(encodeURIComponent).join("/")}`;
}

function checkPath(p) {
  const path = String(p || "").trim().replace(/^\/+/, "");
  if (!path || !ALLOWED.some((re) => re.test(path))) {
    const e = new Error("path not allowed");
    e.status = 400;
    throw e;
  }
  return path;
}

function cleanMessage(m) {
  const s = String(m || "").replace(/\s+/g, " ").trim().slice(0, 120);
  return s || "تحديث من لوحة الإدارة";
}

function json(obj, status, extraHeaders) {
  return new Response(JSON.stringify(obj), {
    status: status || 200,
    headers: Object.assign({ "Content-Type": "application/json; charset=utf-8" }, extraHeaders || {})
  });
}

function corsHeaders(origin, env) {
  const allowed = String(env.ALLOWED_ORIGIN || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const ok = allowed.includes("*") || (origin && allowed.includes(origin));
  const h = {
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
  if (ok) h["Access-Control-Allow-Origin"] = allowed.includes("*") ? (origin || "*") : origin;
  return h;
}

async function checkPassword(given, expected) {
  if (typeof given !== "string" || !given) return false;
  const a = await sha256(given);
  const b = await sha256(expected);
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/* ---------------- hash كلمة السر (PBKDF2 + salt) ---------------- */
const PBKDF2_ITER = 150000;

function toB64(bytes) {
  let bin = "";
  const arr = new Uint8Array(bytes);
  for (let i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);
  return btoa(bin);
}

function fromB64(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function pbkdf2(password, salt, iter) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: salt, iterations: iter, hash: "SHA-256" }, key, 256);
  return new Uint8Array(bits);
}

async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await pbkdf2(password, salt, PBKDF2_ITER);
  return { v: 1, alg: "PBKDF2-SHA256", iter: PBKDF2_ITER, salt: toB64(salt), hash: toB64(hash) };
}

function sameBytes(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

async function verifyRecord(given, recordJson) {
  if (typeof given !== "string" || !given) return false;
  let rec = null;
  try { rec = JSON.parse(recordJson); } catch (e) { rec = null; }
  if (!rec || !rec.salt || !rec.hash) return false;
  const iter = Number(rec.iter) > 0 ? Number(rec.iter) : PBKDF2_ITER;
  const got = await pbkdf2(given, fromB64(rec.salt), iter);
  return sameBytes(got, fromB64(rec.hash));
}

/* ---------------- كود الاسترجاع ---------------- */
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // من غير حروف/أرقام متلخبطة
const CODE_LEN = 20;
const CODE_GROUPS = 4;
const RESET_MAX_FAILS = 10;
const RESET_LOCK_MS = 15 * 60 * 1000;

function makeRecoveryCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LEN));
  let raw = "";
  for (let i = 0; i < CODE_LEN; i++) raw += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  const size = Math.ceil(CODE_LEN / CODE_GROUPS);
  const parts = [];
  for (let i = 0; i < CODE_LEN; i += size) parts.push(raw.slice(i, i + size));
  return parts.join("-");
}

function normalizeCode(v) {
  return String(v == null ? "" : v).toUpperCase().replace(/[^A-Z0-9]/g, "");
}

async function newRecoveryCode(env) {
  const code = makeRecoveryCode();
  await env.KV.put("recovery_hash", JSON.stringify(await hashPassword(normalizeCode(code))));
  return code;
}

async function getResetGuard(env) {
  try {
    const raw = await env.KV.get("reset_guard");
    const g = raw ? JSON.parse(raw) : null;
    return g && typeof g === "object" ? g : { fails: 0 };
  } catch (e) {
    return { fails: 0 };
  }
}

async function bumpResetGuard(env) {
  const g = await getResetGuard(env);
  const fails = (Number(g.fails) || 0) + 1;
  const rec = fails >= RESET_MAX_FAILS ? { fails: 0, until: Date.now() + RESET_LOCK_MS } : { fails };
  try { await env.KV.put("reset_guard", JSON.stringify(rec)); } catch (e) {}
  return rec;
}

async function handleReset(body, env, kvOk, ip, cors) {
  if (!kvOk) {
    return json({ error: "استرجاع كلمة السر مش متاح دلوقتى (مفيش مخزن مربوط بالسيرفر)." }, 503, cors);
  }
  const guard = await getResetGuard(env);
  if (Number(guard.until) > Date.now()) {
    return json({ error: "محاولات استرجاع كتير. استنى ربع ساعة وجرب تانى." }, 429, cors);
  }
  if (tooManyTries(ip)) {
    return json({ error: "محاولات كتير. استنى شوية وجرب تانى." }, 429, cors);
  }

  const code = normalizeCode(body.recoveryCode);
  const np = String(body.newPassword || "");
  if (!code) return json({ error: "اكتب كود الاسترجاع الأول." }, 400, cors);
  if (np.length < 8) return json({ error: "كلمة السر الجديدة لازم تكون ٨ حروف على الأقل." }, 400, cors);
  if (np.length > 128) return json({ error: "كلمة السر الجديدة طويلة أوى (أقصى ١٢٨ حرف)." }, 400, cors);

  let storedCode = null;
  try { storedCode = await env.KV.get("recovery_hash"); } catch (e) { storedCode = null; }
  if (!storedCode) {
    return json({ error: "مفيش كود استرجاع محفوظ. غيّر كلمة السر من لوحة الإدارة الأول عشان يطلع لك كود." }, 503, cors);
  }

  const ok = await verifyRecord(code, storedCode);
  if (!ok) {
    noteFailure(ip);
    const g = await bumpResetGuard(env);
    await sleep(500);
    if (Number(g.until) > Date.now()) {
      return json({ error: "محاولات استرجاع كتير. استنى ربع ساعة وجرب تانى." }, 429, cors);
    }
    return json({ error: "كود الاسترجاع غلط. اتأكد من الحروف والأرقام وجرب تانى." }, 401, cors);
  }

  noteSuccess(ip);
  const rec = await hashPassword(np);
  await env.KV.put("admin_password", JSON.stringify(rec));
  await env.KV.put("password_changed", "1");
  const newCode = await newRecoveryCode(env); // الكود القديم بقى لاغى
  try { await env.KV.put("reset_guard", JSON.stringify({ fails: 0 })); } catch (e) {}
  return json({ ok: true, recoveryCode: newCode }, 200, cors);
}

async function sha256(str) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

/* حماية بسيطة من التخمين — لكل isolate، بتتصفّر لوحدها */
const tries = new Map();
const WINDOW_MS = 10 * 60 * 1000;
const MAX_FAILS = 8;

function tooManyTries(ip) {
  const rec = tries.get(ip);
  if (!rec) return false;
  if (Date.now() - rec.first > WINDOW_MS) { tries.delete(ip); return false; }
  return rec.fails >= MAX_FAILS;
}
function noteFailure(ip) {
  const rec = tries.get(ip);
  if (!rec || Date.now() - rec.first > WINDOW_MS) tries.set(ip, { first: Date.now(), fails: 1 });
  else rec.fails += 1;
}
function noteSuccess(ip) { tries.delete(ip); }

async function gh(env, path, opts) {
  opts = opts || {};
  const res = await fetch("https://api.github.com" + path, {
    method: opts.method || "GET",
    headers: {
      "Authorization": "Bearer " + env.GITHUB_TOKEN,
      "Accept": "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "friends-admin-worker",
      "Content-Type": "application/json"
    },
    body: opts.body ? JSON.stringify(opts.body) : undefined
  });
  const txt = await res.text();
  let data = null;
  try { data = txt ? JSON.parse(txt) : null; } catch (e) { data = null; }
  if (!res.ok) {
    const err = new Error((data && data.message) || "HTTP " + res.status);
    err.status = res.status;
    throw err;
  }
  return data;
}

function ghErrorAr(status, msg) {
  if (status === 400) return "المسار أو الطلب مرفوض.";
  if (status === 401) return "توكن GitHub اللى على السيرفر غلط أو منتهى — لازم يتجدد فى Cloudflare.";
  if (status === 403) return "توكن GitHub مش عنده صلاحية الكتابة على المستودع.";
  if (status === 404) return "الملف أو المستودع مش موجود.";
  if (status === 409) return "فيه تعديل تانى اتعمل على الملف فى نفس الوقت. دوس «تحديث من GitHub» وجرب تانى.";
  if (status === 422) return "GitHub رفض الطلب: " + (msg || "");
  if (status === 429) return "طلبات كتير على GitHub. استنى دقيقة وجرب تانى.";
  return "حصل خطأ فى السيرفر: " + (msg || "غير معروف");
}
