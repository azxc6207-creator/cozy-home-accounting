// 首頁：月份切換、總計、明細卡片列表
import { S, connected } from "../state.js";
import { toast } from "./toast.js";
import { $, el, fmt, pad } from "../utils.js";
import { renderBudgets } from "./budgets.js";
import { renderCalendar, shiftMonth } from "./calendar.js";
import { filterCount, renderQuery } from "./filters.js";

export function visibleRows() {
  const { member, cat, kw } = S.filter;
  const k = kw.trim().toLowerCase();
  return S.rows
    .filter((r) => r.ID !== "SYS_SETTINGS" && String(r["日期"]).startsWith(S.month)
      && (!member || r["記帳人"] === member) && (!cat || r["類別"] === cat)
      && (!k || `${r["項目"]} ${r["備註"]} ${r["類別"]}`.toLowerCase().includes(k)))
    .sort((a, b) => b["日期"].localeCompare(a["日期"]) || String(b.ID).localeCompare(String(a.ID)));
}

export { shiftMonth };

let lastErr = "";
export function renderStatus() {
  const n = S.queue.length;
  // 同步狀態只顯示在「設定」；發生新的錯誤時跳出提示，不然在其他分頁看不到
  if (S.error && S.error !== lastErr && connected()) toast(`⚠️ ${S.error}`, { ms: 5000 });
  lastErr = S.error || "";
  const box = $("syncStatus");
  box.classList.toggle("err", !!S.error);
  if (!connected()) box.textContent = "尚未連線，請到「設定」";
  else if (S.error) box.textContent = `⚠️ ${S.error}${n ? `（${n} 筆待同步，會自動重試）` : ""}`;
  else if (n) box.textContent = `☁️ 同步中…（${n}）`;
  else box.textContent = S.cfg.demo ? "示範模式（只存在這支手機）" : "✅ 已同步";
  if (!S.persistent) box.textContent += "　※ 此瀏覽器無法保存資料，關閉後會消失";
}

export function renderHome() {
  const rows = visibleRows();
  const pending = new Set(S.queue.filter((q) => q.row).map((q) => q.row.ID));
  let inc = 0, exp = 0;
  rows.forEach((r) => { if (r["類型"] === "收入") inc += r["金額"]; else exp += r["金額"]; });
  $("sumInc").textContent = fmt(inc);
  $("sumExp").textContent = fmt(exp);
  const bal = inc - exp;
  $("sumBal").textContent = (bal > 0 ? "+" : "") + fmt(bal);

  renderCalendar(rows, () => renderHome());
  renderDay(rows, pending);
  renderBudgets();
  renderQuery();
  const nf = filterCount();
  $("filterBadge").textContent = nf ? `（${nf}）` : "";
  renderStatus();
}

// 只顯示「點選的那一天」的明細；沒點日期就只有提示
function renderDay(rows, pending) {
  const head = $("dayHead"), list = $("list"), empty = $("empty");
  head.textContent = ""; list.textContent = "";
  if (!S.selDate) { empty.hidden = false; empty.textContent = "點上方日期，查看當天的記帳 🐾"; return; }
  const items = rows.filter((r) => r["日期"] === S.selDate).sort((a, b) => String(b.ID).localeCompare(String(a.ID)));
  const d = S.selDate, wd = "日一二三四五六"[new Date(`${d}T00:00:00`).getDay()];
  const sub = items.reduce((s, r) => s + (r["類型"] === "收入" ? r["金額"] : -r["金額"]), 0);
  head.append(el("span", { text: `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}（週${wd}）` }), el("span", { text: items.length ? (sub > 0 ? "+" : "") + fmt(sub) : "" }));
  items.forEach((r) => {
    const meta = [r["記帳人"], r["類別"], r["備註"]].filter(Boolean).join(" · ");
    list.append(el("button", { class: "row" + (pending.has(r.ID) ? " pending" : ""), type: "button", "data-id": r.ID },
      el("div", {}, el("div", { class: "item", text: r["項目"] || "（未填寫）" }), el("div", { class: "meta", text: meta })),
      el("div", { class: `amt ${r["類型"] === "收入" ? "inc" : "exp"}`, text: (r["類型"] === "收入" ? "+" : "") + fmt(r["金額"]) })));
  });
  empty.hidden = items.length > 0; empty.textContent = "這天沒有紀錄，點右下角「＋」新增 🐾";
}

export function initHome({ openEntry, rerender }) {
  // 事件委派：點任何一筆就開啟編輯
  $("list").addEventListener("click", (e) => {
    const btn = e.target.closest(".row"); if (!btn) return;
    const row = S.rows.find((r) => r.ID === btn.dataset.id);
    if (row) openEntry(row);
  });
}
