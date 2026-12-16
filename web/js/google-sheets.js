// 與 Google Apps Script（讀寫你自己的 Google 試算表）溝通
import { API_TIMEOUT_MS } from "./config.js";

export class ApiError extends Error {
  constructor(message, { fatal = false } = {}) { super(message); this.fatal = fatal; }
}

/** 所有請求都用 POST + text/plain：這樣瀏覽器不會送出 CORS 預檢（Apps Script 不支援預檢請求） */
export async function callApi(cfg, action, payload = {}) {
  if (!cfg || !cfg.url || !cfg.key) throw new ApiError("尚未設定連線", { fatal: true });
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), API_TIMEOUT_MS);
  let res;
  try {
    res = await fetch(cfg.url, {
      method: "POST", redirect: "follow", signal: ctl.signal,
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ key: cfg.key, action, ...payload }),
    });
  } catch (e) {
    throw new ApiError(e.name === "AbortError"
      ? "連線逾時（Apps Script 回應太慢，稍後再試）"
      : "連不到 Apps Script：請確認網址是「部署」後的 /exec 網址，且部署設定的「誰可以存取」是「所有人」");
  } finally { clearTimeout(timer); }
  let json;
  try { json = await res.json(); } catch (e) { throw new ApiError("Apps Script 回傳的不是資料：多半是網址不是 /exec 結尾，或「誰可以存取」不是「所有人」"); }
  if (!json.ok) throw new ApiError(json.error === "unauthorized" ? "密碼不正確" : `Apps Script 回報錯誤：${json.error || "未知"}`, { fatal: json.error === "unauthorized" });
  return json;
}
