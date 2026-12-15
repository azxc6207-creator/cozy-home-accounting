export const $ = (id) => document.getElementById(id);
export const pad = (n) => String(n).padStart(2, "0");
export function todayStr() { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
export function fmt(n) {
  const r = Math.round(n * 100) / 100;
  return r.toLocaleString("zh-TW", { maximumFractionDigits: 2 });
}
// 建立元素（一律用 textContent，不拼接 HTML，避免項目名稱含特殊字元造成顯示錯誤或注入）
export function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === "class") e.className = v;
    else if (k === "text") e.textContent = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v);
  }
  kids.forEach((c) => e.append(c));
  return e;
}
export function chipGroup(box, options, current, onPick, allLabel) {
  box.textContent = "";
  const items = allLabel ? [["", allLabel], ...options.map((o) => [o, o])] : options.map((o) => [o, o]);
  items.forEach(([val, label]) =>
    box.append(el("button", { type: "button", class: "chip" + (val === current ? " on" : ""), text: label, onclick: () => onPick(val) })));
}
