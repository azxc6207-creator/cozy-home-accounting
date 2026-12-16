// 設定頁的「管理」區：成員、分類、預算、專案、固定收支、儲蓄目標。
// 全部存在雲端設定列（saveSettings 會保留所有未知欄位）。刪除成員／分類不會改動既有帳目。
import { S } from "../state.js";
import { $, el, fmt, chipGroup, todayStr } from "../utils.js";
import { parseAmount } from "../math.js";
import { saveSettings } from "../settings-store.js";
import { toast } from "./toast.js";
import { callApi } from "../google-sheets.js";

const g = (k) => S.rawSettings[k];
const members = () => S.settings.members || [];
const st = { ftType: "支出", ftCat: "", ftPayer: "", open: new Set(), v: { day: "1", item: "", amt: "", start: "", end: "" } };

function fold(id, title, body) {
  const d = el("details", { class: "mg", "data-id": id }, el("summary", { text: title }), body);
  if (st.open.has(id)) d.open = true;
  return d;
}
function row(text, sub, onDel) {
  return el("div", { class: "memo-row" }, el("span", { class: "memo-t" }, text, sub ? el("small", { class: "sub", text: sub }) : ""),
    el("button", { type: "button", class: "icon-btn", "aria-label": `刪除 ${text}`, text: "🗑", onclick: () => { if (confirm(`刪除「${text}」？（不會改動已記的帳）`)) onDel(); } }));
}
function addForm(placeholder, onAdd, extra) {
  const inp = el("input", { type: "text", placeholder, "aria-label": placeholder, autocomplete: "off" });
  const f = el("form", { class: "inline-form" }, ...(extra ? [extra] : []), inp, el("button", { class: "btn", type: "submit", text: "新增" }));
  f.onsubmit = (e) => { e.preventDefault(); const v = inp.value.trim(); if (!v) return; inp.value = ""; onAdd(v); };
  return f;
}

function simpleList(key, items, label, protect = []) {
  const box = el("div");
  items.forEach((t, i) => { if (!protect.includes(t)) box.append(row(t, "", () => saveSettings({ [key]: items.filter((_, j) => j !== i) }))); });
  box.append(addForm(`新增${label}`, (v) => { if (items.includes(v)) { toast("已經有這個了"); return; } saveSettings({ [key]: [...items, v] }); }));
  return box;
}

function budgetList(key, names, unit) {
  const cur = g(key) || {};
  const box = el("div");
  names.forEach((n) => {
    const inp = el("input", { type: "text", inputmode: "numeric", value: cur[n] ? String(cur[n]) : "", placeholder: "不設定", "aria-label": `${n}${unit}預算` });
    inp.onchange = () => {
      const t = inp.value.trim(); const v = t === "" ? 0 : parseAmount(t);
      if (v != null && v === (cur[n] || 0)) return; // 沒有改動就不存
      if (v == null || v < 0) { toast("看不懂這個金額"); inp.value = cur[n] ? String(cur[n]) : ""; return; }
      saveSettings({ [key]: { ...(g(key) || {}), [n]: v } }); toast(v ? `已設定 ${n}：${fmt(v)}` : `已清除 ${n}`);
    };
    box.append(el("label", { class: "bud-edit" }, el("span", { text: n }), inp));
  });
  return box;
}

