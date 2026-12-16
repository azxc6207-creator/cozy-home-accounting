// 備忘錄與購物清單（存在雲端設定，兩人共用）
import { S } from "../state.js";
import { $, el } from "../utils.js";
import { saveSettings } from "../settings-store.js";
import { toast } from "./toast.js";

function list(key, textKey, box, emptyText, doneLabel) {
  const items = S.rawSettings[key] || [];
  box.textContent = "";
  if (!items.length) box.append(el("div", { class: "empty-s", text: emptyText }));
  items.forEach((it) => box.append(el("div", { class: "memo-row" },
    el("span", { class: "memo-t", text: it[textKey] }),
    el("button", { type: "button", class: "icon-btn", "aria-label": doneLabel, text: "✓", onclick: () => saveSettings({ [key]: (S.rawSettings[key] || []).filter((x) => x.id !== it.id) }) }))));
}

export function renderMemo() {
  list("memos", "text", $("memoList"), "沒有備忘錄", "完成並移除");
  list("shopping_list", "item", $("shopList"), "購物清單是空的", "已買，移除");
}

export function initMemo() {
  const add = (formId, inputId, key, textKey) => {
    $(formId).onsubmit = async (e) => {
      e.preventDefault();
      const v = $(inputId).value.trim(); if (!v) return;
      $(inputId).value = "";
      await saveSettings({ [key]: [...(S.rawSettings[key] || []), { id: Date.now(), [textKey]: v }] });
      toast("已加入");
    };
  };
  add("memoForm", "memoIn", "memos", "text");
  add("shopForm", "shopIn", "shopping_list", "item");
}
