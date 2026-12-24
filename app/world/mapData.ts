// ─── World Map Data ─────────────────────────────────────────────────

export interface Building {
  id: string;
  name: string;
  emoji: string;
  href: string;
  x: number;
  y: number;
  w: number;
  h: number;
  roofColor: string;
  wallColor: string;
  tag?: string;
  tagColor?: string;
}

export interface Tree {
  x: number;
  y: number;
  size: number;
  type: 'oak' | 'pine' | 'cherry' | 'bush';
}

export interface Decoration {
  x: number;
  y: number;
  emoji: string;
  size: number;
}

// Map dimensions (world coordinates)
export const MAP_W = 1200;
export const MAP_H = 1800;
export const TILE_SIZE = 32;
export const SPAWN_X = 600;
export const SPAWN_Y = 850;

// ─── Buildings (14 games + ranking) ─────────────────────────────────

export const BUILDINGS: Building[] = [
  // === TOP CENTER: 팔달초등학교 (biggest building) ===
  {
    id: 'school', name: '팔달초등학교', emoji: '🏫', href: '/games/school',
    x: 440, y: 50, w: 140, h: 110,
    roofColor: '#B45309', wallColor: '#FEF3C7',
    tag: 'NEW', tagColor: '#EF4444',
  },

  // === Row 1: Learning Zone ===
  {
    id: 'hanja', name: '한자사원', emoji: '漢', href: '/games/hanja',
    x: 160, y: 240, w: 100, h: 90,
    roofColor: '#DC2626', wallColor: '#FEF3C7',
    tag: 'NEW', tagColor: '#EF4444',
  },
  {
    id: 'english', name: '영어도서관', emoji: '🔤', href: '/games/english',
    x: 500, y: 240, w: 110, h: 95,
    roofColor: '#2563EB', wallColor: '#DBEAFE',
    tag: '학습', tagColor: '#3B82F6',
  },
  {
    id: 'math', name: '수학교실', emoji: '🧮', href: '/games/math',
    x: 880, y: 240, w: 100, h: 90,
    roofColor: '#059669', wallColor: '#D1FAE5',
    tag: '학습', tagColor: '#10B981',
  },

  // === 멍멍이 카페 ===
  {
    id: 'puppy', name: '멍멍이 카페', emoji: '🐶', href: '/games/puppy',
    x: 880, y: 50, w: 110, h: 100,
    roofColor: '#EC4899', wallColor: '#FCE7F3',
    tag: 'NEW', tagColor: '#EC4899',
  },

  // === Row 2: Quiz & Meme ===
  {
    id: 'quiz', name: '퀴즈광장', emoji: '🦊', href: '/games/quiz',
    x: 300, y: 420, w: 95, h: 85,
    roofColor: '#D97706', wallColor: '#FEF3C7',
    tag: '인기', tagColor: '#F59E0B',
  },
  {
    id: 'meme', name: '밈밈!', emoji: '🎬', href: '/games/meme',
    x: 700, y: 420, w: 95, h: 85,
    roofColor: '#EC4899', wallColor: '#FCE7F3',
    tag: 'HOT', tagColor: '#EF4444',
  },

  // === Row 3: Center (ranking is here, games to sides) ===
  {
    id: 'match', name: '짝맞추기', emoji: '🧠', href: '/games/match',
    x: 100, y: 680, w: 90, h: 80,
    roofColor: '#0EA5E9', wallColor: '#E0F2FE',
  },
  {
    id: 'hospital', name: '병원', emoji: '🤖', href: '/games/hospital',
    x: 500, y: 660, w: 110, h: 95,
    roofColor: '#EF4444', wallColor: '#FEE2E2',
    tag: 'HOT', tagColor: '#EF4444',
  },
  {
    id: 'shooting', name: '슈팅', emoji: '🚀', href: '/games/shooting',
    x: 900, y: 680, w: 90, h: 80,
    roofColor: '#1D4ED8', wallColor: '#DBEAFE',
  },

  // === Row 4 ===
  {
    id: 'jump', name: '점프점프', emoji: '🐰', href: '/games/jump',
    x: 130, y: 1000, w: 90, h: 80,
    roofColor: '#A855F7', wallColor: '#F3E8FF',
  },
  {
    id: 'bubble', name: '버블팝', emoji: '🫧', href: '/games/bubble',
    x: 480, y: 1020, w: 90, h: 80,
    roofColor: '#10B981', wallColor: '#D1FAE5',
  },
  {
    id: 'tower', name: '블록쌓기', emoji: '🧱', href: '/games/tower',
    x: 830, y: 1000, w: 90, h: 80,
    roofColor: '#F59E0B', wallColor: '#FEF3C7',
  },

  // === Row 5 ===
  {
    id: 'cooking', name: '요리사', emoji: '🍳', href: '/games/cooking',
    x: 130, y: 1280, w: 90, h: 80,
    roofColor: '#EA580C', wallColor: '#FED7AA',
  },
  {
    id: 'rhythm', name: '리듬게임', emoji: '🎵', href: '/games/rhythm',
    x: 480, y: 1300, w: 95, h: 85,
    roofColor: '#7C3AED', wallColor: '#EDE9FE',
  },
  {
    id: 'tanghulu', name: '탕후루', emoji: '🍡', href: '/games/tanghulu',
    x: 830, y: 1280, w: 90, h: 80,
    roofColor: '#EC4899', wallColor: '#FCE7F3',
  },
];

