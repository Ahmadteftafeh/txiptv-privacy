// Txiptv activation portal: sends a playlist to a TV, encrypted in this browser with the TV's public key.
// Nothing typed here is stored (no cookies, no localStorage) or sent anywhere but the activation Worker,
// and the Worker only ever receives ciphertext.
import { encryptForDevice } from "./portal-crypto.js";
import { API, CONFIGURED } from "./config.js";

const ID_ALPHABET = /^[23456789ABCDEFGHJKMNPQRSTVWXYZ]{8}$/;
const MAX_PLAIN_BYTES = 2800; // stays under the server's 4 KB message after encryption + base64

const T = {
  ar: {
    title: "إرسال قائمة إلى التلفزيون",
    intro: "اكتب رقم الجهاز ومفتاحه كما يظهران في تطبيق Txiptv على التلفزيون (الإعدادات > التفعيل من الموقع)، ثم بيانات القائمة. سيسألك التلفزيون قبل إضافتها.",
    notConfigured: "الخدمة غير جاهزة بعد. حاول لاحقاً.",
    tvLegend: "التلفزيون",
    deviceId: "رقم الجهاز (8 خانات)",
    deviceKey: "مفتاح الجهاز (6 أرقام)",
    whereCodes: "تجدهما على شاشة «التفعيل من الموقع» في التلفزيون.",
    listLegend: "القائمة",
    xtream: "Xtream Codes",
    m3u: "رابط M3U",
    name: "اسم القائمة (اختياري)",
    server: "رابط السيرفر",
    username: "اسم المستخدم",
    password: "كلمة المرور",
    m3uUrl: "رابط M3U / M3U8",
    epg: "رابط دليل البرامج EPG (اختياري)",
    send: "إرسال إلى التلفزيون",
    sending: "جارٍ الإرسال…",
    doneTitle: "تم الإرسال",
    doneBody: "افتح Txiptv على التلفزيون: سيسألك إن كنت تريد إضافة القائمة. تُحذف الرسالة من الخادم عند وصولها أو بعد 7 أيام.",
    again: "إرسال قائمة أخرى",
    privacy: "تُشفَّر البيانات في هذا المتصفح بمفتاح التلفزيون قبل إرسالها، فلا يستطيع الخادم قراءتها. لا تُحفظ في هذه الصفحة.",
    noContent: "Txiptv مشغّل فقط ولا يوفّر أي قنوات أو محتوى. استخدم قوائم تملك حق استخدامها.",
    policy: "سياسة الخصوصية",
    errId: "رقم الجهاز غير صحيح: 8 خانات من أحرف وأرقام كما يظهر على التلفزيون.",
    errKey: "مفتاح الجهاز 6 أرقام.",
    errServer: "رابط السيرفر يجب أن يبدأ بـ http:// أو https://",
    errUser: "اكتب اسم المستخدم وكلمة المرور.",
    errM3u: "رابط القائمة يجب أن يبدأ بـ http:// أو https://",
    errEpg: "رابط الدليل يجب أن يبدأ بـ http:// أو https:// أو اتركه فارغاً.",
    errLong: "البيانات أطول من المسموح.",
    wrong: "رقم الجهاز أو المفتاح غير صحيح.",
    wrongLeft: "رقم الجهاز أو المفتاح غير صحيح. المحاولات المتبقية قبل القفل: {n}.",
    locked: "أُقفل هذا الجهاز بعد محاولات خاطئة كثيرة. حاول بعد {m} دقيقة، أو أنشئ مفتاحاً جديداً على التلفزيون.",
    full: "لدى هذا التلفزيون 10 رسائل لم يفتحها بعد. افتح Txiptv على التلفزيون أولاً.",
    rate: "طلبات كثيرة. انتظر دقيقة ثم حاول.",
    ticket: "انتهت مهلة الإرسال. حاول مرة أخرى.",
    network: "تعذّر الاتصال بالخادم. تحقّق من الإنترنت وحاول مرة أخرى.",
    failed: "تعذّر الإرسال. حاول مرة أخرى.",
    langBtn: "English",
  },
  en: {
    title: "Send a playlist to your TV",
    intro: "Type the Device ID and Device key shown in the Txiptv app on your TV (Settings > Activate from website), then the playlist. The TV asks before adding it.",
    notConfigured: "The service is not ready yet. Please try later.",
    tvLegend: "TV",
    deviceId: "Device ID (8 characters)",
    deviceKey: "Device key (6 digits)",
    whereCodes: "Both are on the TV's “Activate from website” screen.",
    listLegend: "Playlist",
    xtream: "Xtream Codes",
    m3u: "M3U link",
    name: "Playlist name (optional)",
    server: "Server URL",
    username: "Username",
    password: "Password",
    m3uUrl: "M3U / M3U8 link",
    epg: "TV guide (EPG) link (optional)",
    send: "Send to TV",
    sending: "Sending…",
    doneTitle: "Sent",
    doneBody: "Open Txiptv on the TV: it will ask whether to add the playlist. The message is deleted from the server when it arrives, or after 7 days.",
    again: "Send another playlist",
    privacy: "Your data is encrypted in this browser with the TV's key before it is sent, so the server cannot read it. This page stores nothing.",
    noContent: "Txiptv is a player only and provides no channels or content. Use playlists you have the right to use.",
    policy: "Privacy policy",
    errId: "Wrong Device ID: 8 letters and digits, as shown on the TV.",
    errKey: "The Device key is 6 digits.",
    errServer: "The server URL must start with http:// or https://",
    errUser: "Type the username and password.",
    errM3u: "The playlist link must start with http:// or https://",
    errEpg: "The guide link must start with http:// or https://, or stay empty.",
    errLong: "The data is too long.",
    wrong: "Wrong Device ID or key.",
    wrongLeft: "Wrong Device ID or key. Tries left before the lock: {n}.",
    locked: "This device is locked after too many wrong tries. Try again in {m} min, or make a new key on the TV.",
    full: "This TV has 10 messages it has not opened yet. Open Txiptv on the TV first.",
    rate: "Too many requests. Wait a minute and try again.",
    ticket: "The send window expired. Please try again.",
    network: "Could not reach the server. Check your internet and try again.",
    failed: "Could not send. Please try again.",
    langBtn: "العربية",
  },
};

