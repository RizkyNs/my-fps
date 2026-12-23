import { STORAGE_KEYS, DEFAULT_SETTINGS } from './config.js';

function safeRead(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function safeWrite(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* penyimpanan tidak tersedia (mode privat) — abaikan */
  }
}

export const storage = {
  loadSettings() {
    const saved = safeRead(STORAGE_KEYS.settings, {});
    return { ...DEFAULT_SETTINGS, ...(saved && typeof saved === 'object' ? saved : {}) };
  },
  saveSettings(settings) {
    safeWrite(STORAGE_KEYS.settings, settings);
  },
  loadStats() {
    const saved = safeRead(STORAGE_KEYS.stats, {});
    return saved && typeof saved === 'object' ? saved : {};
  },
  saveLastMatch(match) {
    const stats = this.loadStats();
    stats.lastMatch = match;
    if (typeof match.kills === 'number') {
      stats.bestKills = Math.max(stats.bestKills || 0, match.kills);
    }
    safeWrite(STORAGE_KEYS.stats, stats);
  },
};
