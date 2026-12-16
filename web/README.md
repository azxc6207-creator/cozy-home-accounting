# 小窩記帳（網頁版：HTML + CSS + JavaScript）

舊版 Streamlit（根目錄的 `app.py`）**保持不動，可以並存**。這個資料夾是新版，純前端、可安裝到 iPhone 主畫面、可離線開啟。

- 資料存在**你自己的 Google 試算表**（和舊版同一份、同樣的欄位，不需搬資料）。
- 手機上有完整備份（IndexedDB）：先顯示、背景同步，點下去不用等雲端。
- 新增／修改／刪除先存在手機，網路不穩會自動排隊補送；刪除有 5 秒可復原。
- 沒有任何密碼寫在程式裡；網址與密碼只存在你手機的瀏覽器裡。

## 目前完成的功能（第一階段）
記一筆（支出／收入、算式與口說算式）、月份切換與總計、明細卡片、篩選（成員／類別／關鍵字）、編輯、刪除＋復原、離線開啟、版本更新提示、連線設定與設定代碼。

**已搬移（1.1.0）**：統計頁（趨勢圖、分類占比、專案統計）、首頁預算與儲蓄目標（唯讀）。

**尚未搬移**（請先用舊版）：算算帳與結帳紀錄、固定收支自動記帳、備忘錄、購物清單、專案標籤輸入、語音記帳、LINE 通知、成員與分類與預算的修改。

## 一、設定 Google Apps Script（只需做一次）
> 貼上 Code.gs 時，檔案第一行必須是 `/**` 開頭的註解，**不能多出檔名或其他文字**（否則會出現 `ReferenceError: web is not defined`）。`@OnlyCurrentDoc` 要留在註解裡，這樣授權只涵蓋這一份試算表。
> 更新 Code.gs 後，要到「部署 → 管理部署作業 → 編輯 → 新版本 → 部署」才會生效。網址不會變。
> 「誰可以存取」必須是「所有人」（不是「所有擁有 Google 帳戶的使用者」）。密碼建議 24 字元以上的隨機字串。

1. 打開你記帳用的 Google 試算表 → 上方選單「擴充功能」→「Apps Script」。
2. 刪掉預設內容，把 `web/apps-script/Code.gs` 全部貼上，存檔。
3. 左側「專案設定」（齒輪）→ 往下找「指令碼屬性」→ 新增：屬性 `API_KEY`，值＝你自己想的一組密碼（建議 16 字以上，不要用常用密碼）。
4. 右上「部署」→「新增部署作業」→ 類型選「網頁應用程式」：
   - 執行身分：**我**
   - 誰可以存取：**所有人**（網址本身要搭配上面的密碼才讀得到資料）
5. 按「部署」並授權，複製出現的「網頁應用程式網址」（以 `/exec` 結尾）。
6. 之後若修改了 Code.gs，要「管理部署作業」→ 編輯 → 版本選「新版本」→ 部署，網址才會套用新程式。

> 試算表第一個工作表就是記帳資料（與舊版相同）。程式會用「單列新增／修改／刪除」，兩個人同時記帳不會互相覆蓋。

## 二、開啟 GitHub Pages
1. GitHub 倉庫 → Settings → Pages。
2. Source 選「Deploy from a branch」，Branch 選 `main`、資料夾選 `/ (root)` → Save。
3. 約 1～2 分鐘後，網址是：`https://<你的帳號>.github.io/<倉庫名>/web/`

## 三、在 iPhone 使用
1. 用 **Safari** 開上面的網址 → 到「設定」頁貼上 Apps Script 網址與密碼 → 按「連線」。
2. Safari 分享鈕 →「加入主畫面」。
3. **注意：** 主畫面 App 和 Safari 的資料是分開的，加入主畫面後要再連線一次。可用「設定」頁的「產生設定代碼」在 Safari 產生、貼到主畫面 App 套用，免重打。代碼內含密碼，不要分享給別人。

## 四、發布新版本時
1. 改 `service-worker.js` 的 `VERSION`，同時改 `js/config.js` 的 `APP_VERSION`（兩個要一致）。
2. 推到 GitHub。手機下次開啟會出現「有新版本可以使用」，按「更新」即可；**更新不會清除手機上的資料**。

## 五、舊版與新版並存的注意事項
- 兩版讀寫同一份試算表。新版只動單一列；**舊版每次儲存會把整份資料寫回去**。如果舊版開著一段時間後才儲存，可能蓋掉新版這段時間新增的紀錄。轉移期間請盡量不要同時開著舊版記帳。
- 固定收支的「自動記帳」目前只有舊版會執行，打開舊版時才會補記。

## 檔案結構
```
web/
├─ index.html  manifest.json  service-worker.js
├─ css/   main.css  layout.css  components.css  mobile.css
├─ js/    app.js  config.js  state.js  database.js  google-sheets.js  sync.js  math.js  utils.js  pwa.js
│         modules/  home.js  filters.js  entry-sheet.js  records.js  settings.js  toast.js
├─ assets/icons/
└─ apps-script/Code.gs
```
