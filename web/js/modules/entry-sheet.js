// 新增／編輯一筆的底部表單
import { S, connected } from "../state.js";
import { $, chipGroup, todayStr, fmt } from "../utils.js";
import { COLS, DELETE_UNDO_MS } from "../config.js";
import { parseAmount } from "../math.js";
import { addRecord, updateRecord, removeRecord } from "./records.js";
import { toast } from "./toast.js";
import { enqueue } from "../sync.js";
import { DB } from "../database.js";

let editing = null;
let form = { type: "支出", member: "", cat: "", proj: "" };
let onSaved = () => {};
let goSettings = () => {};

const catsFor = (type) => (type === "收入" ? S.settings.income_categories : S.settings.expense_categories);

function renderChips() {
  chipGroup($("sMember"), S.settings.members, form.member, (v) => { form.member = v; renderChips(); });
  chipGroup($("sCat"), catsFor(form.type), form.cat, (v) => { form.cat = v; renderChips(); });
  const projs = (S.rawSettings.projects || []).filter((p) => p && p !== "無");
  $("sProjWrap").hidden = !projs.length;
  if (projs.length) chipGroup($("sProj"), projs, form.proj, (v) => { form.proj = v === form.proj ? "" : v; renderChips(); }, "無");
  [...$("typeSeg").children].forEach((b) => { const on = b.dataset.v === form.type; b.classList.toggle("on", on); b.setAttribute("aria-selected", String(on)); });
}

export async function openEntry(row, prefill = null) {
  if (!connected()) { goSettings(); toast("請先到「設定」連線，或選擇示範模式"); return; }
  editing = row || null;
  const last = await DB.getMeta("lastMember", "");
  form = row
    ? { type: row["類型"], member: row["記帳人"], cat: row["類別"], proj: row["專案"] === "無" ? "" : row["專案"] || "" }
    : { type: "支出", member: S.settings.members.includes(last) ? last : S.settings.members[0], cat: S.settings.expense_categories[0], proj: "" };
  if (prefill) form = { type: prefill.type, member: prefill.payer, cat: prefill.category, proj: "" };
  $("sheetTitle").textContent = row ? "✏️ 編輯紀錄" : prefill ? "🎤 確認這筆" : "記一筆";
  $("fDate").value = row ? row["日期"] : prefill ? prefill.date : S.selDate || todayStr();
  $("fItem").value = row ? row["項目"] : prefill ? prefill.item : "";
  $("fAmt").value = row ? String(row["金額"]) : prefill && prefill.amount ? String(prefill.amount) : "";
  $("fNote").value = row ? row["備註"] : "";
  $("sDelete").hidden = !row;
  setAmtError("");
  updateHint();
  renderChips();
  clearTimeout(closeTimer); closeTimer = 0; $("sheetWrap").classList.remove("closing");
  $("sheetWrap").hidden = false;
  document.body.classList.add("modal-open");
  if (prefill && prefill.notes && prefill.notes.length) { setAmtError(`⚠️ ${prefill.notes.join("；")}`); }
  if (!row && !(prefill && prefill.amount)) setTimeout(() => $("fAmt").focus(), 60);
}

let closeTimer = 0;
const finishClose = () => { clearTimeout(closeTimer); closeTimer = 0; const w = $("sheetWrap"); w.hidden = true; w.classList.remove("closing"); document.body.classList.remove("modal-open"); };
export function closeEntry() { finishClose(); editing = null; }
/** 按「取消」或點背景：淡出約 0.3 秒後才關閉（系統設為減少動態效果時直接關） */
export function closeEntryFade() {
  const w = $("sheetWrap");
  if (w.hidden || closeTimer) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { closeEntry(); return; }
  w.classList.add("closing"); editing = null;
  closeTimer = setTimeout(finishClose, 300);
}

function setAmtError(msg) { const h = $("calcHint"); h.textContent = msg; h.classList.toggle("bad", !!msg); if (msg) $("fAmt").setAttribute("aria-invalid", "true"); else $("fAmt").removeAttribute("aria-invalid"); }
function updateHint() {
  const t = $("fAmt").value.trim();
  if (!t) { setAmtError(""); return; }
  const v = parseAmount(t);
  if (v == null) { setAmtError("看不懂這個金額，請重新輸入"); return; }
  setAmtError(""); $("calcHint").textContent = /[^0-9.\s]/.test(t) ? `= ${fmt(v)}` : "";
}

async function save(ev) {
  ev.preventDefault();
  const amt = parseAmount($("fAmt").value);
  if (amt == null || amt <= 0) { setAmtError(amt == null ? "看不懂這個金額，請重新輸入" : "金額要大於 0"); $("fAmt").focus(); return; }
  const base = editing ? { ...editing } : Object.fromEntries(COLS.map((c) => [c, ""]));
  const row = Object.assign(base, {
    ID: editing ? editing.ID : `${form.type === "支出" ? "EXP" : "INC"}-${Date.now()}`,
    "日期": $("fDate").value || todayStr(), "類型": form.type, "類別": form.cat,
    "項目": $("fItem").value.trim() || "未填寫", "金額": amt, "記帳人": form.member, "備註": $("fNote").value.trim(),
  });
  row["專案"] = form.proj;
  if (!editing) row["結帳狀態"] = "未結帳";
  DB.setMeta("lastMember", form.member);
  const isEdit = !!editing;
  if (row["日期"].slice(0, 7) !== S.month) { S.month = row["日期"].slice(0, 7); } S.selDate = row["日期"]; // 記到別的月份時，自動切到那個月
  closeEntry();
  toast(isEdit ? "已儲存修改" : "🎉 已新增");
  await (isEdit ? updateRecord(row) : addRecord(row));
  if (!isEdit && S.rawSettings.line_notify_enabled && !S.cfg.demo) {
    const icon = row["類型"] === "收入" ? "✨" : "💸";
    await enqueue({ op: "notify", message: `${icon} ${row["記帳人"]} 新增了一筆${row["類型"]}\n${row["類別"]}｜${row["項目"]}\n金額：$${Math.round(row["金額"]).toLocaleString("en-US")}` });
  }
  onSaved();
}

async function del() {
  const row = editing; if (!row) return;
  closeEntry();
  const undo = await removeRecord(row);
  toast("已刪除", { undo: async () => { await undo(); toast("已復原"); }, ms: DELETE_UNDO_MS });
}

export function initEntrySheet({ saved, settingsPage }) {
  onSaved = saved; goSettings = settingsPage;
  [...$("typeSeg").children].forEach((b) => (b.onclick = () => { form.type = b.dataset.v; form.cat = catsFor(form.type)[0]; renderChips(); }));
  $("fAmt").oninput = updateHint;
  $("sheet").onsubmit = save;
  $("sCancel").onclick = closeEntryFade;
  $("sheetBackdrop").onclick = closeEntryFade;
  $("sDelete").onclick = del;
  $("fab").onclick = () => openEntry(null);
  // iOS 鍵盤彈出會縮小可視區：讓表單高度跟著縮，並把正在輸入的欄位捲到看得見的位置
  const vv = window.visualViewport;
  const fit = () => document.documentElement.style.setProperty("--vvh", `${vv ? vv.height : window.innerHeight}px`);
  fit();
  if (vv) { vv.addEventListener("resize", fit); vv.addEventListener("scroll", fit); }
  $("sheet").addEventListener("focusin", (e) => { if (e.target.matches("input")) setTimeout(() => e.target.scrollIntoView({ block: "center", behavior: "smooth" }), 250); });
}
