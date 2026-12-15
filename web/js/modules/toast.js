import { $ } from "../utils.js";
let timer = null;
export function toast(msg, { undo = null, ms = 2200, action = null, actionLabel = "" } = {}) {
  $("toastMsg").textContent = msg;
  const btn = $("toastBtn");
  const fn = undo || action;
  btn.hidden = !fn;
  btn.textContent = undo ? "復原" : actionLabel;
  btn.onclick = fn ? () => { $("toast").hidden = true; fn(); } : null;
  $("toast").hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => { $("toast").hidden = true; }, ms);
}
