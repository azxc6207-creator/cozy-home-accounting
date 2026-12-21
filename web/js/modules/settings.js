// 設定頁：雲端連線、設定代碼、成員與分類（唯讀）、版本與更新
import { validateUrl } from "../google-sheets.js";
import { S, connected, emit } from "../state.js";
import { $, chipGroup, todayStr, pad } from "../utils.js";
import { DB } from "../database.js";
import { flush, refresh } from "../sync.js";
import { APP_VERSION, COLS } from "../config.js";
import { checkForUpdate, getApply } from "../pwa.js";
import { toast } from "./toast.js";
import { exportJson, exportCsv, importText } from "../backup.js";
import { renderManage } from "./manage.js";
import { renderGoogleButton, signOut, tokenValid, exchangeSession } from "../authentication.js";
import { THEMES, getTheme, applyTheme } from "../theme.js";

const isStandalone = () => window.navigator.standalone === true || window.matchMedia("(display-mode: standalone)").matches;

let gBtnFor = "", connAuto = false;
function renderGoogle() {
  const c = S.cfg, st = $("gStatus");
  if (c.idToken) {
    const mins = Math.round(((c.exp || 0) - Date.now()) / 60000);
    const hrs = Math.round(((c.sessExp || 0) - Date.now()) / 360000) / 10;
    st.textContent = `✅ 已用 Google 登入：${c.email || "（未知帳號）"}\n${c.sessExp && c.sessExp > Date.now() ? `登入有效約 ${hrs} 小時` : tokenValid(c, 0) ? `登入憑證約 ${mins} 分鐘後更新` : "登入憑證已過期，下次同步時會嘗試自動更新，失敗請重新按登入"}`;
  } else st.textContent = c.clientId ? "尚未登入。按下面的按鈕用 Google 登入。" : "填入用戶端 ID 後會出現登入按鈕。";
  $("gOut").hidden = !c.idToken;
  if (c.clientId && gBtnFor !== c.clientId) {
    gBtnFor = c.clientId;
    renderGoogleButton($("gBtn"), c.clientId).catch(() => { gBtnFor = ""; $("gBtn").textContent = ""; st.textContent += "\n⚠️ 無法載入 Google 登入（需要網路連線，且用戶端 ID 要正確）"; });
  } else if (!c.clientId) { gBtnFor = ""; $("gBtn").textContent = ""; }
}

/** Google 登入成功後呼叫：若網址欄已填但還沒按過「連線」，就直接存下來並換 24 小時憑證，不用再按一次「連線」。回傳是否剛完成連線 */
export async function autoConnectAfterLogin() {
  if (S.cfg.url) return false;
  const url = ($("cfgUrl").value || "").trim();
  if (!url) return false;
  const v = validateUrl(url);
  if (!v.ok) { toast(v.message, { ms: 6000 }); return false; }
  if (S.cfg.demo) await resetLocalData([]);
  S.cfg = { ...S.cfg, url, demo: false, key: $("cfgKey").value || S.cfg.key || "" }; S.error = "";
  await DB.setMeta("cfg", S.cfg);
  await exchangeSession(S.cfg);
  emit();
  return true;
}

export function renderSettings() {
  if (!connAuto) { connAuto = true; if (!connected()) $("connFold").open = true; }   // 還沒連線時，連線框一開始就是展開的
  const st = $("connState");
  st.textContent = S.cfg.demo ? "目前是示範模式：資料只存在這支手機，不會上傳。"
    : connected() ? (S.error ? `已設定連線，但：${S.error}` : "已連線到你的 Google 試算表。")
    : "尚未連線。請填入 Apps Script 網址與密碼（設定方法見 web/README.md）。";
  if (document.activeElement !== $("cfgUrl")) $("cfgUrl").value = S.cfg.url || "";
  if (document.activeElement !== $("cfgKey")) $("cfgKey").value = S.cfg.key || "";
  if (document.activeElement !== $("cfgClient")) $("cfgClient").value = S.cfg.clientId || "";
  renderGoogle();
  renderManage();
  DB.getMeta("lastSync", 0).then((t) => {
    const last = t ? new Date(t) : null;
    $("aboutInfo").textContent =
      `版本 ${APP_VERSION}　｜　${isStandalone() ? "主畫面 App 模式" : "Safari 網頁模式"}\n` +
      `本機資料 ${S.rows.length} 筆　｜　待同步 ${S.queue.length} 筆\n` +
      `最後同步：${last ? `${last.getMonth() + 1}/${last.getDate()} ${pad(last.getHours())}:${pad(last.getMinutes())}` : "尚未"}\n` +
      `本機儲存：${S.persistent ? "IndexedDB（正常）" : "暫存記憶體（關閉後會消失）"}`;
  });
}

