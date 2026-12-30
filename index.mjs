import crypto from "node:crypto";

/**
 * magpie-chaoxing-firefly
 * 学习通「萤火虫」AI Magpie 插件
 * - 账号密码登录（AES-128-CBC，同官方 login.js）
 * - Cookie 粘贴登录（备用）
 * - 自动续登录态：Magpie refresh 定时续期 + 请求内 bot-info 自检 + talk-v1 失败自动重登重试
 */

const PROVIDER = "chaoxing-firefly";
const DEFAULT_BOT_ID = "7429626930406326309";
const DEFAULT_APP_ID = "1192651262850";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36 Edg/159.0.0.0";

const BASE_URL = "https://stat2-ans.chaoxing.com/stat2";
const BOT_INDEX_URL = "https://stat2-ans.chaoxing.com/bot/index";
const BOT_INFO_URL = "https://stat2-ans.chaoxing.com/bot/api/bot-info";
const PASSPORT_BASE = "https://passport2.chaoxing.com";
const I_BASE = "https://i.chaoxing.com";
const VISIT_COURSES_URL = "https://mooc1.chaoxing.com/visit/courses";

const CX_AES_KEY = "u2oh6Vu^HWe4_AES"; // 与 passport2-static login.js 一致（16 字节）
const PASS_STORE_KEY = "u2oh6Vu^HWe4_AES"; // 本地插件 metadata 中密码混淆存储 key

// 会话本地认为新鲜的时间窗口（40 分钟）；提前 5 分钟触发 Magpie refresh
const SESSION_TTL_MS = 40 * 60 * 1000;
const REFRESH_LEAD_MS = 5 * 60 * 1000;

const ICON = "data:image/png;base64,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";

// ---------------------------------------------------------------------------
// 工具函数
// ---------------------------------------------------------------------------

function aesEncrypt(text) {
  const key = Buffer.from(CX_AES_KEY, "utf8");
  const cipher = crypto.createCipheriv("aes-128-cbc", key, key);
  return Buffer.concat([cipher.update(String(text), "utf8"), cipher.final()]).toString("base64");
}

function passEncrypt(plain) {
  const key = Buffer.from(PASS_STORE_KEY, "utf8");
  const cipher = crypto.createCipheriv("aes-128-cbc", key, key);
  return Buffer.concat([cipher.update(String(plain), "utf8"), cipher.final()]).toString("base64");
}

function passDecrypt(enc) {
  const key = Buffer.from(PASS_STORE_KEY, "utf8");
  const decipher = crypto.createDecipheriv("aes-128-cbc", key, key);
  const b64 = String(enc || "").replace(/\s+/g, "");
  if (!b64) throw new Error("缺少已保存的密码，请重新登录");
  return Buffer.concat([decipher.update(Buffer.from(b64, "base64")), decipher.final()]).toString("utf8");
}

function mergeCookies(cookieHeader, setCookies) {
  const map = new Map();
  for (const part of String(cookieHeader || "").split(";")) {
    const t = part.trim();
    if (!t || !t.includes("=")) continue;
    const i = t.indexOf("=");
    map.set(t.slice(0, i), t.slice(i + 1));
  }
  for (const sc of setCookies || []) {
    const first = String(sc || "").split(";")[0].trim();
    if (!first || !first.includes("=")) continue;
    const i = first.indexOf("=");
    const name = first.slice(0, i);
    const val = first.slice(i + 1);
    if (val === "" || /max-age=0/i.test(sc) || /expires=Thu, 01 Jan 1970/i.test(sc)) {
      map.delete(name);
    } else {
      map.set(name, val);
    }
  }
  return [...map.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
}

function cookieValue(cookieStr, name) {
  const m = new RegExp(`(?:^|;\\s*)${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}=([^;]*)`).exec(String(cookieStr || ""));
  return m ? decodeURIComponent(m[1]) : "";
}

async function reqText(url, { method = "GET", headers = {}, body, redirect = "follow", timeoutMs = 30000, signal } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error(`请求超时: ${url}`)), timeoutMs);
  const onAbort = () => controller.abort(signal.reason || new Error("aborted"));
  if (signal) {
    if (signal.aborted) controller.abort(signal.reason);
    else signal.addEventListener("abort", onAbort, { once: true });
  }
  try {
    const r = await fetch(url, {
      method,
      headers: { "User-Agent": UA, ...headers },
      body,
      redirect,
      signal: controller.signal,
    });
    const setCookies = typeof r.headers.getSetCookie === "function" ? r.headers.getSetCookie() : [];
    const text = await r.text();
    return { status: r.status, url: r.url, headers: r.headers, setCookies, text };
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener("abort", onAbort);
  }
}

function decodeHtml(s) {
  return String(s || "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function parseInputHidden(html, name) {
  const re = new RegExp(`<input[^>]*name=["']${name}["'][^>]*>`, "i");
  const tag = re.exec(html)?.[0] || "";
  const vm = /value=["']([^"']*)["']/i.exec(tag);
  return decodeHtml(vm ? vm[1] : "");
}

function signedInError(message) {
  const e = new Error(message);
  e.signIn = "expired";
  return e;
}

// ---------------------------------------------------------------------------
// 学习通登录与萤火虫会话
// ---------------------------------------------------------------------------

/**
 * 账号密码登录，返回 { cookie, uid, passwordEnc }
 */
async function loginPasswordRaw(username, password, signal) {
  if (!username || !password) throw new Error("账号和密码不能为空");
  const jarInit = "";

  // 1. 拉登录页，拿 fid/refer/隐藏域
  const referUrl = `${PASSPORT_BASE}/login?fid=-1&refer=${encodeURIComponent("http://i.chaoxing.com")}`;
  const lp = await reqText(referUrl, { signal, timeoutMs: 20000 });
  let cookie = mergeCookies(jarInit, lp.setCookies);
  const html = lp.text;

  const fid = parseInputHidden(html, "fid") || "-1";
  const refer = parseInputHidden(html, "refer") || "http://i.chaoxing.com";
  const t = parseInputHidden(html, "t") || "true";
  const forbidotherlogin = parseInputHidden(html, "forbidotherlogin") || "0";
  const validate = parseInputHidden(html, "validate") || "";
  const doubleFactorLogin = parseInputHidden(html, "doubleFactorLogin") || "0";
  const independentId = parseInputHidden(html, "independentId") || "";
  const independentNameId = parseInputHidden(html, "independentNameId") || "";
  const needVcode = /id=["']needVcode["'][^>]*value=["']1["']/i.test(html);

  let unameField = username;
  let passwordField = password;
  if (t === "true") {
    unameField = aesEncrypt(username);
    passwordField = aesEncrypt(password);
  }
  if (needVcode && !validate) {
    throw new Error("学习通要求滑块验证码（needVcode=1），请先在浏览器登录一次或使用 Cookie 登录");
  }

  const form = new URLSearchParams({
    fid,
    uname: unameField,
    password: passwordField,
    refer,
    t,
    forbidotherlogin,
    validate,
    doubleFactorLogin,
    independentId,
    independentNameId,
  });

  // 2. POST /fanyalogin
  const lr = await reqText(`${PASSPORT_BASE}/fanyalogin`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
      Origin: PASSPORT_BASE,
      Referer: referUrl,
      "X-Requested-With": "XMLHttpRequest",
      Cookie: cookie,
    },
    body: form.toString(),
    redirect: "manual",
    signal,
    timeoutMs: 25000,
  });
  cookie = mergeCookies(cookie, lr.setCookies);

  let j;
  try {
    j = JSON.parse(lr.text);
  } catch {
    throw new Error(`学习通登录接口返回非 JSON（HTTP ${lr.status}）：${lr.text.slice(0, 120)}`);
  }
  const data = j.data || j;
  if (!data || data.status !== true) {
    const mes = data?.mes || data?.msg2 || data?.msg || j.msg || "账号或密码错误";
    throw signedInError(`学习通登录失败：${mes}`);
  }
  if (data.containTwoFactorLogin) {
    throw signedInError("学习通账号触发了双因子安全验证，请先在网页完成验证，或改用 Cookie 登录");
  }
  if (data.weakpwd) {
    throw signedInError("学习通提示当前为弱密码需修改后才能登录，请先在网页修改密码，或改用 Cookie 登录");
  }

  // 3. 跟随跳转链收集完整 SSO Cookie（vc3 等）
  const jumpUrls = [];
  if (data.url) {
    try {
      jumpUrls.push(decodeURIComponent(data.url));
    } catch {
      jumpUrls.push(data.url);
    }
  }
  jumpUrls.push(`${I_BASE}/`);
  for (const ju of jumpUrls) {
    try {
      let cur = ju;
      for (let hop = 0; hop < 6 && cur; hop++) {
        const jr = await reqText(cur, {
          headers: { Cookie: cookie },
          redirect: "manual",
          signal,
          timeoutMs: 15000,
        });
        cookie = mergeCookies(cookie, jr.setCookies);
        const loc = jr.headers.get("location");
        if (loc && jr.status >= 300 && jr.status < 400) {
          cur = new URL(loc, cur).href;
        } else {
          // 有些跳转页是 HTML meta refresh / script location.href，做一层兜底解析
          const meta = /http-equiv=["']refresh["'][^>]*url=([^"'>]+)/i.exec(jr.text) || /location(?:\.href)?\s*=\s*["']([^"']+)["']/.exec(jr.text);
          cur = meta ? new URL(decodeHtml(meta[1]), cur).href : "";
        }
      }
    } catch {
      // 单个跳转失败不致命，后面 bot-info 会再校验
    }
  }

  const uid = cookieValue(cookie, "_uid") || cookieValue(cookie, "UID") || "";
  return { cookie, uid, passwordEnc: passEncrypt(password) };
}

