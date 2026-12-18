// 摺疊框（<details>）開合動畫：點一下展開、再點一下收起，約 0.3 秒。
// 連點時從目前高度反向，不會跳動；系統設為「減少動態效果」時維持瞬間開合。
const DUR = 300;
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function toggle(d) {
  const want = d._anim ? !d._want : !d.open;   // 動畫進行中再點 → 反向
  const h0 = d.getBoundingClientRect().height;
  if (d._anim) { d._anim.onfinish = null; d._anim.cancel(); d._anim = null; }
  d.style.overflow = "";
  let h1;
  if (want) { d.open = true; h1 = d.getBoundingClientRect().height; }
  else { d.open = false; h1 = d.getBoundingClientRect().height; d.open = true; }
  d._want = want;
  d.style.overflow = "hidden";
  const a = d.animate([{ height: `${h0}px` }, { height: `${h1}px` }], { duration: DUR, easing: "ease-in-out" });
  d._anim = a;
  a.onfinish = () => { d._anim = null; d.style.overflow = ""; d.open = want; };
}

export function initAccordion() {
  document.addEventListener("click", (e) => {
    const s = e.target.closest && e.target.closest("summary");
    const d = s && s.parentElement;
    if (!d || d.tagName !== "DETAILS" || reduced()) return;
    e.preventDefault();
    toggle(d);
  });
}
