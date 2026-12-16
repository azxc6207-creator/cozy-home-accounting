// 雲端設定（成員、分類、預算、備忘錄…）的儲存：先改本機，再排進同步佇列。
// 一律送出「合併後的完整設定」，所以舊版或其他欄位（例如 LINE 通知）不會被弄丟。
import { S, emit } from "./state.js";
import { DB } from "./database.js";
import { enqueue } from "./sync.js";
import { DEFAULT_SETTINGS } from "./config.js";

export async function saveSettings(patch) {
  S.seq++;
  S.rawSettings = { ...S.rawSettings, ...patch };
  S.settings = { ...DEFAULT_SETTINGS, ...S.rawSettings };
  emit();
  await DB.setMeta("settings", S.rawSettings);
  await enqueue({ op: "saveSettings", settings: S.rawSettings });
}
