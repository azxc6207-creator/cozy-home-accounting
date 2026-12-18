// Google 登入（Google Identity Services）：取得短效的 ID Token，由 Apps Script 驗證身分，取代共用密碼。
// 用戶端 ID 是公開資訊（不是祕密），由使用者在設定頁輸入並存在手機上；Google Token 約 1 小時過期，登入後會換成 Apps Script 發的 24 小時工作階段憑證。
import { S, emit } from "./state.js";
import { DB } from "./database.js";

let gsiPromise = null, initializedFor = "", lastSilentTry = 0, waiter = null;

export function loadGsi() {
  if (window.google && window.google.accounts && window.google.accounts.id) return Promise.resolve(window.google.accounts.id);
  if (!gsiPromise) {
    gsiPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "https://accounts.google.com/gsi/client"; s.async = true; s.defer = true;
      s.onload = () => (window.google && window.google.accounts ? resolve(window.google.accounts.id) : reject(new Error("gsi")));
      s.onerror = () => { gsiPromise = null; reject(new Error("gsi_load")); };
      document.head.append(s);
    });
  }
  return gsiPromise;
}

/** 只用來顯示（email、到期時間）。真正的驗證在 Apps Script 端，前端不信任這份內容 */
export function parseJwt(t) {
  try {
    const b = t.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(decodeURIComponent(escape(atob(b + "=".repeat((4 - (b.length % 4)) % 4)))));
  } catch (e) { return null; }
}

export const sessionValid = (cfg, skewSec = 120) => !!(cfg && cfg.session && cfg.sessExp && cfg.sessExp - skewSec * 1000 > Date.now());
let lastSessTry = 0;
/** 用剛拿到的 Google Token 向 Apps Script 換一張 24 小時的工作階段憑證；舊版 Code.gs 或離線時靜默略過（仍照舊用 1 小時 Token） */
export async function exchangeSession(cfg) {
  if (!cfg || !cfg.url || !cfg.idToken || Date.now() - lastSessTry < 30000) return false;
  lastSessTry = Date.now();
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 15000);
  try {
    const res = await fetch(cfg.url, { method: "POST", redirect: "follow", signal: ctl.signal, headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ idToken: cfg.idToken, action: "session" }) });
    const j = JSON.parse(await res.text());
    if (!j || !j.ok || !j.session || !j.exp) return false;
    S.cfg = { ...S.cfg, session: j.session, sessExp: j.exp * 1000 };
    await DB.setMeta("cfg", S.cfg);
    return true;
  } catch (e) { return false; } finally { clearTimeout(timer); }
}

export const tokenValid = (cfg, skewSec = 120) => !!(cfg && cfg.idToken && cfg.exp && cfg.exp - skewSec * 1000 > Date.now());

async function onCredential(resp) {
  const p = resp && resp.credential ? parseJwt(resp.credential) : null;
  if (!p || !p.exp) return;
  S.cfg = { ...S.cfg, idToken: resp.credential, exp: p.exp * 1000, email: p.email || "" };
  S.error = "";
  await DB.setMeta("cfg", S.cfg);
  await exchangeSession(S.cfg);     // 換 24 小時工作階段（失敗就維持 1 小時 Token）
  emit();
  if (waiter) { waiter(true); waiter = null; }
  document.dispatchEvent(new CustomEvent("cozy-auth")); // app.js 收到後會立刻重新同步
}

async function ensureInit(clientId) {
  const gid = await loadGsi();
  if (initializedFor !== clientId) {
    gid.initialize({ client_id: clientId, callback: onCredential, auto_select: true, cancel_on_tap_outside: false, itp_support: true });
    initializedFor = clientId;
  }
  return gid;
}

/** 在設定頁畫出「使用 Google 登入」按鈕 */
export async function renderGoogleButton(container, clientId) {
  container.textContent = "";
  const gid = await ensureInit(clientId);
  gid.renderButton(container, { theme: "outline", size: "large", text: "signin_with", locale: "zh-TW", shape: "pill", width: Math.min(300, container.clientWidth || 280) });
}

/** Token 快過期時的靜默更新；失敗（需要使用者重新點登入）回傳 false。一分鐘內不重複嘗試 */
export async function silentRefresh() {
  const id = S.cfg.clientId; if (!id || Date.now() - lastSilentTry < 60000) return false;
  lastSilentTry = Date.now();
  try {
    const gid = await ensureInit(id);
    return await new Promise((resolve) => {
      const t = setTimeout(() => { waiter = null; resolve(false); }, 8000);
      waiter = (ok) => { clearTimeout(t); resolve(ok); };
      gid.prompt((n) => { if (n.isNotDisplayed() || n.isSkippedMoment()) { clearTimeout(t); waiter = null; resolve(false); } });
    });
  } catch (e) { return false; }
}

/** 取得這次請求要附上的身分：有效 Token → 用 Token；否則嘗試靜默更新；再不行才退回密碼（過渡期）。都沒有就回傳 null */
export async function getAuth(cfg) {
  if (sessionValid(cfg)) return { session: cfg.session };
  if (tokenValid(cfg)) {
    if (!cfg.session && await exchangeSession(cfg) && sessionValid(S.cfg)) return { session: S.cfg.session }; // 舊登入第一次升級
    return { idToken: cfg.idToken };
  }
  if (cfg.idToken && cfg.clientId && !cfg.key && await silentRefresh() && tokenValid(S.cfg)) return { idToken: S.cfg.idToken };
  if (cfg.key) return { key: cfg.key };
  return null;
}

export async function signOut() {
  try { const gid = await loadGsi(); gid.disableAutoSelect(); } catch (e) { /* 離線也要能登出 */ }
  const { idToken, exp, email, session, sessExp, ...rest } = S.cfg; S.cfg = rest; S.error = "";
  await DB.setMeta("cfg", S.cfg); emit();
}
