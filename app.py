import streamlit as st
from streamlit_gsheets import GSheetsConnection
import pandas as pd
import plotly.express as px
from datetime import datetime, date, timedelta
import calendar
import streamlit.components.v1 as components
import json
import threading
import requests
from streamlit.runtime.scriptrunner import add_script_run_ctx

# ==========================================
# 1. 頁面設定 (使用 centered 限制最大寬度)
# ==========================================
st.set_page_config(
    page_title="小窩記帳 🏠",
    page_icon="🏡",
    layout="centered",
    initial_sidebar_state="collapsed"
)

# ==========================================
# 2. 終極防跑版 CSS + 日曆置頂 + 專案標籤隱藏與字體優化
# ==========================================
# 🔬 效能診斷開關：網址後面加 ?t=nojs（不載入腳本）、?t=nocss（不載入自訂樣式）、?t=bare（兩者都不載入），
#    用來比對是哪一段造成下拉選單延遲。平常不加參數就是完整版。
_PERF_MODE = st.query_params.get("t", "")

if _PERF_MODE not in ("nocss", "bare"):
  st.markdown("""
<style>
    @import url('https://fonts.googleapis.com/css2?family=Klee+One:wght@400;600&family=Noto+Sans+TC:wght@400;500;700;800;900&display=swap');

    /* 🎨 全局奶黃橘色背景 + 🐱 貓咪剪影紋理 */
    html, body, [class*="css"], .stApp {
        font-family: 'Klee One', 'Noto Sans TC', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
        -webkit-text-size-adjust: 100% !important;
        text-size-adjust: 100% !important;
        background-color: #FFF8E7 !important;
        background-image: 
            url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="260" height="260" viewBox="0 0 260 260"><g transform="translate(15,15) scale(1.6666666666666667)"><g fill="none" stroke="%23F5A623" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" opacity="0.11"><ellipse cx="6" cy="10" rx="1.8" ry="2.4"/><ellipse cx="10" cy="7" rx="2" ry="2.6"/><ellipse cx="14.5" cy="7" rx="2" ry="2.6"/><ellipse cx="18.5" cy="10" rx="1.8" ry="2.4"/><path d="M12 12c-3 0-5.5 1.8-5.5 4.2 0 2.3 2.3 3.8 5.5 3.8s5.5-1.5 5.5-3.8c0-2.4-2.5-4.2-5.5-4.2z"/></g></g><g transform="translate(90,8) scale(3.5416666666666665)"><g fill="none" stroke="%23D9A441" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" opacity="0.11"><path d="M5.5,3 L3.5,0.3 L6.5,2.2 Z"/><path d="M9.5,2.2 L11.5,0 L10.5,3.2 Z"/><circle cx="7.5" cy="6" r="3.2"/><path d="M4.6,7.8 C3,10 2.3,13 2.7,16 C3,18.3 4.5,19.7 6.5,20 L9.3,20 C11.3,19.5 12.7,17.3 12.5,15 C12.3,11.6 15,9 18,9 C19.6,9 20.7,10.1 20.4,11.4 C20.1,12.6 18.9,13 17.8,12.6"/><path d="M9,13 C8,15 8,18 9,20"/></g></g><g transform="translate(190,30) scale(2.2916666666666665)"><g fill="none" stroke="%23F5A623" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" opacity="0.11"><ellipse cx="6" cy="10" rx="1.8" ry="2.4"/><ellipse cx="10" cy="7" rx="2" ry="2.6"/><ellipse cx="14.5" cy="7" rx="2" ry="2.6"/><ellipse cx="18.5" cy="10" rx="1.8" ry="2.4"/><path d="M12 12c-3 0-5.5 1.8-5.5 4.2 0 2.3 2.3 3.8 5.5 3.8s5.5-1.5 5.5-3.8c0-2.4-2.5-4.2-5.5-4.2z"/></g></g><g transform="translate(8,118) scale(2.5)"><g fill="none" stroke="%23D9A441" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" opacity="0.11"><path d="M5.5,3 L3.5,0.3 L6.5,2.2 Z"/><path d="M9.5,2.2 L11.5,0 L10.5,3.2 Z"/><circle cx="7.5" cy="6" r="3.2"/><path d="M4.6,7.8 C3,10 2.3,13 2.7,16 C3,18.3 4.5,19.7 6.5,20 L9.3,20 C11.3,19.5 12.7,17.3 12.5,15 C12.3,11.6 15,9 18,9 C19.6,9 20.7,10.1 20.4,11.4 C20.1,12.6 18.9,13 17.8,12.6"/><path d="M9,13 C8,15 8,18 9,20"/></g></g><g transform="translate(110,150) scale(1.4583333333333333)"><g fill="none" stroke="%23F5A623" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" opacity="0.11"><ellipse cx="6" cy="10" rx="1.8" ry="2.4"/><ellipse cx="10" cy="7" rx="2" ry="2.6"/><ellipse cx="14.5" cy="7" rx="2" ry="2.6"/><ellipse cx="18.5" cy="10" rx="1.8" ry="2.4"/><path d="M12 12c-3 0-5.5 1.8-5.5 4.2 0 2.3 2.3 3.8 5.5 3.8s5.5-1.5 5.5-3.8c0-2.4-2.5-4.2-5.5-4.2z"/></g></g><g transform="translate(165,138) scale(2.9166666666666665)"><g fill="none" stroke="%23D9A441" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" opacity="0.11"><path d="M5.5,3 L3.5,0.3 L6.5,2.2 Z"/><path d="M9.5,2.2 L11.5,0 L10.5,3.2 Z"/><circle cx="7.5" cy="6" r="3.2"/><path d="M4.6,7.8 C3,10 2.3,13 2.7,16 C3,18.3 4.5,19.7 6.5,20 L9.3,20 C11.3,19.5 12.7,17.3 12.5,15 C12.3,11.6 15,9 18,9 C19.6,9 20.7,10.1 20.4,11.4 C20.1,12.6 18.9,13 17.8,12.6"/><path d="M9,13 C8,15 8,18 9,20"/></g></g></svg>'),
            radial-gradient(circle at 12% 18%, rgba(255, 224, 158, 0.85) 0%, transparent 40%),
            radial-gradient(circle at 88% 12%, rgba(255, 200, 87, 0.55) 0%, transparent 35%),
            radial-gradient(circle at 20% 70%, rgba(255, 241, 214, 0.9) 0%, transparent 45%),
            radial-gradient(circle at 85% 80%, rgba(245, 166, 35, 0.18) 0%, transparent 45%) !important;
        background-attachment: fixed !important;
    }

    /* 🐾 背景貓咪紋理緩慢漂浮動畫（只套在單一根節點，避免影響效能） */
    @keyframes bgPatternDrift {
        0%, 100% { background-position: 0% 0%, 0% 0%, 0% 0%, 0% 0%, 0% 0%; }
        50%      { background-position: 4% 4%, 0% 0%, 0% 0%, 0% 0%, 0% 0%; }
    }
    /* ⚡ 效能：背景漂浮動畫會讓整個畫面每一幀都重繪（手機上選單會卡頓），已關閉，改為靜態背景 */
    .stApp { animation: none !important; }
    
    /* 記帳彈窗內的表單：不要再多一層外框 */
    div[data-testid="stPopoverBody"] div[data-testid="stForm"] { border: none !important; padding: 0 !important; }

    /* 🚫 徹底隱藏 Streamlit 官方 Logo、頂端選單與頁尾 */
    #MainMenu, footer, header, [data-testid="stHeader"] { visibility: hidden !important; display: none !important; }
    div[data-testid="stStatusWidget"], a[href*="streamlit.app"], .stAppToolbar, [data-testid="stToolbar"], [data-testid="stDecoration"], div[class*="viewerBadge"] { display: none !important; }
    [data-testid="stAppViewContainer"] { background: transparent !important; }

    /* 📱 限制最大寬度為手機尺寸 */
    .block-container {
        max-width: 480px !important; margin: 0 auto !important; padding: 1rem 0.5rem 3rem 0.5rem !important;
    }

    /* 🚀 解鎖 Streamlit 原生阻擋，讓日曆可以完美置頂！ */
    html, body { overflow-y: auto !important; }
    .stApp, .main, .block-container, [data-testid="stAppViewContainer"], [data-testid="stVerticalBlock"], div[role="tabpanel"], div[role="tabpanel"] > div { overflow: visible !important; }

    /* 📌 日曆永遠置頂 */
    div[data-testid="stVerticalBlockBorderWrapper"]:has(.sticky-marker) {
        position: -webkit-sticky !important; position: sticky !important; top: 0px !important; z-index: 99999 !important;
        background: rgba(253, 249, 245, 0.97) !important; margin-top: -10px !important;
        border-radius: 0 0 16px 16px !important; box-shadow: 0 6px 16px rgba(160, 120, 85, 0.12) !important; border-bottom: 2px solid #F5DFAE !important;
    }

    /* 🚀 手機橫向不折行霸道 CSS 覆寫 */
    @media screen and (max-width: 1024px) {
        html body .stApp div[data-testid="stHorizontalBlock"] { display: flex !important; flex-direction: row !important; flex-wrap: nowrap !important; align-items: center !important; width: 100% !important; gap: 4px !important; }
        html body .stApp div[data-testid="stHorizontalBlock"] > div[data-testid="stColumn"], html body .stApp div[data-testid="stHorizontalBlock"] > div[data-testid="column"] { width: 0 !important; min-width: 0 !important; flex: 1 1 0% !important; padding: 0 1px !important; }
    }

    /* 📲 Popover 彈窗安全高度與 iOS 原生滑動支援 (大幅增加底部留白防遮擋) */
    div[data-testid="stPopoverBody"] { 
        width: min(464px, calc(100vw - 16px)) !important;
        min-width: min(464px, calc(100vw - 16px)) !important;
        max-height: 65vh !important; 
        overflow-y: auto !important; 
        -webkit-overflow-scrolling: touch !important; 
        padding: 16px 16px 100px 16px !important; 
    }
    div[data-testid="stPopoverBody"] div[data-testid="stHorizontalBlock"] { flex-wrap: wrap !important; flex-direction: column !important; }
    div[data-testid="stPopoverBody"] div[data-testid="stColumn"], div[data-testid="stPopoverBody"] div[data-testid="column"] { width: 100% !important; flex: none !important; }
    div[data-testid="stPopoverBody"] form { margin-bottom: 20px !important; padding-bottom: 20px !important; }

    /* 📌 容器卡片統一樣式 */
    div[data-testid="stVerticalBlockBorderWrapper"] { background-color: #FFFDF3 !important; border-radius: 16px !important; padding: 8px 10px !important; margin-bottom: 8px !important; border: 1px solid #F5DFAE !important; box-shadow: 0 2px 6px rgba(160, 120, 85, 0.05) !important; }
    div[data-testid="stVerticalBlockBorderWrapper"] p { margin-bottom: 0 !important; }

    /* 📂 收放功能 (Expander) 樣式美化 */
    [data-testid="stExpander"] { border: 1px solid #F5DFAE !important; border-radius: 16px !important; background-color: transparent !important; margin-bottom: 12px !important; }
    [data-testid="stExpander"] summary p { font-size: 16px !important; font-weight: 800 !important; color: #C2410C !important; }

    /* 🔘 按鈕視覺優化 */
    .stButton > button, div[data-testid="stPopover"] > button { -webkit-appearance: none !important; appearance: none !important; background-color: #FFFFFF !important; color: #3D322C !important; border: 1px solid #F5DFAE !important; border-radius: 12px !important; font-weight: 800 !important; font-size: 14px !important; padding: 0 !important; width: 100% !important; min-height: 34px !important; box-shadow: 0 2px 4px rgba(160, 120, 85, 0.04) !important; display: inline-flex !important; justify-content: center !important; align-items: center !important; -webkit-tap-highlight-color: transparent !important; transition: transform 0.12s ease, box-shadow 0.12s ease !important; }
    .stButton > button:hover, div[data-testid="stPopover"] > button:hover { background-color: #FFF8E7 !important; }
    .stButton > button:active, div[data-testid="stPopover"] > button:active { transform: scale(0.90) !important; box-shadow: 0 1px 2px rgba(160, 120, 85, 0.08) !important; }
    .stButton > button[kind="primary"] { background-color: #F5A623 !important; color: #FFFFFF !important; border: 1px solid #F5A623 !important; }
    div[data-testid="stVerticalBlockBorderWrapper"]:has(.sticky-marker) .stButton > button { -webkit-appearance: none !important; appearance: none !important; border-radius: 10px !important; background-color: #FFFFFF !important; color: #8A5A2B !important; border: 1px solid #F5DFAE !important; box-shadow: 0 2px 4px rgba(160,120,85,0.05) !important; height: 38px !important; width: 38px !important; min-width: 38px !important; aspect-ratio: 1 / 1 !important; box-sizing: border-box !important; padding: 0 !important; margin: 0 auto !important; font-size: 14px !important; -webkit-tap-highlight-color: transparent !important; transition: transform 0.12s ease !important; }
    div[data-testid="stVerticalBlockBorderWrapper"]:has(.sticky-marker) .stButton > button:active { transform: scale(0.82) !important; }
    div[data-testid="stVerticalBlockBorderWrapper"]:has(.sticky-marker) .stButton > button[kind="primary"] { background-color: #F5A623 !important; color: #FFFFFF !important; border: 1px solid #F5A623 !important; }
    div[data-testid="stDateInput"] label { font-size: 16px !important; font-weight: 800 !important; color: #C2410C !important; }
    /* 🚫 下拉選單的輸入框直接關閉點擊互動，改由外層容器接收點擊來開啟選單 —— 這樣鍵盤在物理上就不可能被叫出來 */
    input[role="combobox"] { pointer-events: none !important; caret-color: transparent !important; }
    /* ⚡ 下拉選單開啟速度：
       1) touch-action: manipulation 讓 iOS 不必等待「是否雙擊縮放」的判斷，點下去立刻開（一般按鈕本來就有這個行為，所以按鈕很快、選單較慢）
       2) 關掉選單展開時的淡入／位移動畫，避免多出 200~300ms 的視覺延遲 */
    div[data-testid="stSelectbox"], div[data-testid="stSelectbox"] *, div[data-testid="stDateInput"], div[data-testid="stDateInput"] *,
    div[data-baseweb="select"], div[data-baseweb="select"] * { touch-action: manipulation !important; -webkit-tap-highlight-color: transparent !important; }
    div[data-baseweb="popover"], div[data-baseweb="popover"] *, ul[role="listbox"], ul[role="listbox"] *, li[role="option"] {
        animation: none !important; transition: none !important;
    }
    /* 📱 底部固定分頁列 (Bottom Tab Bar，取代原本頂部橫向導覽列) */
    .stTabs [data-baseweb="tab-list"] {
        position: fixed !important;
        bottom: 0 !important;
        left: 50% !important;
        transform: translateX(-50%) !important;
        width: 100% !important;
        max-width: 480px !important;
        z-index: 999999 !important;
        gap: 2px !important;
        background-color: #FFFDF3 !important;
        border-top: 1px solid #F5DFAE !important;
        border-radius: 20px 20px 0 0 !important;
        box-shadow: 0 -6px 18px rgba(245, 166, 35, 0.16) !important;
        padding: 8px 4px calc(10px + env(safe-area-inset-bottom, 0px)) 4px !important;
        margin-bottom: 0 !important;
        justify-content: space-around !important;
    }
    .stTabs [data-baseweb="tab"] {
        flex-direction: column !important;
        gap: 2px !important;
        flex: 1 1 0 !important;
        border-radius: 14px !important;
        padding: 6px 2px !important;
        color: #A9895C !important;
        font-weight: 700 !important;
        font-size: 11px !important;
        min-width: 0 !important;
    }
    .stTabs [aria-selected="true"] { background-color: #FFF1D6 !important; color: #E4572E !important; }
    /* 讓內容區底部留出空間，避免被固定分頁列遮住 */
    .block-container { padding-bottom: 92px !important; }
    div[data-testid="stTabsContent"], div[role="tabpanel"] { padding-bottom: 4px !important; }
</style>
""", unsafe_allow_html=True)

# ==========================================
# ⚡ 隱藏 JavaScript: 僅啟動金額數字鍵盤、日期輸入框防鍵盤、與平台浮標隱藏（保證日曆 100% 靈敏點擊）
# ==========================================
if _PERF_MODE not in ("nojs", "bare"):
  components.html(
    r"""
    <script>
    const doc = window.parent.document;

    // 📲 iOS Safari 預設不會觸發 :active 樣式，除非頁面上有註冊 touchstart 監聽，這裡補上讓按壓縮放效果生效
    doc.addEventListener('touchstart', function () {}, { passive: true });

    // 🚫 最終防線：只要任何輸入框「一被點擊聚焦」，立刻鎖成唯讀不跳鍵盤，不管它是什麼時候才出現在畫面上的
    // （比 MutationObserver／輪詢都更即時，直接在聚焦當下攔截）
    doc.addEventListener('focusin', function (e) {
        const el = e.target;
        if (el && el.tagName === 'INPUT') {
            const inSelect = el.matches('input[role="combobox"]');
            const inDate = el.closest('div[data-testid="stDateInput"]');
            if ((inSelect || inDate) && !el.hasAttribute('readonly')) {
                el.setAttribute('readonly', 'readonly');
                el.setAttribute('inputmode', 'none');
            }
        }
    }, true);

    // 🗓️ 日曆日期按鈕改圓角正方形 + 所有輸入框防鍵盤跳出（獨立成函式，供 MutationObserver 即時呼叫，不用等輪詢）
    function fixCalendarButtons() {
        doc.querySelectorAll('.stButton > button').forEach(btn => {
            const txt = (btn.textContent || '').trim();
            const inPopover = btn.closest('div[data-testid="stPopoverBody"]');

            // 🗓️ 日曆日期按鈕（不在彈窗裡）：固定 38x38 圓角正方形
            if (!inPopover && /^\d{1,2}$/.test(txt) && btn.dataset.sq !== '1') {
                btn.dataset.sq = '1';
                btn.style.setProperty('width', '38px', 'important');
                btn.style.setProperty('height', '38px', 'important');
                btn.style.setProperty('min-width', '38px', 'important');
                btn.style.setProperty('max-width', '38px', 'important');
                btn.style.setProperty('min-height', '38px', 'important');
                btn.style.setProperty('max-height', '38px', 'important');
                btn.style.setProperty('border-radius', '10px', 'important');
                btn.style.setProperty('aspect-ratio', '1 / 1', 'important');
                btn.style.setProperty('padding', '0', 'important');
                btn.style.setProperty('-webkit-appearance', 'none', 'important');
                btn.style.setProperty('appearance', 'none', 'important');
            }
        });

        // 日期輸入框：禁止跳出鍵盤，只允許點選日曆
        doc.querySelectorAll('div[data-testid="stDateInput"] input').forEach(input => {
            if (!input.hasAttribute('readonly')) {
                input.setAttribute('readonly', 'readonly');
                input.setAttribute('inputmode', 'none');
            }
        });

        // 所有下拉選單（含日曆上方「切換年份／切換月份」）：禁止跳出鍵盤，只允許點選選項
        doc.querySelectorAll('input[role="combobox"]').forEach(input => {
            if (!input.hasAttribute('readonly')) {
                input.setAttribute('readonly', 'readonly');
                input.setAttribute('inputmode', 'none');
            }
        });
    }

    function optimizeMobileInputs() {
        // 1. 金額輸入框：維持一般文字鍵盤（不要用電話鍵盤，那個只有數字跟 +，沒有 -、*、/，
        //    無法輸入完整的加減乘除算式；一般鍵盤可以切換到符號頁打出完整運算式）

        fixCalendarButtons();
        
        // 2. 安全隱藏 Streamlit 平台浮標
        doc.querySelectorAll('a[href*="streamlit.app"], div[class*="viewerBadge"], [data-testid="stStatusWidget"], [data-testid="stToolbar"], #MainMenu, footer, header').forEach(el => {
            el.style.display = 'none';
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
        });
    }

    // ⚡ 用 MutationObserver 即時監看畫面變化：一旦 Streamlit 重新渲染出新的按鈕，馬上套用樣式，
    // 不用等下一次 setInterval，避免點擊後短暫「打回原型」的閃爍
    fixCalendarButtons();
    // ⚡ 效能：把短時間內大量的畫面變動合併成「每個畫面幀只處理一次」，避免明細多時每次重新渲染被連續觸發上百次
    let fixScheduled = false;
    const observer = new MutationObserver(() => {
        if (fixScheduled) return;
        fixScheduled = true;
        requestAnimationFrame(() => { fixScheduled = false; fixCalendarButtons(); });
    });
    observer.observe(doc.body, { childList: true, subtree: true });

    setInterval(optimizeMobileInputs, 1500); 
    </script>
    """,
    height=0, width=0
)

# ==========================================
# 🧠 金額算式解析輔助工具
# ==========================================
def normalize_math_text(text):
    """把口語／全形算式轉成程式算得動的寫法：1加1→1+1、三百減五十→300-50、10除以2→10/2"""
    import re
    s = str(text)
    for a, b in (("＋", "+"), ("－", "-"), ("−", "-"), ("–", "-"), ("＊", "*"), ("×", "*"), ("✕", "*"),
                 ("÷", "/"), ("／", "/"), ("．", "."), ("，", ""), (",", "")):
        s = s.replace(a, b)
    s = s.translate(str.maketrans("０１２３４５６７８９", "0123456789"))
    for w, o in (("乘以", "*"), ("除以", "/"), ("加上", "+"), ("減去", "-"), ("减去", "-"),
                 ("乘", "*"), ("除", "/"), ("加", "+"), ("減", "-"), ("减", "-")):
        s = s.replace(w, o)
    s = re.sub(r"(?<=\d)\s*[xX]\s*(?=\d)", "*", s)
    # 中文數字 → 阿拉伯數字（一百二十→120）
    s = re.sub(r"[%s]+" % _CN_NUM_CHARS, lambda m: str(_cn_to_int(m.group(0))), s)
    return s

def parse_math_expr(expr_str):
    """金額欄位的算式計算：支援 + - * /，也支援口說的「1加1」「三百減五十」「10除以2」"""
    try:
        cleaned = "".join(c for c in normalize_math_text(expr_str) if c in "0123456789+-*/. ")
        if not cleaned.strip() or "**" in cleaned:
            return 0.0
        return float(eval(cleaned))
    except Exception:
        return 0.0

def _send_line_broadcast(message):
    """實際發送 LINE 通知的動作，丟到背景執行緒跑，不卡住畫面"""
    try:
        token = st.secrets["line"]["channel_access_token"]
    except Exception:
        return
    try:
        requests.post(
            "https://api.line.me/v2/bot/message/broadcast",
            headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
            json={"messages": [{"type": "text", "text": message}]},
            timeout=6
        )
    except Exception:
        pass

def send_line_notification(message):
    """依照設定決定要不要發送 LINE 記帳通知（非同步，不影響記帳速度）"""
    if st.session_state.get("line_notify_enabled", False):
        threading.Thread(target=_send_line_broadcast, args=(message,), daemon=True).start()

# ==========================================
# 3. Session State 初始化預設值
# ==========================================
today_date = date.today()
if "start_date" not in st.session_state: st.session_state.start_date = date(today_date.year, today_date.month, 1)
if "end_date" not in st.session_state: st.session_state.end_date = date(today_date.year, today_date.month, calendar.monthrange(today_date.year, today_date.month)[1])
if "members" not in st.session_state: st.session_state.members = ["🐱 鼠寶", "🐱 熊寶"]
if "expense_categories" not in st.session_state: st.session_state.expense_categories = ["🍽️ 餐費", "🛋️ 居家日用", "🚗 交通費", "🏠 水電瓦斯網路費", "🎬 休閒娛樂", "🏥 醫療健康", "📦 其他"]
if "income_categories" not in st.session_state: st.session_state.income_categories = ["💰 薪資收入", "🎁 獎金紅包", "📈 投資理財", "🤝 副業兼職", "💵 其他收入"]
if "cal_selected_date" not in st.session_state: st.session_state.cal_selected_date = date.today()
if "filter_to_single_day" not in st.session_state: st.session_state.filter_to_single_day = False
if "category_filter" not in st.session_state: st.session_state.category_filter = "全部類別"
if "person_filter" not in st.session_state: st.session_state.person_filter = "全部成員"
if "keyword_search" not in st.session_state: st.session_state.keyword_search = ""
if "savings_goals" not in st.session_state: st.session_state.savings_goals = []
if "settlement_history" not in st.session_state: st.session_state.settlement_history = []
if "personal_budgets" not in st.session_state: st.session_state.personal_budgets = {}
if "e_form_reset_n" not in st.session_state: st.session_state.e_form_reset_n = 0
if "i_form_reset_n" not in st.session_state: st.session_state.i_form_reset_n = 0
if "line_notify_enabled" not in st.session_state: st.session_state.line_notify_enabled = False
if "temp_settle_extras" not in st.session_state: st.session_state.temp_settle_extras = []
if "memos" not in st.session_state: st.session_state.memos = [{"id": 1, "text": "確認下個月水電費轉帳帳號"}]
if "shopping_list" not in st.session_state: st.session_state.shopping_list = [{"id": 101, "item": "鮮奶 🥛"}]
# 新增功能：設定儲存狀態
if "category_budgets" not in st.session_state: st.session_state.category_budgets = {}
if "fixed_transactions" not in st.session_state: st.session_state.fixed_transactions = []
if "projects" not in st.session_state: st.session_state.projects = ["無"]
if "sync_error" not in st.session_state: st.session_state.sync_error = None

# ==========================================
# 4. 連接 Google Sheets & 絕對可靠的雲端同步機制
# ==========================================
conn = st.connection("gsheets", type=GSheetsConnection)

def _background_sync(final_df):
    """實際寫入 Google Sheets 的動作，丟到背景執行緒跑，不卡住畫面更新"""
    try:
        conn.update(data=final_df)
        st.cache_data.clear() # 🚀 儲存後強制清除快取
        st.session_state.sync_error = None
    except Exception as e:
        st.session_state.sync_error = str(e)

def save_and_sync():
    """準備好要寫入的資料後，交給背景執行緒非同步上傳，UI 立刻可以繼續、不必等待雲端回應"""
    settings_dict = {
        "members": st.session_state.members,
        "expense_categories": st.session_state.expense_categories,
        "income_categories": st.session_state.income_categories,
        "memos": st.session_state.memos,
        "shopping_list": st.session_state.shopping_list,
        "category_budgets": st.session_state.category_budgets,
        "fixed_transactions": st.session_state.fixed_transactions,
        "projects": st.session_state.projects,
        "savings_goals": st.session_state.savings_goals,
        "settlement_history": st.session_state.settlement_history,
        "personal_budgets": st.session_state.personal_budgets,
        "line_notify_enabled": st.session_state.line_notify_enabled
    }
    
    settings_df = pd.DataFrame([{
        "ID": "SYS_SETTINGS", "日期": "2099-12-31", "類型": "系統", 
        "類別": "系統", "項目": "設定檔", "金額": 0, 
        "記帳人": "系統", "備註": json.dumps(settings_dict, ensure_ascii=False),
        "結帳狀態": "", "結帳單號": "", "已同意人": "", "專案": ""
    }])
    
    df_core = st.session_state.expenses_df[st.session_state.expenses_df["ID"] != "SYS_SETTINGS"]
    final_df = pd.concat([df_core, settings_df], ignore_index=True)
    
    sync_thread = threading.Thread(target=_background_sync, args=(final_df,), daemon=True)
    add_script_run_ctx(sync_thread)  # 讓背景執行緒能安全存取 session_state
    sync_thread.start()

def trigger_auto_fixed_transactions():
    """獨立防撞檢查並觸發固定收支自動記帳"""
    try:
        today = date.today()
        current_ym = f"{today.year}-{today.month:02d}"
        triggered = False
        
        for ft in st.session_state.fixed_transactions:
            s_date_str = ft.get('start_date', '2000-01-01')
            e_date_str = ft.get('end_date', '2099-12-31')
            try: s_date = datetime.strptime(s_date_str, "%Y-%m-%d").date()
            except: s_date = date(2000, 1, 1)
            try: e_date = datetime.strptime(e_date_str, "%Y-%m-%d").date()
            except: e_date = date(2099, 12, 31)

            if s_date <= today <= e_date:
                if today.day >= ft.get('day', 1) and ft.get('last_month') != current_ym:
                    new_id = f"{'EXP' if ft.get('type')=='支出' else 'INC'}-AUTO-{int(datetime.now().timestamp()*1000)}"
                    new_row = pd.DataFrame([{
                        "ID": new_id, "日期": str(today), "類型": ft.get("type", "支出"), "類別": ft.get("category", ""),
                        "項目": f"🔄 {ft.get('item', '')}", "金額": float(ft.get("amount", 0)), "記帳人": ft.get("payer", ""),
                        "備註": "系統自動記帳", "結帳狀態": "未結帳", "結帳單號": "", "已同意人": "", "專案": "無"
                    }])
                    st.session_state.expenses_df = pd.concat([st.session_state.expenses_df, new_row], ignore_index=True)
                    ft['last_month'] = current_ym
                    triggered = True
                
        if triggered: save_and_sync()
    except Exception:
        pass 

def load_data_and_recover_settings():
    """從雲端載入資料，並還原設定檔"""
    try:
        df = conn.read(ttl="10m") 
        cols = ["ID", "日期", "類型", "類別", "項目", "金額", "記帳人", "備註", "結帳狀態", "結帳單號", "已同意人", "專案"]
        for c in cols:
            if c not in df.columns: df[c] = ""
        # 強制把所有「文字類」欄位轉成字串型態，避免空白欄位被 pandas 誤判成數字型態，
        # 導致之後寫入文字時被新版 pandas 的嚴格型態檢查擋下來報錯
        text_cols = ["ID", "日期", "類型", "類別", "項目", "記帳人", "備註", "結帳狀態", "結帳單號", "已同意人", "專案"]
        for c in text_cols:
            df[c] = df[c].fillna("").astype(str)
            df.loc[df[c].isin(["nan", "None", "NaN"]), c] = ""
        df["類型"] = df["類型"].replace("", "支出")
        df["金額"] = pd.to_numeric(df["金額"], errors="coerce").fillna(0)
        
        settings_row = df[df["ID"] == "SYS_SETTINGS"]
        if not settings_row.empty:
            try:
                settings = json.loads(settings_row["備註"].iloc[0])
                if "members" in settings: st.session_state.members = settings["members"]
                if "expense_categories" in settings: st.session_state.expense_categories = settings["expense_categories"]
                if "income_categories" in settings: st.session_state.income_categories = settings["income_categories"]
                if "memos" in settings: st.session_state.memos = settings["memos"]
                if "shopping_list" in settings: st.session_state.shopping_list = settings["shopping_list"]
                if "category_budgets" in settings: st.session_state.category_budgets = settings["category_budgets"]
                if "fixed_transactions" in settings: st.session_state.fixed_transactions = settings["fixed_transactions"]
                if "projects" in settings: st.session_state.projects = settings["projects"]
                if "savings_goals" in settings: st.session_state.savings_goals = settings["savings_goals"]
                if "settlement_history" in settings: st.session_state.settlement_history = settings["settlement_history"]
                if "personal_budgets" in settings: st.session_state.personal_budgets = settings["personal_budgets"]
                if "line_notify_enabled" in settings: st.session_state.line_notify_enabled = settings["line_notify_enabled"]
            except: pass
            
        st.session_state.expenses_df = df[df["ID"] != "SYS_SETTINGS"].copy()
        trigger_auto_fixed_transactions() 
    except Exception:
        st.session_state.expenses_df = pd.DataFrame(columns=["ID", "日期", "類型", "類別", "項目", "金額", "記帳人", "備註", "結帳狀態", "結帳單號", "已同意人", "專案"])

if "expenses_df" not in st.session_state:
    load_data_and_recover_settings()

# ⚠️ 檢查上一次背景同步是否失敗，若失敗則跳出警告提示（顯示一次後清除）
if st.session_state.get("sync_error"):
    st.toast(f"⚠️ 雲端同步失敗，資料僅暫存在畫面上，請檢查網路後重新操作一次：{st.session_state.sync_error}", icon="⚠️")
    st.session_state.sync_error = None

def pick_one(label, options, key, default=None):
    """單選按鈕組（取代下拉選單：點一下就選好，手機上不用展開清單，反應比 selectbox 快）。
    舊版 Streamlit 沒有 pills 時，自動退回橫向 radio。永遠回傳一個有效選項，不會是 None。"""
    options = list(options)
    if not options:
        return None
    if default not in options:
        default = options[0]
    if key in st.session_state and st.session_state[key] not in options:
        del st.session_state[key]
    if hasattr(st, "pills"):
        v = st.pills(label, options, selection_mode="single", default=default, key=key)
        return v if v in options else default
    return st.radio(label, options, index=options.index(default), horizontal=True, key=key)

def pick_choice(label, options, key, default=None, mode="popover", compact=False):
    """「點開才出現選項」版本：按鈕/摺疊列顯示目前選擇，點開後是一組按鈕，選了就更新。
    點開這一步只在手機上處理、瞬間出現；選擇用 on_change 回呼處理，不會多重跑一次。
    mode="popover"：獨立彈出視窗；mode="expander"：摺疊列（用在「已經在彈窗裡」的地方，因為彈窗裡不能再開彈窗）。
    compact=True：按鈕只顯示選到的值，標題另外放在上方小字。"""
    options = list(options)
    if not options:
        return None
    vkey = f"{key}__val"
    pkey = f"{key}__pill"
    if vkey not in st.session_state or st.session_state[vkey] not in options:
        st.session_state[vkey] = default if default in options else options[0]
    if pkey in st.session_state and st.session_state[pkey] not in options:
        del st.session_state[pkey]

    def _cb():
        v = st.session_state.get(pkey)
        if v in options:
            st.session_state[vkey] = v

    cur = st.session_state[vkey]
    if compact:
        st.caption(label)
    text = cur if compact else f"{label}：{cur}"
    box = st.popover(text, use_container_width=True) if mode == "popover" else st.expander(text, expanded=False)
    with box:
        if hasattr(st, "pills"):
            st.pills(label, options, selection_mode="single", default=cur, key=pkey, on_change=_cb, label_visibility="collapsed")
        else:
            st.radio(label, options, index=options.index(cur), horizontal=True, key=pkey, on_change=_cb, label_visibility="collapsed")
    return st.session_state[vkey]

# ==========================================
# ⚡ 效能：圖表與日期解析快取（資料沒變就不重算、不重畫）
# ==========================================
def with_date_dt(df):
    """回傳多一欄「日期_dt」（date 型態）的副本；空表直接回傳"""
    out = df.copy()
    if not out.empty:
        out["日期_dt"] = pd.to_datetime(out["日期"], errors="coerce").dt.date
    return out

@st.cache_data(show_spinner=False)
def build_trend_fig(df, trend_type, trend_person, trend_granularity, trend_item="全部項目"):
    """歷年/月趨勢圖：回傳 plotly 圖或 None（無資料）。df 只含必要欄位，資料沒變就直接用快取"""
    d = df.copy()
    d["日期_dt"] = pd.to_datetime(d["日期"], errors="coerce")
    if trend_person != "全部成員":
        d = d[d["記帳人"] == trend_person]
    if trend_granularity == "以年為區間":
        d["期間"] = d["日期_dt"].dt.year.astype(str)
    else:
        d["期間"] = d["日期_dt"].dt.strftime("%Y-%m")
    if trend_type == "淨額（收入-支出）":
        inc_sum = d[d["類型"] == "收入"].groupby("期間")["金額"].sum()
        exp_sum = d[d["類型"] == "支出"].groupby("期間")["金額"].sum()
        data = inc_sum.subtract(exp_sum, fill_value=0).reset_index()
        data.columns = ["期間", "金額"]
        bar_color = "#558B6E"
    else:
        d = d[d["類型"] == trend_type]
        bar_color = "#F5A623" if trend_type == "支出" else "#558B6E"
        if trend_item == "各項目比較":
            # 每個分類一種顏色，同一年/月的各分類堆疊在一起，可看歷年各項目的花費變化
            data = d.groupby(["期間", "類別"])["金額"].sum().reset_index().sort_values("期間")
            if data.empty:
                return None
            fig = px.bar(data, x="期間", y="金額", color="類別", barmode="stack",
                         color_discrete_sequence=["#F5A623", "#E07A5F", "#558B6E", "#FFC857", "#C2410C", "#81B29A", "#F2CC8F", "#B56576", "#6D9DC5", "#A9895C"])
            fig.update_layout(font=dict(size=13), paper_bgcolor="rgba(0,0,0,0)", plot_bgcolor="rgba(0,0,0,0)", xaxis_title="", yaxis_title="",
                              legend=dict(orientation="h", y=-0.25, x=0.5, xanchor="center", title_text=""))
            return fig
        if trend_item not in ("全部項目",):
            d = d[d["類別"] == trend_item]   # 只看某一個分類（項目）的歷年變化
        data = d.groupby("期間")["金額"].sum().reset_index()
    data = data.sort_values("期間")
    if data.empty:
        return None
    fig = px.bar(data, x="期間", y="金額", text_auto=',.0f', color_discrete_sequence=[bar_color])
    fig.update_layout(font=dict(size=13), paper_bgcolor="rgba(0,0,0,0)", plot_bgcolor="rgba(0,0,0,0)", xaxis_title="", yaxis_title="")
    return fig

@st.cache_data(show_spinner=False)
def build_period_charts(df, chart_start, chart_end):
    """圓餅圖／分類長條圖／專案長條圖：回傳 [(標題, 圖)]，沒支出回傳 None，區間無資料回傳 []"""
    d = df.copy()
    d["日期_dt"] = pd.to_datetime(d["日期"], errors="coerce").dt.date
    d = d[(d["日期_dt"] >= chart_start) & (d["日期_dt"] <= chart_end)]
    if d.empty:
        return []
    exp_df = d[d["類型"] == "支出"]
    if exp_df.empty:
        return None
    out = []
    fig_pie = px.pie(exp_df, names="類別", values="金額", hole=0.45, color_discrete_sequence=["#F5A623", "#FFC857", "#E4572E", "#C2410C", "#FFD37D"])
    fig_pie.update_layout(font=dict(size=14), legend=dict(orientation="h", y=-0.15, x=0.5, xanchor="center"), paper_bgcolor="rgba(0,0,0,0)")
    out.append(("🍕 支出類別比例", fig_pie))
    cat_sum = exp_df.groupby("類別")["金額"].sum().reset_index().sort_values(by="金額", ascending=False)
    fig_bar = px.bar(cat_sum, x="類別", y="金額", color_discrete_sequence=["#F5A623"], text_auto=',.0f')
    fig_bar.update_layout(font=dict(size=14), paper_bgcolor="rgba(0,0,0,0)", plot_bgcolor="rgba(0,0,0,0)", xaxis_title="", yaxis_title="")
    out.append(("📊 各分類累積支出", fig_bar))
    proj_exp = exp_df[(exp_df["專案"].notna()) & (exp_df["專案"] != "無") & (exp_df["專案"] != "")]
    if not proj_exp.empty:
        proj_sum = proj_exp.groupby("專案")["金額"].sum().reset_index().sort_values(by="金額", ascending=False)
        fig_proj = px.bar(proj_sum, x="專案", y="金額", text_auto=',.0f', color_discrete_sequence=["#E07A5F"])
        fig_proj.update_layout(font=dict(size=14), paper_bgcolor="rgba(0,0,0,0)", plot_bgcolor="rgba(0,0,0,0)", xaxis_title="", yaxis_title="")
        out.append(("🎯 專案目標花費統計", fig_proj))
    return out

@st.dialog("✏️ 編輯紀錄")
def edit_record_dialog(rec_id):
    """整頁只在點下 ✏️ 時才建立「一個」編輯表單，不再替每一筆明細各建一個（明細愈多愈慢的主因）"""
    match = st.session_state.expenses_df[st.session_state.expenses_df["ID"] == rec_id]
    if match.empty:
        st.warning("找不到這筆紀錄，可能已被刪除。")
        return
    row = match.iloc[0]
    try:
        r_date = datetime.strptime(row["日期"], "%Y-%m-%d")
    except Exception:
        r_date = datetime.now()
    display_amt = int(row["金額"]) if row["金額"] % 1 == 0 else row["金額"]
    with st.form(f"edit_form_{rec_id}"):
        e_date_val = st.date_input("日期", r_date)
        e_type_val = st.radio("類型", ["支出", "收入"], index=0 if row["類型"] == "支出" else 1, horizontal=True)
        cats = st.session_state.expense_categories if e_type_val == "支出" else st.session_state.income_categories
        cat_idx = cats.index(row["類別"]) if row["類別"] in cats else 0
        e_cat_val = st.selectbox("分類", cats, index=cat_idx)
        e_item_val = st.text_input("項目", value=row["項目"])
        e_amt_val_str = st.text_input("金額 (支援算式)", value=str(display_amt))
        p_val = row.get("專案", "無")
        if pd.isna(p_val) or p_val == "": p_val = "無"
        proj_idx = st.session_state.projects.index(p_val) if p_val in st.session_state.projects else 0
        e_proj_val = st.selectbox("專案標籤", st.session_state.projects, index=proj_idx)
        mem_idx = st.session_state.members.index(row["記帳人"]) if row["記帳人"] in st.session_state.members else 0
        e_payer_val = st.selectbox("成員", st.session_state.members, index=mem_idx)
        e_note_val = st.text_input("備註", value=row["備註"])
        if st.form_submit_button("儲存修改", type="primary", use_container_width=True):
            st.toast("💾 儲存中...", icon="⏳")
            e_amt_val = parse_math_expr(e_amt_val_str)
            edit_mask = st.session_state.expenses_df["ID"] == rec_id
            # 一欄一欄分開寫，避免新版 pandas 對混合型態 dtype 的嚴格檢查報錯
            st.session_state.expenses_df.loc[edit_mask, "日期"] = str(e_date_val)
            st.session_state.expenses_df.loc[edit_mask, "類型"] = e_type_val
            st.session_state.expenses_df.loc[edit_mask, "類別"] = e_cat_val
            st.session_state.expenses_df.loc[edit_mask, "項目"] = e_item_val
            st.session_state.expenses_df.loc[edit_mask, "金額"] = float(e_amt_val)
            st.session_state.expenses_df.loc[edit_mask, "記帳人"] = e_payer_val
            st.session_state.expenses_df.loc[edit_mask, "備註"] = e_note_val
            st.session_state.expenses_df.loc[edit_mask, "專案"] = str(e_proj_val) if e_proj_val != "無" else ""
            save_and_sync()
            st.rerun()

# ==========================================
# 4.5 記支出／記收入彈窗
# ==========================================
@st.fragment
def expense_entry_fragment():
    st.markdown("### 💸 新增支出")
    e_n = st.session_state.e_form_reset_n
    e_payer = pick_choice("付款人", st.session_state.members, key="e_payer_ch", mode="expander")
    e_cat = pick_choice("支出分類", st.session_state.expense_categories, key="e_cat_ch", mode="expander")
    with st.form("e_entry_form", clear_on_submit=False):
        e_date = st.date_input("支出日期", st.session_state.cal_selected_date, key="e_date_input")
        e_item = st.text_input("消費項目", placeholder="例如：麵包", key=f"e_item_input_{e_n}")
        e_amount_str = st.text_input("金額 ($)", key=f"e_amount_str_input_{e_n}", placeholder="可輸入算式，如 120+35")
        e_proj = pick_one("專案目標 (選填)", st.session_state.projects, key="e_proj_pick")
        e_note = st.text_input("備註 (非必填)", key=f"e_note_input_{e_n}")
        if st.form_submit_button("確認新增", type="primary", use_container_width=True):
            e_amount = parse_math_expr(e_amount_str)
            new_row = pd.DataFrame([{"ID": f"EXP-{int(datetime.now().timestamp()*1000)}", "日期": str(e_date), "類型": "支出", "類別": str(e_cat), "項目": e_item.strip() if e_item else "未填寫", "金額": float(e_amount), "記帳人": str(e_payer), "備註": str(e_note), "結帳狀態": "未結帳", "結帳單號": "", "已同意人": "", "專案": str(e_proj) if e_proj != "無" else ""}])
            st.session_state.expenses_df = pd.concat([st.session_state.expenses_df, new_row], ignore_index=True)
            save_and_sync()
            send_line_notification(f"💸 {e_payer} 新增了一筆支出\n{e_cat}｜{e_item.strip() if e_item else '未填寫'}\n金額：${e_amount:,.0f}")
            st.session_state.e_form_reset_n += 1  # 換一個全新 key，強制輸入框重新生成、真正清空畫面
            st.toast("🎉 支出新增成功！可以接著輸入下一筆")
            st.rerun(scope="fragment")  # 只重跑這個彈窗，不動整頁，才能秒速接著輸入下一筆

@st.fragment
def income_entry_fragment():
    st.markdown("### ✨ 新增收入")
    i_n = st.session_state.i_form_reset_n
    i_receiver = pick_choice("收款人", st.session_state.members, key="i_receiver_ch", mode="expander")
    i_cat = pick_choice("收入分類", st.session_state.income_categories, key="i_cat_ch", mode="expander")
    with st.form("i_entry_form", clear_on_submit=False):
        i_date = st.date_input("收入日期", st.session_state.cal_selected_date, key="i_date_input")
        i_item = st.text_input("收入項目", placeholder="例如：薪資", key=f"i_item_input_{i_n}")
        i_amount_str = st.text_input("金額 ($)", key=f"i_amount_str_input_{i_n}", placeholder="可輸入算式，如 1000+500")
        i_proj = pick_one("專案目標 (選填)", st.session_state.projects, key="i_proj_pick")
        i_note = st.text_input("備註 (非必填)", key=f"i_note_input_{i_n}")
        if st.form_submit_button("確認新增", type="primary", use_container_width=True):
            i_amount = parse_math_expr(i_amount_str)
            new_row = pd.DataFrame([{"ID": f"INC-{int(datetime.now().timestamp()*1000)}", "日期": str(i_date), "類型": "收入", "類別": str(i_cat), "項目": i_item.strip() if i_item else "未填寫", "金額": float(i_amount), "記帳人": str(i_receiver), "備註": str(i_note), "結帳狀態": "未結帳", "結帳單號": "", "已同意人": "", "專案": str(i_proj) if i_proj != "無" else ""}])
            st.session_state.expenses_df = pd.concat([st.session_state.expenses_df, new_row], ignore_index=True)
            save_and_sync()
            send_line_notification(f"✨ {i_receiver} 新增了一筆收入\n{i_cat}｜{i_item.strip() if i_item else '未填寫'}\n金額：${i_amount:,.0f}")
            st.session_state.i_form_reset_n += 1  # 換一個全新 key，強制輸入框重新生成、真正清空畫面
            st.toast("🎉 收入新增成功！可以接著輸入下一筆")
            st.rerun(scope="fragment")  # 只重跑這個彈窗，不動整頁，才能秒速接著輸入下一筆

# ==========================================
# 🎤 語音／文字快速記帳（Siri 捷徑 → 開啟網址 ?voice=文字 → 解析後顯示確認卡 → 按確認才寫入）
# ==========================================
_CN_DIGIT = {"零": 0, "〇": 0, "一": 1, "二": 2, "兩": 2, "三": 3, "四": 4, "五": 5, "六": 6, "七": 7, "八": 8, "九": 9}
_CN_UNIT = {"十": 10, "百": 100, "千": 1000}
_CN_NUM_CHARS = "零〇一二兩三四五六七八九十百千萬"

