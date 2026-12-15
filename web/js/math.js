// 金額算式：支援 + - * / 與括號，也支援口說「1加1」「三百減五十」「10除以2」（與 Python 版規則一致）
const CN_DIGIT = { "零": 0, "〇": 0, "一": 1, "二": 2, "兩": 2, "三": 3, "四": 4, "五": 5, "六": 6, "七": 7, "八": 8, "九": 9 };
const CN_UNIT = { "十": 10, "百": 100, "千": 1000 };
const CN_CHARS = "零〇一二兩三四五六七八九十百千萬";

export function cnToInt(s) {
  let total = 0, section = 0, num = 0, last = null;
  for (const ch of s) {
    if (ch in CN_DIGIT) num = CN_DIGIT[ch];
    else if (ch in CN_UNIT) { section += (num || 1) * CN_UNIT[ch]; num = 0; last = CN_UNIT[ch]; }
    else if (ch === "萬") { section += num; total += (section || 1) * 10000; section = 0; num = 0; last = null; }
  }
  if (num && (last === 100 || last === 1000) && s.length >= 2 && "百千".includes(s[s.length - 2])) num = num * (last / 10); // 「一百五」=150
  return total + section + num;
}

export function normalizeMath(text) {
  let s = String(text);
  [["＋", "+"], ["－", "-"], ["−", "-"], ["–", "-"], ["＊", "*"], ["×", "*"], ["✕", "*"], ["÷", "/"], ["／", "/"], ["．", "."], ["，", ""], [",", ""]]
    .forEach(([a, b]) => { s = s.split(a).join(b); });
  s = s.replace(/[０-９]/g, (c) => String(c.charCodeAt(0) - 0xFF10));
  [["乘以", "*"], ["除以", "/"], ["加上", "+"], ["減去", "-"], ["减去", "-"], ["乘", "*"], ["除", "/"], ["加", "+"], ["減", "-"], ["减", "-"]]
    .forEach(([a, b]) => { s = s.split(a).join(b); });
  s = s.replace(/(\d)\s*[xX]\s*(?=\d)/g, "$1*"); // 不用 lookbehind：舊版 iOS Safari 不支援
  s = s.replace(new RegExp(`[${CN_CHARS}]+`, "g"), (m) => String(cnToInt(m)));
  return s;
}

// 不使用 eval：遞迴下降解析
function evalExpr(src) {
  const s = src.replace(/\s+/g, ""); let i = 0;
  const peek = () => s[i];
  function number() {
    const m = /^(\d+(\.\d+)?|\.\d+)/.exec(s.slice(i));
    if (!m) throw new Error("num");
    i += m[0].length; return parseFloat(m[0]);
  }
  function factor() {
    if (peek() === "-") { i++; return -factor(); }
    if (peek() === "+") { i++; return factor(); }
    if (peek() === "(") { i++; const v = expr(); if (peek() !== ")") throw new Error("paren"); i++; return v; }
    return number();
  }
  function term() { let v = factor(); while (peek() === "*" || peek() === "/") { const op = s[i++]; const r = factor(); v = op === "*" ? v * r : v / r; } return v; }
  function expr() { let v = term(); while (peek() === "+" || peek() === "-") { const op = s[i++]; const r = term(); v = op === "+" ? v + r : v - r; } return v; }
  const v = expr();
  if (i !== s.length) throw new Error("tail");
  return v;
}

/** 回傳數字；看不懂時回傳 null */
export function parseAmount(text) {
  const cleaned = normalizeMath(text).replace(/[^0-9+\-*/.()\s]/g, "");
  if (!cleaned.trim()) return null;
  try { const v = evalExpr(cleaned); return Number.isFinite(v) ? Math.round(v * 100) / 100 : null; } catch (e) { return null; }
}
