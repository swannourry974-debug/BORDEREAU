const STORAGE_KEY = 'bordero_auth_redirect_guard';
const WINDOW_MS = 20000;
const MAX_REDIRECTS = 3;

const readState = () => {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY) || 'null') || { count: 0, updatedAt: 0, lastTarget: '' };
  } catch {
    return { count: 0, updatedAt: 0, lastTarget: '' };
  }
};

export const recordAuthRedirect = (target) => {
  const now = Date.now();
  const previous = readState();
  const sameWindow = now - previous.updatedAt < WINDOW_MS;
  const sameTarget = previous.lastTarget === target;
  const count = sameWindow && sameTarget ? previous.count + 1 : 1;
  const next = { count, updatedAt: now, lastTarget: target };
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  console.warn('[Bordero auth] redirection vers connexion', next);
  return { ...next, blocked: count > MAX_REDIRECTS };
};

export const clearAuthRedirectGuard = () => {
  sessionStorage.removeItem(STORAGE_KEY);
};