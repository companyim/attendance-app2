/** 창을 닫으면 사라지고, 탭을 숨겼다 켜거나 새로고침해도 남는 로그인 저장소. */

export const AUTH_STORAGE_KEYS = ['adminToken', 'studentToken', 'studentInfo', 'shopCart'] as const;
export type AuthStorageKey = (typeof AUTH_STORAGE_KEYS)[number];

export interface BrowserStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function readWebStorage(name: 'sessionStorage' | 'localStorage'): BrowserStorage | null {
  try {
    if (typeof window === 'undefined') return null;
    return window[name];
  } catch {
    return null;
  }
}

function sessionStore(): BrowserStorage | null {
  return readWebStorage('sessionStorage');
}

function localStore(): BrowserStorage | null {
  return readWebStorage('localStorage');
}

/** 예전 localStorage 토큰이 창을 닫아도 남지 않도록 지운다. */
export function clearLegacyLocalAuth(local: BrowserStorage | null = localStore()): void {
  if (!local) return;
  for (const key of AUTH_STORAGE_KEYS) {
    local.removeItem(key);
  }
}

export function getAuthItem(key: AuthStorageKey, session: BrowserStorage | null = sessionStore()): string | null {
  return session?.getItem(key) ?? null;
}

export function setAuthItem(
  key: AuthStorageKey,
  value: string,
  session: BrowserStorage | null = sessionStore(),
): void {
  session?.setItem(key, value);
}

export function removeAuthItem(key: AuthStorageKey, session: BrowserStorage | null = sessionStore()): void {
  session?.removeItem(key);
}

export function clearAdminAuth(session: BrowserStorage | null = sessionStore()): void {
  removeAuthItem('adminToken', session);
}

export function clearStudentAuth(session: BrowserStorage | null = sessionStore()): void {
  removeAuthItem('studentToken', session);
  removeAuthItem('studentInfo', session);
  removeAuthItem('shopCart', session);
}
