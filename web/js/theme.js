// 主題系統：5 種主題 + 經典外觀。只換外觀（色彩、形狀、裝飾、動畫），不碰資料、API、同步或導覽順序。
// 選擇存在這支裝置的 localStorage（Safari 與加到主畫面的 App 各自獨立）；index.html 的小段 inline script 會在畫面繪出前先套用，避免閃一下。
import { PALETTE } from "./modules/charts.js";

const KEY = "cozy-theme";
export const DEFAULT_THEME = "sakura";

export const THEMES = [
  { id: "sakura", name: "櫻花日系", sub: "柔粉奶油・花瓣飄落", sw: ["#FFF3E8", "#D98282", "#EBC4B5"], decor: "petal",
    pal: ["#D98282", "#EBA98F", "#71946B", "#E9C6A0", "#8B6550", "#B7C9A0", "#F0B6B8", "#C99AA8", "#9AB4C8", "#B89A82"] },
  { id: "sky", name: "天空藍貓咪", sub: "清新療癒・小屋與貓咪", sw: ["#EAF3FB", "#7DAED2", "#BDD6EA"], decor: "none",
    pal: ["#7DAED2", "#D58A9B", "#7FA7C2", "#8A89B8", "#A8C8E0", "#E3B7A0", "#9CC5B5", "#C6A6C9", "#5E8DB0", "#B9CBD8"] },
  { id: "green", name: "奶油綠木質", sub: "自然生活・落葉與金色小點", sw: ["#F7F4DF", "#8B9B62", "#C9D2A2"], decor: "leaf",
    pal: ["#8B9B62", "#C17B43", "#7B9A55", "#D9A441", "#746E53", "#A9B57A", "#B88B5A", "#6F8F6B", "#C9D2A2", "#8C6F4E"] },
  { id: "lavender", name: "薰衣草手帳", sub: "夢幻紫色・薰衣草飄落", sw: ["#F5EEF8", "#A88CB4", "#D7C4E0"], decor: "lav",
    pal: ["#A88CB4", "#C58DA5", "#8AA58C", "#9B88B1", "#D7C4E0", "#B7A0C8", "#D9A9BF", "#8FA8C4", "#C8B27A", "#7F6B8A"] },
  { id: "mist", name: "霧藍玻璃", sub: "奶油簡約・玻璃卡片與飄雪", sw: ["#EAF2FA", "#78A9D0", "#C5D9EB"], decor: "snow",
    pal: ["#78A9D0", "#6E9FC7", "#7BAA94", "#9292B9", "#A9C6DF", "#8DB8B0", "#B1A6CF", "#5F8DB3", "#C5D9EB", "#7F95AB"] },
  { id: "classic", name: "經典奶油橘", sub: "原本的外觀", sw: ["#FFF6E0", "#F5A623", "#F0DDB8"], decor: "classic",
    pal: ["#F5A623", "#E07A5F", "#3F7A5B", "#FFC857", "#B8390A", "#81B29A", "#F2CC8F", "#B56576", "#6D9DC5", "#A9895C"] },
];

export function getTheme() {
  try { const t = localStorage.getItem(KEY); if (THEMES.some((x) => x.id === t)) return t; } catch { /* 無痕或被封鎖時用預設 */ }
  return DEFAULT_THEME;
}

// ── 裝飾圖形（自繪 SVG，無外部圖片，離線可用） ──
const PETAL = (c) => `<svg viewBox="0 0 24 24"><path d="M12 22C6 18 2 12 5 6c2-3 5-3 7 0 2-3 5-3 7 0 3 6-1 12-7 16z" fill="${c}"/></svg>`;
const LEAF = (c) => `<svg viewBox="0 0 24 24"><path d="M12 2C6 6 4 12 8 18c2 3 4 4 4 4s2-1 4-4c4-6 2-12-4-16z" fill="${c}"/><path d="M12 6v14" stroke="rgba(255,255,255,.55)" stroke-width="1.2" fill="none"/></svg>`;
const LAV = (c) => `<svg viewBox="0 0 24 24"><path d="M12 23V9" stroke="#8AA58C" stroke-width="1.6" fill="none" stroke-linecap="round"/>${[3, 6, 9, 12].map((y, i) => `<ellipse cx="${i % 2 ? 9.6 : 14.4}" cy="${y + 1}" rx="2.6" ry="1.7" fill="${c}" transform="rotate(${i % 2 ? -35 : 35} ${i % 2 ? 9.6 : 14.4} ${y + 1})"/>`).join("")}<ellipse cx="12" cy="2.6" rx="1.8" ry="2.4" fill="${c}"/></svg>`;
const SNOW = `<svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="4" fill="#fff"/></svg>`;
const CLOUD = `<svg viewBox="0 0 120 50"><path d="M20 44c-10 0-16-6-16-13s7-13 15-12c2-9 10-15 20-15 10 0 17 6 19 14 10-3 20 4 20 13 0 8-7 13-15 13z" fill="#fff"/></svg>`;

