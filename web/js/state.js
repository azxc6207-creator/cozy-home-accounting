// 全域畫面狀態（單一來源）。資料真正的備份在 IndexedDB，這裡是目前畫面使用的副本。
import { DEFAULT_SETTINGS } from "./config.js";
import { todayStr } from "./utils.js";

export const S = {
  cfg: { url: "", key: "", demo: false },
  rows: [],
  settings: { ...DEFAULT_SETTINGS },
  rawSettings: {},
  seq: 0, // 每次本機修改資料就 +1，用來判斷「讀取雲端期間使用者是否又改了資料」
  month: todayStr().slice(0, 7),
  selDate: "",
  filter: { member: "", cat: "", kw: "" },
  queue: [],
  syncing: false,
  error: "",
  persistent: true,
  lastOk: 0,   // 最近一次成功和雲端同步的時間
  bootAt: 0,
  errAt: 0,    // 最近一次同步失敗的時間
};
export const connected = () => S.cfg.demo || !!(S.cfg.url && (S.cfg.key || S.cfg.idToken));

const listeners = new Set();
export const onChange = (fn) => listeners.add(fn);
export const emit = () => listeners.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } });
