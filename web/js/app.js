// 進入點：載入本機資料 → 立即顯示 → 背景同步
import { S, connected, onChange } from "./state.js";
import { $ } from "./utils.js";
import { DB } from "./database.js";
import { DEFAULT_SETTINGS } from "./config.js";
import { flush, refresh } from "./sync.js";
import { initPwa } from "./pwa.js";
import { toast } from "./modules/toast.js";
import { initFilters, renderFilterChips } from "./modules/filters.js";
import { initHome, renderHome, renderStatus } from "./modules/home.js";
import { initEntrySheet, openEntry } from "./modules/entry-sheet.js";
import { initStats, renderStats } from "./modules/stats.js";
import { runFixed } from "./modules/fixed.js";
import { parseVoiceText } from "./modules/voice.js";
import { initSettle, renderSettle } from "./modules/settle.js";
import { initMemo, renderMemo } from "./modules/memo.js";
import { initSettings, renderSettings } from "./modules/settings.js";
import { applyTheme, getTheme } from "./theme.js";

let page = "home";
function showPage(name) {
  page = name;
  ["home", "stats", "settle", "memo", "settings"].forEach((p) => { $(`page-${p}`).hidden = name !== p; });
  document.querySelectorAll(".nav-btn").forEach((b) => {
    const on = b.dataset.page === name; b.classList.toggle("on", on);
    if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
  });
  window.scrollTo(0, 0);
  rerender();
}

function rerender() {
  if (page === "home") { renderHome(); if (!$("filterPanel").hidden) renderFilterChips(); }
  else if (page === "stats") renderStats();
  else if (page === "settle") renderSettle();
  else if (page === "memo") renderMemo();
  else renderSettings();
  renderStatus();
}

// 同步一輪：先送出待同步項目 → 讀取雲端 → 讀取成功且沒有待同步項目時，才檢查固定收支（避免用過期的本機資料重複記帳）
async function syncAll() {
  await flush(); await refresh();
  if (connected() && !S.cfg.demo && !S.error && !S.queue.length) {
    const n = await runFixed();
    if (n) toast(`🔄 已自動記入 ${n} 筆固定收支`);
  }
}

function startVoice(text) {
  const t = String(text || "").trim(); if (!t) return;
  if (!connected()) { showPage("settings"); toast("請先連線，再使用快速記帳"); return; }
  const p = parseVoiceText(t, S.settings.members, S.settings.expense_categories, S.settings.income_categories);
  if (p.date.slice(0, 7) !== S.month) { S.month = p.date.slice(0, 7); S.selDate = ""; }
  showPage("home"); openEntry(null, p);
}

async function init() {
  const { persistent } = await DB.init();
  S.persistent = persistent;
  const [cfg, rows, rawSettings, queue] = await Promise.all([DB.getMeta("cfg", null), DB.getAllRows(), DB.getMeta("settings", {}), DB.getQueue()]);
  if (cfg) S.cfg = cfg;
  S.rows = rows; S.rawSettings = rawSettings || {}; S.settings = { ...DEFAULT_SETTINGS, ...S.rawSettings };
  S.queue = queue.sort((a, b) => a.qid - b.qid);

  applyTheme(getTheme());
  document.addEventListener("cozy-theme", () => rerender());
  initHome({ openEntry, rerender });
  initFilters();
  initEntrySheet({ saved: () => {}, settingsPage: () => showPage("settings") });
  initStats(); initSettle(); initMemo();
  document.addEventListener("cozy-auth", () => { toast("已登入 Google"); syncAll(); });
  initSettings();
  onChange(rerender);
  document.querySelectorAll(".nav-btn").forEach((b) => (b.onclick = () => showPage(b.dataset.page)));

  showPage(connected() ? "home" : "settings");
  $("voiceForm").onsubmit = (e) => { e.preventDefault(); const v = $("voiceIn").value; $("voiceIn").value = ""; startVoice(v); };
  // Siri 捷徑：開啟「…/web/?voice=今天鼠寶午餐100元」會直接解析並開啟確認表單
  const vq = new URLSearchParams(location.search).get("voice");
  if (vq) { history.replaceState(null, "", location.pathname); startVoice(vq); }
  if (connected()) syncAll();

  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && connected()) syncAll(); });
  window.addEventListener("online", () => { if (connected()) syncAll(); });

  initPwa({ onUpdateReady: (apply) => toast("有新版本可以使用", { action: apply, actionLabel: "更新", ms: 60000 }) });
}

init().catch((e) => { console.error(e); document.body.prepend(Object.assign(document.createElement("p"), { textContent: `啟動失敗：${e.message}`, style: "padding:16px;color:#B8390A" })); });
