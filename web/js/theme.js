// 主題系統：5 種主題 + 經典外觀。只換外觀（色彩、形狀、裝飾、動畫），不碰資料、API、同步或導覽順序。
// 選擇存在這支裝置的 localStorage（Safari 與加到主畫面的 App 各自獨立）；index.html 的小段 inline script 會在畫面繪出前先套用，避免閃一下。
import { PALETTE } from "./modules/charts.js";

const KEY = "cozy-theme";
export const DEFAULT_THEME = "sakura";

export const THEMES = [
  { id: "sakura", name: "櫻花日系", sub: "柔粉奶油・花瓣飄落", sw: ["#FFF3E8", "#D98282", "#EBC4B5"], decor: "petal",
    pal: ["#D98282", "#EBA98F", "#71946B", "#E9C6A0", "#8B6550", "#B7C9A0", "#F0B6B8", "#C99AA8", "#9AB4C8", "#B89A82"] },
  { id: "sky", name: "天空藍貓咪", sub: "清新療癒・貓咪搖尾巴", sw: ["#EAF3FB", "#7DAED2", "#BDD6EA"], decor: "cloud",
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
  if (kind === "classic") { box.innerHTML = box.dataset.classic; return; }
  const d = DECOR[kind]; let html = "";
  for (let i = 0; i < d.n; i++) {
    const size = kind === "snow" ? 4 + rnd(i, 1) * 7 : kind === "cloud" ? 90 + rnd(i, 1) * 70 : 16 + rnd(i, 1) * 14;
    html += `<i class="${d.cls}" style="--x:${(rnd(i, 2) * 96).toFixed(1)}%;--s:${size.toFixed(0)}px;--d:${(kind === "snow" ? 12 + rnd(i, 3) * 12 : kind === "cloud" ? 60 + rnd(i, 3) * 50 : 14 + rnd(i, 3) * 12).toFixed(1)}s;--dl:${(-rnd(i, 4) * 24).toFixed(1)}s;--y:${(rnd(i, 5) * 70).toFixed(0)}%">${d.make(i)}</i>`;
  }
  box.innerHTML = html;
}

// 頂部列右側的小裝飾（不攔截點擊，不影響版面）
const CAT = `<svg viewBox="0 0 70 42"><g class="tail"><path d="M52 32C66 30 67 14 58 11" stroke="#8FB6D6" stroke-width="5" fill="none" stroke-linecap="round"/></g><ellipse cx="34" cy="32" rx="20" ry="9" fill="#F8FBFF" stroke="#8FB6D6" stroke-width="2"/><path d="M12 14l3-9 7 5zM30 14l-3-9-7 5z" fill="#F8FBFF" stroke="#8FB6D6" stroke-width="2" stroke-linejoin="round"/><circle cx="21" cy="19" r="10" fill="#F8FBFF" stroke="#8FB6D6" stroke-width="2"/><circle cx="17.5" cy="18" r="1.3" fill="#52677A"/><circle cx="24.5" cy="18" r="1.3" fill="#52677A"/><path d="M20 21.5l1 1 1-1" stroke="#D58A9B" stroke-width="1.4" fill="none" stroke-linecap="round"/></svg>`;
const BRANCH = `<svg viewBox="0 0 80 40"><path d="M2 36C22 30 44 24 76 6" stroke="#8B6550" stroke-width="2.4" fill="none" stroke-linecap="round"/>${[[20, 29], [38, 22], [56, 14], [68, 8]].map(([x, y]) => `<g transform="translate(${x} ${y})"><circle r="6" fill="#F4B6B6"/><circle r="2" fill="#D98282"/></g>`).join("")}</svg>`;
const SPRIG = `<svg viewBox="0 0 70 40"><path d="M4 36C24 30 44 22 66 8" stroke="#8B9B62" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M24 30c-2-8 2-12 8-12-1 7-3 10-8 12zM44 22c-2-8 2-12 8-12-1 7-3 10-8 12z" fill="#A9B57A"/><circle cx="14" cy="34" r="4" fill="#D9A441"/></svg>`;
const LSPRIG = `<svg viewBox="0 0 60 40"><path d="M30 38V12" stroke="#8AA58C" stroke-width="2" fill="none" stroke-linecap="round"/>${[8, 14, 20, 26].map((y, i) => `<ellipse cx="${i % 2 ? 25 : 35}" cy="${y}" rx="4.5" ry="2.8" fill="#B79BC9" transform="rotate(${i % 2 ? -30 : 30} ${i % 2 ? 25 : 35} ${y})"/>`).join("")}<ellipse cx="30" cy="5" rx="3" ry="4" fill="#A88CB4"/></svg>`;
const FLAKES = `<svg viewBox="0 0 70 40"><g stroke="#78A9D0" stroke-width="2" stroke-linecap="round" fill="none"><path d="M20 8v20M11 13l18 10M11 23l18-10"/><path d="M50 14v14M44 18l12 6M44 24l12-6" opacity=".75"/></g></svg>`;
const TOP = { sakura: BRANCH, sky: CAT, green: SPRIG, lavender: LSPRIG, mist: FLAKES };

function buildTop(id) {
  document.querySelectorAll(".topbar").forEach((t) => {
    t.querySelector(".tdeco")?.remove();
    if (!TOP[id]) return;
    const d = document.createElement("div"); d.className = "tdeco"; d.setAttribute("aria-hidden", "true"); d.innerHTML = TOP[id]; t.append(d);
  });
}

export function applyTheme(id, { save = false } = {}) {
  const t = THEMES.find((x) => x.id === id) || THEMES[0];
  document.documentElement.dataset.theme = t.id;
  const meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.content = t.sw[0];
  PALETTE.splice(0, PALETTE.length, ...t.pal);
  buildDecor(t.decor); buildTop(t.id);
  if (save) { try { localStorage.setItem(KEY, t.id); } catch { /* 儲存失敗仍可使用本次 */ } }
  document.dispatchEvent(new CustomEvent("cozy-theme", { detail: t.id }));
}
