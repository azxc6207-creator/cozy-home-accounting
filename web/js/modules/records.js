// 記帳資料的新增／修改／刪除：先改畫面與 IndexedDB，再排進同步佇列
import { S, emit } from "../state.js";
import { DB } from "../database.js";
import { enqueue, cancelQueued } from "../sync.js";
import { DELETE_UNDO_MS } from "../config.js";

export async function addRecord(row) {
  S.seq++; S.rows.push(row); emit();
  await DB.putRow(row);
  await enqueue({ op: "add", row });
}

export async function updateRecord(row) {
  S.seq++; S.rows = S.rows.map((r) => (r.ID === row.ID ? row : r)); emit();
  await DB.putRow(row);
  await enqueue({ op: "update", row });
}

/** 刪除。回傳「復原」函式；在復原時間內呼叫可取消這次刪除。待刪除的動作存在佇列裡，就算關掉 App 也不會漏掉 */
export async function removeRecord(row) {
  S.seq++; S.rows = S.rows.filter((r) => r.ID !== row.ID); emit();
  await DB.deleteRow(row.ID);
  const q = await enqueue({ op: "delete", id: row.ID, notBefore: Date.now() + DELETE_UNDO_MS });
  return async () => {
    if (!S.queue.some((x) => x.qid === q.qid)) return false; // 已經送出就不能復原
    await cancelQueued(q.qid);
    S.seq++; S.rows.push(row); emit();
    await DB.putRow(row);
    return true;
  };
}
