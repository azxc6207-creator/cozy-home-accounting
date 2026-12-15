// IndexedDB：本機資料庫（手機上的完整備份＋離線時的來源＋待同步佇列）
// rows  : 每一筆記帳（以 ID 為主鍵，與 Google 試算表同欄位）
// meta  : 其他單筆資料（settings 雲端設定檔、cfg 連線設定、lastSync）
// queue : 尚未送到雲端的操作（add / update / delete），依序送出
// 若瀏覽器不允許 IndexedDB（例如部分隱私模式），自動退回記憶體模式：功能照常、但關閉後不保留。
const DB_NAME = "cozy-home";
const DB_VERSION = 1;
let dbPromise = null;
let memory = null; // 記憶體備援 { rows: Map, meta: Map, queue: [], seq }

function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) { reject(new Error("no-idb")); return; }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("rows")) db.createObjectStore("rows", { keyPath: "ID" });
      if (!db.objectStoreNames.contains("meta")) db.createObjectStore("meta");
      if (!db.objectStoreNames.contains("queue")) db.createObjectStore("queue", { keyPath: "qid", autoIncrement: true });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error("blocked"));
  }).catch((e) => {
    memory = { rows: new Map(), meta: new Map(), queue: [], seq: 1 };
    console.warn("IndexedDB 不可用，改用記憶體模式：", e && e.message);
    return null;
  });
  return dbPromise;
}

function run(storeNames, mode, work) {
  return openDb().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(storeNames, mode);
    let result;
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error("abort"));
    result = work(tx);
  }));
}
const reqP = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

export const DB = {
  async init() { await openDb(); return { persistent: !memory }; },

  async getAllRows() {
    const db = await openDb(); if (!db) return [...memory.rows.values()];
    return reqP(db.transaction("rows").objectStore("rows").getAll());
  },
  async putRow(row) {
    const db = await openDb(); if (!db) { memory.rows.set(row.ID, row); return; }
    await run(["rows"], "readwrite", (tx) => { tx.objectStore("rows").put(row); });
  },
  async deleteRow(id) {
    const db = await openDb(); if (!db) { memory.rows.delete(id); return; }
    await run(["rows"], "readwrite", (tx) => { tx.objectStore("rows").delete(id); });
  },
  /** 用雲端資料整批取代本機（同一個交易內完成，不會出現一半的狀態） */
  async replaceRows(rows) {
    const db = await openDb();
    if (!db) { memory.rows = new Map(rows.map((r) => [r.ID, r])); return; }
    await run(["rows"], "readwrite", (tx) => { const s = tx.objectStore("rows"); s.clear(); rows.forEach((r) => s.put(r)); });
  },

  async getMeta(key, fallback = null) {
    const db = await openDb();
    if (!db) return memory.meta.has(key) ? memory.meta.get(key) : fallback;
    const v = await reqP(db.transaction("meta").objectStore("meta").get(key));
    return v === undefined ? fallback : v;
  },
  async setMeta(key, value) {
    const db = await openDb(); if (!db) { memory.meta.set(key, value); return; }
    await run(["meta"], "readwrite", (tx) => { tx.objectStore("meta").put(value, key); });
  },
  async deleteMeta(key) {
    const db = await openDb(); if (!db) { memory.meta.delete(key); return; }
    await run(["meta"], "readwrite", (tx) => { tx.objectStore("meta").delete(key); });
  },

  async getQueue() {
    const db = await openDb(); if (!db) return [...memory.queue];
    return reqP(db.transaction("queue").objectStore("queue").getAll());
  },
  async addQueue(op) {
    const db = await openDb();
    if (!db) { const o = { ...op, qid: memory.seq++ }; memory.queue.push(o); return o; }
    const qid = await new Promise((resolve, reject) => {
      const tx = db.transaction("queue", "readwrite"); const r = tx.objectStore("queue").add({ ...op });
      tx.oncomplete = () => resolve(r.result); tx.onerror = () => reject(tx.error);
    });
    return { ...op, qid };
  },
  async clearQueue() {
    const db = await openDb(); if (!db) { memory.queue = []; return; }
    await run(["queue"], "readwrite", (tx) => { tx.objectStore("queue").clear(); });
  },
  async removeQueue(qid) {
    const db = await openDb(); if (!db) { memory.queue = memory.queue.filter((q) => q.qid !== qid); return; }
    await run(["queue"], "readwrite", (tx) => { tx.objectStore("queue").delete(qid); });
  },
};
