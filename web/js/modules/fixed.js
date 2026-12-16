// 固定收支自動記帳：在「剛從雲端讀到最新資料、沒有待同步項目」時檢查，每月每筆最多記一次。
// 與舊版 Streamlit 使用同樣的欄位（last_month）與標記（項目前綴「🔄 」、備註「系統自動記帳」），兩邊不會重複記。
import { S } from "../state.js";
import { todayStr } from "../utils.js";
import { COLS } from "../config.js";
import { addRecord } from "./records.js";
import { saveSettings } from "../settings-store.js";

let running = false;

export async function runFixed() {
  if (running) return 0;
  const list = S.rawSettings.fixed_transactions;
  if (!Array.isArray(list) || !list.length) return 0;
  running = true;
  try {
    const today = todayStr(), ym = today.slice(0, 7), day = Number(today.slice(8, 10));
    const next = list.map((x) => ({ ...x }));
    let made = 0, changed = false;
    for (const ft of next) {
      const s = ft.start_date || "2000-01-01", e = ft.end_date || "2099-12-31";
      if (!(s <= today && today <= e) || day < (ft.day || 1) || ft.last_month === ym) continue;
      const item = `🔄 ${ft.item || ""}`;
      const dup = S.rows.some((r) => String(r["日期"]).startsWith(ym) && r["項目"] === item && r["備註"] === "系統自動記帳" && r["記帳人"] === (ft.payer || ""));
      ft.last_month = ym; changed = true;
      if (dup) continue; // 本月已有（例如舊版剛記過），只補上標記
      const row = Object.fromEntries(COLS.map((c) => [c, ""]));
      Object.assign(row, {
        ID: `${ft.type === "收入" ? "INC" : "EXP"}-AUTO-${Date.now()}-${made}`, "日期": today, "類型": ft.type === "收入" ? "收入" : "支出", "類別": ft.category || "",
        "項目": item, "金額": Number(ft.amount) || 0, "記帳人": ft.payer || "", "備註": "系統自動記帳", "結帳狀態": "未結帳", "專案": "無",
      });
      await addRecord(row); made++;
    }
    if (changed) await saveSettings({ fixed_transactions: next });
    return made;
  } finally { running = false; }
}
