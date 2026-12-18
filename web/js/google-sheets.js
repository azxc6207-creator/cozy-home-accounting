// 與 Google Apps Script（讀寫你自己的 Google 試算表）溝通
import { API_TIMEOUT_MS } from "./config.js";
import { getAuth } from "./authentication.js";

export class ApiError extends Error {
  /** kind：url｜timeout｜offline｜blocked｜permission｜http｜format｜script｜sheet｜auth｜busy｜server */
  constructor(message, { fatal = false, kind = "server" } = {}) { super(message); this.fatal = fatal; this.kind = kind; }
}

/** 診斷紀錄：只記錄類別、HTTP 狀態與網址的主機名稱，絕不記錄密碼、完整網址或資料內容 */
function diag(action, kind, extra = {}) {
  try { console.warn("[小窩記帳 API]", { action, kind, online: navigator.onLine, ...extra }); } catch (e) { /* 忽略 */ }
}

/** 檢查貼上的網址格式；回傳 { ok, message } */
export function validateUrl(raw) {
  const url = String(raw || "").trim();
  let u;
  try { u = new URL(url); } catch (e) { return { ok: false, message: "網址格式不正確，請貼上完整的「https://script.google.com/macros/s/…/exec」" }; }
  if (["localhost", "127.0.0.1"].includes(u.hostname)) return { ok: true, message: "" }; // 本機開發測試用
  if (u.protocol !== "https:") return { ok: false, message: "網址必須是 https 開頭" };
  if (u.hostname !== "script.google.com") return { ok: false, message: "這不是 Apps Script 的網址（網域應為 script.google.com）" };
  if (/^\/a\/macros\//.test(u.pathname)) return { ok: false, message: "這是 Google Workspace 網域限定的網址，從外部網站會被要求登入而無法連線，請改用一般 Google 帳號部署" };
  if (!/^\/macros\/s\/[^/]+\/(exec|dev)$/.test(u.pathname)) return { ok: false, message: "網址格式不對，應為 …/macros/s/（一串代碼）/exec" };
  if (u.pathname.endsWith("/dev")) return { ok: false, message: "這是「測試部署」網址（/dev），只有你本人登入時才能用。請到「部署 → 管理部署作業」複製以 /exec 結尾的網址" };
  return { ok: true, message: "" };
}

/** fetch 在拿到任何回應前就失敗時，判斷最可能的原因（只用一次 no-cors 探測，不讀取內容、不傳資料） */
async function classifyNetworkFailure(url) {
  if (navigator.onLine === false) return new ApiError("目前沒有網路連線，連回網路後會自動重試", { kind: "offline" });
  try {
    const c = new AbortController(); const t = setTimeout(() => c.abort(), 8000);
    await fetch(url, { method: "GET", mode: "no-cors", redirect: "follow", signal: c.signal }); clearTimeout(t);
    // 主機有回應，但瀏覽器不讓我們讀：通常是被導向 Google 登入頁（沒有 CORS 標頭），也就是權限不足
    return new ApiError("Google 權限不足或被導向登入頁：請到 Apps Script「部署 → 管理部署作業 → 編輯」，把「誰可以存取」設為「所有人」（不是「所有擁有 Google 帳戶的使用者」），並確認使用的是 /exec 網址", { kind: "permission" });
  } catch (e) {
    return new ApiError("連不到 Apps Script：網路被中斷或被手機上的內容阻擋器／VPN／私人 DNS 擋住（script.google.com 與 script.googleusercontent.com 需要放行）", { kind: "blocked" });
  }
}

const SERVER_ERRORS = {
  unauthorized: ["密碼不正確，請到「設定」重新輸入", "auth", true],
  key_disabled: ["雲端已停用密碼登入，請改用 Google 登入", "auth", true],
  token_invalid: ["Google 登入已失效，請到「設定」重新登入", "auth", true],
  email_not_allowed: ["這個 Google 帳號不在允許名單中（請確認 Apps Script 的 ALLOWED_EMAILS）", "auth", true],
  auth_not_configured: ["Apps Script 還沒設定 GOOGLE_CLIENT_ID 與 ALLOWED_EMAILS", "auth", true],
  busy: ["雲端忙碌中（另一台裝置正在存檔），稍後會自動重試", "busy"],
  bad_request: ["Apps Script 收到無法解析的請求（前端與 Code.gs 版本可能不一致，請重新部署最新的 Code.gs）", "script"],
  unknown_action: ["Apps Script 不認得這個操作：部署的 Code.gs 太舊，請「管理部署作業 → 編輯 → 新版本 → 部署」", "script"],
  sheet_read_failed: ["讀取 Google 試算表失敗：請確認這個 Apps Script 是從該試算表「擴充功能 → Apps Script」開啟的，且你的帳號仍可存取該試算表", "sheet"],
  sheet_write_failed: ["寫入 Google 試算表失敗：請確認試算表沒有被保護或刪除工作表", "sheet"],
  server_error: ["Apps Script 執行發生錯誤，請到 Apps Script 的「執行項目」查看紀錄", "script"],
};

/** 所有請求都用 POST + text/plain：這樣瀏覽器不會送出 CORS 預檢（Apps Script 不支援預檢請求） */
export async function callApi(cfg, action, payload = {}) {
  if (!cfg || !cfg.url || !(cfg.key || cfg.idToken || cfg.session)) throw new ApiError("尚未設定連線", { fatal: true, kind: "url" });
  const v = validateUrl(cfg.url);
  if (!v.ok) { diag(action, "url"); throw new ApiError(v.message, { kind: "url" }); }
  const host = new URL(cfg.url).hostname;
  const auth = await getAuth(cfg);
  if (!auth) { diag(action, "auth"); throw new ApiError("Google 登入已過期，請到「設定」按「使用 Google 登入」重新登入", { fatal: true, kind: "auth" }); }
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), API_TIMEOUT_MS);
  let res;
  try {
    res = await fetch(cfg.url, {
      method: "POST", redirect: "follow", signal: ctl.signal,
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ ...auth, action, ...payload }),
    });
  } catch (e) {
    clearTimeout(timer);
    const err = e.name === "AbortError" ? new ApiError("連線逾時（Apps Script 回應太慢，稍後再試）", { kind: "timeout" }) : await classifyNetworkFailure(cfg.url);
    diag(action, err.kind, { host });
    throw err;
  }
  clearTimeout(timer);
  let text = "";
  try { text = await res.text(); } catch (e) { diag(action, "format", { host, status: res.status }); throw new ApiError("讀取 Apps Script 回應失敗，請稍後再試", { kind: "format" }); }
  let json;
  try { json = JSON.parse(text); } catch (e) {
    let err;
    if (/accounts\.google\.com|ServiceLogin|登入|Sign in/i.test(text)) err = new ApiError("Google 權限不足：Apps Script 要求登入。請把部署的「誰可以存取」設為「所有人」，並使用 /exec 網址", { kind: "permission" });
    else if (/(Reference|Syntax|Type)Error|找不到指令碼函式|Script function not found/i.test(text)) {
      const m = text.match(/((?:Reference|Syntax|Type)Error)/);
      err = new ApiError(`Apps Script 程式有錯誤${m ? `（${m[1]}）` : ""}：請檢查 Code.gs 是否完整貼上，第一行不能有多餘文字；修正後要重新部署新版本`, { kind: "script" });
    } else if (!res.ok) err = new ApiError(`Apps Script 回應 HTTP ${res.status}`, { kind: "http" });
    else err = new ApiError("Apps Script 回傳的不是資料（格式錯誤）：請確認使用的是 /exec 網址且部署的是最新版 Code.gs", { kind: "format" });
    diag(action, err.kind, { host, status: res.status });
    throw err;
  }
  if (!json || typeof json !== "object" || !json.ok) {
    const known = SERVER_ERRORS[json && json.error];
    const err = known ? new ApiError(known[0], { kind: known[1], fatal: !!known[2] }) : new ApiError("Apps Script 回報錯誤，請到 Apps Script 的「執行項目」查看紀錄", { kind: "server" });
    diag(action, err.kind, { host, code: json && SERVER_ERRORS[json.error] ? json.error : "other" });
    throw err;
  }
  return json;
}