// Ranking building (special - not a game)
export const RANKING_BUILDING: Building = {
  id: 'ranking', name: '랭킹보드', emoji: '🏆', href: '/ranking',
  x: 500, y: 850, w: 80, h: 70,
  roofColor: '#F59E0B', wallColor: '#FFFBEB',
};

// ─── Trees ──────────────────────────────────────────────────────────

export const TREES: Tree[] = [
  // Top border
  { x: 50, y: 100, size: 28, type: 'oak' },
  { x: 350, y: 80, size: 24, type: 'pine' },
  { x: 700, y: 90, size: 30, type: 'cherry' },
  { x: 1050, y: 100, size: 26, type: 'oak' },
  { x: 1130, y: 160, size: 22, type: 'bush' },
  // Middle area
  { x: 60, y: 500, size: 26, type: 'cherry' },
  { x: 1100, y: 500, size: 28, type: 'pine' },
  { x: 60, y: 900, size: 24, type: 'oak' },
  { x: 1100, y: 850, size: 26, type: 'cherry' },
  // Bottom area
  { x: 350, y: 1150, size: 22, type: 'bush' },
  { x: 700, y: 1150, size: 24, type: 'pine' },
  { x: 50, y: 1450, size: 28, type: 'oak' },
  { x: 400, y: 1500, size: 22, type: 'cherry' },
  { x: 750, y: 1480, size: 26, type: 'pine' },
  { x: 1100, y: 1450, size: 24, type: 'oak' },
  // Scattered
  { x: 250, y: 600, size: 20, type: 'bush' },
  { x: 800, y: 350, size: 22, type: 'bush' },
  { x: 1050, y: 1100, size: 20, type: 'bush' },
  { x: 300, y: 1400, size: 20, type: 'bush' },
];

// ─── Decorations ────────────────────────────────────────────────────

export const DECORATIONS: Decoration[] = [
  // Flowers
  { x: 420, y: 300, emoji: '🌸', size: 14 },
  { x: 650, y: 550, emoji: '🌷', size: 14 },
  { x: 200, y: 850, emoji: '🌻', size: 16 },
  { x: 950, y: 900, emoji: '🌺', size: 14 },
  { x: 350, y: 1100, emoji: '🌼', size: 14 },
  { x: 600, y: 1400, emoji: '🌸', size: 14 },
  // Lamps
  { x: 400, y: 800, emoji: '🏮', size: 18 },
  { x: 700, y: 800, emoji: '🏮', size: 18 },
  // Signs
  { x: 500, y: 140, emoji: '📚', size: 20 },
  { x: 500, y: 950, emoji: '🎮', size: 20 },
  // Benches
  { x: 350, y: 870, emoji: '🪑', size: 16 },
  { x: 750, y: 870, emoji: '🪑', size: 16 },
];

// ─── Path tiles (walkable paths between buildings) ──────────────────

// Define path rectangles (world coords) — used for drawing stone paths
export const PATHS: { x: number; y: number; w: number; h: number }[] = [
  // Main vertical road
  { x: 530, y: 140, w: 60, h: 1400 },
  // Horizontal connections
  { x: 100, y: 240, w: 1000, h: 40 },
  { x: 200, y: 450, w: 700, h: 40 },
  { x: 100, y: 710, w: 1000, h: 40 },
  { x: 530, y: 850, w: 60, h: 60 },
  { x: 100, y: 1030, w: 1000, h: 40 },
  { x: 100, y: 1310, w: 1000, h: 40 },
  // Cross paths
  { x: 180, y: 240, w: 40, h: 1200 },
  { x: 900, y: 240, w: 40, h: 1200 },
];

// ─── Collision detection ────────────────────────────────────────────

const PLAYER_RADIUS = 6;

export function isCollision(x: number, y: number): boolean {
  // Map boundary
  if (x < PLAYER_RADIUS || x > MAP_W - PLAYER_RADIUS) return true;
  if (y < PLAYER_RADIUS || y > MAP_H - PLAYER_RADIUS) return true;

  // Building collision — only the core of the building blocks movement
  const allBuildings = [...BUILDINGS, RANKING_BUILDING];
  for (const b of allBuildings) {
    const shrink = 5; // allow walking closer to buildings
    if (
      x > b.x + shrink &&
      x < b.x + b.w - shrink &&
      y > b.y + shrink &&
      y < b.y + b.h - shrink
    ) {
      return true;
    }
  }

  // Tree collision
  for (const t of TREES) {
    if (t.type === 'bush') continue; // bushes are walkable
    const dist = Math.hypot(x - t.x, y - t.y);
    if (dist < t.size * 0.5) return true;
  }

  return false;
}

export function getNearbyBuilding(px: number, py: number): Building | null {
  const allBuildings = [...BUILDINGS, RANKING_BUILDING];
  let closest: Building | null = null;
  let closestDist = Infinity;

  for (const b of allBuildings) {
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    const dist = Math.hypot(px - cx, py - cy);
    const threshold = Math.max(b.w, b.h) * 0.9 + 50;
    if (dist < threshold && dist < closestDist) {
      closest = b;
      closestDist = dist;
    }
  }
  return closest;
}
