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
import { initSyncWatch, renderSyncBanner } from "./modules/syncwatch.js";
import { runFixed } from "./modules/fixed.js";
import { parseVoiceText } from "./modules/voice.js";
import { initSettle, renderSettle } from "./modules/settle.js";
import { initMemo, renderMemo } from "./modules/memo.js";
import { initSettings, renderSettings, autoConnectAfterLogin } from "./modules/settings.js";
import { applyTheme, getTheme } from "./theme.js";
import { initAccordion } from "./accordion.js";

let page = "home";
const ORDER = ["home", "stats", "settle", "memo", "settings"];
const SLIDE_MS = 380, SLIDE_EASE = "cubic-bezier(.4,.1,.2,1)";
let endSlide = null, shown = false;
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// 底部導覽的選取框：滑到被點的按鈕下
function movePill(animate) {
  const nav = document.querySelector(".bottom-nav"), on = nav.querySelector(".nav-btn.on");
  let pill = nav.querySelector(".nav-pill");
  if (!pill) { pill = document.createElement("span"); pill.className = "nav-pill"; pill.setAttribute("aria-hidden", "true"); nav.prepend(pill); }
  pill.classList.toggle("no-anim", !animate);
  pill.style.width = `${on.offsetWidth}px`;
  pill.style.transform = `translateX(${on.offsetLeft}px)`;
}

// 換頁：舊頁滑出、新頁滑入（往右邊的分頁就向左滑）
function slide(from, to) {
  const dir = ORDER.indexOf(to) > ORDER.indexOf(from) ? 1 : -1;
  const oldEl = $(`page-${from}`), newEl = $(`page-${to}`), y = window.scrollY;
  document.documentElement.classList.add("sliding");
  newEl.hidden = false;
  Object.assign(oldEl.style, { position: "fixed", top: `${-y}px`, left: "0", right: "0", zIndex: "5" });
  window.scrollTo(0, 0);
  const opt = { duration: SLIDE_MS, easing: SLIDE_EASE };
  const a1 = oldEl.animate([{ transform: "translateX(0)", opacity: 1 }, { transform: `translateX(${-dir * 100}%)`, opacity: 0.2 }], opt);
  const a2 = newEl.animate([{ transform: `translateX(${dir * 100}%)`, opacity: 0.2 }, { transform: "translateX(0)", opacity: 1 }], opt);
  const done = () => { a1.cancel(); a2.cancel(); oldEl.hidden = true; oldEl.removeAttribute("style"); document.documentElement.classList.remove("sliding"); endSlide = null; };
  endSlide = done;
  a2.onfinish = () => { if (endSlide === done) done(); };
}

function showPage(name) {
  if (endSlide) endSlide();                    // 上一個滑動還沒結束就直接收尾
  const prev = page; page = name;
  document.querySelectorAll(".nav-btn").forEach((b) => {
    const on = b.dataset.page === name; b.classList.toggle("on", on);
    if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
  });
  const animate = shown && prev !== name && !reducedMotion();
  if (animate) slide(prev, name);
  else { ORDER.forEach((p) => { $(`page-${p}`).hidden = name !== p; }); window.scrollTo(0, 0); }
  $("fab").hidden = name !== "home";
  movePill(animate || (shown && !reducedMotion()));
  shown = true;
  rerender();
}

function rerender() {
  renderSyncBanner();
  if (page === "home") { renderHome(); if ($("filterBox").open) renderFilterChips(); }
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
  initFilters({ openEntry });
  initEntrySheet({ saved: () => {}, settingsPage: () => showPage("settings") });
  initStats({ openEntry }); initSettle(); initMemo();
  document.addEventListener("cozy-auth", async () => { const fresh = await autoConnectAfterLogin(); toast(fresh ? "已登入 Google 並連線" : "已登入 Google"); syncAll(); });
  initSettings();
  onChange(rerender);
  initAccordion();
  document.querySelectorAll(".nav-btn").forEach((b) => (b.onclick = () => showPage(b.dataset.page)));
  window.addEventListener("resize", () => movePill(false));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => movePill(false));

  showPage(connected() ? "home" : "settings");
  try { // 切換主題後重新載入：回到原本的頁面與捲動位置
    const r = JSON.parse(sessionStorage.getItem("cozy-reopen") || "null"); sessionStorage.removeItem("cozy-reopen");
    if (r && ORDER.includes(r.page) && connected()) { shown = false; showPage(r.page); requestAnimationFrame(() => window.scrollTo(0, r.y || 0)); }
  } catch { /* 沒有就維持預設頁 */ }
  { const h = document.documentElement; if (h.classList.contains("cover")) requestAnimationFrame(() => requestAnimationFrame(() => { h.classList.remove("nofade"); h.classList.remove("cover"); })); }
  $("voiceForm").onsubmit = (e) => { e.preventDefault(); const v = $("voiceIn").value; $("voiceIn").value = ""; startVoice(v); };
  // Siri 捷徑：開啟「…/web/?voice=今天鼠寶午餐100元」會直接解析並開啟確認表單
  const vq = new URLSearchParams(location.search).get("voice");
  if (vq) { history.replaceState(null, "", location.pathname); startVoice(vq); }
  if (connected()) syncAll();

  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && connected()) syncAll(); });
  window.addEventListener("online", () => { if (connected()) syncAll(); });

  initSyncWatch({ syncAll, showPage });
  initPwa({ onUpdateReady: (apply) => toast("有新版本可以使用", { action: apply, actionLabel: "更新", ms: 60000 }) });
}

init().catch((e) => { console.error(e); document.body.prepend(Object.assign(document.createElement("p"), { textContent: `啟動失敗：${e.message}`, style: "padding:16px;color:#B8390A" })); });