function demoRows() {
  const m = S.settings.members, ym = todayStr().slice(0, 7);
  const mk = (i, type, cat, item, amt, who, day) => ({
    ...Object.fromEntries(COLS.map((c) => [c, ""])),
    ID: `${type === "支出" ? "EXP" : "INC"}-demo${i}`, "日期": `${ym}-${pad(day)}`, "類型": type, "類別": cat, "項目": item, "金額": amt, "記帳人": who, "結帳狀態": "未結帳",
  });
  return [mk(1, "收入", S.settings.income_categories[0], "薪水", 42000, m[0], 1), mk(2, "支出", S.settings.expense_categories[0], "晚餐", 320, m[1] || m[0], 2), mk(3, "支出", S.settings.expense_categories[2], "捷運", 35, m[0], 2)];
}

async function resetLocalData(rows) {
  S.seq++; S.rows = rows; S.queue = [];
  await DB.replaceRows(rows); await DB.clearQueue();
}

// 主題選擇卡：點一下套用並記住（localStorage），淡出後重新載入一次，不送 API
function initThemes() {
  const grid = $("themeGrid");
  THEMES.forEach((t) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "theme-card"; b.dataset.theme = t.id; b.setAttribute("role", "radio");
    b.innerHTML = `<span class="sw">${t.sw.map((c) => `<i style="background:${c}"></i>`).join("")}</span><span class="tn"></span><span class="ts"></span><span class="ck" hidden>✅</span>`;
    b.querySelector(".tn").textContent = t.name; b.querySelector(".ts").textContent = t.sub;
    b.onclick = () => {
      const same = t.id === getTheme();
      applyTheme(t.id, { save: true });
      if (same) return;                       // 點目前的主題：只記住，不重新載入
      // iOS（Safari 與主畫面）不會在頁面執行中重新判斷上方狀態列顏色，所以重新載入一次；回來後仍停在設定頁同一位置
      try { sessionStorage.setItem("cozy-reopen", JSON.stringify({ page: "settings", y: window.scrollY })); } catch { /* 無法記住位置就回到預設頁 */ }
      document.documentElement.classList.add("cover");   // 淡出（.25s）後重新載入，回來時再淡入
      setTimeout(() => location.reload(), 280);
    };
    grid.append(b);
  });
  const mark = () => grid.querySelectorAll(".theme-card").forEach((b) => {
    const on = b.dataset.theme === getTheme(); b.classList.toggle("on", on); b.setAttribute("aria-checked", on); b.querySelector(".ck").hidden = !on;
  });
  document.addEventListener("cozy-theme", mark); mark();
}

