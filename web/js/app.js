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
import { initSettle, renderSettle } from "./modules/settle.js";
import { initMemo, renderMemo } from "./modules/memo.js";
import { initSettings, renderSettings } from "./modules/settings.js";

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

async function init() {
  const { persistent } = await DB.init();
  S.persistent = persistent;
  const [cfg, rows, rawSettings, queue] = await Promise.all([DB.getMeta("cfg", null), DB.getAllRows(), DB.getMeta("settings", {}), DB.getQueue()]);
  if (cfg) S.cfg = cfg;
  S.rows = rows; S.rawSettings = rawSettings || {}; S.settings = { ...DEFAULT_SETTINGS, ...S.rawSettings };
  S.queue = queue.sort((a, b) => a.qid - b.qid);

  initHome({ openEntry, rerender });
  initFilters();
  initEntrySheet({ saved: () => {}, settingsPage: () => showPage("settings") });
  initStats(); initSettle(); initMemo();
  initSettings();
  onChange(rerender);
  document.querySelectorAll(".nav-btn").forEach((b) => (b.onclick = () => showPage(b.dataset.page)));

  showPage(connected() ? "home" : "settings");
  if (connected()) { await flush(); refresh(); }

  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { flush(); refresh(); } });
  window.addEventListener("online", () => { flush(); refresh(); });

  initPwa({ onUpdateReady: (apply) => toast("有新版本可以使用", { action: apply, actionLabel: "更新", ms: 60000 }) });
}

init().catch((e) => { console.error(e); document.body.prepend(Object.assign(document.createElement("p"), { textContent: `啟動失敗：${e.message}`, style: "padding:16px;color:#B8390A" })); });
