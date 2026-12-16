// 算算帳：選區間 → 額外項目 → AA 平分計算 → 全員同意後結帳；下方是結帳歷史
import { S } from "../state.js";
import { $, el, fmt, chipGroup, todayStr, pad } from "../utils.js";
import { updateRecord } from "./records.js";
import { saveSettings } from "../settings-store.js";
import { toast } from "./toast.js";

const st = { from: "", to: "", extras: [], agreed: new Set(), exType: "支出", exPayer: "" };

const monthRange = (y, m) => [`${y}-${pad(m)}-01`, `${y}-${pad(m)}-${pad(new Date(y, m, 0).getDate())}`];
const candidates = () => S.rows.filter((r) => r.ID !== "SYS_SETTINGS" && r["結帳狀態"] !== "已結帳" && r["日期"] >= st.from && r["日期"] <= st.to)
  .sort((a, b) => a["日期"].localeCompare(b["日期"]));

function compute(cands) {
  const members = S.settings.members || [];
  const paid = Object.fromEntries(members.map((m) => [m, 0]));
  let total = 0;
  cands.forEach((r) => { if (r["類型"] === "支出" && r["記帳人"] in paid) { paid[r["記帳人"]] += r["金額"]; total += r["金額"]; } });
  st.extras.forEach((x) => { if (x.type === "支出" && x.payer in paid) { paid[x.payer] += x.amount; total += x.amount; } });
  return { members, paid, total, fair: members.length ? total / members.length : 0 };
}

export function renderSettle() {
  if (!st.from) { const t = todayStr(); [st.from, st.to] = monthRange(Number(t.slice(0, 4)), Number(t.slice(5, 7))); }
  const members = S.settings.members || [];
  if (!members.includes(st.exPayer)) st.exPayer = members[0] || "";
  $("sFrom").value = st.from; $("sTo").value = st.to;
  const cands = candidates();
  $("sCount").textContent = `區間內待結帳：${cands.length} 筆（${st.from} ～ ${st.to}）`;
  const det = $("sDetail"); det.textContent = "";
  cands.forEach((r) => det.append(el("div", { class: "s-line" },
    el("span", { text: `${r["日期"].slice(5)} ${r["項目"] || "（未填寫）"}（${r["記帳人"]}）` }),
    el("span", { class: r["類型"] === "收入" ? "inc" : "exp", text: `${r["類型"] === "收入" ? "+" : "-"}${fmt(r["金額"])}` }))));
  $("sDetailBox").hidden = !cands.length;

  chipGroup($("sExType"), ["支出", "收入"], st.exType, (v) => { st.exType = v; renderSettle(); });
  chipGroup($("sExPayer"), members, st.exPayer, (v) => { st.exPayer = v; renderSettle(); });
  const ex = $("sExtras"); ex.textContent = "";
  st.extras.forEach((x) => ex.append(el("div", { class: "s-line" },
    el("span", { text: `${x.desc}${x.note ? `（${x.note}）` : ""}・${x.payer}` }),
    el("span", { class: x.type === "收入" ? "inc" : "exp", text: `${x.type === "收入" ? "+" : "-"}${fmt(x.amount)}` }),
    el("button", { type: "button", class: "icon-btn", "aria-label": "移除", text: "✕", onclick: () => { st.extras = st.extras.filter((y) => y.id !== x.id); renderSettle(); } }))));

  const { paid, total, fair } = compute(cands);
  const res = $("sResult"); res.textContent = "";
  res.append(el("div", { class: "s-total", text: `區間總支出：${fmt(total)}　平均每人：${fmt(fair)}` }));
  members.forEach((m) => {
    const d = paid[m] - fair;
    res.append(el("div", { class: "s-member" }, el("span", { text: `${m}：已付 ${fmt(paid[m])}` }),
      el("b", { class: d >= 0 ? "inc" : "exp", text: d >= 0 ? `應收回 ${fmt(d)}` : `應補 ${fmt(-d)}` })));
  });
  const agree = $("sAgree"); agree.textContent = "";
  members.forEach((m) => agree.append(el("label", { class: "check" },
    el("input", { type: "checkbox", checked: st.agreed.has(m) ? "" : null, onchange: (e) => { e.target.checked ? st.agreed.add(m) : st.agreed.delete(m); renderSettle(); } }), el("span", { text: `${m} 同意` }))));
  agree.querySelectorAll("input").forEach((i, idx) => { i.checked = st.agreed.has(members[idx]); });
  const nothing = !cands.length && !st.extras.length;
  $("sConfirm").disabled = nothing || !members.length || !members.every((m) => st.agreed.has(m));
  renderHistory();
}

