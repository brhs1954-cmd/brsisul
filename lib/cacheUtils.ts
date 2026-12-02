export interface CachedSheetPayload {
  updatedAt: string;
  data: Record<string, any[]>;
}

const SHEET_CACHE_KEY = 'brhaksa_sheet_bulk_cache_v1';
const ADMIN_SESSION_KEY = 'brhaksa_admin_unlocked_v1';
const ADMIN_PIN_STORAGE_KEY = 'brhaksa_admin_pin_v1';

export function saveSheetCache(data: Record<string, any[]>): string {
  const updatedAt = new Date().toISOString();
  try {
    const payload: CachedSheetPayload = { updatedAt, data };
    localStorage.setItem(SHEET_CACHE_KEY, JSON.stringify(payload));
  } catch (err) {
    console.warn('[Cache] Failed to save sheet cache:', err);
  }
  return updatedAt;
}

export function loadSheetCache(): CachedSheetPayload | null {
  try {
    const raw = localStorage.getItem(SHEET_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedSheetPayload;
    if (parsed && parsed.data && typeof parsed.data === 'object') {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function getStoredAdminPin(): string {
  try {
    return localStorage.getItem(ADMIN_PIN_STORAGE_KEY) || '1954';
  } catch {
    return '1954';
  }
}

export function setStoredAdminPin(pin: string): void {
  try {
    localStorage.setItem(ADMIN_PIN_STORAGE_KEY, pin);
  } catch {
    // ignore storage errors
  }
}

export function getAdminUnlocked(): boolean {
  try {
    return sessionStorage.getItem(ADMIN_SESSION_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setAdminUnlocked(unlocked: boolean): void {
  try {
    if (unlocked) {
      sessionStorage.setItem(ADMIN_SESSION_KEY, 'true');
    } else {
      sessionStorage.removeItem(ADMIN_SESSION_KEY);
    }
  } catch {
    // ignore storage errors
  }
}
