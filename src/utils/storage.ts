import { AppState } from '../types/claimCheck';

const STORAGE_KEY = 'claim-check-state-v1';

export function loadAppState(fallback: AppState): AppState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as AppState;
    if (
      !parsed ||
      !Array.isArray(parsed.items) ||
      !Array.isArray(parsed.claims) ||
      !Array.isArray(parsed.profiles) ||
      !parsed.activeUserId
    ) {
      return fallback;
    }
    return parsed;
  } catch {
    return fallback;
  }
}

export function saveAppState(state: AppState): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function clearAppState(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