// 有背景圖的主題：圖片已含花枝／貓咪等插圖，所以不再疊向量裝飾，只保留飄落動畫（天空藍的圖已有雲，不再加雲）
const IMG_THEMES = new Set(["sakura", "sky", "green", "lavender", "mist"]);

const DECOR = {
  petal: { n: 14, make: (i) => PETAL(["#F4B6B6", "#F8CBC8", "#EFA3A8", "#FBD9D2"][i % 4]), cls: "fl" },
  leaf: { n: 11, make: (i) => LEAF(["#9DB56B", "#C9A04A", "#B7C47F", "#C98B52"][i % 4]), cls: "fl" },
  lav: { n: 12, make: (i) => LAV(["#B79BC9", "#C9B0D8", "#A88CB4"][i % 3]), cls: "fl" },
  snow: { n: 30, make: () => SNOW, cls: "fl snow" },
  cloud: { n: 4, make: () => CLOUD, cls: "cl" },
};

// 固定的偽隨機（每次畫面一致、不用 Math.random，也方便測試）
const rnd = (i, k) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };

function buildDecor(kind) {
  const box = document.getElementById("bgAnim"); if (!box) return;
  if (!box.dataset.classic) box.dataset.classic = box.innerHTML;
  if (kind === "none") { box.innerHTML = "";  return; }
  if (kind === "classic") { box.innerHTML = box.dataset.classic;  return; }
  const d = DECOR[kind]; let html = "";
  for (let i = 0; i < d.n; i++) {
    const size = kind === "snow" ? 4 + rnd(i, 1) * 7 : kind === "cloud" ? 90 + rnd(i, 1) * 70 : 16 + rnd(i, 1) * 14;
    html += `<i class="${d.cls}" style="--x:${(rnd(i, 2) * 96).toFixed(1)}%;--s:${size.toFixed(0)}px;--d:${(kind === "snow" ? 12 + rnd(i, 3) * 12 : kind === "cloud" ? 60 + rnd(i, 3) * 50 : 14 + rnd(i, 3) * 12).toFixed(1)}s;--dl:${(-rnd(i, 4) * 24).toFixed(1)}s;--y:${(rnd(i, 5) * 70).toFixed(0)}%">${d.make(i)}</i>`;
  }
  box.innerHTML = html;
  // 左下花枝放在內容上層（不攔截點擊），才不會被卡片蓋住

}

// 捲動狀態：決定底部導覽列何時透明（背景圖主題用）
function track() {
  const de = document.documentElement, y = window.scrollY;
  de.classList.toggle("is-end", y + window.innerHeight >= de.scrollHeight - 100);
}
let tracking = false;
function startTrack() {
  if (tracking) return; tracking = true;
  window.addEventListener("scroll", track, { passive: true }); window.addEventListener("resize", track);
  if (window.ResizeObserver) new ResizeObserver(track).observe(document.body);
  track();
}

// 瀏覽器上方狀態列顏色：iOS 只改 content 常不會重畫，所以整個換掉 <meta>，並用 #RRGGBB 格式
function setBarColor() {
  const m = getComputedStyle(document.documentElement).backgroundColor.match(/\d+/g);
  if (!m) return;
  const hex = "#" + m.slice(0, 3).map((n) => (+n).toString(16).padStart(2, "0")).join("");
  document.querySelectorAll('meta[name="theme-color"]').forEach((x) => x.remove());
  const meta = document.createElement("meta"); meta.name = "theme-color"; meta.content = hex;
  document.head.append(meta);
  // iOS Safari 不一定在頁面執行中重讀顏色：輕推 1px 並還原，促使它重新判斷上方狀態列
  requestAnimationFrame(() => { const y = window.scrollY; window.scrollTo(0, y + 1); window.scrollTo(0, y); });
}

export function applyTheme(id, { save = false } = {}) {
  startTrack();
  const t = THEMES.find((x) => x.id === id) || THEMES[0];
  document.documentElement.dataset.theme = t.id;
  setBarColor();
  PALETTE.splice(0, PALETTE.length, ...t.pal);
  buildDecor(t.decor);
  if (save) { try { localStorage.setItem(KEY, t.id); } catch { /* 儲存失敗仍可使用本次 */ } }
  document.dispatchEvent(new CustomEvent("cozy-theme", { detail: t.id }));
}