function fixedForm() {
  const cats = () => (st.ftType === "收入" ? S.settings.income_categories : S.settings.expense_categories);
  if (!cats().includes(st.ftCat)) st.ftCat = cats()[0] || "";
  if (!members().includes(st.ftPayer)) st.ftPayer = members()[0] || "";
  const f = el("form", { class: "ft-form", autocomplete: "off" });
  const t = el("div", { class: "chips" }), c = el("div", { class: "chips" }), p = el("div", { class: "chips" });
  chipGroup(t, ["支出", "收入"], st.ftType, (v) => { st.ftType = v; st.ftCat = ""; renderManage(); });
  chipGroup(c, cats(), st.ftCat, (v) => { st.ftCat = v; renderManage(); });
  chipGroup(p, members(), st.ftPayer, (v) => { st.ftPayer = v; renderManage(); });
  if (!st.v.start) st.v.start = todayStr();
  const keep = (inp, k) => { inp.value = st.v[k]; inp.addEventListener("input", () => { st.v[k] = inp.value; }); return inp; };
  const day = keep(el("input", { type: "text", inputmode: "numeric", "aria-label": "每月執行日" }), "day");
  const item = keep(el("input", { type: "text", placeholder: "項目名稱（例如：房租、Netflix）", "aria-label": "項目名稱" }), "item");
  const amt = keep(el("input", { type: "text", inputmode: "decimal", placeholder: "金額（可輸入算式）", "aria-label": "金額" }), "amt");
  const start = keep(el("input", { type: "date", "aria-label": "開始日期" }), "start");
  const end = keep(el("input", { type: "date", "aria-label": "結束日期（可留空）" }), "end");
  f.append(el("div", { class: "lbl", text: "類型" }), t, el("div", { class: "lbl", text: "分類" }), c, el("div", { class: "lbl", text: "記帳人" }), p,
    el("div", { class: "lbl", text: "每月幾號（1–31）" }), day, el("div", { class: "lbl", text: "項目" }), item, el("div", { class: "lbl", text: "金額" }), amt,
    el("div", { class: "lbl", text: "開始日期" }), start, el("div", { class: "lbl", text: "結束日期（不填＝一直持續）" }), end,
    el("button", { class: "btn", type: "submit", text: "新增固定收支" }));
  f.onsubmit = (e) => {
    e.preventDefault();
    const d = Math.round(Number(day.value)), a = parseAmount(amt.value);
    if (!item.value.trim()) { toast("請填項目名稱"); return; }
    if (!(d >= 1 && d <= 31)) { toast("日期要在 1 到 31"); return; }
    if (a == null || a <= 0) { toast("金額要大於 0"); return; }
    if (end.value && end.value < start.value) { toast("結束日期不能早於開始日期"); return; }
    saveSettings({ fixed_transactions: [...(g("fixed_transactions") || []), { id: Date.now(), day: d, type: st.ftType, category: st.ftCat, item: item.value.trim(), amount: a, payer: st.ftPayer, start_date: start.value || todayStr(), end_date: end.value || "2099-12-31", last_month: "" }] });
    st.v = { day: "1", item: "", amt: "", start: "", end: "" };
    toast("已新增（符合條件時會自動記帳）");
  };
  return f;
}

function goalForm() {
  const name = el("input", { type: "text", placeholder: "目標名稱（例如：今年存 10 萬）", "aria-label": "目標名稱" });
  const target = el("input", { type: "text", inputmode: "numeric", placeholder: "目標金額", "aria-label": "目標金額" });
  const y = todayStr().slice(0, 4);
  const s = el("input", { type: "date", value: `${y}-01-01`, "aria-label": "起算日期" }), e2 = el("input", { type: "date", value: `${y}-12-31`, "aria-label": "結束日期" });
  const f = el("form", { class: "ft-form" }, name, target, el("div", { class: "lbl", text: "起算日期" }), s, el("div", { class: "lbl", text: "結束日期" }), e2, el("button", { class: "btn", type: "submit", text: "新增目標" }));
  f.onsubmit = (ev) => {
    ev.preventDefault(); const t = parseAmount(target.value);
    if (!name.value.trim() || t == null || t <= 0 || !s.value || !e2.value || e2.value < s.value) { toast("請填完整：名稱、金額、正確的日期區間"); return; }
    saveSettings({ savings_goals: [...(g("savings_goals") || []), { name: name.value.trim(), target: t, start_date: s.value, end_date: e2.value }] });
  };
  return f;
}

function lineBox() {
  const on = !!g("line_notify_enabled");
  const t = el("label", { class: "check" }, el("input", { type: "checkbox", id: "lineToggle" }), el("span", { text: "新增帳目時發 LINE 通知" }));
  t.querySelector("input").checked = on;
  t.querySelector("input").onchange = (e) => saveSettings({ line_notify_enabled: e.target.checked });
  const test = el("button", { type: "button", class: "btn", id: "lineTest", text: "發送測試通知" });
  test.onclick = async () => {
    if (S.cfg.demo) { toast("示範模式不會發送"); return; }
    test.disabled = true;
    try {
      const r = await callApi(S.cfg, "notify", { message: "✅ 這是一則測試通知，收到代表設定成功！" });
      toast(r.sent ? "已送出，請到 LINE 確認" : r.skipped === "no_token" ? "Apps Script 還沒設定 LINE_TOKEN（見 README）" : `LINE 沒有收下（狀態 ${r.status || r.skipped || "未知"}），請確認 token`, { ms: 5000 });
    } catch (e) { toast(e.message, { ms: 5000 }); }
    test.disabled = false;
  };
  return el("div", {}, t, test, el("p", { class: "hint", text: "LINE 的 Channel access token 要放在 Apps Script「專案設定 → 指令碼屬性」，名稱 LINE_TOKEN，不會經過 App 或 GitHub。第一次使用需要在 Apps Script 重新部署並授權「連線到外部服務」。" }));
}

