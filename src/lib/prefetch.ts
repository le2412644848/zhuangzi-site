/** Connectivity is only a hint for speculative work, never a reason to block navigation. */
export function canPrefetch() {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  return navigator.onLine !== false && !connection?.saveData;
}

/** Wait for the controlling worker, not just registration, so it can cache the requests. */
export function onCacheIdle(run: () => void) {
  const sw = navigator.serviceWorker;
  if (!sw) return;

  let idle: number | undefined;
  const schedule = () => {
    if (!sw.controller || idle !== undefined) return;
    idle = typeof window.requestIdleCallback === "function"
      ? window.requestIdleCallback(run, { timeout: 5000 })
      : window.setTimeout(run, 3000);
  };
  schedule();
  sw.addEventListener("controllerchange", schedule);
  return () => {
    sw.removeEventListener("controllerchange", schedule);
    if (idle === undefined) return;
    if (typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idle);
    else window.clearTimeout(idle);
  };
}

/** 带着检索词或段号直达时，初始 HTML 不含空白书案的小景。 */
export function cachePictures(images: Iterable<string>) {
  return onCacheIdle(() => {
    if (!canPrefetch()) return;
    for (const src of images) {
      void fetch(src, { priority: "low", cache: "force-cache" }).catch(() => {});
    }
  });
}
