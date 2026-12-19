// 統計頁：歷年／月收支趨勢、分類占比、專案統計
import { S } from "../state.js";
import { $, el, fmt, chipGroup, pad, todayStr } from "../utils.js";
import { PALETTE, barChart, donut, hbars, cv } from "./charts.js";

const st = { kind: "支出", member: "", unit: "月", cat: "", from: "", to: "", sel: -1, dCat: "" };

function memberList() { return S.settings.members || []; }
function allCats() {
  const s = new Set(); S.rows.forEach((r) => { if (r["類型"] !== "" && r["類別"]) s.add(r["類別"]); });
  return [...s];
}
const real = () => S.rows.filter((r) => r.ID !== "SYS_SETTINGS" && /^\d{4}-\d{2}-\d{2}/.test(String(r["日期"])) && (!st.member || r["記帳人"] === st.member));
const sum = (a) => a.reduce((s, r) => s + r["金額"], 0);

function periods() {
  const keys = [];
  if (st.unit === "月") {
    let y = Number(S.month.slice(0, 4)), m = Number(S.month.slice(5));
    for (let i = 0; i < 12; i++) { keys.unshift(`${y}-${pad(m)}`); m--; if (m === 0) { m = 12; y--; } }
  } else {
    const ys = real().map((r) => Number(String(r["日期"]).slice(0, 4)));
    const cur = Number(todayStr().slice(0, 4));
    const lo = Math.min(cur, ...ys), hi = Math.max(cur, ...ys);
    for (let y = lo; y <= hi; y++) keys.push(String(y));
  }
  return keys;
}

function valueOf(rows, key, kind, cat) {
  const inP = rows.filter((r) => String(r["日期"]).startsWith(key) && (!cat || r["類別"] === cat));
  const e = sum(inP.filter((r) => r["類型"] === "支出")), i = sum(inP.filter((r) => r["類型"] === "收入"));
  return kind === "支出" ? e : kind === "收入" ? i : i - e;
}

function renderControls() {
  chipGroup($("stKind"), ["支出", "收入", "淨額"], st.kind, (v) => { st.kind = v; if (v === "淨額") st.cat = ""; st.sel = -1; renderStats(); });
  chipGroup($("stMember"), memberList(), st.member, (v) => { st.member = v; st.sel = -1; renderStats(); }, "全部");
  chipGroup($("stUnit"), ["月", "年"], st.unit, (v) => { st.unit = v; st.sel = -1; renderStats(); });
  const cats = st.kind === "淨額" ? [] : allCats();
  $("stCatWrap").hidden = !cats.length;
  chipGroup($("stCat"), ["__cmp", ...cats].map((c) => c), st.cat, (v) => { st.cat = v; st.sel = -1; renderStats(); }, "全部項目");
  const cmp = $("stCat").querySelectorAll(".chip")[1]; // 把 __cmp 換成可讀名稱
  if (cmp) cmp.textContent = "各項目比較";
}

function renderTrend() {
  const rows = real(), keys = periods();
  const box = $("stTrend"); box.textContent = "";
  const cmp = st.cat === "__cmp" && st.kind !== "淨額";
  const cat = cmp ? "" : st.cat;
  let series;
  if (cmp) {
    const cats = allCats().filter((c) => keys.some((k) => rows.some((r) => r["類型"] === st.kind && r["類別"] === c && String(r["日期"]).startsWith(k))));
    series = cats.map((c, i) => ({ name: c, color: PALETTE[i % PALETTE.length], values: keys.map((k) => sum(rows.filter((r) => r["類型"] === st.kind && r["類別"] === c && String(r["日期"]).startsWith(k)))) }));
  } else {
    series = [{ name: st.kind, color: st.kind === "收入" ? cv("--green") : st.kind === "支出" ? cv("--red") : cv("--orange"), values: keys.map((k) => valueOf(rows, k, st.kind, cat)) }];
  }
  const labels = keys.map((k) => (st.unit === "月" ? `${Number(k.slice(5))}月` : `${k}`));
  const wrap = el("div", { class: "chart-scroll" });
  wrap.append(barChart({ labels, series, selected: st.sel, width: Math.min(window.innerWidth - 32, 560), onSelect: (i) => { st.sel = i; renderTrend(); } }));
  box.append(wrap);
  if (cmp) { const lg = el("div", { class: "legend cmp-legend" }); series.forEach((x) => lg.append(el("div", { class: "legend-row" }, el("span", { class: "dot", style: `background:${x.color}` }), el("span", { class: "lg-name", text: x.name })))); box.append(lg); }
  requestAnimationFrame(() => { wrap.scrollLeft = wrap.scrollWidth; });
  const detail = el("div", { class: "st-detail" });
  if (st.sel >= 0 && keys[st.sel]) {
    const k = keys[st.sel];
    detail.append(el("b", { text: `${k}：` }));
    if (cmp) series.forEach((s) => { if (s.values[st.sel]) detail.append(el("span", { class: "tag", text: `${s.name} ${fmt(s.values[st.sel])}` })); });
    else detail.append(el("span", { text: fmt(series[0].values[st.sel]) }));
  } else detail.textContent = "點一下長條可看金額";
  box.append(detail);
  box.append(el("div", { class: "st-total", text: `區間合計：${fmt(series.reduce((s, x) => s + x.values.reduce((a, b) => a + b, 0), 0))}` }));
}

