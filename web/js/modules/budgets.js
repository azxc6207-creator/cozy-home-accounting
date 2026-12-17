// 預算與目標（唯讀）：分類預算、個人預算、儲蓄／收入目標。資料來自雲端設定列（舊版 Streamlit 設定的內容）
import { S } from "../state.js";
import { $, el, fmt } from "../utils.js";
import { cv } from "./charts.js";

const color = (pct) => (pct < 70 ? cv("--green") : pct < 90 ? cv("--warn") : cv("--red"));

function bar(name, pctLabel, amountLabel, pct, col) {
  return el("div", { class: "bud" },
    el("div", { class: "bud-top" }, el("span", { text: `${name}（${pctLabel}）` }), el("span", { text: amountLabel })),
    el("div", { class: "track" }, el("div", { class: "fill", style: `width:${Math.max(0, Math.min(pct, 100))}%;background:${col}` })));
}

export function renderBudgets() {
  const box = $("budgets"); box.textContent = "";
  const cb = S.rawSettings.category_budgets || {}, pb = S.rawSettings.personal_budgets || {}, goals = S.rawSettings.savings_goals || [];
  const monthExp = S.rows.filter((r) => r["類型"] === "支出" && String(r["日期"]).startsWith(S.month));
  const sum = (arr) => arr.reduce((s, r) => s + r["金額"], 0);
  const body = el("div", { class: "bud-body" });
  let items = 0, warn = 0;

  const cats = Object.entries(cb).filter(([, b]) => Number(b) > 0);
  if (cats.length) {
    body.append(el("div", { class: "lbl", text: "本月分類預算" }));
    cats.forEach(([cat, b]) => { const sp = sum(monthExp.filter((r) => r["類別"] === cat)), pct = (sp / b) * 100; items++; if (pct >= 90) warn++; body.append(bar(cat, `${pct.toFixed(1)}%`, `${fmt(sp)} / ${fmt(Number(b))}`, pct, color(pct))); });
  }
  const people = Object.entries(pb).filter(([, b]) => Number(b) > 0);
  if (people.length) {
    body.append(el("div", { class: "lbl", text: "本月個人預算" }));
    people.forEach(([m, b]) => { const sp = sum(monthExp.filter((r) => r["記帳人"] === m)), pct = (sp / b) * 100; items++; if (pct >= 90) warn++; body.append(bar(m, `${pct.toFixed(1)}%`, `${fmt(sp)} / ${fmt(Number(b))}`, pct, color(pct))); });
  }
  const gl = goals.filter((g) => Number(g.target) > 0 && g.start_date && g.end_date);
  if (gl.length) {
    body.append(el("div", { class: "lbl", text: "儲蓄／收入目標（期間內收入減支出）" }));
    gl.forEach((g) => {
      const inRange = S.rows.filter((r) => r["日期"] >= g.start_date && r["日期"] <= g.end_date);
      const saved = sum(inRange.filter((r) => r["類型"] === "收入")) - sum(inRange.filter((r) => r["類型"] === "支出"));
      const pct = (saved / Number(g.target)) * 100; items++;
      body.append(bar(g.name || "目標", `${pct.toFixed(1)}%`, `${fmt(saved)} / ${fmt(Number(g.target))}`, pct, pct >= 70 ? cv("--green") : pct >= 30 ? cv("--warn") : cv("--red")));
    });
  }
  if (!items) return; // 沒設定任何預算就不顯示
  const det = el("details", { class: "panel fold-panel" },
    el("summary", { text: `🎯 預算與目標（${items} 項${warn ? `，⚠️ ${warn} 項已達 90%` : ""}）` }), body);
  box.append(det);
}