let lang = (navigator.language || "ar").toLowerCase().startsWith("ar") ? "ar" : "en";
const $ = (id) => document.getElementById(id);
const t = (k, vars = {}) => T[lang][k].replace(/\{(\w+)\}/g, (_, v) => String(vars[v] ?? ""));

function applyLang() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  document.title = "Txiptv – " + t("title");
  document.querySelectorAll("[data-t]").forEach((el) => { el.textContent = t(el.dataset.t); });
  $("lang").textContent = t("langBtn");
}

function normId(v) {
  return v.toUpperCase().replace(/[\s-]/g, "");
}

function httpUrl(v) {
  try {
    const u = new URL(v);
    return (u.protocol === "http:" || u.protocol === "https:") && !!u.host;
  } catch (_) {
    return false;
  }
}

function showStatus(text, kind) {
  const s = $("status");
  s.textContent = text;
  s.className = "msg" + (kind ? " " + kind : "");
  s.hidden = !text;
}

function typeNow() {
  return document.querySelector("input[name=type]:checked").value;
}

/** Returns [plaintext object] or throws an Error whose message is a T key. */
function collect() {
  const id = normId($("deviceId").value);
  if (!ID_ALPHABET.test(id)) throw focusErr("deviceId", "errId");
  const key = $("deviceKey").value.trim();
  if (!/^\d{6}$/.test(key)) throw focusErr("deviceKey", "errKey");
  const name = $("name").value.trim().slice(0, 60);
  const epg = $("epg").value.trim();
  if (epg && !httpUrl(epg)) throw focusErr("epg", "errEpg");
  let plain;
  if (typeNow() === "xtream") {
    const server = $("server").value.trim();
    if (!httpUrl(server)) throw focusErr("server", "errServer");
    const username = $("username").value.trim();
    const password = $("password").value;
    if (!username || !password) throw focusErr(username ? "password" : "username", "errUser");
    plain = { type: "xtream", name, server, username, password };
  } else {
    const url = $("m3uUrl").value.trim();
    if (!httpUrl(url)) throw focusErr("m3uUrl", "errM3u");
    plain = { type: "m3u", name, url };
  }
  if (epg) plain.epg = epg;
  if (new TextEncoder().encode(JSON.stringify(plain)).length > MAX_PLAIN_BYTES) throw new Error("errLong");
  return { id, key, plain };
}