def _cn_to_int(s):
    """中文數字轉整數：一百二十→120、三千五→3500、兩萬→20000、一百五→150"""
    total = section = num = 0
    last_unit = None
    for ch in s:
        if ch in _CN_DIGIT:
            num = _CN_DIGIT[ch]
        elif ch in _CN_UNIT:
            section += (num if num else 1) * _CN_UNIT[ch]
            num = 0
            last_unit = _CN_UNIT[ch]
        elif ch == "萬":
            section += num
            total += (section if section else 1) * 10000
            section = num = 0
            last_unit = None
    if num and last_unit in (100, 1000) and len(s) >= 2 and s[-2] in "百千":
        num = num * (last_unit // 10)  # 「一百五」= 150
    return total + section + num

_VOICE_EXPENSE_RULES = [
    ("餐", ["早餐", "午餐", "晚餐", "宵夜", "早午餐", "吃", "飯", "餐", "飲料", "咖啡", "便當", "麵", "點心", "麥當勞", "手搖", "火鍋"]),
    ("交通", ["捷運", "公車", "計程車", "加油", "油錢", "停車", "高鐵", "火車", "uber", "交通", "機票", "車票"]),
    ("日用", ["日用", "衛生紙", "洗衣", "清潔", "家具", "雜貨", "超市", "全聯", "costco", "好市多", "家樂福", "洗髮", "牙膏", "充電器", "電器", "家電", "線材", "配件", "電池", "燈泡", "收納", "鍋", "碗", "3c", "手機殼", "延長線"]),
    ("水電", ["水費", "電費", "瓦斯", "網路費", "電信", "手機費", "房租", "管理費"]),
    ("娛樂", ["電影", "遊戲", "旅遊", "唱歌", "娛樂", "訂閱", "netflix", "演唱會", "門票"]),
    ("醫療", ["看醫生", "藥", "牙醫", "掛號", "診所", "醫院", "醫療", "健檢"]),
]
_VOICE_INCOME_RULES = [
    ("薪資", ["薪水", "薪資", "月薪", "發薪"]),
    ("獎金", ["獎金", "紅包", "年終", "禮金"]),
    ("投資", ["股利", "股息", "投資", "利息", "配息"]),
    ("兼職", ["兼職", "副業", "接案", "外快"]),
]
_VOICE_INCOME_WORDS = ["收入", "薪水", "薪資", "獎金", "紅包", "領到", "收到", "賺", "進帳", "股利", "股息", "利息", "入帳"]

def _pick_category(cats, rules, text):
    """依關鍵字規則，在使用者「實際擁有的分類」裡找出最符合的；找不到就用「其他」或第一個"""
    low = text.lower()
    for frag, kws in rules:
        if any(k in low for k in kws):
            for c in cats:
                if frag in c:
                    return c
    for c in cats:
        if "其他" in c:
            return c
    return cats[0] if cats else ""

def parse_voice_text(text, members, expense_cats, income_cats, today=None):
    """把「今天鼠寶支付晚餐費用100元」解析成 日期／成員／類型／分類／項目／金額。純函式，方便測試"""
    import re
    today = today or date.today()
    raw = (text or "").strip()
    work = raw.replace("，", " ").replace(",", "").replace("。", " ")
    notes = []

    # 日期
    d = today
    m1 = re.search(r"(\d{1,2})\s*月\s*(\d{1,2})\s*[日號号]", work)
    m2 = re.search(r"(?<!\d)(\d{1,2})\s*[/／]\s*(\d{1,2})(?!\d)", work)
    date_span = None
    if "大前天" in work:
        d = today - timedelta(days=3); date_span = "大前天"
    elif "前天" in work:
        d = today - timedelta(days=2); date_span = "前天"
    elif "昨天" in work or "昨日" in work:
        d = today - timedelta(days=1); date_span = "昨天" if "昨天" in work else "昨日"
    elif "今天" in work or "今日" in work:
        date_span = "今天" if "今天" in work else "今日"
    elif m1 or m2:
        mm = m1 or m2
        try:
            d = date(today.year, int(mm.group(1)), int(mm.group(2)))
            date_span = mm.group(0)
        except ValueError:
            notes.append("日期看不懂，已用今天")
    if date_span:
        work = work.replace(date_span, " ", 1)

    # 金額（優先「數字＋元/塊」，其次中文數字＋元/塊，最後取最後一個數字）
    amount, amt_span = None, None
    _NUM = r"(?:\d+(?:\.\d+)?|[%s]+)" % _CN_NUM_CHARS
    _OP = r"(?:\+|＋|加上|加|-|－|減去|减去|減|减|\*|＊|×|乘以|乘|÷|／|/|除以|除|[xX](?=\s*\d))"
    m_expr = re.search(r"[$＄]?\s*" + _NUM + r"(?:\s*" + _OP + r"\s*" + _NUM + r")+\s*(?:元|塊|块|圓|圆)?", work)
    if m_expr:
        val = parse_math_expr(m_expr.group(0))
        if val and val > 0:
            amount, amt_span = float(val), m_expr.group(0)
    ma = None if amt_span else re.search(r"(?:NT)?\s*[$＄]\s*(\d+(?:\.\d+)?)", work) or re.search(r"(\d+(?:\.\d+)?)\s*(?:元|塊|块|圓|圆|NT\$?|台幣)", work)
    if amt_span:
        pass
    elif ma:
        amount, amt_span = float(ma.group(1)), ma.group(0)
    else:
        mc = re.search(r"([%s]+)\s*(?:元|塊|块|圓|圆)" % _CN_NUM_CHARS, work)
        if mc:
            amount, amt_span = float(_cn_to_int(mc.group(1))), mc.group(0)
        else:
            nums = list(re.finditer(r"\d+(?:\.\d+)?", work))
            if nums:
                amount, amt_span = float(nums[-1].group(0)), nums[-1].group(0)
            else:
                mc2 = re.search(r"([%s]{2,})" % _CN_NUM_CHARS, work)
                if mc2:
                    amount, amt_span = float(_cn_to_int(mc2.group(1))), mc2.group(1)
    if amt_span:
        work = work.replace(amt_span, " ", 1)
    if not amount:
        notes.append("沒聽到金額，請手動補上")
        amount = 0.0

    # 成員：比對時忽略名字裡的表情符號、空白（例如成員叫「🐹 鼠寶」，講「鼠寶」也要對得到）
    payer = None
    cores = [(m, re.sub(r"[^\w\u4e00-\u9fff]", "", m)) for m in members]
    for m, core in sorted(cores, key=lambda x: len(x[1]), reverse=True):
        if core and core in work:
            payer = m
            work = work.replace(core, " ", 1)
            break
    if payer is None:
        # 沒對到任何成員：把句首「某某＋動詞」的某某當作講話者，從項目中移除，並提醒使用者
        ms = re.match(r"\s*(\S{2,4}?)(?=支付|付款|買|付|花|刷|吃|用)", work)
        if ms:
            notes.append(f"聽到「{ms.group(1)}」，但成員清單裡沒有這個名字，請確認成員")
            work = work.replace(ms.group(1), " ", 1)
        else:
            notes.append("沒聽到是誰付的，請確認成員")
        payer = members[0] if members else ""

    # 類型與分類
    is_income = any(w in raw for w in _VOICE_INCOME_WORDS)
    rtype = "收入" if is_income else "支出"
    cats = income_cats if is_income else expense_cats
    rules = _VOICE_INCOME_RULES if is_income else _VOICE_EXPENSE_RULES
    category = _pick_category(cats, rules, raw)

    # 項目：去掉動詞、贅詞後剩下的字
    item = re.sub(r"(支付|付款|付了|花費|花了|買了|刷了|刷卡|記一筆|記帳|新增一筆|新增|一筆|總共|共計|費用|金額|收入|收到|領到|入帳|，|：|:|\.)", " ", work)
    item = re.sub(r"(^|\s)[付花買刷用的了給]+(?=\S)", " ", item)
    item = re.sub(r"\s+", "", item).strip("的了")
    if not item:
        item = "未填寫"
    return {"type": rtype, "date": d, "payer": payer, "category": category, "item": item, "amount": amount, "notes": notes}

def _clear_voice_param():
    try:
        if "voice" in st.query_params:
            del st.query_params["voice"]
    except Exception:
        pass
    st.session_state.voice_pending = ""
    st.session_state.voice_input_n = st.session_state.get("voice_input_n", 0) + 1  # 換新 key，輸入框下次就是空的

def render_voice_card():
    """若有待確認的語音文字（網址帶 ?voice=… 或手動輸入），顯示解析結果讓使用者確認後才寫入"""
    import hashlib
    text = st.session_state.get("voice_pending") or st.query_params.get("voice", "")
    if isinstance(text, list):
        text = text[0] if text else ""
    text = (text or "").strip()
    if not text:
        return
    parsed = parse_voice_text(text, st.session_state.members, st.session_state.expense_categories, st.session_state.income_categories)
    sig = hashlib.md5(text.encode("utf-8")).hexdigest()[:8]
    with st.container(border=True):
        st.markdown(f"<div style='font-size:15px; font-weight:900; color:#C2410C;'>🎤 語音記帳確認</div><div style='font-size:13px; color:#8A5A2B; margin:4px 0 8px 0;'>聽到的內容：「{text}」</div>", unsafe_allow_html=True)
        for n in parsed["notes"]:
            st.warning(n)
        rtype = pick_one("類型", ["支出", "收入"], key=f"v_type_{sig}", default=parsed["type"])
        cats = st.session_state.expense_categories if rtype == "支出" else st.session_state.income_categories
        with st.form(f"voice_form_{sig}"):
            v_date = st.date_input("日期", parsed["date"], key=f"v_date_{sig}")
            v_payer = pick_one("成員", st.session_state.members, key=f"v_payer_{sig}", default=parsed["payer"])
            default_cat = parsed["category"] if parsed["type"] == rtype else _pick_category(cats, _VOICE_EXPENSE_RULES if rtype == "支出" else _VOICE_INCOME_RULES, text)
            v_cat = pick_one("分類", cats, key=f"v_cat_{sig}_{rtype}", default=default_cat)
            v_item = st.text_input("項目", value=parsed["item"], key=f"v_item_{sig}")
            v_amt = st.text_input("金額 ($)", value=str(int(parsed["amount"])) if parsed["amount"] % 1 == 0 else str(parsed["amount"]), key=f"v_amt_{sig}")
            c1, c2 = st.columns(2)
            ok = c1.form_submit_button("✅ 確認新增", type="primary", use_container_width=True)
            cancel = c2.form_submit_button("取消", use_container_width=True)
        if cancel:
            _clear_voice_param()
            st.rerun()
        if ok:
            amount = parse_math_expr(v_amt)
            if not amount or amount <= 0:
                st.error("金額要大於 0")
                return
            prefix = "EXP" if rtype == "支出" else "INC"
            new_row = pd.DataFrame([{"ID": f"{prefix}-{int(datetime.now().timestamp()*1000)}", "日期": str(v_date), "類型": rtype, "類別": str(v_cat),
                                     "項目": v_item.strip() or "未填寫", "金額": float(amount), "記帳人": str(v_payer), "備註": "語音記帳",
                                     "結帳狀態": "未結帳", "結帳單號": "", "已同意人": "", "專案": ""}])
            st.session_state.expenses_df = pd.concat([st.session_state.expenses_df, new_row], ignore_index=True)
            save_and_sync()
            icon = "💸" if rtype == "支出" else "✨"
            send_line_notification(f"{icon} {v_payer} 新增了一筆{rtype}\n{v_cat}｜{v_item.strip() or '未填寫'}\n金額：${amount:,.0f}")
            st.toast("🎉 已新增！")
            _clear_voice_param()
            st.rerun()

# ==========================================
# 5. 主選單 Header & 分頁
# ==========================================
st.markdown("<h2 style='color:#C2410C; font-weight:900; margin-bottom:10px;'>🏠 小窩記帳 🐾</h2>", unsafe_allow_html=True)

render_voice_card()  # 有待確認的語音／文字記帳時，在所有分頁上方顯示確認卡

tab_home, tab_charts, tab_memo, tab_shopping, tab_settings = st.tabs([
    "🏠 主頁", "📊 圖表", "💬 備忘", "🛒 購物", "⚙️ 設定"
])

# ==========================================
# TAB 1: 🏠 主頁記帳
# ==========================================
with tab_home:
    # 📌 置頂區塊：緊湊日曆 (含獨立年份、月份選單)
    with st.container(border=True):
        st.markdown("<span class='sticky-marker'></span>", unsafe_allow_html=True)
        
        # ⚡ 年月切換：點「切換年月」彈出小視窗（開啟不用連線、瞬間出現），裡面用按鈕選年與月。
        # 用 on_change 回呼在重新執行「之前」就更新日期，不會多重跑一次
        def _on_cal_change():
            cur = st.session_state.cal_selected_date
            y_txt = st.session_state.get("cal_year_pick")
            m_txt = st.session_state.get("cal_month_pick")
            y = int(y_txt[:-1]) if y_txt else cur.year
            m = int(m_txt[:-1]) if m_txt else cur.month
            st.session_state.cal_selected_date = date(y, m, 1)

        cal_head_1, cal_head_2 = st.columns([1.5, 1.2])
        with cal_head_1:
            st.markdown(f"<div style='font-weight:900; font-size:19px; color:#3D322C; padding-top:4px;'>📅 {st.session_state.cal_selected_date.strftime('%Y年%m月')}</div>", unsafe_allow_html=True)
        with cal_head_2:
            with st.popover("切換年月", use_container_width=True):
                _cur = st.session_state.cal_selected_date
                _years = [f"{y}年" for y in range(2020, 2035)]
                _months = [f"{m}月" for m in range(1, 13)]
                if hasattr(st, "pills"):
                    st.pills("年", _years, selection_mode="single", default=f"{_cur.year}年", key="cal_year_pick", on_change=_on_cal_change)
                    st.pills("月", _months, selection_mode="single", default=f"{_cur.month}月", key="cal_month_pick", on_change=_on_cal_change)
                else:
                    st.radio("年", _years, index=_years.index(f"{_cur.year}年"), horizontal=True, key="cal_year_pick", on_change=_on_cal_change)
                    st.radio("月", _months, index=_cur.month - 1, horizontal=True, key="cal_month_pick", on_change=_on_cal_change)
        sel_year = st.session_state.cal_selected_date.year
        sel_month = st.session_state.cal_selected_date.month

        w_cols = st.columns(7)
        for idx, w_name in enumerate(["日", "一", "二", "三", "四", "五", "六"]):
            w_cols[idx].markdown(f"<div style='text-align:center; font-size:12px; color:#A9895C; font-weight:800;'>{w_name}</div>", unsafe_allow_html=True)

        cal = calendar.Calendar(firstweekday=6)
        for week in cal.monthdayscalendar(int(sel_year), int(sel_month)):
            cols = st.columns(7)
            for day_idx, day_num in enumerate(week):
                if day_num == 0:
                    cols[day_idx].write("")
                else:
                    curr_d = date(int(sel_year), int(sel_month), day_num)
                    btn_type = "primary" if curr_d == st.session_state.cal_selected_date else "secondary"
                    if cols[day_idx].button(str(day_num), key=f"c_day_{curr_d}", type=btn_type):
                        st.session_state.cal_selected_date = curr_d
                        st.session_state.filter_to_single_day = True
                        st.rerun()

    # 🍵 三大功能按鈕區塊
    with st.container(border=False):
        top_col1, top_col2, top_col3 = st.columns(3)
        with top_col1:
            with st.popover("💸 記支出", use_container_width=True):
                expense_entry_fragment()
        with top_col2:
            with st.popover("✨ 記收入", use_container_width=True):
                income_entry_fragment()
        with top_col3:
            with st.popover("🐾 算算帳", use_container_width=True):
                st.markdown("### 🐾 結帳專區")

                # 📅 結帳區間選擇：本月 / 自訂月份 / 自訂日期區間
                period_mode = pick_one("結帳區間", ["本月", "自訂月份", "自訂日期區間"], key="settle_period_pick")
                today = date.today()
                if period_mode == "本月":
                    p_start = date(today.year, today.month, 1)
                    p_end = date(today.year, today.month, calendar.monthrange(today.year, today.month)[1])
                elif period_mode == "自訂月份":
                    year_opts = [f"{y}年" for y in range(today.year - 4, today.year + 2)]
                    month_opts = [f"{m}月" for m in range(1, 13)]
                    sel_y = int(pick_one("年", year_opts, key="settle_year_pick", default=f"{today.year}年")[:-1])
                    sel_m = int(pick_one("月", month_opts, key="settle_month_pick", default=f"{today.month}月")[:-1])
                    p_start = date(sel_y, sel_m, 1)
                    p_end = date(sel_y, sel_m, calendar.monthrange(sel_y, sel_m)[1])
                else:
                    p_range = st.date_input("選擇日期區間", value=(date(today.year, today.month, 1), today), key="settle_custom_range")
                    if isinstance(p_range, tuple) and len(p_range) == 2:
                        p_start, p_end = p_range
                    elif isinstance(p_range, tuple) and len(p_range) == 1:
                        p_start = p_end = p_range[0]
                    else:
                        p_start = p_end = today

                df_all = st.session_state.expenses_df.copy()
                if not df_all.empty:
                    df_all["日期_dt"] = pd.to_datetime(df_all["日期"]).dt.date
                    settle_candidates = df_all[(df_all["結帳狀態"] != "已結帳") & (df_all["日期_dt"] >= p_start) & (df_all["日期_dt"] <= p_end)]
                else:
                    settle_candidates = df_all

                st.markdown(f"**區間內待結帳：{len(settle_candidates)} 筆**（{p_start} ~ {p_end}）")
                if not settle_candidates.empty:
                    with st.expander("查看帳本明細", expanded=False):
                        for _, row in settle_candidates.sort_values("日期").iterrows():
                            note_str = f"（{row['備註']}）" if row.get("備註") else ""
                            amt_sign = "+" if row["類型"] == "收入" else "-"
                            st.markdown(f"<div style='font-size:12px; padding:3px 0; border-bottom:1px dashed #F5DFAE;'>{row['日期']} · {row['項目']} {amt_sign}${row['金額']:,.0f}（{row['記帳人']}）{note_str}</div>", unsafe_allow_html=True)

                st.markdown("---")
                st.markdown("**➕ 額外項目**（不在帳本內、但要一起結帳計算的金額）")
                with st.form("add_extra_settle_item", clear_on_submit=True):
                    ex_desc = st.text_input("項目說明", placeholder="例如：代墊的計程車費")
                    ex_col1, ex_col2 = st.columns(2)
                    ex_amount = ex_col1.number_input("金額", min_value=0.0, step=10.0)
                    ex_type = pick_one("類型", ["支出", "收入"], key="settle_ex_type_pick")
                    ex_col3, ex_col4 = st.columns(2)
                    ex_payer = pick_one("由誰支付/收取", st.session_state.members, key="settle_ex_payer_pick")
                    ex_note = ex_col4.text_input("備註 (選填)")
                    if st.form_submit_button("加入結帳清單", use_container_width=True):
                        if ex_desc and ex_amount > 0:
                            st.session_state.temp_settle_extras.append({
                                "id": int(datetime.now().timestamp()*1000), "desc": ex_desc.strip(), "amount": float(ex_amount),
                                "type": ex_type, "payer": ex_payer, "note": ex_note.strip()
                            })
                            st.rerun()

                if st.session_state.temp_settle_extras:
                    for ex in list(st.session_state.temp_settle_extras):
                        exc1, exc2, exc3 = st.columns([3, 1.3, 0.7])
                        note_suffix = f"（{ex['note']}）" if ex.get("note") else ""
                        amt_sign = "+" if ex["type"] == "收入" else "-"
                        exc1.markdown(f"<div style='font-size:12px;'>{ex['desc']}{note_suffix}<br><span style='color:#A9895C;'>{ex['payer']}</span></div>", unsafe_allow_html=True)
                        exc2.markdown(f"<div style='font-size:13px; text-align:right; margin-top:6px;'>{amt_sign}${ex['amount']:,.0f}</div>", unsafe_allow_html=True)
                        if exc3.button("✕", key=f"del_extra_{ex['id']}"):
                            st.session_state.temp_settle_extras.remove(ex)
                            st.rerun()

                # 💰 計算各成員應付/應收（依支出 AA 平分）
                member_paid = {m: 0.0 for m in st.session_state.members}
                total_expense_pool = 0.0
                for _, row in settle_candidates.iterrows():
                    if row["記帳人"] in member_paid and row["類型"] == "支出":
                        member_paid[row["記帳人"]] += row["金額"]
                        total_expense_pool += row["金額"]
                for ex in st.session_state.temp_settle_extras:
                    if ex["payer"] in member_paid and ex["type"] == "支出":
                        member_paid[ex["payer"]] += ex["amount"]
                        total_expense_pool += ex["amount"]

                n_members = len(st.session_state.members)
                fair_share = total_expense_pool / n_members if n_members else 0

                st.markdown("---")
                st.markdown(f"<div style='font-size:14px; font-weight:800; color:#C2410C;'>💰 結帳計算（AA 平分）</div>", unsafe_allow_html=True)
                st.markdown(f"<div style='font-size:13px; color:#3D322C; margin-bottom:6px;'>區間總支出：${total_expense_pool:,.0f}　平均每人：${fair_share:,.0f}</div>", unsafe_allow_html=True)
                for m in st.session_state.members:
                    diff = member_paid[m] - fair_share
                    if diff >= 0:
                        st.markdown(f"<div style='font-size:13px; margin-bottom:2px;'>{m}：已付 ${member_paid[m]:,.0f} → <span style='color:#558B6E; font-weight:700;'>應收回 ${diff:,.0f}</span></div>", unsafe_allow_html=True)
                    else:
                        st.markdown(f"<div style='font-size:13px; margin-bottom:2px;'>{m}：已付 ${member_paid[m]:,.0f} → <span style='color:#E4572E; font-weight:700;'>應補 ${abs(diff):,.0f}</span></div>", unsafe_allow_html=True)

                st.markdown("---")
                chk_cols = st.columns(len(st.session_state.members))
                agreed_flags = [chk_cols[i].checkbox(f"{m}", key=f"settle_chk_{m}") for i, m in enumerate(st.session_state.members)]
                nothing_to_settle = settle_candidates.empty and not st.session_state.temp_settle_extras
                if st.button("🤝 確認結帳", type="primary", use_container_width=True, disabled=(not all(agreed_flags)) or nothing_to_settle):
                    st.toast("💾 儲存中...", icon="⏳")
                    settle_no = f"SETTLE-{datetime.now().strftime('%Y%m%d%H%M%S')}"
                    if not settle_candidates.empty:
                        st.session_state.expenses_df.loc[settle_candidates.index, "結帳狀態"] = "已結帳"
                        st.session_state.expenses_df.loc[settle_candidates.index, "結帳單號"] = settle_no
                    st.session_state.settlement_history.append({
                        "id": int(datetime.now().timestamp()*1000),
                        "settle_no": settle_no,
                        "settle_date": str(date.today()),
                        "period_start": str(p_start),
                        "period_end": str(p_end),
                        "total": total_expense_pool,
                        "fair_share": fair_share,
                        "member_paid": member_paid,
                        "extra_items": list(st.session_state.temp_settle_extras),
                        "ledger_count": int(len(settle_candidates))
                    })
                    st.session_state.temp_settle_extras = []
                    save_and_sync()
                    st.success("🎉 已完成結帳！")
                    st.rerun()

    # 🎤 文字／語音快速記帳（也可用於測試：直接輸入一句話，看解析結果）
    with st.expander("🎤 語音／文字快速記帳", expanded=False):
        _vt = st.text_input("說一句話或打一句話", placeholder="例如：今天鼠寶支付晚餐費用100元", key=f"voice_text_input_{st.session_state.get('voice_input_n', 0)}", label_visibility="collapsed")
        if st.button("解析這句話", use_container_width=True, key="voice_parse_btn"):
            st.session_state.voice_pending = _vt.strip()
            st.rerun()

    # 📌 顯示當前檢視區間標題
    if st.session_state.filter_to_single_day:
        display_title = f"📅 {st.session_state.cal_selected_date}"
    else:
        start_str = st.session_state.start_date.strftime('%Y-%m-%d')
        end_str = st.session_state.end_date.strftime('%Y-%m-%d')
        display_title = f"📅 {start_str}" if start_str == end_str else f"📅 {start_str} ~ {end_str}"
    
    st.markdown(f"<h2 style='text-align:center; color:#C2410C; font-weight:900; font-size:18px; margin:10px 0 6px 0;'>{display_title}</h2>", unsafe_allow_html=True)

    # 🔍 篩選查詢：日期區間、類別、成員整合在同一個區塊，設定好按「套用篩選」一次套用
    # ⚡ 用表單包起來：選下拉選單時不會立刻讓整頁重新執行，只有按「套用篩選」才送出一次
    with st.form("filter_form"):
        st.markdown("<h3 style='color:#C2410C; margin-bottom:8px; font-size:16px;'>🔍 篩選查詢</h3>", unsafe_allow_html=True)
        picked_range = st.date_input("日期區間", value=(st.session_state.start_date, st.session_state.end_date), key="unified_date_picker")

        DIVIDER_EXPENSE = "── 支出 ──"
        DIVIDER_INCOME = "── 收入 ──"
        all_categories = ["全部類別"] + st.session_state.expense_categories + st.session_state.income_categories
        all_people = ["全部成員"] + st.session_state.members
        _frn = st.session_state.get("filter_reset_n", 0)
        # 摺疊列標題顯示「目前已套用」的類別；展開後在裡面點選，按「套用篩選」才生效（表單內不連線，點選瞬間完成）
        with st.expander(f"篩選類別：{st.session_state.category_filter}", expanded=False):
            picked_category = pick_one("篩選類別（前段為支出、後段為收入）", all_categories, key=f"f_cat_pick_{_frn}", default=st.session_state.category_filter)
        picked_person = pick_one("篩選成員", all_people, key=f"f_person_pick_{_frn}", default=st.session_state.person_filter)

        picked_keyword = st.text_input("🔎 搜尋備註/項目關鍵字", value=st.session_state.keyword_search, placeholder="例如：牙醫")

        q_col1, q_col2 = st.columns(2)
        if q_col1.form_submit_button("✅ 套用篩選", type="primary", use_container_width=True):
            if isinstance(picked_range, tuple) and len(picked_range) == 2:
                st.session_state.start_date, st.session_state.end_date = picked_range[0], picked_range[1]
            elif isinstance(picked_range, tuple) and len(picked_range) == 1:
                st.session_state.start_date = st.session_state.end_date = picked_range[0]
            # 「── 支出 ──」「── 收入 ──」只是清單裡的分隔標題，不是真的分類，選到就當作沒篩選
            st.session_state.category_filter = picked_category if picked_category not in (DIVIDER_EXPENSE, DIVIDER_INCOME) else "全部類別"
            st.session_state.person_filter = picked_person
            st.session_state.keyword_search = picked_keyword.strip()
            st.session_state.filter_to_single_day = False
            st.session_state.detail_limit = 40
            st.rerun()

        if q_col2.form_submit_button("↺ 重置全部", use_container_width=True):
            today = date.today()
            st.session_state.start_date = date(today.year, today.month, 1)
            st.session_state.end_date = date(today.year, today.month, calendar.monthrange(today.year, today.month)[1])
            st.session_state.category_filter = "全部類別"
            st.session_state.person_filter = "全部成員"
            st.session_state.filter_reset_n = st.session_state.get("filter_reset_n", 0) + 1
            st.session_state.keyword_search = ""
            st.session_state.filter_to_single_day = False
            st.session_state.detail_limit = 40
            st.rerun()

    # 📊 取得過濾資料
    df_current = st.session_state.expenses_df.copy()
    if not df_current.empty:
        df_current["日期_dt"] = pd.to_datetime(df_current["日期"], errors="coerce").dt.date
        if st.session_state.filter_to_single_day:
            filtered_df = df_current[df_current["日期_dt"] == st.session_state.cal_selected_date]
        else:
            filtered_df = df_current[(df_current["日期_dt"] >= st.session_state.start_date) & (df_current["日期_dt"] <= st.session_state.end_date)]
        if st.session_state.category_filter != "全部類別":
            filtered_df = filtered_df[filtered_df["類別"] == st.session_state.category_filter]
        if st.session_state.person_filter != "全部成員":
            filtered_df = filtered_df[filtered_df["記帳人"] == st.session_state.person_filter]
        if st.session_state.keyword_search:
            kw = st.session_state.keyword_search
            filtered_df = filtered_df[
                filtered_df["項目"].str.contains(kw, case=False, na=False) |
                filtered_df["備註"].str.contains(kw, case=False, na=False)
            ]
    else:
        filtered_df = pd.DataFrame()

    if not filtered_df.empty: filtered_df = filtered_df.sort_values(by="日期", ascending=False)
    week_days_tw = ["一", "二", "三", "四", "五", "六", "日"]

    # ==========================================
    # 📊 各成員收支總計面板與預算警戒線
    # ==========================================
    if not filtered_df.empty:
        total_exp = filtered_df[filtered_df["類型"] == "支出"]["金額"].sum()
        total_inc = filtered_df[filtered_df["類型"] == "收入"]["金額"].sum()
        
        st.markdown("<div style='background-color:#FFFDF3; border-radius:12px; padding:12px 14px; border:1px solid #F5DFAE; margin-bottom:12px; box-shadow: 0 2px 6px rgba(160,120,85,0.05);'>", unsafe_allow_html=True)
        st.markdown("<div style='font-size:15px; font-weight:900; color:#C2410C; margin-bottom:8px; border-bottom:1px solid #F5DFAE; padding-bottom:4px;'>📊 區間收支總計</div>", unsafe_allow_html=True)
        
        for member in st.session_state.members:
            mem_df = filtered_df[filtered_df["記帳人"] == member]
            mem_exp = mem_df[mem_df["類型"] == "支出"]["金額"].sum()
            mem_inc = mem_df[mem_df["類型"] == "收入"]["金額"].sum()
            st.markdown(f"<div style='display:flex; justify-content:space-between; margin-bottom:6px; font-size:14px;'><span style='font-weight:800; color:#3D322C;'>{member}</span><span><span style='color:#E4572E;'>支 {mem_exp:,.0f}</span>&nbsp;&nbsp;|&nbsp;&nbsp;<span style='color:#558B6E;'>收 {mem_inc:,.0f}</span></span></div>", unsafe_allow_html=True)
        st.markdown(f"<div style='display:flex; justify-content:space-between; margin-top:8px; padding-top:6px; border-top:1px dashed #F5DFAE; font-size:14px;'><span style='font-weight:900; color:#C2410C;'>🏠 小窩總計</span><span style='font-weight:800;'><span style='color:#E4572E;'>支 {total_exp:,.0f}</span>&nbsp;&nbsp;|&nbsp;&nbsp;<span style='color:#558B6E;'>收 {total_inc:,.0f}</span></span></div>", unsafe_allow_html=True)
        
        _dts = pd.to_datetime(df_current["日期"], errors="coerce")
        current_month_mask = (_dts.dt.year == sel_year) & (_dts.dt.month == sel_month)
        curr_m_exp = df_current[current_month_mask & (df_current["類型"] == "支出")]
        
        has_budget = any(b > 0 for b in st.session_state.category_budgets.values())
        if has_budget:
            st.markdown("<div style='font-size:15px; font-weight:900; color:#C2410C; margin-top:16px; margin-bottom:8px; border-bottom:1px solid #F5DFAE; padding-bottom:4px;'>⚠️ 本月分類預算警戒線</div>", unsafe_allow_html=True)
            for cat, budget in st.session_state.category_budgets.items():
                if budget > 0:
                    spent = curr_m_exp[curr_m_exp["類別"] == cat]["金額"].sum()
                    pct = (spent / budget) * 100
                    color = "#558B6E" if pct < 70 else "#E9C46A" if pct < 90 else "#E07A5F"
                    st.markdown(f"""
                    <div style='margin-bottom: 10px;'>
                        <div style='display:flex; justify-content:space-between; font-size:13px; font-weight:700; color:#8A5A2B; margin-bottom:4px;'>
                            <span>{cat} ({pct:.1f}%)</span><span>{spent:,.0f} / {budget:,.0f}</span>
                        </div>
                        <div style='width: 100%; background-color: #F5DFAE; border-radius: 6px; height: 8px; overflow:hidden;'>
                            <div style='width: {min(pct, 100)}%; background-color: {color}; height: 100%; border-radius: 6px;'></div>
                        </div>
                    </div>
                    """, unsafe_allow_html=True)

        has_personal_budget = any(b > 0 for b in st.session_state.personal_budgets.values())
        if has_personal_budget:
            st.markdown("<div style='font-size:15px; font-weight:900; color:#C2410C; margin-top:16px; margin-bottom:8px; border-bottom:1px solid #F5DFAE; padding-bottom:4px;'>👤 本月個人預算目標</div>", unsafe_allow_html=True)
            for m, budget in st.session_state.personal_budgets.items():
                if budget > 0:
                    spent = curr_m_exp[curr_m_exp["記帳人"] == m]["金額"].sum()
                    pct = (spent / budget) * 100
                    color = "#558B6E" if pct < 70 else "#E9C46A" if pct < 90 else "#E07A5F"
                    st.markdown(f"""
                    <div style='margin-bottom: 10px;'>
                        <div style='display:flex; justify-content:space-between; font-size:13px; font-weight:700; color:#8A5A2B; margin-bottom:4px;'>
                            <span>{m} ({pct:.1f}%)</span><span>{spent:,.0f} / {budget:,.0f}</span>
                        </div>
                        <div style='width: 100%; background-color: #F5DFAE; border-radius: 6px; height: 8px; overflow:hidden;'>
                            <div style='width: {min(pct, 100)}%; background-color: {color}; height: 100%; border-radius: 6px;'></div>
                        </div>
                    </div>
                    """, unsafe_allow_html=True)
        st.markdown("</div>", unsafe_allow_html=True)

    # ==========================================
    # 🐷 儲蓄/收入目標進度條（用「該目標期間內的收入減支出」＝淨儲蓄，對比目標金額）
    # ==========================================
    if st.session_state.savings_goals and not df_current.empty:
        st.markdown("<div style='background-color:#FFFDF3; border-radius:12px; padding:12px 14px; border:1px solid #F5DFAE; margin-bottom:12px; box-shadow: 0 2px 6px rgba(160,120,85,0.05);'>", unsafe_allow_html=True)
        st.markdown("<div style='font-size:15px; font-weight:900; color:#C2410C; margin-bottom:8px; border-bottom:1px solid #F5DFAE; padding-bottom:4px;'>🐷 儲蓄/收入目標</div>", unsafe_allow_html=True)
        for g in st.session_state.savings_goals:
            try:
                g_start_d = datetime.strptime(g.get("start_date", ""), "%Y-%m-%d").date()
                g_end_d = datetime.strptime(g.get("end_date", ""), "%Y-%m-%d").date()
            except Exception:
                continue
            g_target = g.get("target", 0)
            if g_target <= 0:
                continue
            g_mask = (df_current["日期_dt"] >= g_start_d) & (df_current["日期_dt"] <= g_end_d)
            g_df = df_current[g_mask]
            g_inc = g_df[g_df["類型"] == "收入"]["金額"].sum()
            g_exp = g_df[g_df["類型"] == "支出"]["金額"].sum()
            g_saved = g_inc - g_exp
            g_pct = (g_saved / g_target) * 100
            g_color = "#558B6E" if g_pct >= 70 else "#E9C46A" if g_pct >= 30 else "#E4572E"
            st.markdown(f"""
            <div style='margin-bottom: 10px;'>
                <div style='display:flex; justify-content:space-between; font-size:13px; font-weight:700; color:#8A5A2B; margin-bottom:4px;'>
                    <span>{g.get('name','')} ({g_pct:.1f}%)</span><span>{g_saved:,.0f} / {g_target:,.0f}</span>
                </div>
                <div style='width: 100%; background-color: #F5DFAE; border-radius: 6px; height: 8px; overflow:hidden;'>
                    <div style='width: {max(min(g_pct, 100), 0)}%; background-color: {g_color}; height: 100%; border-radius: 6px;'></div>
                </div>
            </div>
            """, unsafe_allow_html=True)
        st.markdown("</div>", unsafe_allow_html=True)

    # ==========================================
    # 📝 可摺疊 (Expander) 收支明細區塊 (已移除 nan 標籤、品項字體微縮小)
    # ==========================================
    with st.expander("📝 展開 / 收起各項明細", expanded=True):
        if filtered_df.empty:
            st.info("此區間內無紀錄。")
        else:
            detail_limit = st.session_state.get("detail_limit", 40)
            for row in filtered_df.head(detail_limit).to_dict("records"):
                try:
                    r_date = datetime.strptime(row["日期"], "%Y-%m-%d")
                    date_str = f"{r_date.month}/{r_date.day}"
                except Exception:
                    date_str = row["日期"]
                proj_str = str(row.get("專案", "") or "")
                has_proj = proj_str.strip() != "" and proj_str.lower() != "nan" and proj_str != "無"
                proj_tag = f"<span style='color:#F5A623; font-size:11px; border:1px solid #F0C888; padding:1px 4px; border-radius:4px; margin-right:4px; white-space:nowrap;'>{proj_str}</span>" if has_proj else ""
                amt_color = "#558B6E" if row["類型"] == "收入" else "#E07A5F"
                display_amt = int(row["金額"]) if row["金額"] % 1 == 0 else row["金額"]
                sign = "+" if row["類型"] == "收入" else ""

                with st.container(border=True):
                    c_name, c_amt, c_edit, c_del = st.columns([4, 2.6, 0.7, 0.7])
                    # 每筆只用 1 個 markdown + 2 顆按鈕（原本約 25 個元件），大幅減少每次重新執行的負擔
                    c_name.markdown(
                        f"<div style='font-size:15px; font-weight:800; color:#3D322C; line-height:1.3; word-break:break-word; overflow-wrap:break-word;'>{proj_tag}{row['項目']}</div>"
                        f"<div style='font-size:11px; color:#A9895C; margin-top:4px;'>{row['記帳人']} · {date_str}</div>",
                        unsafe_allow_html=True)
                    c_amt.markdown(f"<div style='font-size:17px; font-weight:900; color:{amt_color}; margin-top:4px; text-align:right;'>{sign}{display_amt:,}</div>", unsafe_allow_html=True)
                    if c_edit.button("✏️", key=f"edit_btn_{row['ID']}"):
                        edit_record_dialog(row["ID"])
                    if c_del.button("🗑️", key=f"del_btn_{row['ID']}"):
                        st.toast("💾 刪除中...", icon="🗑️")
                        st.session_state.expenses_df = st.session_state.expenses_df[st.session_state.expenses_df["ID"] != row["ID"]]
                        save_and_sync()
                        st.rerun()

            remaining = len(filtered_df) - detail_limit
            if remaining > 0:
                if st.button(f"⬇️ 載入更多（還有 {remaining} 筆）", use_container_width=True, key="detail_load_more"):
                    st.session_state.detail_limit = detail_limit + 40
                    st.rerun()



# ==========================================
# TAB 2~5: 統計、備忘錄、購物、設定 
# ==========================================
with tab_charts:
    st.subheader("📊 統計圖表視覺化分析")

    # ==========================================
    # 📈 歷年/月支出趨勢：可自選資料種類、成員、顯示區間（年/月）
    # ==========================================
    st.markdown("<h4 style='text-align:center; color:#C2410C; margin-top:4px;'>📈 歷年/月收支趨勢</h4>", unsafe_allow_html=True)
    with st.container(border=True):
        t_col1, t_col2, t_col3 = st.columns(3)
        with t_col1:
            trend_type = pick_choice("資料種類", ["支出", "收入", "淨額（收入-支出）"], key="trend_type_ch", compact=True)
        with t_col2:
            trend_people_opts = ["全部成員"] + st.session_state.members
            trend_person = pick_choice("成員", trend_people_opts, key="trend_person_ch", compact=True)
        with t_col3:
            trend_granularity = pick_choice("顯示區間", ["以月為區間", "以年為區間"], key="trend_granularity_ch", compact=True)

        # 項目（分類）：全部／各項目比較（堆疊）／只看某一個項目。淨額沒有分類可選，固定看全部
        if trend_type == "支出":
            _item_opts = ["全部項目", "各項目比較"] + st.session_state.expense_categories
        elif trend_type == "收入":
            _item_opts = ["全部項目", "各項目比較"] + st.session_state.income_categories
        else:
            _item_opts = ["全部項目"]
        trend_item = pick_choice("項目（分類）", _item_opts, key=f"trend_item_ch_{trend_type}")

        _core = st.session_state.expenses_df[["日期", "類型", "記帳人", "金額", "類別"]]
        if not _core.empty:
            fig_trend = build_trend_fig(_core, trend_type, trend_person, trend_granularity, trend_item)
            if fig_trend is None:
                st.info("此條件下尚無數據。")
            else:
                st.plotly_chart(fig_trend, use_container_width=True, config={'displayModeBar': False})
        else:
            st.info("目前尚無資料。")

    st.divider()

    # 📌 圖表區：新增分析區間選擇器
    with st.container(border=True):
        st.markdown("<div style='font-size:15px; font-weight:800; color:#C2410C; margin-bottom:8px;'>📅 選擇分析區間</div>", unsafe_allow_html=True)
        ch_col1, ch_col2 = st.columns(2)
        chart_start = ch_col1.date_input("起始日期", st.session_state.start_date, key="chart_start")
        chart_end = ch_col2.date_input("結束日期", st.session_state.end_date, key="chart_end")
        
    _charts = build_period_charts(st.session_state.expenses_df[["日期", "類型", "類別", "金額", "專案"]], chart_start, chart_end) if not st.session_state.expenses_df.empty else []
    if _charts == []:
        st.info("此區間內尚無數據。")
    elif _charts is None:
        pass  # 區間內只有收入、沒有支出可畫
    else:
        for i, (c_title, c_fig) in enumerate(_charts):
            st.markdown(f"<h4 style='text-align:center; color:#E4572E; margin-top:{20 if i == 0 else 4}px;'>{c_title}</h4>", unsafe_allow_html=True)
            st.plotly_chart(c_fig, use_container_width=True, config={'displayModeBar': False})
            st.divider()

with tab_memo:
    st.subheader("💬 備忘錄")
    with st.form("add_memo_form", clear_on_submit=True):
        col_m1, col_m2 = st.columns([3, 1])
        new_memo_text = col_m1.text_input("輸入備忘", label_visibility="collapsed")
        if col_m2.form_submit_button("➕ 新增", type="primary") and new_memo_text:
            st.toast("💾 儲存中...", icon="⏳")
            st.session_state.memos.append({"id": int(datetime.now().timestamp()*1000), "text": new_memo_text})
            save_and_sync()
            st.rerun()
            
    for memo in list(st.session_state.memos):
        with st.container(border=True):
            c1, c2, c3, c4 = st.columns([0.8, 4.5, 1.5, 1.5])
            if c1.checkbox("", key=f"mc_{memo['id']}"):
                st.session_state.memos.remove(memo)
                save_and_sync()
                st.rerun()
            c2.markdown(f"• {memo['text']}")
            with c3:
                with st.popover("✏️"):
                    new_text = st.text_input("修改", value=memo["text"], key=f"mi_{memo['id']}")
                    if st.button("儲存", key=f"ms_{memo['id']}", type="primary", use_container_width=True):
                        st.toast("💾 儲存中...", icon="⏳")
                        memo["text"] = new_text
                        save_and_sync()
                        st.rerun()
            with c4:
                st.write("")

with tab_shopping:
    st.subheader("🛒 購物清單")

    @st.fragment
    def shopping_list_fragment():
        with st.form("add_shop_form", clear_on_submit=True):
            col_s1, col_s2 = st.columns([3, 1])
            new_shop_item = col_s1.text_input("輸入商品", label_visibility="collapsed")
            if col_s2.form_submit_button("➕ 新增", type="primary") and new_shop_item:
                st.toast("💾 儲存中...", icon="⏳")
                st.session_state.shopping_list.append({"id": int(datetime.now().timestamp()*1000), "item": new_shop_item})
                save_and_sync()
                st.rerun(scope="fragment")

        for item in list(st.session_state.shopping_list):
            with st.container(border=True):
                c1, c2, c3, c4 = st.columns([0.8, 4.5, 1.5, 1.5])
                if c1.checkbox("", key=f"sc_{item['id']}"):
                    st.session_state.shopping_list.remove(item)
                    save_and_sync()
                    st.rerun(scope="fragment")
                c2.markdown(f"🛒 {item['item']}")
                with c3:
                    with st.popover("✏️"):
                        new_item = st.text_input("修改", value=item["item"], key=f"si_{item['id']}")
                        if st.button("儲存", key=f"ss_{item['id']}", type="primary", use_container_width=True):
                            st.toast("💾 儲存中...", icon="⏳")
                            item["item"] = new_item
                            save_and_sync()
                            st.rerun(scope="fragment")
                with c4:
                    st.write("")

    shopping_list_fragment()

with tab_settings:
    st.subheader("⚙️ 小窩進階設定")

    # --- -1. LINE 記帳通知 (Expander) ---
    with st.expander("📣 LINE 記帳通知", expanded=False):
        st.markdown("<div style='font-size:12px; color:#A9895C; margin-bottom:8px;'>設定好 LINE Bot（Channel access token）並加好友後，開啟下方開關，每次記支出/收入成功都會發送 LINE 通知。</div>", unsafe_allow_html=True)
        line_enabled = st.checkbox("啟用記帳通知", value=st.session_state.line_notify_enabled, key="line_notify_toggle")
        if line_enabled != st.session_state.line_notify_enabled:
            st.session_state.line_notify_enabled = line_enabled
            save_and_sync()
        if st.button("🔔 測試發送", use_container_width=True):
            send_line_notification("✅ 這是一則測試通知，收到代表設定成功！")
            st.toast("已送出測試通知，請檢查 LINE（若沒收到，檢查 Secrets 的 token 跟有沒有加好友）")

    # --- 0. 結帳歷史紀錄查詢 (Expander) ---
    with st.expander("📜 結帳歷史紀錄", expanded=False):
        if not st.session_state.settlement_history:
            st.info("目前還沒有結帳紀錄。")
        else:
            for rec in sorted(st.session_state.settlement_history, key=lambda r: r.get("settle_date", ""), reverse=True):
                with st.container(border=True):
                    st.markdown(f"<div style='font-size:14px; font-weight:800; color:#3D322C;'>📅 {rec.get('period_start','')} ~ {rec.get('period_end','')}</div>", unsafe_allow_html=True)
                    st.markdown(f"<div style='font-size:11px; color:#A9895C; margin-bottom:6px;'>結帳於 {rec.get('settle_date','')} · 單號 {rec.get('settle_no','')} · 帳本 {rec.get('ledger_count',0)} 筆</div>", unsafe_allow_html=True)
                    st.markdown(f"<div style='font-size:13px; color:#C2410C; font-weight:800; margin-bottom:4px;'>總支出：${rec.get('total',0):,.0f}（每人 ${rec.get('fair_share',0):,.0f}）</div>", unsafe_allow_html=True)
                    for m, paid in rec.get("member_paid", {}).items():
                        diff = paid - rec.get("fair_share", 0)
                        tag = f"<span style='color:#558B6E;'>應收回 ${diff:,.0f}</span>" if diff >= 0 else f"<span style='color:#E4572E;'>應補 ${abs(diff):,.0f}</span>"
                        st.markdown(f"<div style='font-size:12px;'>{m}：已付 ${paid:,.0f} → {tag}</div>", unsafe_allow_html=True)
                    extras = rec.get("extra_items", [])
                    if extras:
                        st.markdown("<div style='font-size:12px; font-weight:700; color:#8A5A2B; margin-top:6px;'>額外項目：</div>", unsafe_allow_html=True)
                        for ex in extras:
                            note_suffix = f"（{ex.get('note','')}）" if ex.get("note") else ""
                            amt_sign = "+" if ex.get("type") == "收入" else "-"
                            st.markdown(f"<div style='font-size:12px; color:#3D322C;'>· {ex.get('desc','')}{note_suffix} {amt_sign}${ex.get('amount',0):,.0f}（{ex.get('payer','')}）</div>", unsafe_allow_html=True)

    # --- 0.5 儲蓄/收入目標設定 (Expander) ---
    with st.expander("🐷 儲蓄/收入目標", expanded=False):
        with st.popover("➕ 新增目標", use_container_width=True):
            g_name = st.text_input("目標名稱", placeholder="例如：今年存 10 萬")
            g_target = st.number_input("目標金額 ($)", min_value=0, value=10000, step=1000)
            g_col1, g_col2 = st.columns(2)
            g_start = g_col1.date_input("起算日期", date(date.today().year, 1, 1), key="g_start_input")
            g_end = g_col2.date_input("結束日期", date(date.today().year, 12, 31), key="g_end_input")
            if st.button("確認新增", type="primary", use_container_width=True, key="g_submit_btn"):
                if g_name:
                    st.toast("💾 儲存中...", icon="⏳")
                    st.session_state.savings_goals.append({
                        "id": int(datetime.now().timestamp()*1000), "name": g_name.strip(), "target": g_target,
                        "start_date": str(g_start), "end_date": str(g_end)
                    })
                    save_and_sync()
                    st.rerun()

        for g in list(st.session_state.savings_goals):
            with st.container(border=True):
                gc1, gc2 = st.columns([4.5, 1.5])
                gc1.markdown(f"<div style='font-size:14px; font-weight:700; color:#3D322C;'>{g.get('name','')}</div>", unsafe_allow_html=True)
                gc1.markdown(f"<div style='font-size:11px; color:#A9895C;'>{g.get('start_date','')} ~ {g.get('end_date','')} · 目標 ${g.get('target',0):,}</div>", unsafe_allow_html=True)
                if gc2.button("🗑️", key=f"del_g_{g.get('id','')}"):
                    st.toast("💾 刪除中...", icon="🗑️")
                    st.session_state.savings_goals.remove(g)
                    save_and_sync()
                    st.rerun()

    # --- 1. 預算設定 (Expander) ---
    with st.expander("👤 個人預算目標", expanded=False):
        st.markdown("<div style='font-size:12px; color:#A9895C; margin-bottom:8px;'>設定每位成員每月的個人支出上限（依「記帳人」欄位計算，不分類別）。</div>", unsafe_allow_html=True)
        for m in st.session_state.members:
            with st.container(border=True):
                pb_col1, pb_col2 = st.columns([3, 2])
                current_pb = st.session_state.personal_budgets.get(m, 0)
                pb_col1.write(f"**{m}**")
                pb_col1.markdown(f"<div style='font-size:12px; color:#A9895C;'>目前預算: ${current_pb:,}</div>", unsafe_allow_html=True)
                with pb_col2:
                    with st.popover("設定預算", use_container_width=True):
                        new_pb = st.number_input(f"設定 {m} 月預算", min_value=0, value=current_pb, step=500, key=f"pb_input_{m}")
                        pbtn1, pbtn2 = st.columns(2)
                        if pbtn1.button("儲存", key=f"btn_pb_{m}", type="primary", use_container_width=True):
                            st.toast("💾 儲存中...", icon="⏳")
                            st.session_state.personal_budgets[m] = new_pb
                            save_and_sync()
                            st.rerun()
                        if pbtn2.button("清除", key=f"btn_pb_clr_{m}", use_container_width=True):
                            st.toast("💾 清除中...", icon="⏳")
                            st.session_state.personal_budgets[m] = 0
                            save_and_sync()
                            st.rerun()

    with st.expander("⚠️ 分類預算設定", expanded=False):
        for c in st.session_state.expense_categories:
            with st.container(border=True):
                b_col1, b_col2 = st.columns([3, 2])
                current_b = st.session_state.category_budgets.get(c, 0)
                b_col1.write(f"**{c}**")
                b_col1.markdown(f"<div style='font-size:12px; color:#A9895C;'>目前預算: ${current_b:,}</div>", unsafe_allow_html=True)
                with b_col2:
                    with st.popover("設定預算", use_container_width=True):
                        new_b = st.number_input(f"設定 {c} 月預算", min_value=0, value=current_b, step=500)
                        btn1, btn2 = st.columns(2)
                        if btn1.button("儲存", key=f"btn_bud_{c}", type="primary", use_container_width=True):
                            st.toast("💾 儲存中...", icon="⏳")
                            st.session_state.category_budgets[c] = new_b
                            save_and_sync()
                            st.rerun()
                        if btn2.button("清除", key=f"btn_clr_{c}", use_container_width=True):
                            st.toast("💾 清除中...", icon="⏳")
                            st.session_state.category_budgets[c] = 0
                            save_and_sync()
                            st.rerun()

    # --- 2. 固定收支設定 (Expander) ---
    with st.expander("📅 固定收支自動記帳", expanded=False):
        with st.popover("➕ 新增自動記帳", use_container_width=True):
            f_type = st.radio("收支類型", ["支出", "收入"], horizontal=True)
            f_cat = st.selectbox("分類", st.session_state.expense_categories if f_type == "支出" else st.session_state.income_categories)
            f_day = st.number_input("每月執行日 (1-31號)", min_value=1, max_value=31, value=1)
            f_item = st.text_input("項目名稱 (例如：Netflix 或 房租)")
            f_amt_str = st.text_input("金額 (支援算式)", value="0")
            f_payer = st.selectbox("記帳人", st.session_state.members)
            
            f_start = st.date_input("開始日期", date.today())
            f_has_end = st.checkbox("設定結束日期")
            if f_has_end:
                f_end = st.date_input("結束日期", date.today())
            else:
                f_end = date(2099, 12, 31)

            if st.button("確認新增", type="primary", use_container_width=True):
                if f_item:
                    st.toast("💾 儲存中...", icon="⏳")
                    f_amt = parse_math_expr(f_amt_str)
                    st.session_state.fixed_transactions.append({
                        "id": int(datetime.now().timestamp()*1000), "day": f_day, "type": f_type,
                        "category": f_cat, "item": f_item.strip(), "amount": f_amt, "payer": f_payer, 
                        "start_date": str(f_start), "end_date": str(f_end), "last_month": ""
                    })
                    save_and_sync()
                    st.rerun()
                    
        for ft in list(st.session_state.fixed_transactions):
            with st.container(border=True):
                f1, f2 = st.columns([4.5, 1.5])
                f1.markdown(f"<div style='font-size:14px; font-weight:700; color:#3D322C;'>每月 {ft.get('day', 1)} 日 | {ft.get('item', '')}</div>", unsafe_allow_html=True)
                
                s_d = ft.get('start_date', '')
                e_d = ft.get('end_date', '')
                date_str = "📅 "
                if s_d: date_str += f"從 {s_d} 起 "
                if e_d and e_d != '2099-12-31': date_str += f"至 {e_d} 止"
                elif s_d: date_str += "(無結束日)"
                else: date_str += "舊資料無日期限制"
                    
                f1.markdown(f"<div style='font-size:11px; color:#F5A623; margin-bottom:2px;'>{date_str}</div>", unsafe_allow_html=True)
                f1.markdown(f"<div style='font-size:12px; color:#A9895C;'>{ft.get('type', '')} - {ft.get('category', '')} (${ft.get('amount', 0):,})</div>", unsafe_allow_html=True)
                
                if f2.button("🗑️", key=f"del_ft_{ft.get('id', '')}"):
                    st.toast("💾 刪除中...", icon="🗑️")
                    st.session_state.fixed_transactions.remove(ft)
                    save_and_sync()
                    st.rerun()

    # --- 3. 專案/目標標籤設定 (Expander) ---
    with st.expander("🎯 專案/目標標籤", expanded=False):
        with st.form("add_proj_form", clear_on_submit=True):
            col_proj, col_btn = st.columns([3, 1])
            new_proj = col_proj.text_input("新增專案 (例如：🇯🇵 東京旅遊)", label_visibility="collapsed")
            if col_btn.form_submit_button("➕ 新增", type="primary") and new_proj:
                st.toast("💾 儲存中...", icon="⏳")
                st.session_state.projects.append(new_proj.strip())
                save_and_sync()
                st.rerun()
        for idx, p in enumerate(st.session_state.projects):
            if p == "無": continue
            with st.container(border=True):
                p1, p2 = st.columns([4.5, 1.5])
                p1.write(f"• **{p}**")
                if p2.button("🗑️", key=f"del_p_{idx}"):
                    st.toast("💾 刪除中...", icon="🗑️")
                    st.session_state.projects.pop(idx)
                    save_and_sync()
                    st.rerun()

    # --- 4. 成員管理 (Expander) ---
    with st.expander("🐱 成員管理", expanded=False):
        with st.form("add_member_form", clear_on_submit=True):
            col_icon, col_name = st.columns([1, 2])
            new_m_icon = col_icon.text_input("Icon", value="🐱")
            new_m_name = col_name.text_input("名稱")
            if st.form_submit_button("➕ 新增", type="primary") and new_m_name:
                st.toast("💾 儲存中...", icon="⏳")
                st.session_state.members.append(f"{new_m_icon.strip()} {new_m_name.strip()}")
                save_and_sync()
                st.rerun()
        for idx, m in enumerate(st.session_state.members):
            with st.container(border=True):
                m_col1, c_edit, c_del = st.columns([4.5, 1.5, 1.5])
                m_col1.write(f"• **{m}**")
                with c_edit:
                    with st.popover("✏️"):
                        parts = m.split(" ", 1)
                        edit_icon = st.text_input("Icon", value=parts[0] if len(parts)>1 else "🐱", key=f"m_i_{idx}")
                        edit_name = st.text_input("名稱", value=parts[1] if len(parts)>1 else parts[0], key=f"m_n_{idx}")
                        if st.button("儲存", key=f"s_m_{idx}", type="primary", use_container_width=True):
                            st.toast("💾 儲存中...", icon="⏳")
                            old_m = st.session_state.members[idx]
                            new_m = f"{edit_icon.strip()} {edit_name.strip()}"
                            st.session_state.members[idx] = new_m
                            st.session_state.expenses_df.loc[st.session_state.expenses_df["記帳人"] == old_m, "記帳人"] = new_m
                            save_and_sync()
                            st.rerun()
                with c_del:
                    if st.button("🗑️", key=f"d_m_{idx}") and len(st.session_state.members) > 1:
                        st.toast("💾 刪除中...", icon="🗑️")
                        st.session_state.members.pop(idx)
                        save_and_sync()
                        st.rerun()

    # --- 5. 支出類別 (Expander) ---
    with st.expander("🏷️ 支出類別", expanded=False):
        with st.form("add_exp_cat_form", clear_on_submit=True):
            col_icon, col_name = st.columns([1, 2])
            new_e_icon = col_icon.text_input("Icon", value="📦")
            new_e_name = col_name.text_input("名稱")
            if st.form_submit_button("➕ 新增", type="primary") and new_e_name:
                st.toast("💾 儲存中...", icon="⏳")
                st.session_state.expense_categories.append(f"{new_e_icon.strip()} {new_e_name.strip()}")
                save_and_sync()
                st.rerun()
        for idx, c in enumerate(st.session_state.expense_categories):
            with st.container(border=True):
                c_col1, c_edit, c_del = st.columns([4.5, 1.5, 1.5])
                c_col1.write(f"• **{c}**")
                with c_edit:
                    with st.popover("✏️"):
                        parts = c.split(" ", 1)
                        edit_icon = st.text_input("Icon", value=parts[0] if len(parts)>1 else "📦", key=f"e_i_{idx}")
                        edit_name = st.text_input("名稱", value=parts[1] if len(parts)>1 else parts[0], key=f"e_n_{idx}")
                        if st.button("儲存", key=f"s_e_{idx}", type="primary", use_container_width=True):
                            st.toast("💾 儲存中...", icon="⏳")
                            old_c = st.session_state.expense_categories[idx]
                            new_c = f"{edit_icon.strip()} {edit_name.strip()}"
                            st.session_state.expense_categories[idx] = new_c
                            st.session_state.expenses_df.loc[(st.session_state.expenses_df["類別"] == old_c) & (st.session_state.expenses_df["類型"] == "支出"), "類別"] = new_c
                            save_and_sync()
                            st.rerun()
                with c_del:
                    if st.button("🗑️", key=f"d_e_{idx}") and len(st.session_state.expense_categories) > 1:
                        st.toast("💾 刪除中...", icon="🗑️")
                        st.session_state.expense_categories.pop(idx)
                        save_and_sync()
                        st.rerun()

    # --- 6. 收入類別 (Expander) ---
    with st.expander("💰 收入類別", expanded=False):
        with st.form("add_inc_cat_form", clear_on_submit=True):
            col_icon, col_name = st.columns([1, 2])
            new_i_icon = col_icon.text_input("Icon", value="💵")
            new_i_name = col_name.text_input("名稱")
            if st.form_submit_button("➕ 新增", type="primary") and new_i_name:
                st.toast("💾 儲存中...", icon="⏳")
                st.session_state.income_categories.append(f"{new_i_icon.strip()} {new_i_name.strip()}")
                save_and_sync()
                st.rerun()
        for idx, ic in enumerate(st.session_state.income_categories):
            with st.container(border=True):
                ic_col1, c_edit, c_del = st.columns([4.5, 1.5, 1.5])
                ic_col1.write(f"• **{ic}**")
                with c_edit:
                    with st.popover("✏️"):
                        parts = ic.split(" ", 1)
                        edit_icon = st.text_input("Icon", value=parts[0] if len(parts)>1 else "💵", key=f"i_i_{idx}")
                        edit_name = st.text_input("名稱", value=parts[1] if len(parts)>1 else parts[0], key=f"i_n_{idx}")
                        if st.button("儲存", key=f"s_i_{idx}", type="primary", use_container_width=True):
                            st.toast("💾 儲存中...", icon="⏳")
                            old_ic = st.session_state.income_categories[idx]
                            new_ic = f"{edit_icon.strip()} {edit_name.strip()}"
                            st.session_state.income_categories[idx] = new_ic
                            st.session_state.expenses_df.loc[(st.session_state.expenses_df["類別"] == old_ic) & (st.session_state.expenses_df["類型"] == "收入"), "類別"] = new_ic
                            save_and_sync()
                            st.rerun()
                with c_del:
                    if st.button("🗑️", key=f"d_i_{idx}") and len(st.session_state.income_categories) > 1:
                        st.toast("💾 刪除中...", icon="🗑️")
                        st.session_state.income_categories.pop(idx)
                        save_and_sync()
                        st.rerun()

    # --- 7. 雲端資料表快速連結 (Expander) ---
    with st.expander("☁️ 雲端資料表", expanded=False):
        st.markdown("<div style='font-size:13px; color:#A9895C; margin-bottom:8px;'>點下方按鈕，直接在 Google Sheet 開啟你的記帳資料表（新分頁）。</div>", unsafe_allow_html=True)
        
        sheet_url = None
        try:
            sheet_url = st.secrets["connections"]["gsheets"].get("spreadsheet")
        except Exception:
            sheet_url = None
        
        if not sheet_url:
            # 抓不到 secrets 設定時，讓使用者手動貼一次網址（存在 session_state 裡，之後同一次連線期間都能用）
            if "manual_sheet_url" not in st.session_state:
                st.session_state.manual_sheet_url = ""
            st.session_state.manual_sheet_url = st.text_input(
                "找不到自動偵測的試算表網址，請手動貼上一次：",
                value=st.session_state.manual_sheet_url,
                placeholder="https://docs.google.com/spreadsheets/d/xxxxxxxx/edit"
            )
            sheet_url = st.session_state.manual_sheet_url

        if sheet_url:
            st.link_button("📄 開啟 Google Sheet", sheet_url, type="primary", use_container_width=True)
        else:
            st.caption("尚未設定網址，請先在上方貼上。")

