// ─── Player Profile (localStorage-based) ───────────────────────────────

export type AgePreset = 'elementary' | 'middle';

export interface GameStats {
  played: number;
  avgAccuracy: number;
  lastDifficulty?: string;
}

export interface PlayerProfile {
  name: string;
  preset: AgePreset;
  gameStats: Record<string, GameStats>;
}

const PRESET_MAP: Record<string, AgePreset> = {
  '수현': 'middle',
  '이현': 'elementary',
};

const STORAGE_KEY = 'miniGameProfiles';

function loadProfiles(): Record<string, PlayerProfile> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveProfiles(profiles: Record<string, PlayerProfile>): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profiles));
  } catch {
    // localStorage full or unavailable
  }
}

export function getProfile(name: string): PlayerProfile {
  const profiles = loadProfiles();
  if (profiles[name]) return profiles[name];

  const profile: PlayerProfile = {
    name,
    preset: PRESET_MAP[name] || 'elementary',
    gameStats: {},
  };
  profiles[name] = profile;
  saveProfiles(profiles);
  return profile;
}

export function getPreset(name: string): AgePreset {
  return PRESET_MAP[name] || 'elementary';
}

export function saveGameResult(
  name: string,
  gameId: string,
  accuracy: number,
  difficulty?: string,
): void {
  const profiles = loadProfiles();
  const profile = profiles[name] || getProfile(name);

  const prev = profile.gameStats[gameId] || { played: 0, avgAccuracy: 0 };
  const newPlayed = prev.played + 1;
  const newAvg = (prev.avgAccuracy * prev.played + accuracy) / newPlayed;

  profile.gameStats[gameId] = {
    played: newPlayed,
    avgAccuracy: Math.round(newAvg),
    lastDifficulty: difficulty || prev.lastDifficulty,
  };

  profiles[name] = profile;
  saveProfiles(profiles);
}

export function getRecommendedDifficulty(name: string, gameId: string): string | null {
  const profile = getProfile(name);
  const stats = profile.gameStats[gameId];

  // If they've played before, adjust based on accuracy
  if (stats && stats.played >= 2) {
    if (stats.avgAccuracy >= 85) return 'harder';
    if (stats.avgAccuracy <= 40) return 'easier';
    return stats.lastDifficulty || null;
  }

  // First time: use age preset
  if (profile.preset === 'middle') return 'hard';
  return 'easy';
}
