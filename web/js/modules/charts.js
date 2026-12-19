// 原生 SVG／DOM 圖表（不使用外部圖表套件，載入快、可離線）
import { el, fmt } from "../utils.js";

// 圖表配色：由 theme.js 在切換主題時就地更新（陣列內容改變，匯入的地方自動看到新色）
export const cv = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
export const PALETTE = ["#F5A623", "#E07A5F", "#3F7A5B", "#FFC857", "#B8390A", "#81B29A", "#F2CC8F", "#B56576", "#6D9DC5", "#A9895C"];
const NS = "http://www.w3.org/2000/svg";
const svgEl = (tag, attrs = {}, text) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (text != null) e.textContent = text;
  return e;
};
export function fmtShort(n) {
  const a = Math.abs(n);
  if (a >= 100000000) return `${(n / 100000000).toFixed(1)}億`;
  if (a >= 10000) return `${(n / 10000).toFixed(a >= 100000 ? 0 : 1)}萬`;
  return fmt(n);
}

/** 長條圖：series=[{name,color,values[]}]；多個 series 時堆疊。可點選長條。窄螢幕時用橫向捲動（每根至少 44px 寬）。 */
export function barChart({ labels, series, onSelect, selected = -1, width = 340 }) {
  const n = labels.length, left = 46, top = 22, bottom = 34, H = 230, slot = 44;
  const W = Math.max(width, left + n * slot + 8);
  const totals = labels.map((_, i) => series.reduce((s, x) => s + Math.max(0, x.values[i] || 0), 0));
  const negs = labels.map((_, i) => series.reduce((s, x) => s + Math.min(0, x.values[i] || 0), 0));
  const max = Math.max(1, ...totals), min = Math.min(0, ...negs);
  const plotH = H - top - bottom, span = max - min;
  const y = (v) => top + (max - v) / span * plotH;
  const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: "img", "aria-label": "長條圖" });
  for (let g = 0; g <= 3; g++) {
    const v = min + (span * g) / 3, yy = y(v);
    svg.append(svgEl("line", { x1: left, x2: W - 4, y1: yy, y2: yy, stroke: cv("--track"), "stroke-width": 1 }));
    svg.append(svgEl("text", { x: left - 6, y: yy + 4, "text-anchor": "end", "font-size": 11, fill: cv("--muted") }, fmtShort(v)));
  }
  labels.forEach((lb, i) => {
    const x = left + i * slot + 6, bw = slot - 12;
    let pos = 0, neg = 0;
    const g = svgEl("g", { class: "bar" + (i === selected ? " sel" : ""), "data-i": i, tabindex: 0, role: "button", "aria-label": `${lb} ${fmt(series.reduce((s, x2) => s + (x2.values[i] || 0), 0))}` });
    g.append(svgEl("rect", { x: left + i * slot, y: top, width: slot, height: plotH, fill: "transparent" })); // 加大點選範圍
    series.forEach((s) => {
      const v = s.values[i] || 0; if (!v) return;
      const y0 = v >= 0 ? y(pos + v) : y(neg), h = Math.max(1, Math.abs(y(pos) - y(pos + v)));
      if (v >= 0) { g.append(svgEl("rect", { x, y: y0, width: bw, height: h, rx: 4, fill: s.color })); pos += v; }
      else { g.append(svgEl("rect", { x, y: y(neg), width: bw, height: Math.max(1, Math.abs(y(neg + v) - y(neg))), rx: 4, fill: s.color })); neg += v; }
    });
    if (series.length === 1 && totals[i] + negs[i] !== 0) g.append(svgEl("text", { x: x + bw / 2, y: Math.min(y(totals[i]), y(negs[i] < 0 ? negs[i] : 0)) - 4, "text-anchor": "middle", "font-size": 10.5, fill: cv("--ink"), "font-weight": 700 }, fmtShort(series[0].values[i])));
    g.append(svgEl("text", { x: left + i * slot + slot / 2, y: H - 14, "text-anchor": "middle", "font-size": 11, fill: cv("--muted") }, lb));
    const pick = () => onSelect && onSelect(i);
    g.addEventListener("click", pick);
    g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } });
    svg.append(g);
  });
  return svg;
}

/** 甜甜圈圖 + 圖例列表。slices=[{label,value,color}] */
export function donut(slices, { size = 190 } = {}) {
  const total = slices.reduce((s, x) => s + x.value, 0);
  const wrap = el("div", { class: "donut" });
  const svg = svgEl("svg", { viewBox: "0 0 100 100", width: size, height: size, role: "img", "aria-label": "比例圖" });
  const r = 38, cx = 50, cy = 50, C = 2 * Math.PI * r;
  let offset = 0;
  svg.append(svgEl("circle", { cx, cy, r, fill: "none", stroke: cv("--track"), "stroke-width": 16 }));
  slices.forEach((s) => {
    const len = total ? (s.value / total) * C : 0;
    svg.append(svgEl("circle", { cx, cy, r, fill: "none", stroke: s.color, "stroke-width": 16, "stroke-dasharray": `${len} ${C - len}`, "stroke-dashoffset": -offset, transform: `rotate(-90 ${cx} ${cy})` }));
    offset += len;
  });
  svg.append(svgEl("text", { x: cx, y: cy - 2, "text-anchor": "middle", "font-size": 7, fill: cv("--muted") }, "合計"));
  svg.append(svgEl("text", { x: cx, y: cy + 9, "text-anchor": "middle", "font-size": 9.5, "font-weight": 900, fill: cv("--ink") }, fmtShort(total)));
  wrap.append(svg);
  const legend = el("div", { class: "legend" });
  slices.forEach((s) => legend.append(el("div", { class: "legend-row" },
    el("span", { class: "dot", style: `background:${s.color}` }), el("span", { class: "lg-name", text: s.label }),
    el("span", { class: "lg-val", text: `${fmt(s.value)}（${total ? ((s.value / total) * 100).toFixed(1) : 0}%）` }))));
  wrap.append(legend);
  return wrap;
}

/** 橫向比例條（分類累積、專案統計用） */
export function hbars(items, { color, onSelect, selected } = {}) {
  const max = Math.max(1, ...items.map((i) => i.value));
  const box = el("div", { class: "hbars" });
  items.forEach((it) => box.append(el(onSelect ? "button" : "div", { class: "hbar" + (onSelect ? " tap" : "") + (selected === it.label ? " on" : ""), ...(onSelect ? { type: "button", "aria-pressed": String(selected === it.label), onclick: () => onSelect(it) } : {}) },
    el("div", { class: "hbar-top" }, el("span", { text: it.label }), el("span", { text: fmt(it.value) })),
    el("div", { class: "track" }, el("div", { class: "fill", style: `width:${(it.value / max) * 100}%;background:${it.color || color || cv("--orange")}` })))));
  return box;
}
