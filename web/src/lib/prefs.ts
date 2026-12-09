import type { Prefs } from './types';

const PREFS_KEY = 'nexus.prefs.v1';
const MODEL_KEY = 'nexus.key.v1';

export const defaultPrefs: Prefs = {
  lang: typeof navigator !== 'undefined' && navigator.language.toLowerCase().startsWith('ar') ? 'ar' : 'en',
  sound: true,
  rate: 1,
  textScale: 'md',
  contrast: 'normal',
  motion: 'full',
  detail: 'standard',
  theme: 'dark',
};

export function loadPrefs(): Prefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return defaultPrefs;
    const parsed = JSON.parse(raw) as Partial<Prefs>;
    return { ...defaultPrefs, ...parsed };
  } catch {
    return defaultPrefs;
  }
}

export function savePrefs(prefs: Prefs): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    /* private mode: keep working with in-memory state */
  }
}

export function applyPrefs(prefs: Prefs): void {
  const root = document.documentElement;
  root.lang = prefs.lang;
  root.dir = prefs.lang === 'ar' ? 'rtl' : 'ltr';
  root.dataset.text = prefs.textScale;
  root.dataset.contrast = prefs.contrast;
  root.dataset.motion = prefs.motion;
  root.dataset.theme = prefs.theme;
  root.style.colorScheme = prefs.theme;
}

export function getStoredKey(): string | null {
  try {
    return localStorage.getItem(MODEL_KEY);
  } catch {
    return null;
  }
}

export function setStoredKey(value: string): void {
  try {
    if (value) localStorage.setItem(MODEL_KEY, value);
    else localStorage.removeItem(MODEL_KEY);
  } catch {
    /* ignore */
  }
}
