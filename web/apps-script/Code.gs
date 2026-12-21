/**
* @OnlyCurrentDoc 
* 小窩記帳 — Google Apps Script 後端
 * 讀寫「同一份」Google 試算表（第一個工作表），格式與原本 Streamlit 版相同：
 *   欄位：ID, 日期, 類型, 類別, 項目, 金額, 記帳人, 備註, 結帳狀態, 結帳單號, 已同意人, 專案
 *   設定存在 ID = "SYS_SETTINGS" 的那一列，備註欄放 JSON。
 * 只用「單列」操作（新增／修改／刪除一列），並用鎖避免兩人同時存檔互相覆蓋。
 *
 * 註：檔案最上方的 @OnlyCurrentDoc 要保留，這樣授權只涵蓋這一份試算表。
 *
 * 部署：把這份程式貼到試算表的「擴充功能 → Apps Script」，
 *   1) 專案設定 → 指令碼屬性 → 新增 API_KEY = 你自訂的密碼
 *   ※ 貼上時第一行必須是 /** 開頭的註解，不能有檔名或其他文字，否則會出現「ReferenceError: web is not defined」
 *   2) 部署 → 新增部署作業 → 類型「網頁應用程式」→ 執行身分「我」→ 存取權「所有人」→ 複製 /exec 網址
 */
var COLS = ["ID", "日期", "類型", "類別", "項目", "金額", "記帳人", "備註", "結帳狀態", "結帳單號", "已同意人", "專案"];

function safeEq_(a, b) { // 固定時間比較，避免從回應時間猜密碼
  a = String(a || ""); b = String(b || "");
  var d = a.length ^ b.length;
  for (var i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return d === 0;
}

// 驗證 Google ID Token：簽章與有效期由 Google 的 tokeninfo 端點檢查，這裡再檢查「發給哪個用戶端」「Email 是否已驗證」「是否在允許名單」。
// 驗證結果最多快取 5 分鐘（以 Token 的雜湊當 key），避免每次請求都連到 Google。
function verifyIdToken_(tok) {
  var props = PropertiesService.getScriptProperties();
  var cid = props.getProperty("GOOGLE_CLIENT_ID");
  var allow = String(props.getProperty("ALLOWED_EMAILS") || "").toLowerCase().split(/[\s,;]+/).filter(String);
  if (!cid || !allow.length) return { ok: false, error: "auth_not_configured" };
  tok = String(tok || "");
  if (tok.length > 4000 || tok.split(".").length !== 3) return { ok: false, error: "token_invalid" }; // 先擋掉明顯的垃圾，避免耗用 UrlFetch 額度
  var cache = CacheService.getScriptCache();
  var ck = "t:" + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, tok));
  var hit = cache.get(ck);
  if (hit) { var h = JSON.parse(hit); if (h.exp * 1000 > Date.now()) return { ok: true, email: h.email }; }
  var res;
  try { res = UrlFetchApp.fetch("https://oauth2.googleapis.com/tokeninfo?id_token=" + encodeURIComponent(tok), { muteHttpExceptions: true }); }
  catch (err) { console.error("tokeninfo: " + err); return { ok: false, error: "token_invalid" }; }
  if (res.getResponseCode() !== 200) return { ok: false, error: "token_invalid" };
  var t; try { t = JSON.parse(res.getContentText()); } catch (err) { return { ok: false, error: "token_invalid" }; }
  var issOk = t.iss === "accounts.google.com" || t.iss === "https://accounts.google.com";
  if (t.aud !== cid || !issOk || String(t.email_verified) !== "true" || Number(t.exp) * 1000 <= Date.now()) return { ok: false, error: "token_invalid" };
  var email = String(t.email || "").toLowerCase();
  if (allow.indexOf(email) < 0) return { ok: false, error: "email_not_allowed" };
  cache.put(ck, JSON.stringify({ email: email, exp: Number(t.exp) }), 300);
  return { ok: true, email: email };
}

// 24 小時登入工作階段：Google 的 ID Token 固定只有 1 小時，所以用 Token 登入成功後，由這裡再發一張自己簽章的「工作階段憑證」（24 小時）。
// 簽章密鑰 SESSION_SECRET 會自動產生並存在指令碼屬性（不會出現在網頁或 GitHub）；把這個屬性刪掉，所有裝置的工作階段就會立刻失效。
var SESSION_HOURS = 24;
function sessionSecret_() {
  var props = PropertiesService.getScriptProperties();
  var s = props.getProperty("SESSION_SECRET");
  if (!s) { s = Utilities.getUuid() + Utilities.getUuid() + Utilities.getUuid(); props.setProperty("SESSION_SECRET", s); }
  return s;
}
function sign_(payload) { return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(payload, sessionSecret_())); }
function makeSession_(email) {
  var exp = Math.floor(Date.now() / 1000) + SESSION_HOURS * 3600;
  var payload = Utilities.base64EncodeWebSafe(JSON.stringify({ e: email, x: exp }));
  return { ok: true, session: payload + "." + sign_(payload), exp: exp };
}
function verifySession_(tok) {
  tok = String(tok || "");
  var parts = tok.split(".");
  if (tok.length > 1000 || parts.length !== 2 || !safeEq_(sign_(parts[0]), parts[1])) return { ok: false, error: "token_invalid" };
  var d; try { d = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(parts[0])).getDataAsString()); } catch (err) { return { ok: false, error: "token_invalid" }; }
  if (!d || !d.x || d.x * 1000 <= Date.now()) return { ok: false, error: "token_invalid" };
  var allow = String(PropertiesService.getScriptProperties().getProperty("ALLOWED_EMAILS") || "").toLowerCase().split(/[\s,;]+/).filter(String);
  if (allow.indexOf(String(d.e || "").toLowerCase()) < 0) return { ok: false, error: "email_not_allowed" };
  return { ok: true, email: d.e };
}

function doPost(e) {
  var p;
  try { p = JSON.parse(e.postData.contents); } catch (err) { return out_({ ok: false, error: "bad_request" }); }
  var props = PropertiesService.getScriptProperties();
  if (p && p.session) {
    var vs = verifySession_(p.session);
    if (!vs.ok) return out_({ ok: false, error: vs.error });
  } else if (p && p.idToken) {
    var v = verifyIdToken_(p.idToken);
    if (!v.ok) return out_({ ok: false, error: v.error });
    if (p.action === "session") return out_(makeSession_(v.email));
  } else {
    // 密碼登入（過渡用）。在指令碼屬性加上 DISABLE_KEY = 1 即可完全關閉這條路
    if (props.getProperty("DISABLE_KEY") === "1") return out_({ ok: false, error: "key_disabled" });
    var key = props.getProperty("API_KEY");
    if (!key || !p || !safeEq_(p.key, key)) {
      Utilities.sleep(2000); // 密碼錯誤時延遲回應，讓暴力猜密碼變得很慢（不鎖帳號，避免被別人故意鎖死你）
      return out_({ ok: false, error: "unauthorized" });
    }
  }
  if (p.action === "notify") return out_(notify_(p.message));
  var lock = LockService.getScriptLock();
  try { lock.waitLock(20000); } catch (err) { return out_({ ok: false, error: "busy" }); }
  try {
    var sh;
    try { sh = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0]; ensureHeader_(sh); }
    catch (err) { console.error("sheet_open: " + err); return out_({ ok: false, error: "sheet_read_failed" }); }
    switch (p.action) {
      case "load":
        try { return out_(load_(sh)); } catch (err) { console.error("load: " + err); return out_({ ok: false, error: "sheet_read_failed" }); }
      case "add": case "update": case "delete": case "saveSettings":
        try {
          if (p.action === "add") return out_(add_(sh, p.row));
          if (p.action === "update") return out_(update_(sh, p.row));
          if (p.action === "delete") return out_(delete_(sh, p.id));
          return out_(saveSettings_(sh, p.settings, p.patch, p.base));
        } catch (err) { console.error(p.action + ": " + err); return out_({ ok: false, error: "sheet_write_failed" }); }
      default: return out_({ ok: false, error: "unknown_action" });
    }
  } catch (err) {
    console.error("server_error: " + err); // 詳細原因只留在 Apps Script 的「執行項目」，不回傳給前端
    return out_({ ok: false, error: "server_error" });
  } finally { lock.releaseLock(); }
}