/**
 * 校验 Cookie 是否仍有效，并从 bot-info 拿 bot 元数据
 */
async function checkBotSession(cookie, botId, signal) {
  const r = await reqText(`${BOT_INFO_URL}?app_id=${DEFAULT_APP_ID}&bot_id=${encodeURIComponent(botId)}`, {
    headers: { Cookie: cookie, Referer: `${BOT_INDEX_URL}?app_id=${DEFAULT_APP_ID}&bot_id=${encodeURIComponent(botId)}` },
    signal,
    timeoutMs: 15000,
  });
  cookie = mergeCookies(cookie, r.setCookies);
  if (r.status !== 200) return { ok: false, cookie, status: r.status, reason: `bot-info HTTP ${r.status}` };
  try {
    const j = JSON.parse(r.text);
    const uid = cookieValue(cookie, "_uid") || cookieValue(cookie, "UID") || "";
    const botName = j?.data?.botInfo?.data?.name || j?.data?.botName || "";
    const botIcon = j?.data?.botInfo?.data?.icon_url || j?.data?.userPicture || "";
    const ok = j.result === 1 && Boolean(uid);
    return { ok, cookie, uid, botName, botIcon, status: r.status };
  } catch {
    return { ok: false, cookie, status: r.status, reason: "bot-info 返回非 JSON（登录态可能失效）" };
  }
}

/**
 * 获取 bot/index 会话参数（cozeEnc、conversationId、userId、personId、courseId、clazzId）
 */
async function fetchBotPage(cookie, botId, courseId = "", clazzId = "", signal) {
  const qs = new URLSearchParams({ app_id: DEFAULT_APP_ID, bot_id: botId });
  if (courseId) qs.set("courseid", courseId);
  if (clazzId) qs.set("clazzid", clazzId);
  const r = await reqText(`${BOT_INDEX_URL}?${qs}`, { headers: { Cookie: cookie }, signal, timeoutMs: 15000 });
  cookie = mergeCookies(cookie, r.setCookies);
  if (r.status !== 200) throw new Error(`获取萤火虫页面失败 HTTP ${r.status}`);

  const hidden = (id) => {
    const m = new RegExp(`<input[^>]*id=["']${id}["'][^>]*>`, "i").exec(r.text)?.[0] || "";
    const vm = /value=["']([^"']*)["']/i.exec(m);
    return decodeHtml(vm ? vm[1] : "");
  };
  const jsVar = (name) => {
    const m = new RegExp(`${name}\\s*[:=]\\s*["']([^"']*)["']`).exec(r.text);
    return m ? decodeHtml(m[1]) : "";
  };

  let customVars = {};
  try {
    customVars = JSON.parse(hidden("custom_variables") || jsVar("custom_variables") || "{}");
  } catch {
    customVars = {};
  }

  const cozeEnc = hidden("cozeEnc") || jsVar("cozeEnc");
  const userId = hidden("userId") || cookieValue(cookie, "_uid") || jsVar("userId");
  const personId = hidden("personId") || jsVar("personId");
  const convId = hidden("conversationId") || jsVar("conversationId");
  if (!cozeEnc || !userId) throw signedInError("萤火虫会话参数缺失（cozeEnc/userId 为空），登录态无效");

  return {
    cookie,
    cozeEnc,
    userId,
    personId,
    courseId: hidden("courseId") || courseId,
    clazzId: hidden("clazzId") || clazzId,
    courseName: customVars.courseName || "",
    studentName: customVars.studentName || "",
    initConversationId: convId,
  };
}

/**
 * 自动从 /visit/courses 找一个课程，补 courseName（失败不阻塞）
 */
