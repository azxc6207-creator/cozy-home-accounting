// 備份：匯出 JSON（完整：帳目＋設定）、匯出 CSV（Excel 可開）、匯入 JSON／CSV（只補上本機沒有的 ID，不覆蓋既有資料）
import { S } from "./state.js";
import { COLS } from "./config.js";
import { addRecord } from "./modules/records.js";

const rowsOnly = () => S.rows.filter((r) => r.ID !== "SYS_SETTINGS");

function csvCell(v) { const s = String(v ?? ""); return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }
export function toCsv(rows) { return "\ufeff" + [COLS.join(","), ...rows.map((r) => COLS.map((c) => csvCell(r[c])).join(","))].join("\r\n"); }

export function parseCsv(text) {
  const src = text.replace(/^\ufeff/, ""); const out = []; let row = [], cell = "", q = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (q) { if (c === '"') { if (src[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && src[i + 1] === "\n") i++; row.push(cell); cell = ""; if (row.some((x) => x !== "")) out.push(row); row = []; }
    else cell += c;
  }
  row.push(cell); if (row.some((x) => x !== "")) out.push(row);
  if (out.length < 2) return [];
  const head = out[0].map((h) => h.trim());
  return out.slice(1).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
}

/** 下載；iOS 優先用分享表單（可存到「檔案」），不支援時用一般下載 */
export async function saveFile(name, mime, content) {
  const file = new File([content], name, { type: mime });
  try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); return "share"; } }
  catch (e) { if (e && e.name === "AbortError") return "cancel"; }
  const url = URL.createObjectURL(file); const a = document.createElement("a");
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
  return "download";
}

const stamp = () => new Date().toISOString().slice(0, 10);
export const exportJson = () => saveFile(`小窩記帳備份-${stamp()}.json`, "application/json", JSON.stringify({ app: "cozy-home-accounting", version: 1, exported: new Date().toISOString(), rows: rowsOnly(), settings: S.rawSettings }, null, 2));
export const exportCsv = () => saveFile(`小窩記帳-${stamp()}.csv`, "text/csv", toCsv(rowsOnly()));

function normalize(r) {
  const o = Object.fromEntries(COLS.map((c) => [c, r[c] ?? ""]));
  o["金額"] = Number(String(o["金額"]).replace(/[^\d.\-]/g, ""));
  o["日期"] = String(o["日期"]).slice(0, 10).replace(/\//g, "-");
  return o;
}
const valid = (r) => r.ID && /^\d{4}-\d{2}-\d{2}$/.test(r["日期"]) && (r["類型"] === "支出" || r["類型"] === "收入") && Number.isFinite(r["金額"]) && r["金額"] >= 0;

/** 匯入：回傳 { added, skipped, invalid } */
export async function importText(text, filename = "") {
  let list;
  if (/\.json$/i.test(filename) || text.trim().startsWith("{") || text.trim().startsWith("[")) {
    const j = JSON.parse(text); list = Array.isArray(j) ? j : j.rows;
  } else list = parseCsv(text);
  if (!Array.isArray(list)) throw new Error("檔案內容看不懂：不是本 App 匯出的 JSON 或 CSV");
  const have = new Set(S.rows.map((r) => r.ID)); let added = 0, skipped = 0, invalid = 0;
  for (const raw of list) {
    const r = normalize(raw);
    if (!valid(r)) { invalid++; continue; }
    if (have.has(r.ID)) { skipped++; continue; }
    have.add(r.ID); await addRecord(r); added++;
  }
  return { added, skipped, invalid };
}
