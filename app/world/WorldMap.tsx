'use client';

import { useRef, useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  BUILDINGS, RANKING_BUILDING, TREES, PATHS,
  MAP_W, MAP_H, SPAWN_X, SPAWN_Y,
  isCollision, getNearbyBuilding,
  type Building, type Tree,
} from './mapData';
import MobileJoystick, { joystickDx, joystickDy } from './MobileJoystick';

// ─── Character data ─────────────────────────────────────────────────

const CHARACTERS = [
  { name: '승민', emoji: '🤖', img: '/characters/seungmin.png', badge: '' },
  { name: '건우', emoji: '🩺', img: '/characters/gunwoo.png', badge: '' },
  { name: '강우', emoji: '👨‍🍳', img: '/characters/kangwoo.png', badge: '' },
  { name: '수현', emoji: '💃', img: '/characters/suhyun.png', badge: '중학생' },
  { name: '이현', emoji: '👸', img: '/characters/yihyun.png', badge: '초등학생' },
  { name: '준영', emoji: '📚', img: '/characters/junyoung.png', badge: '' },
  { name: '준우', emoji: '✈️', img: '/characters/junwoo.png', badge: '' },
];

// ─── Building image map ─────────────────────────────────────────────

const BUILDING_IMAGES: Record<string, string> = {
  school: '/world/building-school.png',
  puppy: '/world/building-puppy.png',
  hanja: '/world/building-hanja.png',
  english: '/world/building-english.png',
  math: '/world/building-math.png',
  hospital: '/world/building-hospital.png',
  quiz: '/world/building-quiz.png',
  shooting: '/world/building-shooting.png',
  rhythm: '/world/building-rhythm.png',
  tanghulu: '/world/building-tanghulu.png',
};

// ─── Component ──────────────────────────────────────────────────────

