// Précharge des chunks différés quand le navigateur est inactif : le module est
// déjà en cache au premier clic, sans retarder le rendu initial.
export function preloadOnIdle(loaders = []) {
  if (typeof window === 'undefined' || !loaders.length) return;
  const run = () => loaders.forEach((load) => { Promise.resolve().then(load).catch(() => {}); });
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(run, { timeout: 3000 });
  } else {
    window.setTimeout(run, 1200);
  }
}