export function initSettings() {
  initThemes();
  $("bkJson").onclick = async () => { const r = await exportJson(); if (r !== "cancel") toast("已匯出 JSON"); };
  $("bkCsv").onclick = async () => { const r = await exportCsv(); if (r !== "cancel") toast("已匯出 CSV"); };
  $("bkFile").onchange = async (e) => {
    const f = e.target.files[0]; e.target.value = ""; if (!f) return;
    try {
      const r = await importText(await f.text(), f.name);
      const m = `匯入完成：新增 ${r.added} 筆，已存在略過 ${r.skipped} 筆${r.invalid ? `，格式不符略過 ${r.invalid} 筆` : ""}`;
      $("bkMsg").textContent = m; toast(m, { ms: 5000 });
    } catch (err) { $("bkMsg").textContent = `匯入失敗：${err.message}`; toast("匯入失敗，檔案格式不對"); }
  };
  $("setup").onsubmit = async (e) => {
    e.preventDefault();
    const url = $("cfgUrl").value.trim(), key = $("cfgKey").value;
    if (!url || (!key && !S.cfg.idToken)) { toast("請填入網址，並填密碼或先用 Google 登入"); return; }
    const v = validateUrl(url);
    if (!v.ok) { S.error = v.message; emit(); toast(v.message, { ms: 6000 }); return; }
    const wasDemo = S.cfg.demo;
    if (wasDemo) await resetLocalData([]);
    S.cfg = { ...S.cfg, url, key, demo: false }; S.error = "";
    await DB.setMeta("cfg", S.cfg);
    emit(); toast("連線中…", { ms: 1500 });
    await refresh(); await flush();
    toast(S.error ? `連線失敗：${S.error}` : `已連線，載入 ${S.rows.length} 筆資料`);
  };
  $("syncNow").onclick = async () => { if (!connected()) { toast("尚未連線"); return; } await flush(); await refresh(); toast(S.error || "已同步"); };
  $("cfgDemo").onclick = async () => {
    if (!S.cfg.demo && S.rows.length && !confirm("示範模式會清除這支手機上暫存的記帳資料（雲端試算表不受影響）。要繼續嗎？")) return;
    S.cfg = { url: "", key: "", demo: true }; S.error = "";
    await DB.setMeta("cfg", S.cfg); await resetLocalData(demoRows()); emit(); toast("已切換到示範模式");
  };
  $("cfgDisconnect").onclick = async () => {
    if (!confirm("中斷連線後，這支手機不會再同步。本機已有的資料會保留。要繼續嗎？")) return;
    const wasDemo = S.cfg.demo;
    const keepClient = S.cfg.clientId; try { await signOut(); } catch (e) { /* 忽略 */ }
    S.cfg = { url: "", key: "", demo: false }; S.error = ""; if (keepClient) S.cfg.clientId = keepClient;
    await DB.setMeta("cfg", S.cfg); if (wasDemo) await resetLocalData([]); emit(); toast("已中斷連線");
  };
  $("cfgClient").onchange = async () => {
    const v = $("cfgClient").value.trim();
    if (v && !/^[\w-]+\.apps\.googleusercontent\.com$/.test(v)) { toast("用戶端 ID 格式不對，應以 .apps.googleusercontent.com 結尾"); return; }
    S.cfg = { ...S.cfg, clientId: v }; await DB.setMeta("cfg", S.cfg); emit(); toast(v ? "已儲存用戶端 ID" : "已清除");
  };
  $("gOut").onclick = async () => { await signOut(); toast("已登出 Google"); };
  $("codeMake").onclick = async () => {
    if (!S.cfg.url || !(S.cfg.key || S.cfg.clientId)) { toast("還沒有連線設定可以產生"); return; }
    const code = btoa(unescape(encodeURIComponent(JSON.stringify({ u: S.cfg.url, k: S.cfg.key || "", c: S.cfg.clientId || "" }))));
    const out = $("codeOut"); out.value = code; out.hidden = false; out.focus(); out.select();
    try { await navigator.clipboard.writeText(code); toast("已複製設定代碼"); } catch (e) { toast("請長按代碼全選後拷貝"); }
  };
  $("codeApply").onclick = async () => {
    try {
      const o = JSON.parse(decodeURIComponent(escape(atob($("codeIn").value.trim()))));
      if (!o.u || !(o.k || o.c)) throw new Error("bad");
      $("cfgUrl").value = o.u; $("cfgKey").value = o.k || ""; $("codeIn").value = "";
      if (o.c) { S.cfg = { ...S.cfg, clientId: o.c }; await DB.setMeta("cfg", S.cfg); }
      if (!o.k && !S.cfg.idToken) { emit(); toast("已套用網址與用戶端 ID，請在下方按「使用 Google 登入」"); return; }
      $("setup").requestSubmit();
    } catch (e) { toast("設定代碼不正確"); }
  };
  $("checkUpdate").onclick = async () => {
    const r = await checkForUpdate();
    if (r === "ready" && getApply()) { toast("有新版本可以使用", { action: getApply(), actionLabel: "更新", ms: 60000 }); return; }
    toast(r === "ready" ? "有新版本，請按提示更新" : r === "latest" ? "已經是最新版本" : r === "unsupported" ? "這個瀏覽器不支援離線更新" : "檢查失敗，請稍後再試");
  };
}