function renderHistory() {
  const box = $("sHistory"); box.textContent = "";
  const hist = [...(S.rawSettings.settlement_history || [])].sort((a, b) => String(b.settle_date || "").localeCompare(String(a.settle_date || "")) || String(b.settle_no).localeCompare(String(a.settle_no)));
  $("sHistCount").textContent = hist.length ? `（${hist.length}）` : "";
  if (!hist.length) { box.append(el("div", { class: "empty-s", text: "目前還沒有結帳紀錄。" })); return; }
  hist.forEach((h) => {
    const card = el("div", { class: "hist" },
      el("div", { class: "hist-t", text: `📅 ${h.period_start || ""} ～ ${h.period_end || ""}` }),
      el("div", { class: "hist-s", text: `結帳於 ${h.settle_date || ""}・單號 ${h.settle_no || ""}・帳本 ${h.ledger_count || 0} 筆` }),
      el("div", { class: "hist-sum", text: `總支出：${fmt(h.total || 0)}（每人 ${fmt(h.fair_share || 0)}）` }));
    Object.entries(h.member_paid || {}).forEach(([m, p]) => { const d = p - (h.fair_share || 0); card.append(el("div", { class: "s-member" }, el("span", { text: `${m}：已付 ${fmt(p)}` }), el("b", { class: d >= 0 ? "inc" : "exp", text: d >= 0 ? `應收回 ${fmt(d)}` : `應補 ${fmt(-d)}` }))); });
    (h.extra_items || []).forEach((x) => card.append(el("div", { class: "hist-s", text: `額外：${x.desc || ""}${x.note ? `（${x.note}）` : ""} ${x.type === "收入" ? "+" : "-"}${fmt(x.amount || 0)}（${x.payer || ""}）` })));
    box.append(card);
  });
}

export function initSettle() {
  const setRange = () => { const f = $("sFrom").value, t = $("sTo").value; if (f && t && f <= t) { st.from = f; st.to = t; st.agreed.clear(); renderSettle(); } };
  $("sFrom").onchange = setRange; $("sTo").onchange = setRange;
  $("sThisMonth").onclick = () => { const t = todayStr(); [st.from, st.to] = monthRange(Number(t.slice(0, 4)), Number(t.slice(5, 7))); st.agreed.clear(); renderSettle(); };
  $("sLastMonth").onclick = () => { const t = todayStr(); let y = Number(t.slice(0, 4)), m = Number(t.slice(5, 7)) - 1; if (m === 0) { m = 12; y--; } [st.from, st.to] = monthRange(y, m); st.agreed.clear(); renderSettle(); };
  $("sExForm").onsubmit = (e) => {
    e.preventDefault();
    const desc = $("sExDesc").value.trim(), amt = Number($("sExAmt").value), note = $("sExNote").value.trim();
    if (!desc) { toast("請填項目說明"); return; }
    if (!(amt > 0)) { toast("金額要大於 0"); return; }
    st.extras.push({ id: Date.now(), desc, amount: amt, type: st.exType, payer: st.exPayer, note });
    $("sExForm").reset(); st.agreed.clear(); renderSettle();
  };
  $("sConfirm").onclick = async () => {
    const cands = candidates();
    if (!cands.length && !st.extras.length) return;
    const btn = $("sConfirm"); btn.disabled = true;
    const { paid, total, fair } = compute(cands);
    const no = `SETTLE-${new Date().toISOString().replace(/\D/g, "").slice(0, 14)}`;
    for (const r of cands) await updateRecord({ ...r, "結帳狀態": "已結帳", "結帳單號": no });
    const hist = [...(S.rawSettings.settlement_history || []), {
      id: Date.now(), settle_no: no, settle_date: todayStr(), period_start: st.from, period_end: st.to,
      total, fair_share: fair, member_paid: paid, extra_items: st.extras.map(({ desc, amount, type, payer, note }) => ({ desc, amount, type, payer, note })), ledger_count: cands.length,
    }];
    await saveSettings({ settlement_history: hist });
    st.extras = []; st.agreed.clear();
    toast("🎉 已完成結帳！"); renderSettle();
  };
}