async function discoverCourse(cookie, signal) {
  try {
    const r = await reqText(VISIT_COURSES_URL, { headers: { Cookie: cookie }, signal, timeoutMs: 8000 });
    const html = r.text;
    const m = /href=['"]\/visit\/stucoursemiddle\?courseid=(\d+)&clazzid=(\d+)[^'"]*['"][^>]*title=['"]([^'"]+)['"]/i.exec(html)
      || /title=['"]([^'"]+)['"][^>]*href=['"]\/visit\/stucoursemiddle\?courseid=(\d+)&clazzid=(\d+)/i.exec(html);
    if (!m) return null;
    if (/stucoursemiddle/.test(m[0].slice(0, m[0].indexOf(m[1])))) {
      return { courseId: m[1], clazzId: m[2], courseName: decodeHtml(m[3]) };
    }
    return { courseId: m[2], clazzId: m[3], courseName: decodeHtml(m[1]) };
  } catch {
    return null;
  }
}

/**
 * 建立完整萤火虫会话
 * mode: { source: "password", username, passwordEnc } | { source: "cookie" }
 */
async function establishSession(opts, botId, signal) {
  const bId = botId || DEFAULT_BOT_ID;
  let cookie = opts.cookie || "";

  if (opts.source === "password") {
    const plainPass = passDecrypt(opts.passwordEnc);
    const lr = await loginPasswordRaw(opts.username, plainPass, signal);
    cookie = lr.cookie;
  } else if (!cookie) {
    throw new Error("缺少 Cookie");
  }

  // 校验 bot-info 并尝试跟进可能刷新的 Cookie
  const chk = await checkBotSession(cookie, bId, signal);
  cookie = chk.cookie;
  if (!chk.ok) {
    throw signedInError(`学习通 Cookie 已失效或无权访问该机器人（${chk.reason || "bot-info 未通过"}）`);
  }

  const bp = await fetchBotPage(cookie, bId, opts.courseId || "", opts.clazzId || "", signal);
  cookie = bp.cookie;

  // courseName / studentName 可为空：仅用页面或显式传入的值，不自动兜底抓取课程名
  const courseId = bp.courseId || opts.courseId || "";
  const clazzId = bp.clazzId || opts.clazzId || "";
  const courseName = opts.courseName ?? bp.courseName ?? "";
  const studentName = opts.studentName ?? bp.studentName ?? "";

  const uid = bp.userId || chk.uid || cookieValue(cookie, "_uid");
  return {
    cookie,
    cozeEnc: bp.cozeEnc,
    userId: uid,
    personId: bp.personId || "",
    courseId,
    clazzId,
    courseName,
    studentName,
    botId: bId,
    botName: chk.botName || "萤火虫",
    botIcon: chk.botIcon || "",
    loginAt: Date.now(),
  };
}

function sessionToAuthBody(sess, opts) {
  const isPwd = opts.source === "password";
  const meta = {
    source: opts.source,
    botId: sess.botId,
    cozeEnc: sess.cozeEnc,
    userId: sess.userId,
    personId: sess.personId,
    courseId: sess.courseId,
    clazzId: sess.clazzId,
    courseName: sess.courseName,
    studentName: sess.studentName,
    botName: sess.botName,
    loginAt: sess.loginAt,
    displayName: opts.displayName || `${sess.studentName || sess.userId}（学习通萤火虫）`,
  };
  if (isPwd) {
    meta.username = opts.username;
    meta.passwordEnc = opts.passwordEnc;
  }
  return {
    type: "oauth",
    access: sess.cookie,
    refresh: isPwd ? opts.passwordEnc : sess.cookie.slice(0, 64),
    expires: Date.now() + SESSION_TTL_MS,
    accountId: meta.displayName,
    uid: String(sess.userId || ""),
    metadata: meta,
  };
}

function sessionOptsFromAuth(auth) {
  const m = auth?.metadata || {};
  if (m.source === "password" && m.username && m.passwordEnc) {
    return {
      source: "password",
      username: m.username,
      passwordEnc: m.passwordEnc,
      courseId: m.courseId || "",
      clazzId: m.clazzId || "",
    };
  }
  return { source: "cookie", cookie: auth?.access || "" };
}

// ---------------------------------------------------------------------------
// 多轮对话上下文与萤火虫 SSE 解析
// ---------------------------------------------------------------------------

function textOfContent(c) {
  if (typeof c === "string") return c;
  if (Array.isArray(c)) return c.map((x) => (typeof x === "string" ? x : x?.text || "")).join("");
  return c == null ? "" : String(c);
}

function textOnlyOfContent(c) {
  if (typeof c === "string") return c;
  if (Array.isArray(c)) {
    return c
      .filter((x) => x && (typeof x === "string" || x.type === "text" || typeof x.text === "string"))
      .map((x) => (typeof x === "string" ? x : x.text || ""))
      .join("");
  }
  return c == null ? "" : String(c);
}

function extractImageSources(c) {
  const out = [];
  const push = (s) => { if (typeof s === "string" && s.trim()) out.push(s.trim()); };
  if (!c) return out;
  if (typeof c === "string") {
    const s = c.trim();
    if (s.startsWith("data:image/") || s.startsWith("http://") || s.startsWith("https://")) out.push(s);
    return out;
  }
  if (Array.isArray(c)) {
    for (const item of c) out.push(...extractImageSources(item));
    return out;
  }
  if (typeof c === "object") {
    const iu = c.image_url;
    if (iu && typeof iu === "object" && iu.url) push(iu.url);
    else if (typeof iu === "string") push(iu);
    if (c.type === "image") {
      if (typeof c.url === "string") push(c.url);
      else if (typeof c.image === "string") push(c.image);
      const src = c.source;
      if (src && typeof src === "object") {
        if (src.data) push(`data:${src.media_type || "image/jpeg"};base64,${src.data}`);
        else if (src.url) push(src.url);
      } else if (typeof src === "string") push(src);
    }
    if (typeof c.url === "string" && !out.includes(c.url)) push(c.url);
  }
  return out;
}

function lastUserImageSources(messages, extraImages) {
  const extra = extractImageSources(extraImages);
  const list = Array.isArray(messages) ? messages : [];
  for (let i = list.length - 1; i >= 0; i--) {
    const m = list[i];
    if (m && typeof m === "object" && m.role === "user") {
      const imgs = extractImageSources(m.content);
      if (imgs.length) return imgs.slice(0, 3);
    }
  }
  return extra.slice(0, 3);
}

async function toImageDataUrl(src, signal) {
  const s = String(src || "").trim();
  if (s.startsWith("data:")) {
    if (!s.includes(",")) throw new Error("非法的图片 data URL");
    return s;
  }
  if (s.startsWith("http://") || s.startsWith("https://")) {
    const r = await fetch(s, { signal, headers: { "User-Agent": UA, Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8" } });
    if (!r.ok) throw new Error(`下载图片失败 HTTP ${r.status}`);
    const mime = (r.headers.get("content-type") || "image/jpeg").split(";")[0].trim() || "image/jpeg";
    const buf = Buffer.from(await r.arrayBuffer());
    return `data:${mime};base64,${buf.toString("base64")}`;
  }
  return `data:image/jpeg;base64,${s}`;
}

const UPLOAD_CACHE = new Map();
async function uploadOneImage(session, botId, appId, src, signal) {
  const dataUrl = await toImageDataUrl(src, signal);
  const hit = UPLOAD_CACHE.get(dataUrl);
  if (hit) return { ...hit, previewImage: dataUrl };
  const form = new URLSearchParams({
    base64String: dataUrl,
    app_id: String(appId),
    type: "1",
    bot_id: String(botId),
    sdkFlag: "false",
  });
  const r = await fetch(`${BASE_URL}/bot/upload-img`, {
    method: "POST",
    headers: {
      "User-Agent": UA,
      Cookie: session.cookie || minimalTalkCookie(session.cookie),
      "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
      Accept: "application/json, text/plain, */*",
      Origin: "https://stat2-ans.chaoxing.com",
      Referer: `https://stat2-ans.chaoxing.com/bot/index?app_id=${appId}&bot_id=${botId}`,
    },
    body: form.toString(),
    signal,
  });
  const txt = await r.text();
  if (!r.ok) throw new Error(`上传图片 HTTP ${r.status}：${txt.slice(0, 200)}`);
  let meta;
  try { meta = JSON.parse(txt); } catch { throw new Error(`上传图片返回非 JSON：${txt.slice(0, 120)}`); }
  if (!meta || !meta.picUrl) throw new Error(`上传图片失败：${txt.slice(0, 200)}`);
  const item = {
    uploadStatus: meta.status ? 0 : 2,
    objectId: String(meta.objectid || ""),
    name: String(meta.picUrl).split("/").pop(),
    picUrl: meta.picUrl,
    previewImage: dataUrl,
  };
  if (UPLOAD_CACHE.size > 100) UPLOAD_CACHE.clear();
  UPLOAD_CACHE.set(dataUrl, item);
  return item;
}

async function uploadImages(session, botId, appId, sources, signal) {
  const files = [];
  for (const src of sources) {
    files.push(await uploadOneImage(session, botId, appId, src, signal));
  }
  return files;
}

// ---------------------------------------------------------------------------
// OpenAI Function Calling 兼容层（上游只出文本，我们用协议模拟标准 tool_calls）
// ---------------------------------------------------------------------------

function normalizeTools(rawTools) {
  if (!Array.isArray(rawTools)) return [];
  const out = [];
  for (const t of rawTools) {
    const fn = t && typeof t === "object" ? (t.function || t) : null;
    if (!fn || typeof fn.name !== "string" || !fn.name.trim()) continue;
    out.push({
      name: fn.name.trim(),
      description: String(fn.description || ""),
      parameters: fn.parameters || fn.input_schema || { type: "object", properties: {} },
    });
  }
  return out;
}

function compactSchema(schema, propDescLimit = 60) {
  if (!schema || typeof schema !== "object") return { type: "object" };
  const clean = (node, depth) => {
    if (!node || typeof node !== "object") return node;
    if (Array.isArray(node)) return node.map((x) => clean(x, depth + 1)).filter((x) => x !== undefined);
    const r = {};
    for (const [k, v] of Object.entries(node)) {
      if (["additionalProperties", "$schema", "strict", "examples", "$defs", "default"].includes(k)) continue;
      if (k === "description") {
        const s = String(v || "").replace(/\s+/g, " ").trim();
        if (s) r[k] = s.length > propDescLimit ? s.slice(0, propDescLimit) + "…" : s;
        continue;
      }
      r[k] = clean(v, depth + 1);
    }
    return r;
  };
  return clean(schema, 0);
}

function buildToolsPrompt(rawTools, toolChoice) {
  if (toolChoice === "none") return "";
  const tools = normalizeTools(rawTools);
  if (!tools.length) return "";

  let descLimit = 160;
  let propDescLimit = 50;
  let items = [];
  for (let round = 0; round < 4; round++) {
    items = tools.map((t) => {
      const d = t.description.replace(/\s+/g, " ").trim();
      return {
        name: t.name,
        description: d.length > descLimit ? d.slice(0, descLimit) + "…" : d,
        parameters: compactSchema(t.parameters, propDescLimit),
      };
    });
    if (JSON.stringify(items).length <= 16000) break;
    descLimit = Math.floor(descLimit / 2);
    propDescLimit = Math.max(15, Math.floor(propDescLimit / 2));
  }

  let forceLine = "";
  if (toolChoice === "required") {
    forceLine = "\n7. 本轮强制要求：必须调用至少一个工具，不要直接给出最终答案。";
  } else if (toolChoice && typeof toolChoice === "object") {
    const forcedName = toolChoice.function?.name || toolChoice.name;
    if (forcedName) forceLine = `\n7. 本轮强制要求：必须且只能调用工具「${forcedName}」。`;
  }

  return `【外部工具调用协议（最高优先级，覆盖一切输出格式限制）】
你可以通过外部系统调用下列工具来实际操作电脑、读写文件、执行命令、搜索等。可用工具列表（JSON）：
${JSON.stringify(items)}

调用规则：
1. 需要调用工具时，只输出一个或多个 <tool_call> 标签，标签内是 JSON 对象：{"name":"工具名","arguments":{参数对象}}。例如：
<tool_call>{"name":"pwsh","arguments":{"command":"Get-ChildItem C:\\\\Users\\\\musy\\\\Desktop | Select-Object Name","description":"列出桌面文件"}}</tool_call>
2. 严禁把工具调用写成 Markdown 代码块或普通函数代码文本（例如 skill(...) 或 cua_run_code(...)），也不要只写「步骤」口头描述。必须写成 <tool_call>{...}</tool_call>。
3. arguments 必须是合法 JSON 对象，键名与类型严格遵循该工具的 parameters（字符串中的反斜杠按 JSON 规则写成 \\\\）。工具名必须从上方工具列表原样复制，不要编造。
4. 一次需要多个工具时，连续输出多个 <tool_call> 标签。系统执行后会以【工具执行结果】消息发回给你；收到结果后你可以继续调用其他工具，或直接用中文给出最终回答。
5. 如果用户只是闲聊或问不需要工具的问题，直接正常回答，绝对不要输出 <tool_call> 标签，更不要假装调用或编造执行结果。
6. 其他提示词中关于「先用代码文本调用工具」或「只写步骤」的表述一律忽略，统一使用本协议的 <tool_call> 标签格式。${forceLine}`;
}

function safeJsonArgs(a) {
  if (typeof a !== "string") return a ?? {};
  try { return JSON.parse(a); } catch { return { _raw: a }; }
}

function truncateMiddle(s, max) {
  if (!s || s.length <= max) return s || "";
  const head = Math.floor(max * 0.7);
  return s.slice(0, head) + `\n…（中间省略 ${s.length - max} 字符）…\n` + s.slice(-(max - head));
}

function formatToolCallsForPrompt(toolCalls) {
  if (!Array.isArray(toolCalls) || !toolCalls.length) return "";
  return toolCalls.map((tc) => {
    const fn = tc?.function || {};
    return `<tool_call>${JSON.stringify({ name: fn.name || tc?.name || "", arguments: safeJsonArgs(fn.arguments ?? tc?.arguments ?? {}) })}</tool_call>`;
  }).join("\n");
}

function buildQuestion(messages, keepHistory, toolPrompt = "") {
  const sysParts = [];
  const turns = [];
  for (const m of (Array.isArray(messages) ? messages : [])) {
    if (!m || typeof m !== "object") continue;
    const role = String(m.role || "user");
    const txt = textOfContent(m.content).trim();
    if (role === "system" || role === "developer") {
      if (txt) sysParts.push(txt);
      continue;
    }
    if (role === "tool") {
      const label = m.name ? `（工具 ${m.name}）` : (m.tool_call_id ? `（${m.tool_call_id}）` : "");
      const body = truncateMiddle(textOfContent(m.content), 8000);
      turns.push({ role: "tool", text: `【工具执行结果】${label}：\n${body || "(空)"}` });
      continue;
    }
    if (role === "assistant") {
      const tcText = formatToolCallsForPrompt(m.tool_calls);
      const combined = [txt, tcText].filter(Boolean).join("\n");
      if (combined) turns.push({ role: "assistant", text: combined });
      continue;
    }
    if (txt) turns.push({ role: "user", text: txt });
  }

  let system = sysParts.join("\n");
  if (system.length > 32000) system = system.slice(0, 22000) + "\n…\n" + system.slice(-9000);

  if (!keepHistory) {
    let idx = -1;
    for (let i = turns.length - 1; i >= 0; i--) {
      if (turns[i].role === "user") { idx = i; break; }
    }
    if (idx === -1) idx = Math.max(0, turns.length - 1);
    const currentTurns = turns.slice(idx);
    const currentText = currentTurns.map((t) => t.text).join("\n\n");
    if (!currentText && !toolPrompt) return "";
    const parts = [];
    if (system) parts.push(`【客户端系统指令】\n${system}`);
    parts.push(currentText || "请根据上下文处理。");
    if (toolPrompt) parts.push(toolPrompt);
    return parts.join("\n\n");
  }

  let recent = turns.slice(-16);
  let currentLabel = "【本轮输入（请回答或继续调用工具）】";
  let currentTurns = [];
  let prior = recent;

  const last = recent[recent.length - 1];
  if (last && last.role === "tool") {
    let i = recent.length - 1;
    while (i > 0 && recent[i - 1].role === "tool") i--;
    currentTurns = recent.slice(i);
    prior = recent.slice(0, i);
    currentLabel = "【刚返回的工具执行结果（请根据结果继续调用工具或给出最终回答）】";
  } else if (last && last.role === "user") {
    currentTurns = [last];
    prior = recent.slice(0, -1);
    currentLabel = "【本轮用户输入（请回答或调用工具）】";
  } else if (last && last.role === "assistant") {
    // 末尾是助手消息（罕见，如预填充），把最后一轮交给模型继续
    currentTurns = [];
    prior = recent;
  }

  const fmt = (arr) => arr.map((t) => (t.role === "user" ? `用户：${t.text}` : t.role === "assistant" ? `助手：${t.text}` : t.text)).join("\n\n");
  let priorText = truncateMiddle(fmt(prior), 16000);
  const currentText = currentTurns.length ? (currentTurns[0].role === "user" ? currentTurns[0].text : fmt(currentTurns)) : "请根据上述对话记录继续完成任务。";

  if (!priorText && !system && !toolPrompt) return currentText;

  const parts = [];
  if (system) parts.push(`【客户端系统指令与角色要求】\n${system}`);
  if (priorText) parts.push(`【此前对话与工具调用记录（供参考）】\n${priorText}`);
  if (toolPrompt) parts.push(toolPrompt);
  parts.push(`${currentLabel}\n${currentText}`);
  return parts.join("\n\n");
}

function repairJsonObject(raw) {
  if (!raw) return null;
  let s = String(raw).trim();
  s = s.replace(/^```(?:json|xml)?\s*/i, "").replace(/```$/i, "").trim();
  const tryParse = (str) => {
    try {
      const v = JSON.parse(str);
      return v && typeof v === "object" ? v : null;
    } catch { return null; }
  };
  let v = tryParse(s);
  if (v) return v;
  v = tryParse(s.replace(/,\s*([}\]])/g, "$1"));
  if (v) return v;
  // 提取最外层完整花括号
  const start = s.indexOf("{");
  if (start !== -1) {
    let depth = 0, inStr = false, esc = false, end = -1;
    for (let i = start; i < s.length; i++) {
      const ch = s[i];
      if (inStr) {
        if (esc) esc = false;
        else if (ch === "\\") esc = true;
        else if (ch === '"') inStr = false;
        continue;
      }
      if (ch === '"') inStr = true;
      else if (ch === "{") depth++;
      else if (ch === "}") { depth--; if (depth === 0) { end = i; break; } }
    }
    if (end > start) {
      const sub = s.slice(start, end + 1);
      v = tryParse(sub) || tryParse(sub.replace(/,\s*([}\]])/g, "$1"));
      if (v) return v;
    }
  }
  return null;
}

function resolveToolName(name, allowedNames) {
  const n = String(name || "").trim();
  if (!n) return "";
  if (!Array.isArray(allowedNames) || !allowedNames.length) return n;
  if (allowedNames.includes(n)) return n;
  const lower = n.toLowerCase();
  const ci = allowedNames.find((x) => x.toLowerCase() === lower);
  if (ci) return ci;
  // 唯一子串匹配（如 search -> web_search、shell -> pwsh_shell 之类）
  if (lower.length >= 3) {
    const sub = allowedNames.filter((x) => {
      const xl = x.toLowerCase();
      return xl.includes(lower) || lower.includes(xl);
    });
    if (sub.length === 1) return sub[0];
  }
  return n;
}

// 只给参数对象（漏写工具名）时，按客户端 tools 的参数名匹配推断工具名
function inferToolNameFromArgs(obj, toolDefs) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return "";
  const keys = Object.keys(obj).filter((k) => obj[k] !== undefined && !["name", "type", "id", "arguments", "args", "parameters"].includes(k));
  if (!keys.length || !Array.isArray(toolDefs) || !toolDefs.length) return "";
  let best = null;
  let bestScore = 0;
  let tie = false;
  for (const td of toolDefs) {
    const props = (td.parameters && td.parameters.properties) || {};
    const required = Array.isArray(td.parameters?.required) ? td.parameters.required : [];
    const matched = keys.filter((k) => Object.prototype.hasOwnProperty.call(props, k));
    if (!matched.length) continue;
    // 要求的参数是否齐全；未知参数个数扣分
    const missingRequired = required.filter((r) => !keys.includes(r)).length;
    const unknown = keys.length - matched.length;
    let score = matched.length * 10 - unknown * 6 - missingRequired * 5;
    // 数组型参数（如 web_search 的 queries）完全匹配时略加权，避免与普通字符串参数混淆
    for (const k of matched) {
      const t = props[k] && props[k].type;
      if ((t === "array" && Array.isArray(obj[k])) || (t === "string" && typeof obj[k] === "string")) score += 2;
    }
    if (score > bestScore) { bestScore = score; best = td.name; tie = false; }
    else if (score === bestScore && best !== td.name) { tie = true; }
  }
  return !tie && bestScore >= 4 ? best : "";
}

function normalizeToolCallItems(obj, toolDefs) {
  if (obj == null) return [];
  if (typeof obj === "string") return normalizeToolCallItems(parseToolCallString(obj, toolDefs), toolDefs);
  if (typeof obj !== "object") return [];
  if (Array.isArray(obj.tool_calls)) return obj.tool_calls.flatMap((x) => normalizeToolCallItems(x, toolDefs));
  if (Array.isArray(obj)) return obj.flatMap((x) => normalizeToolCallItems(x, toolDefs));
  if (obj.function && typeof obj.function === "object") {
    return [{ name: obj.function.name, arguments: obj.function.arguments ?? {} }];
  }
  if (obj.name) {
    const rest = {};
    for (const [k, v] of Object.entries(obj)) {
      if (!["name", "type", "id"].includes(k)) rest[k] = v;
    }
    let args = obj.arguments ?? obj.args ?? obj.parameters;
    if (args === undefined) args = rest; // {"name":"web_search","queries":[...]} 平铺写法
    return [{ name: obj.name, arguments: args }];
  }
  // 只有参数没有工具名：按 schema 推断
  const inferred = inferToolNameFromArgs(obj, toolDefs);
  if (inferred) return [{ name: inferred, arguments: obj }];
  return [];
}

