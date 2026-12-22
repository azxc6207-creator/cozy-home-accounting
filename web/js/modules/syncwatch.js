// 兩人資料同步的「保險」：定時自動讀取雲端、對方改了東西會提示、同步不成功時在畫面上方顯示提醒列。
import { S, connected } from "../state.js";
import { $ } from "../utils.js";
import { toast } from "./toast.js";

const AUTO_MS = 60000;      // App 開著且在前景時，每 60 秒讀一次雲端
const RESUME_GRACE_MS = 10000; // 開啟／回到前景後，自動同步進行中的前 10 秒先不提醒（等它跑完，失敗才提醒）
const PENDING_MS = 30000;   // 修改送不出去超過 30 秒就提醒

const LABELS = {
  members: "成員", expense_categories: "支出類別", income_categories: "收入類別", category_budgets: "預算", personal_budgets: "個人預算",
  savings_goals: "儲蓄目標", fixed_transactions: "自動記帳", memos: "備忘錄", shopping_list: "購物清單", projects: "專案", settlement_history: "結帳歷史",
};

/** 比對「讀取前／讀取後」的設定與明細，回傳對方更新了什麼（給提示用）。第一次裝這支手機（本機還是空的）不提示 */
export function describeRemoteChange(prevSettings, nextSettings, prevRows, nextRows) {
  if (!Object.keys(prevSettings || {}).length && !(prevRows || []).length) return "";
  const parts = [];
  for (const k of Object.keys(LABELS)) if (JSON.stringify(prevSettings[k] ?? null) !== JSON.stringify(nextSettings[k] ?? null)) parts.push(LABELS[k]);
  const had = new Set(prevRows.map((r) => r.ID));
  const added = nextRows.filter((r) => !had.has(r.ID)).length;
  const gone = prevRows.filter((r) => !new Set(nextRows.map((x) => x.ID)).has(r.ID)).length;
  if (added) parts.push(`新增 ${added} 筆記帳`);
  if (gone) parts.push(`刪除 ${gone} 筆記帳`);
  return parts.join("、");
}

const SHOW_MS = 6000;           // 提醒列出現後約 6 秒自動收起
const SNOOZE_MS = 10 * 60000;   // 按「稍後」後，10 分鐘內不再為同一類問題顯示
let qSince = 0, lastRun = 0, handlers = null;
let shown = null;               // { key, since }：目前這一類提醒從什麼時候開始顯示
let snooze = null;              // { key, until }
let autoClosed = "";            // 已自動收起的提醒類型（同類型不再跳出，直到類型改變或同步成功）
let seenOk = 0, hideTimer = 0, resumeAt = 0;

function bannerState() {
  if (!connected() || S.cfg.demo) return null;
  const now = Date.now();
  if (now - resumeAt < RESUME_GRACE_MS && !(S.errAt > resumeAt)) return null;   // 剛開啟／回到前景：自動同步中，先不要用舊的錯誤或舊的時間嚇人
  if (S.error && /登入/.test(S.error)) return { key: "expired", text: "⚠️ Google 登入已過期，目前不會和另一位同步　點此重新登入", go: "settings" };
  if (S.error) return { key: "error", text: `⚠️ 同步失敗，你和另一位的資料可能不一致${S.queue.length ? `（${S.queue.length} 筆修改未送出）` : ""}　點此重試` };
  if (S.queue.length && !navigator.onLine) return { key: "offline", text: `📴 目前離線，${S.queue.length} 筆修改先存在手機，連線後自動同步` };
  if (S.queue.length && qSince && now - qSince > PENDING_MS) return { key: "pending", text: `⏳ 有 ${S.queue.length} 筆修改還沒送出　點此重試` };
  return null;
}

export function renderSyncBanner() {
  const now = Date.now();
  if (S.queue.length) { if (!qSince) qSince = now; } else qSince = 0;
  if (S.lastOk !== seenOk) { seenOk = S.lastOk; snooze = null; autoClosed = ""; shown = null; }   // 同步成功：清掉「稍後」與「已收起」
  let st = bannerState();
  if (st) {
    if (!shown || shown.key !== st.key) { shown = { key: st.key, since: now }; autoClosed = ""; }   // 問題類型改變：可以再次顯示
    if (snooze && snooze.key === st.key && now < snooze.until) st = null;
    else if (snooze && now >= snooze.until) { snooze = null; shown.since = now; autoClosed = ""; }   // 稍後到期：重新顯示一次（再 6 秒）
    if (st && autoClosed === st.key) st = null;
    if (st && now - shown.since >= SHOW_MS) { autoClosed = st.key; st = null; }
  } else shown = null;
  const b = $("syncBanner");
  b.hidden = !st; $("syncBannerMain").dataset.go = st?.go || "";
  if (st) $("syncBannerMain").textContent = st.text;
  document.documentElement.classList.toggle("has-banner", !!st);
  clearTimeout(hideTimer);
  if (st) hideTimer = setTimeout(renderSyncBanner, Math.max(200, SHOW_MS - (now - shown.since) + 50));
}

export function initSyncWatch({ syncAll, showPage }) {
  handlers = { syncAll, showPage };
  S.bootAt = Date.now();
  $("syncBannerLater").onclick = () => {
    if (shown) snooze = { key: shown.key, until: Date.now() + SNOOZE_MS };
    renderSyncBanner();
  };
  $("syncBannerMain").onclick = async () => {
    if ($("syncBannerMain").dataset.go === "settings") { showPage("settings"); return; }
    $("syncBannerMain").textContent = "同步中…";
    await syncAll(true);
    toast(S.error ? `⚠️ ${S.error}` : "✅ 已同步", { ms: 2500 });
    renderSyncBanner();
  };
  const run = () => { if (connected() && !S.cfg.demo && document.visibilityState === "visible") { lastRun = Date.now(); return syncAll(); } };
  setInterval(() => { if (Date.now() - lastRun >= AUTO_MS - 1000) run(); renderSyncBanner(); }, 15000);
  // 開啟、切回前景、解除凍結時：先自動同步；失敗才會出現提醒列（舊的待送時間、舊錯誤都重新起算）
  const resume = () => { resumeAt = Date.now(); S.bootAt = resumeAt; qSince = S.queue.length ? resumeAt : 0; renderSyncBanner(); };
  resume();
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") resume(); });
  const kick = () => { resume(); if (Date.now() - lastRun > 8000) run(); };
  window.addEventListener("focus", kick);
  window.addEventListener("pageshow", kick);
  window.addEventListener("online", resume);
  document.addEventListener("cozy-remote-change", (e) => { if (e.detail) toast(`☁️ 另一位有更新：${e.detail}`, { ms: 5000 }); });
}
