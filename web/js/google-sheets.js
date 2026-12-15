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
    throw new ApiError(e.name === "AbortError" ? "連線逾時" : "網路連線失敗");
  } finally { clearTimeout(timer); }
  let json;
  try { json = await res.json(); } catch (e) { throw new ApiError("伺服器回應格式不正確（網址是否以 /exec 結尾？）", { fatal: true }); }
  if (!json.ok) throw new ApiError(json.error || "伺服器錯誤", { fatal: json.error === "unauthorized" });
  return json;
}