function renderBreakdown() {
  const box = $("stBreak"); box.textContent = "";
  const rows = real().filter((r) => r["日期"] >= st.from && r["日期"] <= st.to);
  const kind = st.kind === "淨額" ? "支出" : st.kind;
  const sel = rows.filter((r) => r["類型"] === kind);
  const by = new Map(); sel.forEach((r) => by.set(r["類別"] || "未分類", (by.get(r["類別"] || "未分類") || 0) + r["金額"]));
  const items = [...by].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
  box.append(el("div", { class: "lbl", text: `${kind}占比（${st.from} ～ ${st.to}${st.kind === "淨額" ? "，淨額模式顯示支出" : ""}）` }));
  if (!items.length) { box.append(el("div", { class: "empty-s", text: "這段期間沒有資料" })); }
  else {
    items.forEach((it, i) => (it.color = PALETTE[i % PALETTE.length]));
    box.append(donut(items));
    if (st.dCat && !items.some((i) => i.label === st.dCat)) st.dCat = "";
    box.append(el("div", { class: "lbl", text: "分類金額排行（點類別看明細，再點明細可編輯）" }),
      hbars(items, { selected: st.dCat, onSelect: (it) => { st.dCat = st.dCat === it.label ? "" : it.label; renderBreakdown(); if (st.dCat) requestAnimationFrame(() => { const d = $("stCatDetail"); if (d) d.scrollIntoView({ behavior: "smooth", block: "nearest" }); }); } }));
    if (st.dCat) {
      const list = sel.filter((r) => (r["類別"] || "未分類") === st.dCat).sort((a, b) => b["日期"].localeCompare(a["日期"]) || String(b.ID).localeCompare(String(a.ID)));
      const d = el("div", { class: "cat-detail", id: "stCatDetail" },
        el("div", { class: "day-head" }, el("span", { text: `${st.dCat} 明細　${list.length} 筆` }), el("span", { text: `合計 ${fmt(sum(list))}` })));
      list.forEach((r) => d.append(el("button", { class: "row", type: "button", "data-id": r.ID },
        el("div", {}, el("div", { class: "item", text: r["項目"] || "（未填寫）" }), el("div", { class: "meta", text: [r["日期"], r["記帳人"], r["備註"]].filter(Boolean).join(" · ") })),
        el("div", { class: `amt ${kind === "收入" ? "inc" : "exp"}`, text: (kind === "收入" ? "+" : "") + fmt(r["金額"]) }))));
      d.append(el("button", { class: "btn ghost", type: "button", text: "收起明細", onclick: () => { st.dCat = ""; renderBreakdown(); } }));
      box.append(d);
    }
  }
  const pj = new Map();
  sel.forEach((r) => { const p = r["專案"]; if (p && p !== "無") pj.set(p, (pj.get(p) || 0) + r["金額"]); });
  if (pj.size) box.append(el("div", { class: "lbl", text: "專案統計" }), hbars([...pj].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value), { color: PALETTE[8] }));
}

export function renderStats() {
  if (!st.from) { st.from = `${S.month}-01`; st.to = `${S.month}-31`; }
  renderControls(); renderTrend();
  $("stFrom").value = st.from; $("stTo").value = st.to;
  renderBreakdown();
}

export function initStats({ openEntry } = {}) {
  // 點明細裡的一筆 → 開啟編輯（存檔或刪除後統計會自動更新）
  $("stBreak").addEventListener("click", (e) => {
    const btn = e.target.closest("#stCatDetail .row"); if (!btn || !openEntry) return;
    const row = S.rows.find((r) => r.ID === btn.dataset.id); if (row) openEntry(row);
  });
  const set = () => { const f = $("stFrom").value, t = $("stTo").value; if (f && t && f <= t) { st.from = f; st.to = t; renderBreakdown(); } };
  $("stFrom").onchange = set; $("stTo").onchange = set;
  $("stThisMonth").onclick = () => { st.from = `${S.month}-01`; st.to = `${S.month}-31`; renderStats(); };
}
