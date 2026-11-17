import { useSyncExternalStore } from 'react';

export interface UserPrefs {
  displayName: string;
  dailyGoal: number;
  reducedMotion: boolean;
}

const PREFS_KEY = 'recall-studio-prefs-v1';
const DEFAULT_PREFS: UserPrefs = {
  displayName: '',
  dailyGoal: 20,
  reducedMotion: false,
};

function loadPrefs(): UserPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<UserPrefs>;
    return {
      displayName: typeof parsed.displayName === 'string' ? parsed.displayName.slice(0, 40) : '',
      dailyGoal:
        typeof parsed.dailyGoal === 'number' && Number.isFinite(parsed.dailyGoal) && parsed.dailyGoal >= 1
          ? Math.min(500, Math.round(parsed.dailyGoal))
          : 20,
      reducedMotion: typeof parsed.reducedMotion === 'boolean' ? parsed.reducedMotion : false,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

let prefs: UserPrefs = loadPrefs();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((fn) => fn());

export const prefsStore = {
  getSnapshot: () => prefs,
  subscribe: (fn: () => void) => {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
  update(patch: Partial<UserPrefs>) {
    const next: UserPrefs = {
      displayName:
        typeof patch.displayName === 'string' ? patch.displayName.trim().slice(0, 40) : prefs.displayName,
      dailyGoal:
        typeof patch.dailyGoal === 'number' && Number.isFinite(patch.dailyGoal)
          ? Math.max(1, Math.min(500, Math.round(patch.dailyGoal)))
          : prefs.dailyGoal,
      reducedMotion: typeof patch.reducedMotion === 'boolean' ? patch.reducedMotion : prefs.reducedMotion,
    };
    prefs = next;
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors for optional preferences
    }
    emit();
  },
  reset() {
    prefs = DEFAULT_PREFS;
    try {
      localStorage.removeItem(PREFS_KEY);
    } catch {
      // Ignore storage errors
    }
    emit();
  },
};

export function usePrefs() {
  const state = useSyncExternalStore(prefsStore.subscribe, prefsStore.getSnapshot);
  return { ...state, updatePrefs: prefsStore.update, resetPrefs: prefsStore.reset };
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
