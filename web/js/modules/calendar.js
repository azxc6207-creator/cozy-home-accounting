// 明細頂端的月曆：點日期就顯示當天的記帳；點「年月」可跳到任何年月
import { S } from "../state.js";
import { $, el, pad, todayStr } from "../utils.js";

const ui = { picker: false, pickYear: 0 };

export function shiftMonth(delta) {
  let y = Number(S.month.slice(0, 4)), m = Number(S.month.slice(5)) - 1 + delta;
  y += Math.floor(m / 12); m = ((m % 12) + 12) % 12;
  S.month = `${y}-${pad(m + 1)}`; S.selDate = "";
}

const nav = (label, text, onclick) => el("button", { type: "button", class: "cal-nav", "aria-label": label, text, onclick });

export function renderCalendar(rows, onChange) {
  const box = $("calendar"); box.textContent = "";
  const y = Number(S.month.slice(0, 4)), m = Number(S.month.slice(5));
  const title = el("button", { type: "button", class: "cal-title", "aria-expanded": String(ui.picker), "aria-label": "選擇年月",
    onclick: () => { ui.picker = !ui.picker; ui.pickYear = y; onChange(); } },
    el("span", { text: `${y} 年 ${m} 月` }), el("span", { class: "chev" + (ui.picker ? " up" : ""), "aria-hidden": "true" }));

  if (ui.picker) {
    box.append(el("div", { class: "cal-head" }, nav("前一年", "‹", () => { ui.pickYear--; onChange(); }), el("div", { class: "cal-title static", text: `${ui.pickYear} 年` }), nav("後一年", "›", () => { ui.pickYear++; onChange(); })));
    const grid = el("div", { class: "month-grid" });
    for (let i = 1; i <= 12; i++) {
      const on = ui.pickYear === y && i === m;
      grid.append(el("button", { type: "button", class: "month-btn" + (on ? " on" : ""), text: `${i} 月`, onclick: () => { S.month = `${ui.pickYear}-${pad(i)}`; S.selDate = ""; ui.picker = false; onChange(); } }));
    }
    box.append(grid, el("button", { type: "button", class: "btn ghost cal-today", text: "回到今天", onclick: () => { const t = todayStr(); S.month = t.slice(0, 7); S.selDate = t; ui.picker = false; onChange(); } }));
    return;
  }

  box.append(el("div", { class: "cal-head" }, nav("上一個月", "‹", () => { shiftMonth(-1); onChange(); }), title, nav("下一個月", "›", () => { shiftMonth(1); onChange(); })));
  const wk = el("div", { class: "cal-week" }); [..."日一二三四五六"].forEach((w) => wk.append(el("span", { text: w })));
  box.append(wk);
  const has = new Set(rows.map((r) => r["日期"]));
  const first = new Date(y, m - 1, 1).getDay(), days = new Date(y, m, 0).getDate(), today = todayStr();
  const grid = el("div", { class: "cal-grid" });
  for (let i = 0; i < first; i++) grid.append(el("span", { class: "cal-blank" }));
  for (let d = 1; d <= days; d++) {
    const ds = `${y}-${pad(m)}-${pad(d)}`;
    const cls = ["cal-day", ds === today ? "today" : "", ds === S.selDate ? "sel" : "", has.has(ds) ? "has" : ""].filter(Boolean).join(" ");
    grid.append(el("button", { type: "button", class: cls, "data-d": ds, "aria-pressed": String(ds === S.selDate), "aria-label": `${m}月${d}日${has.has(ds) ? "，有記帳" : ""}`,
      onclick: () => { S.selDate = S.selDate === ds ? "" : ds; onChange(); } }, el("span", { class: "n", text: String(d) })));
  }
  box.append(grid);
}
