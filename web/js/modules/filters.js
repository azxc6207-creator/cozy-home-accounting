import { S, emit } from "../state.js";
import { $, el, fmt, chipGroup } from "../utils.js";
import { toast } from "./toast.js";

export function filterCount() {
  return (S.filter.member ? 1 : 0) + (S.filter.cat ? 1 : 0) + (S.filter.kw.trim() ? 1 : 0);
}

export function renderFilterChips() {
  const cats = [...S.settings.expense_categories, ...S.settings.income_categories];
  chipGroup($("fMember"), S.settings.members, S.filter.member, (v) => { S.filter.member = v; renderFilterChips(); emit(); }, "全部成員");
  chipGroup($("fCat"), cats, S.filter.cat, (v) => { S.filter.cat = v; renderFilterChips(); emit(); }, "全部類別");
}

// ---- 區間查詢：按「查詢」才執行；結果顯示在篩選框下方，資料變動時會自動更新 ----
let query = null; // { from, to }
export const queryActive = () => !!query;

function queryRows() {
  const { member, cat, kw } = S.filter, k = kw.trim().toLowerCase();
  return S.rows
    .filter((r) => r.ID !== "SYS_SETTINGS" && /^\d{4}-\d{2}-\d{2}/.test(String(r["日期"]))
      && (!query.from || r["日期"] >= query.from) && (!query.to || r["日期"] <= query.to)
      && (!member || r["記帳人"] === member) && (!cat || r["類別"] === cat)
      && (!k || `${r["項目"]} ${r["備註"]} ${r["類別"]}`.toLowerCase().includes(k)))
    .sort((a, b) => b["日期"].localeCompare(a["日期"]) || String(b.ID).localeCompare(String(a.ID)));
}

export function renderQuery() {
  const box = $("queryPanel");
  box.hidden = !query;
  if (!query) return;
  const rows = queryRows(), pending = new Set(S.queue.filter((q) => q.row).map((q) => q.row.ID));
  let inc = 0, exp = 0; rows.forEach((r) => { if (r["類型"] === "收入") inc += r["金額"]; else exp += r["金額"]; });
  $("qTitle").textContent = `查詢結果 ${query.from || "最早"} ～ ${query.to || "最新"}　${rows.length} 筆`;
  $("qSum").textContent = rows.length ? `支出 ${fmt(exp)}${inc ? `　收入 ${fmt(inc)}` : ""}` : "";
  const list = $("qList"); list.textContent = "";
  rows.forEach((r) => {
    const meta = [r["日期"].slice(5).replace("-", "/"), r["記帳人"], r["類別"], r["備註"]].filter(Boolean).join(" · ");
    list.append(el("button", { class: "row" + (pending.has(r.ID) ? " pending" : ""), type: "button", "data-id": r.ID },
      el("div", {}, el("div", { class: "item", text: r["項目"] || "（未填寫）" }), el("div", { class: "meta", text: meta })),
      el("div", { class: `amt ${r["類型"] === "收入" ? "inc" : "exp"}`, text: (r["類型"] === "收入" ? "+" : "") + fmt(r["金額"]) })));
  });
  $("qEmpty").hidden = rows.length > 0;
}

export function initFilters({ openEntry } = {}) {
  $("filterBox").addEventListener("toggle", () => { if ($("filterBox").open) renderFilterChips(); });
  $("fKw").oninput = (e) => { S.filter.kw = e.target.value; emit(); };
  $("fQuery").onclick = () => {
    const from = $("fFrom").value, to = $("fTo").value;
    if (!from && !to) { toast("請先選擇查詢的開始或結束日期"); return; }
    if (from && to && from > to) { toast("開始日期不能比結束日期晚"); return; }
    query = { from, to }; emit();
    requestAnimationFrame(() => $("queryPanel").scrollIntoView({ behavior: "smooth", block: "nearest" }));
  };
  $("qClose").onclick = () => { query = null; emit(); };
  $("qList").addEventListener("click", (e) => {
    const btn = e.target.closest(".row"); if (!btn || !openEntry) return;
    const row = S.rows.find((r) => r.ID === btn.dataset.id); if (row) openEntry(row);
  });
  $("fReset").onclick = () => { S.filter = { member: "", cat: "", kw: "" }; $("fKw").value = ""; $("fFrom").value = ""; $("fTo").value = ""; query = null; renderFilterChips(); emit(); };
}