// LINE 記帳通知：LINE 的 Channel access token 存在「專案設定 → 指令碼屬性 → LINE_TOKEN」，不會出現在網頁程式或 GitHub。
// 沒設定 token 或 LINE 回應失敗都回 ok（附說明），不會卡住前端的同步佇列。
function notify_(message) {
  var token = PropertiesService.getScriptProperties().getProperty("LINE_TOKEN");
  if (!token) return { ok: true, skipped: "no_token" };
  var text = String(message || "").slice(0, 500);
  if (!text) return { ok: true, skipped: "empty" };
  try {
    var res = UrlFetchApp.fetch("https://api.line.me/v2/bot/message/broadcast", {
      method: "post", contentType: "application/json", headers: { Authorization: "Bearer " + token },
      payload: JSON.stringify({ messages: [{ type: "text", text: text }] }), muteHttpExceptions: true
    });
    var code = res.getResponseCode();
    return { ok: true, sent: code === 200, status: code };
  } catch (err) { console.error("notify: " + err); return { ok: true, skipped: "fetch_failed" }; }
}

// 瀏覽器直接開網址時的說明（不洩漏資料）
function doGet() { return ContentService.createTextOutput("小窩記帳 API v2"); }

function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function ensureHeader_(sh) {
  if (sh.getLastRow() === 0) sh.getRange(1, 1, 1, COLS.length).setValues([COLS]);
}

function cell_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone(), "yyyy-MM-dd");
  return v === null || v === undefined ? "" : v;
}

function readAll_(sh) {
  var last = sh.getLastRow();
  if (last < 2) return { head: COLS, rows: [] };
  var vals = sh.getRange(1, 1, last, Math.max(sh.getLastColumn(), COLS.length)).getValues();
  var head = vals[0].map(String);
  var rows = [];
  for (var i = 1; i < vals.length; i++) {
    var o = {};
    for (var c = 0; c < head.length; c++) o[head[c]] = cell_(vals[i][c]);
    rows.push(o);
  }
  return { head: head, rows: rows };
}

function load_(sh) {
  var all = readAll_(sh), data = [], settings = {};
  all.rows.forEach(function (r) {
    if (r["ID"] === "SYS_SETTINGS") { try { settings = JSON.parse(r["備註"]); } catch (e) {} }
    else if (r["ID"]) data.push(r);
  });
  return { ok: true, rows: data, settings: settings };
}

function findRow_(sh, id) {
  var last = sh.getLastRow();
  if (last < 2) return -1;
  var ids = sh.getRange(2, 1, last - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(id)) return i + 2;
  return -1;
}

function toValues_(row) { return COLS.map(function (c) { return row[c] === undefined ? "" : row[c]; }); }

function add_(sh, row) {
  if (findRow_(sh, row["ID"]) > 0) return { ok: true, dup: true }; // 重送不會重複新增
  var r = sh.getLastRow() + 1;
  sh.getRange(r, 2).setNumberFormat("@"); // 日期欄存成純文字，避免被自動轉成日期格式
  sh.getRange(r, 1, 1, COLS.length).setValues([toValues_(row)]);
  return { ok: true };
}

function update_(sh, row) {
  var r = findRow_(sh, row["ID"]);
  if (r < 0) return add_(sh, row);
  sh.getRange(r, 2).setNumberFormat("@");
  sh.getRange(r, 1, 1, COLS.length).setValues([toValues_(row)]);
  return { ok: true };
}