export default function WorldMap() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const router = useRouter();
  const [selectedChar, setSelectedChar] = useState<number>(-1);
  const [showCharSelect, setShowCharSelect] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const charImagesRef = useRef<Record<string, HTMLImageElement>>({});
  const buildingImagesRef = useRef<Record<string, HTMLImageElement>>({});
  const nearbyRef = useRef<Building | null>(null);

  // Load saved character
  useEffect(() => {
    const saved = typeof window !== 'undefined' ? localStorage.getItem('worldMapChar') : null;
    if (saved !== null) {
      const idx = parseInt(saved);
      if (idx >= 0 && idx < CHARACTERS.length) {
        setSelectedChar(idx);
        setShowCharSelect(false);
      }
    }
    setIsMobile('ontouchstart' in window);
  }, []);

  // Preload images
  useEffect(() => {
    CHARACTERS.forEach(c => {
      if (!charImagesRef.current[c.name]) {
        const img = new Image();
        img.src = c.img;
        charImagesRef.current[c.name] = img;
      }
    });
    Object.entries(BUILDING_IMAGES).forEach(([id, src]) => {
      if (!buildingImagesRef.current[id]) {
        const img = new Image();
        img.src = src;
        buildingImagesRef.current[id] = img;
      }
    });
  }, []);

  const selectCharacter = useCallback((idx: number) => {
    setSelectedChar(idx);
    setShowCharSelect(false);
    localStorage.setItem('worldMapChar', String(idx));
  }, []);

  // ─── Main Game Loop ─────────────────────────────────────────────
  useEffect(() => {
    if (selectedChar < 0 || showCharSelect) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const rawCtx = canvas.getContext('2d');
    if (!rawCtx) return;
    const ctx = rawCtx;

    let destroyed = false;
    let animId = 0;

    // Sizing with DPR
    const dpr = window.devicePixelRatio || 1;
    const resize = () => {
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      canvas.style.width = window.innerWidth + 'px';
      canvas.style.height = window.innerHeight + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const W = () => window.innerWidth;
    const H = () => window.innerHeight;

    // Player
    let playerX = SPAWN_X;
    let playerY = SPAWN_Y;
    let walkFrame = 0;
    let moving = false;
    const SPEED = 3;

    // Camera
    let camX = playerX;
    let camY = playerY;

    // Input
    const keys: Record<string, boolean> = {};
    const onKeyDown = (e: KeyboardEvent) => {
      keys[e.key] = true;
      if (e.key === 'Enter' || e.key === ' ') {
        const nearby = getNearbyBuilding(playerX, playerY);
        if (nearby) router.push(nearby.href);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => { keys[e.key] = false; };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    // ─── Drawing helpers ──────────────────────────────────────────

    function toScreen(wx: number, wy: number) {
      return { x: wx - camX + W() / 2, y: wy - camY + H() / 2 };
    }

    function onScreen(wx: number, wy: number, m = 120) {
      const s = toScreen(wx, wy);
      return s.x > -m && s.x < W() + m && s.y > -m && s.y < H() + m;
    }

    function roundRect(x: number, y: number, w: number, h: number, r: number) {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, r);
    }

    // ─── Draw ground ──────────────────────────────────────────────
    function drawGround() {
      // Sky gradient at top (beyond map)
      const grad = ctx.createLinearGradient(0, 0, 0, H());
      grad.addColorStop(0, '#87CEEB');
      grad.addColorStop(0.3, '#B5E6B5');
      grad.addColorStop(1, '#7EC850');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W(), H());

      // Grass texture - subtle dots
      const startX = Math.floor((camX - W() / 2) / 48) * 48;
      const startY = Math.floor((camY - H() / 2) / 48) * 48;
      for (let gx = startX; gx < camX + W() / 2; gx += 48) {
        for (let gy = startY; gy < camY + H() / 2; gy += 48) {
          if (gx < 0 || gx >= MAP_W || gy < 0 || gy >= MAP_H) continue;
          const s = toScreen(gx, gy);
          // Small grass tufts
          const seed = (gx * 7 + gy * 13) % 5;
          if (seed < 2) {
            ctx.fillStyle = 'rgba(100,180,60,0.3)';
            ctx.beginPath();
            ctx.ellipse(s.x, s.y, 3, 5, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Paths - rounded stone paths
      ctx.fillStyle = '#D4C4A8';
      for (const p of PATHS) {
        const s = toScreen(p.x, p.y);
        roundRect(s.x, s.y, p.w, p.h, 6);
        ctx.fill();
        // Stone dots
        ctx.fillStyle = '#C8B898';
        for (let px = p.x + 6; px < p.x + p.w - 6; px += 20) {
          for (let py = p.y + 6; py < p.y + p.h - 6; py += 20) {
            const ss = toScreen(px, py);
            ctx.beginPath();
            ctx.ellipse(ss.x, ss.y, 5, 4, ((px + py) % 3) * 0.3, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.fillStyle = '#D4C4A8';
      }
    }

    // ─── Draw tree ────────────────────────────────────────────────
    function drawTree(t: Tree) {
      if (!onScreen(t.x, t.y, 60)) return;
      const s = toScreen(t.x, t.y);
      const r = t.size;

      if (t.type === 'bush') {
        // Soft bush
        ctx.fillStyle = '#5DB85D';
        ctx.beginPath();
        ctx.ellipse(s.x, s.y, r * 0.5, r * 0.35, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#6DC86D';
        ctx.beginPath();
        ctx.ellipse(s.x - 3, s.y - 3, r * 0.35, r * 0.25, 0, 0, Math.PI * 2);
        ctx.fill();
        return;
      }

      // Trunk
      ctx.fillStyle = '#8B6914';
      roundRect(s.x - 3, s.y - r * 0.1, 6, r * 0.5, 2);
      ctx.fill();

      if (t.type === 'cherry') {
        // Pink fluffy canopy
        ctx.fillStyle = '#FFB7C5';
        ctx.beginPath();
        ctx.ellipse(s.x, s.y - r * 0.5, r * 0.6, r * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFD0DC';
        ctx.beginPath();
        ctx.ellipse(s.x + 4, s.y - r * 0.6, r * 0.35, r * 0.3, 0, 0, Math.PI * 2);
        ctx.fill();
        // Petals
        ctx.fillStyle = '#FF9BB5';
        for (let i = 0; i < 4; i++) {
          const angle = (i / 4) * Math.PI * 2 + walkFrame * 0.005;
          ctx.beginPath();
          ctx.ellipse(
            s.x + Math.cos(angle) * r * 0.4,
            s.y - r * 0.5 + Math.sin(angle) * r * 0.3,
            3, 3, 0, 0, Math.PI * 2
          );
          ctx.fill();
        }
      } else if (t.type === 'pine') {
        // Layered pine
        for (let layer = 0; layer < 3; layer++) {
          const ly = s.y - r * 0.2 - layer * r * 0.3;
          const lw = r * (0.6 - layer * 0.12);
          ctx.fillStyle = layer === 0 ? '#1B6B1B' : layer === 1 ? '#228B22' : '#2D9B2D';
          ctx.beginPath();
          ctx.moveTo(s.x, ly - r * 0.35);
          ctx.quadraticCurveTo(s.x - lw, ly + r * 0.1, s.x, ly + r * 0.05);
          ctx.quadraticCurveTo(s.x + lw, ly + r * 0.1, s.x, ly - r * 0.35);
          ctx.fill();
        }
      } else {
        // Oak - fluffy round canopy
        ctx.fillStyle = '#2D8B2D';
        ctx.beginPath();
        ctx.ellipse(s.x, s.y - r * 0.5, r * 0.6, r * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#3DA33D';
        ctx.beginPath();
        ctx.ellipse(s.x - 5, s.y - r * 0.6, r * 0.4, r * 0.35, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#4DB84D';
        ctx.beginPath();
        ctx.ellipse(s.x + 5, s.y - r * 0.45, r * 0.3, r * 0.3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // ─── Draw building ────────────────────────────────────────────
    function drawBuilding(b: Building, isNearby: boolean) {
      if (!onScreen(b.x + b.w / 2, b.y + b.h / 2, 160)) return;

      const s = toScreen(b.x, b.y);
      const { w, h } = b;
      const hasImg = b.id in BUILDING_IMAGES;
      const bImg = buildingImagesRef.current[b.id];

      // Nearby glow
      if (isNearby) {
        ctx.shadowColor = '#FFE66D';
        ctx.shadowBlur = 20;
      }

      if (hasImg && bImg && bImg.complete && bImg.naturalWidth > 0) {
        // Draw building image - scaled to fit
        const imgSize = Math.max(w, h) * 1.3;
        const ix = s.x + w / 2 - imgSize / 2;
        const iy = s.y + h / 2 - imgSize / 2;
        ctx.drawImage(bImg, ix, iy, imgSize, imgSize);
      } else {
        // Fallback: draw soft building shape
        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.08)';
        ctx.beginPath();
        ctx.ellipse(s.x + w / 2, s.y + h + 5, w * 0.5, 8, 0, 0, Math.PI * 2);
        ctx.fill();

        // Wall (rounded)
        ctx.fillStyle = b.wallColor;
        roundRect(s.x + 2, s.y + 4, w - 4, h - 4, 10);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.1)';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Roof (smooth arc)
        ctx.fillStyle = b.roofColor;
        ctx.beginPath();
        ctx.ellipse(s.x + w / 2, s.y + 4, w / 2 + 6, h * 0.3, 0, Math.PI, 0);
        ctx.fill();

        // Window
        ctx.fillStyle = 'rgba(135,206,235,0.6)';
        roundRect(s.x + w * 0.2, s.y + h * 0.25, w * 0.25, h * 0.2, 4);
        ctx.fill();
        roundRect(s.x + w * 0.55, s.y + h * 0.25, w * 0.25, h * 0.2, 4);
        ctx.fill();

        // Door
        ctx.fillStyle = '#A07D1A';
        roundRect(s.x + w / 2 - 8, s.y + h - 22, 16, 20, 6);
        ctx.fill();

        // Emoji on building
        ctx.font = `${Math.min(w * 0.4, 32)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(b.emoji, s.x + w / 2, s.y - 8);
      }

      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;

      // Name label (always)
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      const nameW = ctx.measureText(b.name).width + 14;
      const labelX = s.x + w / 2 - nameW / 2;
      const labelY = s.y + h + 6;

      ctx.fillStyle = isNearby ? 'rgba(102,126,234,0.9)' : 'rgba(0,0,0,0.65)';
      roundRect(labelX, labelY, nameW, 18, 9);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.fillText(b.name, s.x + w / 2, labelY + 10);

      // Tag
      if (b.tag) {
        ctx.font = 'bold 8px sans-serif';
        const tagW = ctx.measureText(b.tag).width + 10;
        ctx.fillStyle = b.tagColor || '#EF4444';
        roundRect(s.x + w - tagW / 2, s.y - 10, tagW, 14, 7);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.textAlign = 'center';
        ctx.fillText(b.tag, s.x + w, s.y - 2);
      }
    }

    // ─── Draw player ──────────────────────────────────────────────
    function drawPlayer() {
      const s = toScreen(playerX, playerY);
      const char = CHARACTERS[selectedChar];
      const img = charImagesRef.current[char.name];
      const bounce = moving ? Math.sin(walkFrame * 0.3) * 3 : 0;

      // Shadow
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.beginPath();
      ctx.ellipse(s.x, s.y + 20, 14, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Character image
      const r = 22;
      const cy = s.y + bounce;
      if (img && img.complete && img.naturalWidth > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(s.x, cy, r, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(img, s.x - r, cy - r, r * 2, r * 2);
        ctx.restore();
        // White border
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(s.x, cy, r, 0, Math.PI * 2);
        ctx.stroke();
        // Color ring
        ctx.strokeStyle = char.badge === '중학생' ? '#8B5CF6' : char.badge === '초등학생' ? '#FB7185' : 'rgba(255,255,255,0.3)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(s.x, cy, r + 2, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.font = '32px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(char.emoji, s.x, cy);
      }

      // Name
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      const nw = ctx.measureText(char.name).width + 10;
      roundRect(s.x - nw / 2, cy - r - 18, nw, 15, 7);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.fillText(char.name, s.x, cy - r - 9);
    }

    // ─── Draw prompt ──────────────────────────────────────────────
    function drawPrompt() {
      const nearby = getNearbyBuilding(playerX, playerY);
      nearbyRef.current = nearby;
      if (!nearby) return;

      const pw = Math.min(W() * 0.85, 340);
      const px = W() / 2 - pw / 2;
      const py = H() - 80;

      // Rounded prompt bar
      ctx.fillStyle = 'rgba(0,0,0,0.8)';
      roundRect(px, py, pw, 55, 18);
      ctx.fill();

      // Emoji
      ctx.font = '24px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(nearby.emoji, px + 32, py + 28);

      // Name
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(nearby.name, px + 56, py + 22);

      // Hint
      ctx.fillStyle = '#9CA3AF';
      ctx.font = '11px sans-serif';
      ctx.fillText(isMobile ? '탭하여 입장!' : 'Enter로 입장!', px + 56, py + 40);

      // Enter button
      ctx.fillStyle = '#667eea';
      roundRect(px + pw - 68, py + 10, 56, 34, 10);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('입장', px + pw - 40, py + 30);
    }

    // ─── Draw HUD ─────────────────────────────────────────────────
    function drawHUD() {
      const char = CHARACTERS[selectedChar];
      const img = charImagesRef.current[char.name];

      // Top-left badge
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      roundRect(10, 10, 140, 46, 14);
      ctx.fill();

      const hr = 17;
      if (img && img.complete) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(34, 33, hr, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(img, 34 - hr, 33 - hr, hr * 2, hr * 2);
        ctx.restore();
      }
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(char.name, 56, 29);
      if (char.badge) {
        ctx.fillStyle = char.badge === '중학생' ? '#8B5CF6' : '#FB7185';
        ctx.font = 'bold 9px sans-serif';
        ctx.fillText(char.badge, 56, 43);
      }

      // Settings gear
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      roundRect(118, 16, 26, 24, 7);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = '14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('⚙', 131, 30);

      // Title
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      roundRect(W() / 2 - 85, 8, 170, 30, 12);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🎮 미니게임 마을', W() / 2, 26);

      // Hint
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.font = '10px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(isMobile ? '조이스틱으로 이동!' : 'WASD로 이동!', W() - 14, H() - 14);
    }

    // ─── Tap handling ─────────────────────────────────────────────
    const onTap = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const tx = e.clientX - rect.left;
      const ty = e.clientY - rect.top;

      // Settings button
      if (tx >= 118 && tx <= 144 && ty >= 16 && ty <= 40) {
        setShowCharSelect(true);
        return;
      }

      // Enter button in prompt
      const nearby = nearbyRef.current;
      if (nearby) {
        const pw = Math.min(W() * 0.85, 340);
        const px = W() / 2 - pw / 2;
        const py = H() - 80;
        if (tx >= px + pw - 68 && tx <= px + pw - 12 && ty >= py + 10 && ty <= py + 44) {
          router.push(nearby.href);
          return;
        }
        // Also check if tap is on prompt area at all
        if (tx >= px && tx <= px + pw && ty >= py && ty <= py + 55) {
          router.push(nearby.href);
          return;
        }
      }

      // Check if tap is on a building (direct entry)
      const worldX = tx + camX - W() / 2;
      const worldY = ty + camY - H() / 2;
      const allB = [...BUILDINGS, RANKING_BUILDING];
      for (const b of allB) {
        const margin = 20;
        if (worldX >= b.x - margin && worldX <= b.x + b.w + margin &&
            worldY >= b.y - margin && worldY <= b.y + b.h + margin) {
          router.push(b.href);
          return;
        }
      }
    };
    canvas.addEventListener('click', onTap);

    // ─── Update ───────────────────────────────────────────────────
    function update() {
      let dx = 0, dy = 0;

      if (keys['ArrowUp'] || keys['w'] || keys['W']) dy = -1;
      if (keys['ArrowDown'] || keys['s'] || keys['S']) dy = 1;
      if (keys['ArrowLeft'] || keys['a'] || keys['A']) dx = -1;
      if (keys['ArrowRight'] || keys['d'] || keys['D']) dx = 1;

      if (Math.abs(joystickDx) > 0.2) dx = joystickDx;
      if (Math.abs(joystickDy) > 0.2) dy = joystickDy;

      const len = Math.hypot(dx, dy);
      if (len > 1) { dx /= len; dy /= len; }

      moving = len > 0.1;
      if (moving) {
        const nx = playerX + dx * SPEED;
        const ny = playerY + dy * SPEED;
        if (!isCollision(nx, playerY)) playerX = nx;
        if (!isCollision(playerX, ny)) playerY = ny;
        walkFrame++;
      }

      // Camera lerp
      camX += (playerX - camX) * 0.08;
      camY += (playerY - camY) * 0.08;
      camX = Math.max(W() / 2, Math.min(MAP_W - W() / 2, camX));
      camY = Math.max(H() / 2, Math.min(MAP_H - H() / 2, camY));
    }

    // ─── Draw ─────────────────────────────────────────────────────
    function draw() {
      ctx.clearRect(0, 0, W(), H());
      drawGround();

      // Collect drawables for Y-sort
      const drawables: { y: number; fn: () => void }[] = [];

      for (const b of [...BUILDINGS, RANKING_BUILDING]) {
        const isNear = nearbyRef.current?.id === b.id;
        drawables.push({ y: b.y + b.h, fn: () => drawBuilding(b, isNear) });
      }
      for (const t of TREES) {
        drawables.push({ y: t.y, fn: () => drawTree(t) });
      }
      drawables.push({ y: playerY + 20, fn: drawPlayer });

      drawables.sort((a, b) => a.y - b.y);
      for (const d of drawables) d.fn();

      drawPrompt();
      drawHUD();
    }

    // ─── Loop ─────────────────────────────────────────────────────
    function loop() {
      if (destroyed) return;
      update();
      draw();
      animId = requestAnimationFrame(loop);
    }
    animId = requestAnimationFrame(loop);

    return () => {
      destroyed = true;
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('click', onTap);
    };
  }, [selectedChar, showCharSelect, router, isMobile]);

  // ─── Render ─────────────────────────────────────────────────────

  return (
    <div style={{ position: 'relative', width: '100vw', height: '100dvh', overflow: 'hidden', background: '#7EC850' }}>
      <canvas
        ref={canvasRef}
        style={{ display: 'block', width: '100%', height: '100%', touchAction: 'none', cursor: 'pointer' }}
      />

      {/* Mobile joystick */}
      {isMobile && !showCharSelect && <MobileJoystick />}

      {/* Character selection overlay */}
      {showCharSelect && (
        <div style={{
          position: 'absolute', inset: 0,
          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          zIndex: 200,
        }}>
          <h1 style={{ fontSize: 28, fontWeight: 'bold', color: '#fff', marginBottom: 8 }}>
            🎮 미니게임 마을
          </h1>
          <p style={{ fontSize: 14, color: 'rgba(255,255,255,0.8)', marginBottom: 32 }}>
            캐릭터를 선택하세요!
          </p>
          <div style={{
            display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12,
            maxWidth: 340, padding: '0 16px',
          }}>
            {CHARACTERS.map((c, i) => (
              <button
                key={c.name}
                onClick={() => selectCharacter(i)}
                style={{
                  display: 'flex', flexDirection: 'column', alignItems: 'center',
                  gap: 4, padding: '12px 8px',
                  background: selectedChar === i ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.1)',
                  border: selectedChar === i ? '2px solid #fff' : '2px solid transparent',
                  borderRadius: 16, cursor: 'pointer', color: '#fff',
                }}
              >
                <img
                  src={c.img} alt={c.name}
                  style={{
                    width: 52, height: 52, borderRadius: '50%', objectFit: 'cover',
                    border: c.badge ? `2px solid ${c.badge === '중학생' ? '#C4B5FD' : '#FCA5A5'}` : '2px solid rgba(255,255,255,0.3)',
                  }}
                  onError={(e) => { e.currentTarget.style.display = 'none'; }}
                />
                <span style={{ fontSize: 12, fontWeight: 'bold' }}>{c.name}</span>
                {c.badge && (
                  <span style={{
                    fontSize: 8, fontWeight: 'bold',
                    background: c.badge === '중학생' ? '#8B5CF6' : '#FB7185',
                    padding: '1px 6px', borderRadius: 8,
                  }}>{c.badge}</span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