function memberForm() {
  const icon = el("input", { type: "text", value: "🐱", "aria-label": "圖示", class: "icon-in" });
  return addForm("成員名稱", (v) => { const n = `${icon.value.trim()} ${v}`.trim(); if (members().includes(n)) { toast("已經有這個成員了"); return; } saveSettings({ members: [...members(), n] }); }, icon);
}

let lastSig = "", pointerDown = false, pending = false;
// 手指按著的時候不重畫（輸入框失焦觸發存檔 → 重畫 → 正要點的按鈕被換掉 → 這一下點擊失效），放開後再畫
document.addEventListener("pointerdown", () => { pointerDown = true; }, true);
["pointerup", "pointercancel"].forEach((t) => document.addEventListener(t, () => { pointerDown = false; if (pending) { pending = false; setTimeout(renderManage, 30); } }, true));

export function renderManage() {
  const box = $("manage"); if (!box) return;
  if (pointerDown) { pending = true; return; }
  // 設定內容與表單選項都沒變就不重畫（同步狀態一直在更新，重畫會讓正在點的按鈕被換掉、點擊失效）
  const sig = JSON.stringify([S.rawSettings, S.settings, st.ftType, st.ftCat, st.ftPayer]);
  if (sig === lastSig && box.childElementCount) return;
  if (box.contains(document.activeElement) && document.activeElement.tagName === "INPUT" && document.activeElement.type !== "checkbox") return; // 輸入中不要重畫
  box.querySelectorAll("details[data-id]").forEach((d) => { d.open ? st.open.add(d.dataset.id) : st.open.delete(d.dataset.id); }); // 重畫前先記下哪些區塊是展開的
  lastSig = sig;
  box.textContent = "";
  const exp = S.settings.expense_categories, inc = S.settings.income_categories;
  const mem = el("div"); members().forEach((m, i) => mem.append(row(m, "", () => saveSettings({ members: members().filter((_, j) => j !== i) })))); mem.append(memberForm());
  const projs = (g("projects") || ["無"]);
  const pj = el("div"); projs.forEach((p, i) => { if (p !== "無") pj.append(row(p, "", () => saveSettings({ projects: projs.filter((_, j) => j !== i) }))); });
  pj.append(addForm("新增專案（例如：🇯🇵 東京旅遊）", (v) => { if (projs.includes(v)) { toast("已經有這個專案了"); return; } saveSettings({ projects: [...(projs.includes("無") ? projs : ["無", ...projs]), v] }); }));
  const fts = g("fixed_transactions") || [];
  const ft = el("div"); fts.forEach((x) => ft.append(row(`每月 ${x.day} 日｜${x.item}`, `${x.type}・${x.category}・${fmt(x.amount || 0)}・${x.payer || ""}${x.end_date && x.end_date !== "2099-12-31" ? `・至 ${x.end_date}` : ""}`, () => saveSettings({ fixed_transactions: fts.filter((y) => y.id !== x.id) })))); ft.append(fixedForm());
  const goals = g("savings_goals") || [];
  const gl = el("div"); goals.forEach((x, i) => gl.append(row(x.name, `${fmt(x.target)}・${x.start_date} ～ ${x.end_date}`, () => saveSettings({ savings_goals: goals.filter((_, j) => j !== i) })))); gl.append(goalForm());
  box.append(
    fold("mem", `🐱 成員（${members().length}）`, mem),
    fold("exp", `支出分類（${exp.length}）`, simpleList("expense_categories", exp, "支出分類")),
    fold("inc", `收入分類（${inc.length}）`, simpleList("income_categories", inc, "收入分類")),
    fold("cb", "⚠️ 分類預算（每月）", budgetList("category_budgets", exp, "分類")),
    fold("pb", "👤 個人預算（每月）", budgetList("personal_budgets", members(), "個人")),
    fold("pj", `🎯 專案標籤（${projs.filter((p) => p !== "無").length}）`, pj),
    fold("ft", `📅 固定收支自動記帳（${fts.length}）`, ft),
    fold("gl", `🐷 儲蓄／收入目標（${goals.length}）`, gl),
    fold("line", "💬 LINE 通知", lineBox()),
  );
}
