// PWA：註冊 Service Worker、偵測新版本（更新不會清除 IndexedDB 裡的資料）
let registration = null;
let applyFn = null;   // 目前可套用的更新（有新版本時才有）
export const getApply = () => applyFn;

export async function initPwa({ onUpdateReady }) {
  if (!("serviceWorker" in navigator)) return null;
  try {
    registration = await navigator.serviceWorker.register("./service-worker.js");
  } catch (e) { console.warn("Service Worker 註冊失敗", e); return null; }

  const offer = (worker) => { applyFn = () => worker.postMessage({ type: "SKIP_WAITING" }); onUpdateReady(applyFn); };
  if (registration.waiting && navigator.serviceWorker.controller) offer(registration.waiting);
  registration.addEventListener("updatefound", () => {
    const w = registration.installing; if (!w) return;
    w.addEventListener("statechange", () => { if (w.state === "installed" && navigator.serviceWorker.controller) offer(w); });
  });
  // 第一次安裝時 Service Worker 接管頁面也會觸發 controllerchange，那時不能重新整理（使用者可能正在輸入網址與密碼）；只有「更新」才重新整理
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (reloaded || !hadController) return; reloaded = true; location.reload(); });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") registration.update().catch(() => {}); });
  return registration;
}

export async function checkForUpdate() {
  if (!registration) return "unsupported";
  try { await registration.update(); } catch (e) { return "error"; }
  if (registration.waiting) { const w = registration.waiting; applyFn = () => w.postMessage({ type: "SKIP_WAITING" }); return "ready"; }
  return "latest";
}
