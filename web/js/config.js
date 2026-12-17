// 全域設定與常數（不含任何密碼；網址與密碼只存在使用者手機的 IndexedDB）
export const APP_VERSION = "1.12.0";

// 與原本 Streamlit 版、Google 試算表完全相同的欄位順序，不可更動
export const COLS = ["ID", "日期", "類型", "類別", "項目", "金額", "記帳人", "備註", "結帳狀態", "結帳單號", "已同意人", "專案"];

export const DEFAULT_SETTINGS = {
  members: ["🐱 鼠寶", "🐱 熊寶"],
  expense_categories: ["🍽️ 餐費", "🛋️ 居家日用", "🚗 交通費", "🏠 水電瓦斯網路費", "🎬 休閒娛樂", "🏥 醫療健康", "📦 其他"],
  income_categories: ["💰 薪資收入", "🎁 獎金紅包", "📈 投資理財", "🤝 副業兼職", "💵 其他收入"],
};

export const DELETE_UNDO_MS = 5000;   // 刪除後可復原的時間
export const RETRY_MS = 8000;         // 同步失敗後自動重試間隔
export const API_TIMEOUT_MS = 20000;  // Apps Script 單次呼叫逾時