function delete_(sh, id) {
  var r = findRow_(sh, id);
  if (r > 0) sh.deleteRow(r);
  return { ok: true };
}

// ---- 設定的三方合併：兩個人（或兩支手機）幾乎同時改設定時，不會互相蓋掉 ----
// base = 這次修改前我看到的值、mine = 我改完的值、theirs = 試算表現在的值（可能已被另一個人改過）。
function js_(v) { return JSON.stringify(v === undefined ? null : v); }
function itemKey_(x) {
  if (x !== null && typeof x === "object") return String(x.id !== undefined ? "id:" + x.id : x.settle_no !== undefined ? "no:" + x.settle_no : x.name !== undefined ? "n:" + x.name : js_(x));
  return "v:" + String(x);
}
function merge3_(base, mine, theirs) {
  if (js_(mine) === js_(theirs)) return mine;
  if (js_(base) === js_(theirs)) return mine;   // 這段期間沒有別人改過
  if (js_(base) === js_(mine)) return theirs;   // 我沒改這項
  var isArr = function (v) { return Object.prototype.toString.call(v) === "[object Array]"; };
  var isObj = function (v) { return v !== null && typeof v === "object" && !isArr(v); };
  if (isArr(mine) && isArr(theirs)) {
    var b = isArr(base) ? base : [], bm = {}, mm = {}, i;
    b.forEach(function (x) { bm[itemKey_(x)] = x; });
    mine.forEach(function (x) { mm[itemKey_(x)] = x; });
    var out = [], seen = {};
    theirs.forEach(function (x) {
      var k = itemKey_(x);
      if (bm.hasOwnProperty(k) && !mm.hasOwnProperty(k)) return;                  // 我刪掉的
      seen[k] = true;
      out.push(mm.hasOwnProperty(k) && js_(mm[k]) !== js_(bm[k]) ? mm[k] : x);   // 我改過的以我為準
    });
    mine.forEach(function (x) { var k = itemKey_(x); if (!seen[k] && !bm.hasOwnProperty(k)) { seen[k] = true; out.push(x); } }); // 我新增的
    return out;
  }
  if (isObj(mine) && isObj(theirs)) {
    var bo = isObj(base) ? base : {}, res = {}, keys = {}, k2;
    for (k2 in theirs) keys[k2] = 1; for (k2 in mine) keys[k2] = 1; for (k2 in bo) keys[k2] = 1;
    for (k2 in keys) {
      var chosen = js_(mine[k2]) === js_(bo[k2]) ? theirs[k2] : mine[k2];
      if (chosen !== undefined) res[k2] = chosen;
    }
    return res;
  }
  return mine;
}

function saveSettings_(sh, settings, patch, base) {
  var rr = findRow_(sh, "SYS_SETTINGS");
  if (patch && typeof patch === "object") {   // 新版前端：只合併「這次改的欄位」，其餘欄位保留試算表上最新的
    var cur = {};
    if (rr > 0) { try { cur = JSON.parse(sh.getRange(rr, 8).getValue()) || {}; } catch (e) { cur = {}; } }
    base = base || {};
    var merged = {};
    for (var k0 in cur) merged[k0] = cur[k0];
    for (var k in patch) {
      var m = merge3_(base[k], patch[k], cur[k]);
      if (m === undefined) delete merged[k]; else merged[k] = m;
    }
    settings = merged;
  }
  return saveSettingsRaw_(sh, settings);
}

function saveSettingsRaw_(sh, settings) {
  var r = findRow_(sh, "SYS_SETTINGS");
  var row = { "ID": "SYS_SETTINGS", "日期": "2099-12-31", "類型": "系統", "類別": "系統", "項目": "設定檔", "金額": 0, "記帳人": "系統", "備註": JSON.stringify(settings) };
  if (r < 0) r = sh.getLastRow() + 1;
  sh.getRange(r, 2).setNumberFormat("@");
  sh.getRange(r, 1, 1, COLS.length).setValues([toValues_(row)]);
  return { ok: true, settings: settings };
}
