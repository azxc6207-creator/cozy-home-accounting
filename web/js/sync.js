// 同步：把「新增／修改／刪除」排成佇列，在背景依序送到雲端；失敗會保留並自動重試。
// 畫面永遠先更新（資料先寫進 IndexedDB），所以點下去不用等雲端。
import { S, connected, emit } from "./state.js";
import { DB } from "./database.js";
import { callApi } from "./google-sheets.js";
import { COLS, DEFAULT_SETTINGS, RETRY_MS } from "./config.js";
import { describeRemoteChange } from "./modules/syncwatch.js";

let retryTimer = null;
let delayTimer = null;

export function normRow(r) {
  const o = {};
  COLS.forEach((c) => { o[c] = r[c] == null ? "" : r[c]; });
  o["金額"] = Number(o["金額"]) || 0;
  o["日期"] = String(o["日期"]).slice(0, 10);
  if (!o["類型"]) o["類型"] = "支出";
  return o;
}

export async function enqueue(op) {
  const q = await DB.addQueue(op);
  S.queue.push(q);
  emit();
  flush();
  return q;
}

export async function cancelQueued(qid) {
  await DB.removeQueue(qid);
  S.queue = S.queue.filter((q) => q.qid !== qid);
  emit();
}

export async function flush() {
  if (S.syncing || !connected() || !S.queue.length) return;
  S.syncing = true; emit();
  try {
    while (S.queue.length) {
      const op = S.queue[0];
      const wait = (op.notBefore || 0) - Date.now(); // 刪除要等「復原時間」過後才真的送出
      if (wait > 0) { clearTimeout(delayTimer); delayTimer = setTimeout(flush, wait + 50); break; }
      const seq0 = S.seq;
      let resp = null;
      if (!S.cfg.demo) resp = await callApi(S.cfg, op.op, op.op === "delete" ? { id: op.id } : op.op === "saveSettings" ? { settings: op.settings, patch: op.patch, base: op.base } : op.op === "notify" ? { message: op.message } : { row: op.row });
      S.queue.shift();
      await DB.removeQueue(op.qid);
      // 雲端合併了另一個人同時改的設定：沒有更新的待送修改時，直接採用合併後的結果
      if (op.op === "saveSettings" && resp && resp.settings && !S.queue.length && S.seq === seq0) {
        S.rawSettings = resp.settings; S.settings = { ...DEFAULT_SETTINGS, ...resp.settings };
        await DB.setMeta("settings", S.rawSettings);
      }
      emit();
    }
    S.error = ""; S.lastOk = Date.now();
  } catch (e) {
    S.error = e.fatal ? e.message : (e.message || "同步失敗"); S.errAt = Date.now();
    if (!e.fatal) { clearTimeout(retryTimer); retryTimer = setTimeout(flush, RETRY_MS); }
  } finally { S.syncing = false; emit(); }
}

/** 從雲端讀取最新資料。還有沒送出的修改、或讀取期間使用者又改了資料時，不覆蓋本機。 */
export async function refresh() {
  if (!connected() || S.cfg.demo || S.queue.length || S.syncing) return;
  const seq0 = S.seq;
  try {
    const j = await callApi(S.cfg, "load");
    if (S.queue.length || S.seq !== seq0) return;
    const rows = (j.rows || []).map(normRow);
    let note = ""; try { note = describeRemoteChange(S.rawSettings || {}, j.settings || {}, S.rows, rows); } catch { /* 比對失敗不影響同步 */ }
    S.rows = rows;
    S.rawSettings = j.settings || {};
    S.settings = { ...DEFAULT_SETTINGS, ...S.rawSettings };
    await DB.replaceRows(rows);
    await DB.setMeta("settings", S.rawSettings);
    await DB.setMeta("lastSync", Date.now());
    S.error = ""; S.lastOk = Date.now();
    if (note) document.dispatchEvent(new CustomEvent("cozy-remote-change", { detail: note }));
  } catch (e) {
    S.error = e.fatal ? e.message : `讀取雲端失敗（${e.message}），先顯示上次的資料`; S.errAt = Date.now();
  }
  emit();
}
