# 小窩記帳（網頁版：HTML + CSS + JavaScript）

舊版 Streamlit（根目錄的 `app.py`）**保持不動，可以並存**。這個資料夾是新版，純前端、可安裝到 iPhone 主畫面、可離線開啟。

- 資料存在**你自己的 Google 試算表**（和舊版同一份、同樣的欄位，不需搬資料）。
- 手機上有完整備份（IndexedDB）：先顯示、背景同步，點下去不用等雲端。
- 新增／修改／刪除先存在手機，網路不穩會自動排隊補送；刪除有 5 秒可復原。
- 沒有任何密碼寫在程式裡；網址與密碼只存在你手機的瀏覽器裡。

## 目前完成的功能（第一階段）
記一筆（支出／收入、算式與口說算式）、月份切換與總計、明細卡片、篩選（成員／類別／關鍵字）、編輯、刪除＋復原、離線開啟、版本更新提示、連線設定與設定代碼。

**已搬移**：統計頁（趨勢圖、分類占比、專案統計）、首頁預算與儲蓄目標（唯讀）、算算帳與結帳歷史（1.2.0）、備忘錄與購物清單（1.2.0）、設定頁管理（成員、分類、分類／個人預算、專案、固定收支、儲蓄目標）與記帳時的專案標籤、固定收支自動記帳（1.3.0）、語音／文字快速記帳（1.4.0）、LINE 記帳通知（1.5.0）。

**舊版功能已全部搬移完成**（資料匯出／匯入備份於 1.6.0）。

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


> **固定收支自動記帳注意**：網頁版與舊版 Streamlit 都會自動記帳。兩邊用同樣的欄位（`last_month`）和標記（項目「🔄 …」、備註「系統自動記帳」）判斷本月是否已記，但建議平常只開其中一個版本。

## 語音／文字快速記帳
首頁「🎤 語音／文字快速記帳」：輸入或用 iPhone 鍵盤麥克風聽寫一句話（例如「昨天熊寶午餐 80加45」），解析後會開啟記帳表單讓你確認再儲存。
Siri 捷徑：用「開啟網址」動作開啟 `https://你的帳號.github.io/cozy-home-accounting/web/?voice=（聽寫的文字，需網址編碼）`，會直接開啟確認表單。

## LINE 記帳通知
1. 在 LINE Developers 取得 Messaging API 的 Channel access token。
2. Apps Script →「專案設定 → 指令碼屬性」新增 `LINE_TOKEN`（只存在 Google，不會進入 GitHub 或網頁）。
3. 更新 Code.gs 後重新部署新版本，第一次會要求授權「連線到外部服務」。
4. App「設定 → 管理 → LINE 通知」勾選啟用，按「發送測試通知」確認。
新增帳目（不含編輯）時會依序送出通知；沒設定 token 時會略過，不影響記帳。

## Google 登入（較安全，選用）

用 Google 帳號登入取代「密碼（API_KEY）」，只有你們兩人的 Gmail 能讀寫資料。**密碼登入預設仍可用**，確認 Google 登入在 iPhone 上正常後，才建議關閉密碼登入。

1. Google Cloud Console → 建立專案 → 「API 和服務 → 憑證 → 建立憑證 → OAuth 用戶端 ID」，類型選「網頁應用程式」。
2. 「已授權的 JavaScript 來源」填 `https://azxc6207-creator.github.io`（不含路徑）。
3. 複製「用戶端 ID」（結尾是 `.apps.googleusercontent.com`）。它不是機密，貼到 App「設定 → Google 登入」欄位即可。
4. Apps Script →「專案設定 → 指令碼屬性」新增：
   - `GOOGLE_CLIENT_ID`：同上的用戶端 ID
   - `ALLOWED_EMAILS`：允許的 Gmail，用逗號分隔（例如 `a@gmail.com,b@gmail.com`）。**不要寫進 GitHub。**
5. 貼上新的 `Code.gs` → 「部署 → 管理部署 → 編輯 → 新版本」。第一次會要求授權「連線到外部服務」（驗證 Google 憑證用），請允許。
6. 在 iPhone **Safari** 與**加入主畫面後的 App** 各自按「使用 Google 登入」測試（兩者儲存空間互相獨立）。
7. 兩種模式都正常後，才可新增指令碼屬性 `DISABLE_KEY` = `1` 關閉密碼登入。若 Google 登入在主畫面模式不穩，請保留密碼登入。

建議：不論是否關閉，都把 `API_KEY` 換成 24 字元以上的隨機字串。

## 介面主題（1.9.0）

設定 → 「介面主題」有 6 張卡片：櫻花日系（預設）、天空藍貓咪、奶油綠木質、薰衣草手帳、霧藍玻璃、經典奶油橘（原本外觀）。

- 點一下立即套用，不重新載入、不呼叫 API、不動資料；選擇存在這支裝置的 `localStorage`（Safari 與加到主畫面的 App 各自設定）。
- 結構：`js/theme.js`（主題清單、圖表配色、裝飾產生）＋ `css/themes.css`（各主題的色彩、形狀、卡片風格、動畫）。色彩一律走 CSS 變數（`css/main.css` 的語意變數），所以新增主題只要在 `themes.css` 加一組 `[data-theme="..."]`、在 `theme.js` 的 `THEMES` 加一筆。
- 裝飾（花瓣、葉子、薰衣草、飄雪、雲、貓咪、枝條）全是行內 SVG／CSS，無外部圖片、離線可用；`pointer-events:none`，不擋點擊；系統設為「減少動態效果」時自動停用動畫。
- 底部導覽（明細、統計、算算帳、備忘、設定）位置與順序所有主題一致。
