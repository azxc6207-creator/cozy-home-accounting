// PWA：註冊 Service Worker、偵測新版本（更新不會清除 IndexedDB 裡的資料）
let registration = null;

export async function initPwa({ onUpdateReady }) {
  if (!("serviceWorker" in navigator)) return null;
  try {
    registration = await navigator.serviceWorker.register("./service-worker.js");
  } catch (e) { console.warn("Service Worker 註冊失敗", e); return null; }

  const offer = (worker) => onUpdateReady(() => worker.postMessage({ type: "SKIP_WAITING" }));
  if (registration.waiting && navigator.serviceWorker.controller) offer(registration.waiting);
  registration.addEventListener("updatefound", () => {
    const w = registration.installing; if (!w) return;
    w.addEventListener("statechange", () => { if (w.state === "installed" && navigator.serviceWorker.controller) offer(w); });
  });
  let reloaded = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (reloaded) return; reloaded = true; location.reload(); });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") registration.update().catch(() => {}); });
  return registration;
}

export async function checkForUpdate() {
  if (!registration) return "unsupported";
  try { await registration.update(); } catch (e) { return "error"; }
  return registration.waiting ? "ready" : "latest";
}
