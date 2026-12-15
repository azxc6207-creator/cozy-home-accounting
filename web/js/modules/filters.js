import { S, emit } from "../state.js";
import { $, chipGroup } from "../utils.js";

export function filterCount() {
  return (S.filter.member ? 1 : 0) + (S.filter.cat ? 1 : 0) + (S.filter.kw.trim() ? 1 : 0);
}

export function renderFilterChips() {
  const cats = [...S.settings.expense_categories, ...S.settings.income_categories];
  chipGroup($("fMember"), S.settings.members, S.filter.member, (v) => { S.filter.member = v; renderFilterChips(); emit(); }, "全部成員");
  chipGroup($("fCat"), cats, S.filter.cat, (v) => { S.filter.cat = v; renderFilterChips(); emit(); }, "全部類別");
}

export function initFilters() {
  $("toggleFilter").onclick = () => {
    const p = $("filterPanel"); p.hidden = !p.hidden;
    $("toggleFilter").setAttribute("aria-expanded", String(!p.hidden));
    if (!p.hidden) renderFilterChips();
  };
  $("fKw").oninput = (e) => { S.filter.kw = e.target.value; emit(); };
  $("fReset").onclick = () => { S.filter = { member: "", cat: "", kw: "" }; $("fKw").value = ""; renderFilterChips(); emit(); };
}
