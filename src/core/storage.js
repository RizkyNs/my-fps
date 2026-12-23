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
  /** Simpan hasil match; kembalikan { stats, isNewBest }. */
  saveLastMatch(match) {
    const stats = this.loadStats();
    const prevBest = stats.bestScore || 0;
    const isNewBest = match.score > prevBest;
    stats.lastMatch = match;
    if (isNewBest) {
      stats.bestScore = match.score;
      stats.bestRank = match.rank;
      stats.bestCombo = match.bestCombo;
      stats.bestKills = match.kills;
    }
    stats.bestCombo = Math.max(stats.bestCombo || 0, match.bestCombo || 0);
    stats.bestKills = Math.max(stats.bestKills || 0, match.kills || 0);
    stats.plays = (stats.plays || 0) + 1;
    safeWrite(STORAGE_KEYS.stats, stats);
    return { stats, isNewBest };
  },
};