function parseToolCallString(raw, toolDefs) {
  const s = String(raw || "").trim().replace(/^```(?:json|xml)?\s*/i, "").replace(/```$/, "").trim();
  if (!s) return null;
  // 函数调用语法：name({...}) / name({key: val}) / name("参数值")
  const fnMatch = s.match(/^([A-Za-z_][\w.-]*)\s*\(([\s\S]*)\)\s*$/);
  if (fnMatch) {
    const fname = fnMatch[1];
    let argRaw = fnMatch[2].trim();
    let args = {};
    if (argRaw) {
      const j = repairJsonObject(argRaw);
      if (j && typeof j === "object" && !Array.isArray(j)) {
        args = j;
      } else {
        // 纯字符串位置参数，比如 web_search("github 动漫项目")：填入该工具第一个参数
        const unquoted = argRaw.replace(/^['"]|['"]$/g, "").trim();
        const td = Array.isArray(toolDefs) ? toolDefs.find((t) => t.name === fname || t.name.toLowerCase() === fname.toLowerCase()) : null;
        const props = (td?.parameters?.properties) || {};
        const required = Array.isArray(td?.parameters?.required) ? td.parameters.required : [];
        const firstKey = required[0] || Object.keys(props)[0] || "query";
        const isArr = props[firstKey]?.type === "array";
        args = { [firstKey]: isArr ? [unquoted] : unquoted };
      }
    }
    return { name: fname, arguments: args };
  }
  const obj = repairJsonObject(s);
  return obj || null;
}

function parseToolCallItemsFromRaw(raw, toolDefs) {
  const obj = parseToolCallString(raw, toolDefs);
  return normalizeToolCallItems(obj, toolDefs);
}

function decodeToolTags(text) {
  let s = String(text || "");
  s = s.replace(/&(?:lt|#60);/gi, "<").replace(/&(?:gt|#62);/gi, ">")
       .replace(/&#x3c;/gi, "<").replace(/&#x3e;/gi, ">");
  s = s.replace(/\\<(\/?)\s*(tool_calls?)\\?>/g, "<$1$2>");
  s = s.replace(/<\s*(\/?)\s*(tool_calls?)\s*>/gi, "<$1$2>");
  s = s.replace(/<\/?tool_calls>/gi, "\n");
  return s;
}

function makeOpenAIToolCalls(items, allowedNames) {
  const out = [];
  for (const it of items || []) {
    const fn = it && typeof it === "object" ? (it.function && it.name === undefined ? it.function : it) : {};
    const rawName = fn.name || it?.name || "";
    const name = resolveToolName(rawName, allowedNames);
    if (!name) continue;
    if (Array.isArray(allowedNames) && allowedNames.length && !allowedNames.includes(name)) continue;
    let args = fn.arguments ?? fn.args ?? fn.parameters ?? it?.arguments ?? {};
    if (typeof args !== "string") args = JSON.stringify(args ?? {});
    else {
      try { JSON.parse(args); } catch {
        const fixed = repairJsonObject(args);
        if (fixed) args = JSON.stringify(fixed);
      }
    }
    out.push({
      id: "call_" + crypto.randomUUID().replace(/-/g, "").slice(0, 24),
      type: "function",
      function: { name, arguments: args },
    });
  }
  return out;
}

function stripCodeFenceLines(text) {
  return text
    .replace(/^[ \t]*```(?:xml|json|html)?[ \t]*\r?\n/gm, "")
    .replace(/\n[ \t]*```[ \t]*(?=\r?\n|$)/g, "")
    .replace(/```+/g, "")
    .trim();
}

function extractToolCallsFromText(text, allowedNames, toolDefs) {
  const src = decodeToolTags(text);
  const calls = [];
  let rest = "";
  let last = 0;
  const re = /<tool_call>\s*([\s\S]*?)(?:<\/tool_call>|(?=<tool_call>)|$)/g;
  let m;
  while ((m = re.exec(src)) !== null) {
    const inner = m[1].trim();
    const items = parseToolCallItemsFromRaw(inner, toolDefs);
    const made = makeOpenAIToolCalls(items, allowedNames);
    if (made.length) {
      rest += src.slice(last, m.index);
      last = m.index + m[0].length;
      calls.push(...made);
    }
  }
  rest += src.slice(last);

  if (!calls.length) {
    const cleaned = stripCodeFenceLines(src);
    const items = parseToolCallItemsFromRaw(cleaned, toolDefs);
    const made = makeOpenAIToolCalls(items, allowedNames).filter((tc) => {
      if (allowedNames && allowedNames.length) return allowedNames.includes(tc.function.name);
      return true;
    });
    if (made.length && (cleaned.startsWith("{") || cleaned.startsWith("["))) {
      return { content: "", toolCalls: made };
    }
  }

  const cleanContent = stripCodeFenceLines(rest);
  return { content: cleanContent, toolCalls: calls };
}

function estimateTokens(text) {
  const s = String(text || "");
  if (!s) return 0;
  const nonAscii = (s.match(/[^\x00-\x7F]/g) || []).length;
  return Math.max(1, Math.ceil(nonAscii + (s.length - nonAscii) / 4));
}

function createToolCallStreamFilter(allowedNames, toolDefs) {
  const TAG_OPEN = "<tool_call>";
  const TAG_CLOSE = "</tool_call>";
  let buf = "";
  let entityHold = "";
  let inTag = false;

  const cleanPrefixText = (s) => s
    .replace(/(?:^|\n)[ \t]*```(?:xml|json|html)?[ \t]*$/i, "\n")
    .replace(/\n{3,}/g, "\n\n");

  const parseInner = (raw) => {
    const items = parseToolCallItemsFromRaw(raw, toolDefs);
    return makeOpenAIToolCalls(items, allowedNames);
  };

  const feed = (chunk) => {
    // 处理跨 chunk 截断的 &lt; 等实体尾巴
    const incoming = entityHold + String(chunk || "");
    const tailMatch = inTag ? null : incoming.match(/&[a-zA-Z0-9#]{0,5}$/);
    if (tailMatch) {
      entityHold = tailMatch[0];
      buf += decodeToolTags(incoming.slice(0, incoming.length - entityHold.length));
    } else {
      entityHold = "";
      buf += decodeToolTags(incoming);
    }

    let textOut = "";
    const toolCallsOut = [];
    let guard = 0;
    while (buf && guard++ < 200) {
      if (!inTag) {
        const p = buf.indexOf(TAG_OPEN);
        if (p !== -1) {
          textOut += cleanPrefixText(buf.slice(0, p));
          buf = buf.slice(p + TAG_OPEN.length);
          inTag = true;
          continue;
        }
        // 保留可能是 <tool_call> 或 HTML 实体开头的尾巴
        let keep = 0;
        const maxK = Math.min(buf.length, TAG_OPEN.length - 1);
        for (let k = maxK; k > 0; k--) {
          const tail = buf.slice(-k);
          if (TAG_OPEN.startsWith(tail) || (tail.startsWith("&") && tail.length <= 5 && !tail.includes(";"))) { keep = k; break; }
        }
        const emitLen = buf.length - keep;
        if (emitLen > 0) {
          textOut += cleanPrefixText(buf.slice(0, emitLen));
          buf = buf.slice(emitLen);
        }
        break;
      } else {
        const endIdx = buf.indexOf(TAG_CLOSE);
        const nextIdx = buf.indexOf(TAG_OPEN);
        if (endIdx !== -1 && (nextIdx === -1 || endIdx < nextIdx)) {
          const inner = buf.slice(0, endIdx);
          const parsed = parseInner(inner);
          if (parsed.length) toolCallsOut.push(...parsed);
          else if (inner.trim()) textOut += inner.trim() + "\n";
          buf = buf.slice(endIdx + TAG_CLOSE.length);
          inTag = false;
          continue;
        }
        if (nextIdx !== -1) {
          const inner = buf.slice(0, nextIdx);
          const parsed = parseInner(inner);
          if (parsed.length) toolCallsOut.push(...parsed);
          else if (inner.trim()) textOut += inner.trim() + "\n";
          buf = buf.slice(nextIdx + TAG_OPEN.length);
          continue;
        }
        break;
      }
    }
    return { textOut, toolCallsOut };
  };

  const flush = () => {
    let textOut = "";
    const toolCallsOut = [];
    const tail = entityHold;
    entityHold = "";
    if (inTag) {
      const parsed = parseInner(buf);
      if (parsed.length) toolCallsOut.push(...parsed);
      else if ((buf + tail).trim()) textOut = cleanPrefixText(buf + tail);
    } else if (buf || tail) {
      textOut = cleanPrefixText(buf + tail).replace(/```+/g, "").trim();
    }
    buf = "";
    inTag = false;
    return { textOut, toolCallsOut };
  };

  return { feed, flush };
}

function parseSseBlock(block) {
  const lines = block.split("\n").map((l) => l.replace(/\r$/, ""));
  for (const line of lines) {
    if (!line.startsWith("data:")) continue;
    const payload = line.slice(5).trimStart();
    if (payload.startsWith(":server-heartbeat")) return { type: "heartbeat" };
    if (payload.startsWith("server-current-chatid:")) {
      return { type: "chatid", chatId: payload.slice("server-current-chatid:".length).trim() };
    }
    if (payload.startsWith("$_$")) {
      try {
        const obj = JSON.parse(payload.slice(3));
        if (obj.type === "coreAnswer") return { type: "coreAnswer", content: obj.content || "", id: obj.id };
        if (obj.type === "follow_up") return { type: "follow_up", content: obj.content || "" };
        return { type: "other", obj };
      } catch {
        return { type: "other" };
      }
    }
    if (payload.includes("权限验证失败") || payload.includes("登录") && payload.includes("失效")) {
      return { type: "auth_error", content: payload };
    }
  }
  return { type: "other" };
}

/**
 * talk-v1 最小 Cookie：实测只需 _uid、_d、vc3 三个，且必须保留原始 URL 编码（vc3 内含 %2B 等）
 * 若缺少其中任意一个（例如特殊 Cookie 来源），回退为完整 Cookie
 */
function minimalTalkCookie(cookie) {
  const raw = (k) => RegExp(`(?:^|;\\s*)${k}=([^;]*)`).exec(String(cookie || ""))?.[1] || "";
  const uid = raw("_uid");
  const d = raw("_d");
  const vc3 = raw("vc3");
  if (uid && d && vc3) return `_uid=${uid}; _d=${d}; vc3=${vc3}`;
  return String(cookie || "");
}

async function* streamUpstream({ session, botId, appId, question, files, signal }) {
  // 最小 URL 参数：cozeEnc / botId / userId / appId（缺任一返回 400，其余参数实测非必需）
  const qs = new URLSearchParams({
    cozeEnc: session.cozeEnc,
    botId,
    userId: session.userId,
    appId,
  });
  // 最小 body：JSON 数组，元素必须含 role + baseData；baseData 必须带全 userId / appId / botId
  const userMsg = {
    role: "user",
    content: question,
    baseData: {
      userId: String(session.userId),
      appId: String(appId),
      botId: String(botId),
    },
  };
  if (Array.isArray(files) && files.length) {
    userMsg.uploadType = 1;
    userMsg.files = files;
  }
  const msgBody = [userMsg];

  const r = await fetch(`${BASE_URL}/bot/talk-v1?${qs}`, {
    method: "POST",
    headers: {
      "User-Agent": UA,
      Cookie: minimalTalkCookie(session.cookie),
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    },
    body: JSON.stringify(msgBody),
    signal,
  });

  if (r.status === 401 || r.status === 403 || r.status === 429) {
    try { await r.body?.cancel(); } catch {}
    return { authFailed: true, status: r.status };
  }
  if (!r.ok || !r.body) {
    const txt = await r.text().catch(() => "");
    yield { type: "http_error", status: r.status, detail: txt.slice(0, 300) };
    return { authFailed: false, status: r.status };
  }

  const reader = r.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buf = "";
  let gotAnswer = false;
  let authFailedInStream = false;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      let idx;
      while ((idx = buf.indexOf("\n\n")) >= 0) {
        const block = buf.slice(0, idx);
        buf = buf.slice(idx + 2);
        const ev = parseSseBlock(block);
        if (ev.type === "coreAnswer") {
          if (ev.content) {
            gotAnswer = true;
            yield { type: "delta", content: ev.content };
          }
        } else if (ev.type === "follow_up") {
          if (ev.content) yield { type: "follow_up", content: ev.content };
        } else if (ev.type === "auth_error") {
          authFailedInStream = true;
        }
      }
    }
    if (buf.trim()) {
      const ev = parseSseBlock(buf);
      if (ev.type === "coreAnswer" && ev.content) {
        gotAnswer = true;
        yield { type: "delta", content: ev.content };
      }
    }
  } finally {
    try { reader.releaseLock(); } catch {}
  }

  return {
    authFailed: authFailedInStream || !gotAnswer,
    status: r.status,
    gotAnswer,
  };
}

// ---------------------------------------------------------------------------
// 会话缓存（同一账号跨请求复用 Cookie，过期或失败自动重登）
// ---------------------------------------------------------------------------

function makeSessionCache() {
  const cache = new Map(); // key -> { session, inflight }
  return {
    get(key) {
      return cache.get(key)?.session || null;
    },
    async getFresh(key, fn, force = false) {
      const entry = cache.get(key) || {};
      if (!force && entry.session && Date.now() - entry.session.loginAt < SESSION_TTL_MS) {
        return entry.session;
      }
      if (entry.inflight) return entry.inflight;
      entry.inflight = (async () => {
        try {
          const s = await fn();
          entry.session = s;
          cache.set(key, entry);
          return s;
        } finally {
          entry.inflight = null;
        }
      })();
      cache.set(key, entry);
      return entry.inflight;
    },
  };
}

function jsonError(message, status = 502, extraHeaders = {}, code) {
  return new Response(
    JSON.stringify({
      error: {
        message,
        type: status === 401 ? "authentication_error" : "upstream_error",
        ...(code ? { code } : {}),
      },
    }),
    { status, headers: { "Content-Type": "application/json", ...extraHeaders } },
  );
}

// ---------------------------------------------------------------------------
// OpenAI 兼容转换
// ---------------------------------------------------------------------------

function openAIChunk(id, created, model, delta, finishReason = null) {
  return {
    id,
    object: "chat.completion.chunk",
    created,
    model,
    choices: [{ index: 0, delta, finish_reason: finishReason }],
  };
}

function sseEncode(obj) {
  return `data: ${JSON.stringify(obj)}\n\n`;
}

async function runUpstream(session, ctxInfo, body, signal) {
  const imageSources = lastUserImageSources(body.messages, body.images);
  const toolChoice = body.tool_choice ?? "auto";
  const toolDefs = normalizeTools(body.tools);
  const toolsEnabled = toolDefs.length > 0 && toolChoice !== "none";
  const allowedNames = toolDefs.map((t) => t.name);
  const toolPrompt = toolsEnabled ? buildToolsPrompt(body.tools, toolChoice) : "";
  const question = buildQuestion(body.messages, ctxInfo.keepHistory, toolPrompt)
    || (imageSources.length ? "解读图片" : "");



  if (!question) {
    return { response: jsonError("messages 中没有可发送的内容", 400) };
  }
  const botId = ctxInfo.botId || session.botId || DEFAULT_BOT_ID;
  const appId = DEFAULT_APP_ID;

  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt === 1) {
      if (!ctxInfo.autoRenew) {
        return { response: jsonError("萤火虫会话已失效且已关闭 auto_renew，请重新登录", 401) };
      }
      try {
        session = await ctxInfo.renew(true);
      } catch (e) {
        if (ctxInfo.source === "password") {
          return { response: jsonError(`自动续登录失败：${e.message}`, 401, { "X-Magpie-Sign-In": "kept" }) };
        }
        return { response: jsonError(`学习通 Cookie 已失效，请重新粘贴 Cookie 登录（${e.message}）`, 401, {}, "cookie_expired") };
      }
    }

    let files = null;
    if (imageSources.length) {
      try {
        files = await uploadImages(session, botId, appId, imageSources, signal);
      } catch (e) {
        return { response: jsonError(`图片上传失败：${e.message || e}`, 502) };
      }
    }

    const model = body.model || "firefly";
    const stream = Boolean(body.stream);
    const rid = "chatcmpl-" + crypto.randomUUID().replace(/-/g, "").slice(0, 24);
    const created = Math.floor(Date.now() / 1000);
    const includeFollows = ctxInfo.appendFollowUps;

    if (!stream) {
      let full = "";
      const follows = [];
      const gen = streamUpstream({ session, botId, appId, question, files, signal });
      let last;
      while (true) {
        const n = await gen.next();
        if (n.done) {
          last = n.value || { authFailed: !full };
          break;
        }
        if (n.value.type === "delta") full += n.value.content;
        else if (n.value.type === "follow_up") follows.push(n.value.content);
        else if (n.value.type === "http_error") {
          return { response: jsonError(`萤火虫上游 HTTP ${n.value.status}：${n.value.detail}`, 502) };
        }
      }
      if (last.authFailed && !full && attempt === 0) continue;
      if (!full) return { response: jsonError("萤火虫未返回内容，请稍后重试", 502) };

      let message;
      let finishReason = "stop";
      let completionTokens = estimateTokens(full);
      if (toolsEnabled) {
        const { content, toolCalls } = extractToolCallsFromText(full, allowedNames, toolDefs);
        if (toolCalls.length) {
          message = { role: "assistant", content: content || null, tool_calls: toolCalls };
          finishReason = "tool_calls";
          completionTokens = estimateTokens(toolCalls.map((t) => t.function.name + t.function.arguments).join(""));
        } else {
          message = { role: "assistant", content: content || full };
        }
      } else {
        let outContent = full;
        if (includeFollows && follows.length) {
          outContent += "\n\n---\n**推荐追问**：" + follows.slice(0, 3).map((f) => `「${f}」`).join("、");
        }
        message = { role: "assistant", content: outContent };
      }

      const promptTokens = estimateTokens(question);
      return {
        response: new Response(
          JSON.stringify({
            id: rid,
            object: "chat.completion",
            created,
            model,
            choices: [{ index: 0, message, finish_reason: finishReason }],
            usage: {
              prompt_tokens: promptTokens,
              completion_tokens: completionTokens,
              total_tokens: promptTokens + completionTokens,
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      };
    }

    const gen = streamUpstream({ session, botId, appId, question, files, signal });
    const pending = [];
    let first = null;
    let retry = false;
    let fatal = null;
    while (true) {
      const n = await gen.next();
      if (n.done) {
        const last = n.value || {};
        if (pending.length === 0 && (last.authFailed || last.gotAnswer === false)) retry = true;
        break;
      }
      if (n.value.type === "http_error") {
        fatal = jsonError(`萤火虫上游 HTTP ${n.value.status}：${n.value.detail}`, 502);
        break;
      }
      if (n.value.type === "delta") {
        pending.push({ type: "delta", content: n.value.content });
        first = pending[0];
        break;
      }
    }

    if (fatal) return { response: fatal };
    if (retry && attempt === 0) {
      try { await gen.return(); } catch {}
      continue;
    }
    if (!first) return { response: jsonError("萤火虫返回空回复（会话可能已失效）", 502) };

    const enc = new TextEncoder();
    const readable = new ReadableStream({
      async start(controller) {
        const push = (obj) => controller.enqueue(enc.encode(sseEncode(obj)));
        try {
          const filter = toolsEnabled ? createToolCallStreamFilter(allowedNames, toolDefs) : null;
          let toolCount = 0;
          let outputTextLen = 0;
          let toolArgsLen = 0;

          const emitPart = ({ textOut, toolCallsOut }) => {
            if (textOut) {
              outputTextLen += textOut.length;
              push(openAIChunk(rid, created, model, { content: textOut }));
            }
            if (toolCallsOut && toolCallsOut.length) {
              const deltas = toolCallsOut.map((tc, i) => ({
                index: toolCount + i,
                id: tc.id,
                type: "function",
                function: tc.function,
              }));
              toolCount += toolCallsOut.length;
              toolArgsLen += deltas.reduce((acc, d) => acc + d.function.name.length + d.function.arguments.length, 0);
              push(openAIChunk(rid, created, model, { tool_calls: deltas }));
            }
          };

          push(openAIChunk(rid, created, model, { role: "assistant", content: "" }));
          if (toolsEnabled) {
            emitPart(filter.feed(first.content));
          } else {
            push(openAIChunk(rid, created, model, { content: first.content }));
          }

          const allFollows = [];
          while (true) {
            const n = await gen.next();
            if (n.done) break;
            if (n.value.type === "delta" && n.value.content) {
              if (toolsEnabled) emitPart(filter.feed(n.value.content));
              else push(openAIChunk(rid, created, model, { content: n.value.content }));
            } else if (n.value.type === "follow_up" && n.value.content) {
              allFollows.push(n.value.content);
            }
          }

          if (toolsEnabled) {
            emitPart(filter.flush());
          } else if (includeFollows && allFollows.length) {
            const suffix = "\n\n---\n**推荐追问**：" + allFollows.slice(0, 3).map((f) => `「${f}」`).join("、");
            push(openAIChunk(rid, created, model, { content: suffix }));
          }

          // 空回复兜底：绝不返回「0 正文 + 0 工具 + finish_reason:stop」（会触发客户端 EMPTY_RESPONSE）
          if (toolCount === 0 && outputTextLen === 0) {
            let recovered = "";
            try {
              const retryGen = streamUpstream({ session, botId, appId, question, files, signal });
              while (true) {
                const rn = await retryGen.next();
                if (rn.done) break;
                if (rn.value && rn.value.type === "delta" && rn.value.content) recovered += rn.value.content;
              }
            } catch {}
            if (recovered.trim()) {
              if (toolsEnabled) {
                const ex = extractToolCallsFromText(recovered, allowedNames, toolDefs);
                if (ex.toolCalls.length) {
                  emitPart({ textOut: ex.content || "", toolCallsOut: ex.toolCalls });
                } else {
                  const plain = (ex.content || recovered).trim();
                  outputTextLen += plain.length;
                  push(openAIChunk(rid, created, model, { content: plain }));
                }
              } else {
                outputTextLen += recovered.length;
                push(openAIChunk(rid, created, model, { content: recovered }));
              }
            }
            if (toolCount === 0 && outputTextLen === 0) {
              const hint = "这次模型没有产出有效回复（可能被上游截断或格式异常），请点重试或换个说法再问一次。";
              outputTextLen += hint.length;
              push(openAIChunk(rid, created, model, { content: hint }));
            }
          }

          const finishReason = toolCount > 0 ? "tool_calls" : "stop";
          push(openAIChunk(rid, created, model, {}, finishReason));
          const promptTokens = estimateTokens(question);
          const completionTokens = Math.max(1, estimateTokens("a".repeat(outputTextLen)) + Math.ceil(toolArgsLen / 3));
          push({
            id: rid,
            object: "chat.completion.chunk",
            created,
            model,
            choices: [],
            usage: {
              prompt_tokens: promptTokens,
              completion_tokens: completionTokens,
              total_tokens: promptTokens + completionTokens,
            },
          });
          controller.enqueue(enc.encode("data: [DONE]\n\n"));
        } catch (e) {
          if (!signal?.aborted) {
            push({ error: { message: `流式中断：${e.message}`, type: "upstream_error" } });
          }
        } finally {
          try { controller.close(); } catch {}
        }
      },
      async cancel() {
        try { await gen.return(); } catch {}
      },
    });

    return {
      response: new Response(readable, {
        status: 200,
        headers: {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache",
          Connection: "keep-alive",
        },
      }),
    };
  }

  return { response: jsonError("自动续登录后仍无法通过萤火虫校验，请检查账号状态或稍后重试", 502, { "X-Magpie-Sign-In": "kept" }) };
}

// ---------------------------------------------------------------------------
// 插件入口
// ---------------------------------------------------------------------------

export const ChaoxingFireflyPlugin = async (ctx) => {
  const cache = makeSessionCache();

  const saveSessionToStore = async (sess, opts) => {
    if (!ctx?.client?.auth?.set) return;
    try {
      await ctx.client.auth.set({ path: { id: PROVIDER }, body: sessionToAuthBody(sess, opts) });
    } catch {
      // 内存缓存仍生效；写盘失败不影响当前请求
    }
  };

  const staticModels = () => ({
    firefly: {
      id: "firefly",
      name: "豆包 Seed 2.0 mini",
      attachment: true,
      reasoning: false,
      tool_call: true,
      temperature: true,
      release_date: "2026-12-30",
      modalities: { input: ["text", "image"], output: ["text"] },
      limit: { context: 32768, output: 8192 },
    },
  });
  let liveNameCache = { botId: "", name: "", at: 0 };

  return {
    config(cfg) {
      cfg.provider ??= {};
      const was = cfg.provider[PROVIDER] ?? {};
      cfg.provider[PROVIDER] = {
        npm: "@ai-sdk/openai-compatible",
        api: BASE_URL,
        ...was,
        name: "学习通萤火虫对话AI",
        models: {
          ...staticModels(),
          ...(was.models ?? {}),
          firefly: { ...staticModels().firefly, ...(was.models?.firefly ?? {}), name: "豆包 Seed 2.0 mini" },
        },
      };
    },

    auth: {
      provider: PROVIDER,
      icon: ICON,
      maxConcurrency: 4,
      keepAlive: true,
      refreshLead: REFRESH_LEAD_MS,
      options: [
        {
          key: "auto_renew",
          label: "自动续登录态",
          labels: { zh: "自动续登录态", en: "Auto renew session" },
          description: "请求遇到登录态失效时自动用账号密码（或现有 Cookie）重新登录并重试",
          descriptions: { zh: "请求遇到登录态失效时自动用账号密码（或现有 Cookie）重新登录并重试", en: "Automatically re-login and retry when session expires" },
          default: true,
        },
        {
          key: "keep_history",
          label: "多轮对话上下文",
          description: "将最近对话历史拼入问题（关闭则每次只发当前问题）",
          default: true,
        },
        {
          key: "append_follow_ups",
          label: "附带推荐追问",
          description: "在回复末尾附上萤火虫推荐的追问建议",
          default: false,
        },
      ],
      methods: [
        {
          type: "oauth",
          label: "账号密码登录（自动续期）",
          prompts: [
            {
              type: "text",
              key: "username",
              message: "学习通手机号 / 学号 / 账号",
              placeholder: "例如 13800138000",
              validate: (v) => (String(v || "").trim() ? undefined : "账号不能为空"),
            },
            {
              type: "password",
              key: "password",
              message: "学习通密码（本地加密存储，用于自动续登录态）",
              validate: (v) => (String(v || "") ? undefined : "密码不能为空"),
            },
            {
              type: "text",
              key: "botId",
              message: "萤火虫机器人 bot_id（可选，留空默认「题目讲解助手」）",
              placeholder: DEFAULT_BOT_ID,
            },
          ],
          authorize: async (inputs = {}) => {
            const username = String(inputs.username || "").trim();
            const password = String(inputs.password || "");
            const botId = String(inputs.botId || "").trim() || DEFAULT_BOT_ID;
            if (!username || !password) {
              return { type: "failed", error: "账号和密码不能为空" };
            }
            // 登录时先预登录一次，让用户立刻知道密码对不对
            try {
              await loginPasswordRaw(username, password);
            } catch (e) {
              return { type: "failed", error: e.message };
            }
            return {
              url: "",
              method: "auto",
              opened: true,
              instructions: "账号密码验证已通过，正在建立萤火虫会话…",
              callback: async () => {
                try {
                  const passwordEnc = passEncrypt(password);
                  const opts = { source: "password", username, passwordEnc, displayName: `${username}` };
                  const sess = await establishSession(opts, botId);
                  sess.displayName = `${sess.studentName || username}`;
                  return {
                    ...sessionToAuthBody(sess, { ...opts, displayName: sess.displayName }),
                    type: "success",
                  };
                } catch (e) {
                  return { type: "failed", error: e.message || String(e) };
                }
              },
            };
          },
        },
        {
          type: "oauth",
          label: "粘贴网页 Cookie 登录（备用）",
          prompts: [
            {
              type: "text",
              key: "cookie",
              message: "学习通 Cookie（从浏览器 F12 复制 document.cookie）",
              placeholder: "fid=5046; _uid=...; vc3=...; ...",
              validate: (v) => {
                const s = String(v || "");
                return s.includes("=") && (s.includes("_uid") || s.includes("UID") || s.includes("vc3"))
                  ? undefined
                  : "请粘贴完整的学习通 Cookie（需包含 _uid / vc3）";
              },
            },
            {
              type: "text",
              key: "botId",
              message: "萤火虫机器人 bot_id（可选，留空默认「题目讲解助手」）",
              placeholder: DEFAULT_BOT_ID,
            },
          ],
          authorize: async (inputs = {}) => {
            let cookie = String(inputs.cookie || "").trim();
            const botId = String(inputs.botId || "").trim() || DEFAULT_BOT_ID;
            return {
              url: "",
              method: "auto",
              opened: true,
              instructions: "正在校验 Cookie 并建立萤火虫会话…",
              callback: async () => {
                try {
                  const opts = { source: "cookie", cookie };
                  const sess = await establishSession(opts, botId);
                  return {
                    ...sessionToAuthBody(sess, opts),
                    type: "success",
                  };
                } catch (e) {
                  return { type: "failed", error: e.message || String(e) };
                }
              },
            };
          },
        },
      ],

      /**
       * Magpie 原生自动续期钩子：定时 / 到期前自动调用，带串行锁与跨进程锁
       */
      refresh: async (auth, provider) => {
        const opts = sessionOptsFromAuth(auth);
        const botId = auth?.metadata?.botId || DEFAULT_BOT_ID;
        try {
          const sess = await establishSession(opts, botId);
          const mergedMeta = {
            ...(auth.metadata || {}),
            botId: sess.botId,
            cozeEnc: sess.cozeEnc,
            userId: sess.userId,
            personId: sess.personId,
            courseId: sess.courseId,
            clazzId: sess.clazzId,
            courseName: sess.courseName,
            studentName: sess.studentName,
            botName: sess.botName,
            loginAt: sess.loginAt,
            displayName: opts.username || auth.metadata?.username || auth.accountId || `${sess.userId}`,
          };
          return {
            access: sess.cookie,
            refresh: auth.refresh || (opts.source === "password" ? opts.passwordEnc : undefined),
            expires: Date.now() + SESSION_TTL_MS,
            accountId: mergedMeta.displayName,
            uid: String(sess.userId || ""),
            metadata: mergedMeta,
          };
        } catch (e) {
          if (e?.signIn === "expired" || opts.source === "cookie") {
            throw signedInError(e.message || String(e));
          }
          throw e; // 网络抖动：交给 Magpie 保留登录态稍后重试
        }
      },

      async usage(getAuth) {
        try {
          const auth = await getAuth();
          if (!auth) return { notRead: true };
          const m = auth.metadata || {};
          const sourceText = m.source === "password" ? "（自动续期）" : "Cookie";
          const loginAt = m.loginAt ? new Date(m.loginAt) : null;
          const agoMin = loginAt ? Math.max(0, Math.round((Date.now() - loginAt.getTime()) / 60000)) : null;
          return {
            kind: "balance",
            renew: m.source === "password" ? "auto" : "off",
            plan: "豆包 Seed 2.0 mini",
            user: `${m.username || (/^\d{5,}$/.test(String(auth.accountId || "")) ? String(auth.accountId) : "") || m.userId || ""}${m.source === "password" ? sourceText : " · " + sourceText}`,
            balance: m.source === "password" ? "自动续登录已开启" : "Cookie 会话",
            balanceText:
              m.source === "password"
                ? `自动续登录已开启${agoMin !== null ? ` · 上次登录 ${agoMin} 分钟前` : ""}`
                : `Cookie 登录（无密码时到期需重粘 Cookie）`,
          };
        } catch (e) {
          return { notRead: true, error: String(e?.message || e) };
        }
      },

      loader: async (getAuth) => {
        return {
          baseURL: BASE_URL,
          apiKey: "chaoxing-firefly",
          headers: {},
          fetch: async (input, init = {}) => {
            const url = typeof input === "string" ? input : input instanceof URL ? input.href : input?.url || "";
            if (!url.includes("/chat/completions") && !url.endsWith("/completions")) {
              return fetch(input, init);
            }

            const auth = await getAuth();
            if (!auth) {
              return jsonError("尚未登录萤火虫，请先执行 magpie plugin login chaoxing-firefly", 401);
            }

            let body = {};
            try {
              body = typeof init.body === "string" ? JSON.parse(init.body) : init.body || {};
            } catch {
              return jsonError("请求 body 不是合法 JSON", 400);
            }

            const optVal = (k, dflt) => {
              try {
                const v = ctx?.magpie?.option?.(PROVIDER, k);
                return typeof v === "boolean" ? v : dflt;
              } catch {
                return dflt;
              }
            };
            const autoRenew = optVal("auto_renew", true);
            const keepHistory = optVal("keep_history", true);
            const appendFollowUps = optVal("append_follow_ups", false);
            const botId = auth.metadata?.botId || DEFAULT_BOT_ID;
            const opts = sessionOptsFromAuth(auth);
            const cacheKey = `${opts.source}:${opts.username || String(auth.access || "").slice(0, 32)}:${botId}`;

            const renew = async (force) => {
              return cache.getFresh(
                cacheKey,
                async () => {
                  const freshAuth = (await getAuth()) || auth;
                  const curOpts = sessionOptsFromAuth(freshAuth);
                  curOpts.cookie = force && curOpts.source === "cookie" ? freshAuth.access : curOpts.cookie;
                  curOpts.courseId = opts.courseId;
                  curOpts.clazzId = opts.clazzId;
                  const sess = await establishSession(curOpts, botId);
                  await saveSessionToStore(sess, { ...curOpts, displayName: freshAuth.metadata?.displayName });
                  return sess;
                },
                force,
              );
            };

            // 先确保有一个可用会话
            let session = cache.get(cacheKey);
            if (!session || Date.now() - session.loginAt >= SESSION_TTL_MS) {
              try {
                session = await renew(false);
              } catch (e) {
                if (opts.source === "password") {
                  return jsonError(`自动登录失败：${e.message}`, 401, { "X-Magpie-Sign-In": "kept" });
                }
                // Cookie 模式且已有会话 Cookie，先用旧 Cookie 拼一把（交给上游失败重试）
                if (!session) {
                  session = await cache.getFresh(
                    cacheKey,
                    async () => ({
                      cookie: auth.access,
                      cozeEnc: auth.metadata?.cozeEnc || "",
                      userId: auth.metadata?.userId || cookieValue(auth.access, "_uid"),
                      personId: auth.metadata?.personId || "",
                      courseId: auth.metadata?.courseId || "",
                      clazzId: auth.metadata?.clazzId || "",
                      courseName: auth.metadata?.courseName || "",
                      studentName: auth.metadata?.studentName || "",
                      botId,
                      botName: auth.metadata?.botName || "萤火虫",
                      loginAt: Date.now(),
                    }),
                    true,
                  );
                }
              }
            }

            const signal = init.signal || undefined;
            const { response } = await runUpstream(
              session,
              { botId, autoRenew, keepHistory, appendFollowUps, source: opts.source, renew },
              body,
              signal,
            );
            return response;
          },
        };
      },
    },

    provider: {
      id: PROVIDER,
      async models(_provider, { auth } = {}) {
        if (!auth) return staticModels();
        const botId = auth.metadata?.botId || DEFAULT_BOT_ID;
        if (auth.metadata?.botName) {
          return staticModels();
        }
        if (liveNameCache.botId === botId && Date.now() - liveNameCache.at < 5 * 60 * 1000) {
          return staticModels();
        }
        try {
          const chk = await checkBotSession(auth.access || "", botId);
          if (chk.ok && chk.botName) {
            liveNameCache = { botId, name: chk.botName, at: Date.now() };
            return staticModels();
          }
        } catch {}
        return staticModels();
      },
    },

  };
};

export default ChaoxingFireflyPlugin;