function focusErr(field, key) {
  $(field).focus();
  return new Error(key);
}

async function post(path, body) {
  let res;
  try {
    res = await fetch(API + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      credentials: "omit",
      referrerPolicy: "no-referrer",
    });
  } catch (_) {
    throw new Error("network");
  }
  let data = {};
  try { data = await res.json(); } catch (_) { /* empty */ }
  return { ok: res.ok, data };
}

function errorText(data) {
  switch (data && data.error) {
    case "wrong": return typeof data.left === "number" ? t("wrongLeft", { n: data.left }) : t("wrong");
    case "locked": return t("locked", { m: Math.max(1, Math.ceil((data.retryAfter || 3600) / 60)) });
    case "full": return t("full");
    case "rate": return t("rate");
    case "ticket": return t("ticket");
    default: return t("failed");
  }
}

async function send(ev) {
  ev.preventDefault();
  if (!CONFIGURED) return;
  let input;
  try {
    input = collect();
  } catch (e) {
    showStatus(t(e.message), "err");
    return;
  }
  const btn = $("send");
  btn.disabled = true;
  btn.textContent = t("sending");
  showStatus("", "");
  try {
    const u = await post("/v1/unlock", { id: input.id, key: input.key });
    if (!u.ok) { showStatus(errorText(u.data), "err"); return; }
    const msg = await encryptForDevice(u.data.pub, input.id, input.plain);
    const p = await post("/v1/inbox", { id: input.id, ticket: u.data.ticket, msg });
    if (!p.ok) { showStatus(errorText(p.data), "err"); return; }
    for (const f of ["deviceKey", "name", "server", "username", "password", "m3uUrl", "epg"]) $(f).value = "";
    $("form").hidden = true;
    $("done").hidden = false;
    $("again").focus();
  } catch (e) {
    showStatus(e && e.message === "network" ? t("network") : t("failed"), "err");
  } finally {
    btn.disabled = false;
    btn.textContent = t("send");
  }
}

/**
 * The TV's QR opens this page with #id=XXXXXXXX (a fragment: never sent to any server). The key is never in the link.
 * Fills the ID from the link; a different ID than the one shown also clears the key (it belongs to the other TV)
 * and leaves the "sent" view. Returns true when the link had an ID.
 */
function idFromLink() {
  const m = location.hash.match(/(?:^#|&)id=([A-Za-z0-9-]{8,12})/);
  if (!m) return false;
  const id = normId(m[1]).slice(0, 8);
  if (id !== $("deviceId").value) {
    $("deviceId").value = id;
    $("deviceKey").value = "";
    $("done").hidden = true;
    $("form").hidden = false;
    showStatus("", "");
  }
  return true;
}

function init() {
  applyLang();
  if (!CONFIGURED) {
    $("notConfigured").hidden = false;
    $("send").disabled = true;
  }
  $(idFromLink() ? "deviceKey" : "deviceId").focus();
  // A second TV's QR opened in the same tab only changes the fragment: the page does not reload, so read it again
  // (the old ID stayed and the new TV's key was tried against the old device, counting toward its lock).
  window.addEventListener("hashchange", () => { if (idFromLink()) $("deviceKey").focus(); });
  $("deviceId").addEventListener("input", (e) => { e.target.value = normId(e.target.value).slice(0, 8); });
  $("deviceKey").addEventListener("input", (e) => { e.target.value = e.target.value.replace(/\D/g, "").slice(0, 6); });
  document.querySelectorAll("input[name=type]").forEach((r) => r.addEventListener("change", () => {
    const x = typeNow() === "xtream";
    $("xtreamFields").hidden = !x;
    $("m3uFields").hidden = x;
  }));
  $("lang").addEventListener("click", () => { lang = lang === "ar" ? "en" : "ar"; applyLang(); });
  $("form").addEventListener("submit", send);
  $("again").addEventListener("click", () => {
    $("done").hidden = true;
    $("form").hidden = false;
    showStatus("", "");
    $("deviceKey").focus();
  });
}

init();
