'use client';

import { useRef, useEffect, useState, useCallback } from 'react';
import { getWorldMapCharIndex } from '@/lib/selectedCharacter';

// ─── Types ───────────────────────────────────────────────────────────────────
interface PuppyStats {
  hunger: number;    // 0=배부름, 100=매우 배고픔
  happiness: number; // 0=불행, 100=매우 행복
  cleanliness: number; // 0=더러움, 100=깨끗
  energy: number;    // 0=지침, 100=활기
}

interface SaveState {
  name: string;
  stats: PuppyStats;
  lastSaved: number;
}

type PuppyAction = 'idle' | 'eating' | 'playing' | 'walking' | 'bathing' | 'sleeping';

// ─── Constants ───────────────────────────────────────────────────────────────
const SAVE_KEY = 'puppyGameState';
const DECAY_INTERVAL = 10000; // 10 seconds

const ACTION_DURATION = 2000; // 2 seconds

const SPEECH_BUBBLES: Record<string, string[]> = {
  hungry: ['배고파요...🥺', '밥 주세요!', '꼬르륵...'],
  sad: ['심심해요...😢', '놀아줘요!', '외로워요~'],
  tired: ['졸려요...💤', '자고 싶어요~', '피곤해요...'],
  dirty: ['목욕하고 싶어요!', '더러워요~🫧', '씻겨주세요!'],
  happy: ['행복해요!❤️', '사랑해요~!', '좋아요!✨', '멍멍!🐾'],
  eating: ['냠냠! 맛있어요!🍖', '아~ 맛있다!', '더 주세요!'],
  playing: ['신나요! 멍멍!🎾', '와~ 재밌다!', '더 놀자!'],
  walking: ['산책 최고!🚶', '와~ 밖이다!', '달리자!🐕'],
  bathing: ['뽀득뽀득~🛁', '깨끗해졌어요!', '시원해요!'],
  sleeping: ['쿨쿨...💤', 'zzZ...', '꿈나라~🌙'],
};

const CHARACTERS = [
  { name: '이현', img: '/characters/yihyun.png' },
  { name: '건우', img: '/characters/gunwoo.png' },
  { name: '승민', img: '/characters/seungmin.png' },
  { name: '수현', img: '/characters/suhyun.png' },
  { name: '준우', img: '/characters/junwoo.png' },
  { name: '강우', img: '/characters/kangwoo.png' },
  { name: '준영', img: '/characters/junyoung.png' },
];

// ─── Sound Helpers ───────────────────────────────────────────────────────────
function playSound(type: PuppyAction) {
  if (typeof window === 'undefined') return;
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const now = ctx.currentTime;

    switch (type) {
      case 'eating': {
        // 냠냠 소리 — 높은 톤 반복
        for (let i = 0; i < 4; i++) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.frequency.value = 600 + (i % 2) * 200;
          osc.type = 'sine';
          gain.gain.setValueAtTime(0.15, now + i * 0.15);
          gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.15 + 0.12);
          osc.start(now + i * 0.15);
          osc.stop(now + i * 0.15 + 0.12);
        }
        break;
      }
      case 'playing': {
        // 짖는 소리 — 밝은 톤
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = 'square';
        osc.frequency.setValueAtTime(800, now);
        osc.frequency.linearRampToValueAtTime(1200, now + 0.1);
        osc.frequency.linearRampToValueAtTime(800, now + 0.2);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        osc.start(now);
        osc.stop(now + 0.3);

        const osc2 = ctx.createOscillator();
        const gain2 = ctx.createGain();
        osc2.connect(gain2);
        gain2.connect(ctx.destination);
        osc2.type = 'square';
        osc2.frequency.setValueAtTime(900, now + 0.35);
        osc2.frequency.linearRampToValueAtTime(1400, now + 0.5);
        gain2.gain.setValueAtTime(0.1, now + 0.35);
        gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
        osc2.start(now + 0.35);
        osc2.stop(now + 0.6);
        break;
      }
      case 'walking': {
        // 경쾌한 발걸음
        for (let i = 0; i < 6; i++) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.type = 'triangle';
          osc.frequency.value = 300 + Math.random() * 100;
          gain.gain.setValueAtTime(0.08, now + i * 0.12);
          gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.12 + 0.08);
          osc.start(now + i * 0.12);
          osc.stop(now + i * 0.12 + 0.08);
        }
        break;
      }
      case 'bathing': {
        // 물 소리 — 높은→낮은
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1200, now);
        osc.frequency.exponentialRampToValueAtTime(200, now + 0.5);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
        osc.start(now);
        osc.stop(now + 0.6);

        // bubbles
        for (let i = 0; i < 5; i++) {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.connect(g);
          g.connect(ctx.destination);
          o.type = 'sine';
          o.frequency.value = 800 + Math.random() * 600;
          g.gain.setValueAtTime(0.05, now + 0.3 + i * 0.1);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.3 + i * 0.1 + 0.08);
          o.start(now + 0.3 + i * 0.1);
          o.stop(now + 0.3 + i * 0.1 + 0.08);
        }
        break;
      }
      case 'sleeping': {
        // 조용한 멜로디
        const notes = [523, 659, 784, 659]; // C5, E5, G5, E5
        notes.forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.type = 'sine';
          osc.frequency.value = freq;
          gain.gain.setValueAtTime(0.06, now + i * 0.3);
          gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.3 + 0.25);
          osc.start(now + i * 0.3);
          osc.stop(now + i * 0.3 + 0.25);
        });
        break;
      }
      default:
        break;
    }

    setTimeout(() => ctx.close(), 3000);
  } catch {
    // ignore audio errors
  }
}

// ─── CSS Keyframes ───────────────────────────────────────────────────────────
const keyframesCSS = `
@keyframes puppy-bounce {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-8px); }
}
@keyframes puppy-wag {
  0%, 100% { transform: rotate(-3deg); }
  25% { transform: rotate(3deg); }
  50% { transform: rotate(-3deg); }
  75% { transform: rotate(3deg); }
}
@keyframes puppy-eat {
  0%, 100% { transform: rotate(0deg); }
  25% { transform: rotate(5deg) translateY(4px); }
  75% { transform: rotate(-5deg) translateY(4px); }
}
@keyframes puppy-sleep {
  0%, 100% { transform: translateY(0) scale(1); }
  50% { transform: translateY(-4px) scale(1.02); }
}
@keyframes puppy-bath-shake {
  0%, 100% { transform: rotate(0deg); }
  20% { transform: rotate(-5deg); }
  40% { transform: rotate(5deg); }
  60% { transform: rotate(-3deg); }
  80% { transform: rotate(3deg); }
}
@keyframes puppy-play {
  0%, 100% { transform: translateY(0) rotate(0deg); }
  25% { transform: translateY(-15px) rotate(-5deg); }
  50% { transform: translateY(0) rotate(0deg); }
  75% { transform: translateY(-10px) rotate(5deg); }
}
@keyframes puppy-walk {
  0%, 100% { transform: translateX(0); }
  25% { transform: translateX(-10px); }
  75% { transform: translateX(10px); }
}
@keyframes bubble-float {
  0% { opacity: 0; transform: translateY(10px) scale(0.8); }
  20% { opacity: 1; transform: translateY(0) scale(1); }
  80% { opacity: 1; transform: translateY(0) scale(1); }
  100% { opacity: 0; transform: translateY(-10px) scale(0.8); }
}
@keyframes droplet {
  0% { opacity: 1; transform: translateY(0) scale(1); }
  100% { opacity: 0; transform: translateY(60px) scale(0.3); }
}
@keyframes heart-float {
  0% { opacity: 1; transform: translateY(0) scale(1); }
  100% { opacity: 0; transform: translateY(-40px) scale(0.5); }
}
@keyframes stat-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.6; }
}
@keyframes btn-press {
  0% { transform: scale(1); }
  50% { transform: scale(0.92); }
  100% { transform: scale(1); }
}
@keyframes zzz-float {
  0% { opacity: 0; transform: translate(0, 0) scale(0.5); }
  50% { opacity: 1; transform: translate(15px, -20px) scale(1); }
  100% { opacity: 0; transform: translate(30px, -40px) scale(1.3); }
}
`;

// ─── Helper ──────────────────────────────────────────────────────────────────
function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

function randomFrom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function getPuppyImage(stats: PuppyStats, action: PuppyAction): string {
  if (action === 'eating') return '/puppy/puppy-eating.png';
  if (action === 'sleeping') return '/puppy/puppy-sleeping.png';
  if (action === 'bathing') return '/puppy/puppy-bath.png';
  if (action === 'playing') return '/puppy/puppy-playing.png';
  if (action === 'walking') return '/puppy/puppy-walk.png';

  // idle — based on stats
  if (stats.hunger > 70) return '/puppy/puppy-hungry.png';
  if (stats.happiness < 30) return '/puppy/puppy-hungry.png';
  if (stats.energy < 20) return '/puppy/puppy-sleeping.png';
  return '/puppy/puppy-happy.png';
}

function getAnimationStyle(action: PuppyAction, stats: PuppyStats): React.CSSProperties {
  if (action === 'eating') return { animation: 'puppy-eat 0.4s ease-in-out infinite' };
  if (action === 'sleeping') return { animation: 'puppy-sleep 2s ease-in-out infinite' };
  if (action === 'bathing') return { animation: 'puppy-bath-shake 0.5s ease-in-out infinite' };
  if (action === 'playing') return { animation: 'puppy-play 0.6s ease-in-out infinite' };
  if (action === 'walking') return { animation: 'puppy-walk 0.5s ease-in-out infinite' };

  // idle
  if (stats.happiness > 70) return { animation: 'puppy-wag 0.5s ease-in-out infinite' };
  return { animation: 'puppy-bounce 1.5s ease-in-out infinite' };
}

function getSpeechBubble(action: PuppyAction, stats: PuppyStats): string {
  if (action !== 'idle') {
    const key = action === 'eating' ? 'eating'
      : action === 'playing' ? 'playing'
        : action === 'walking' ? 'walking'
          : action === 'bathing' ? 'bathing'
            : 'sleeping';
    return randomFrom(SPEECH_BUBBLES[key]);
  }

  // idle — based on stats priority
  if (stats.hunger > 70) return randomFrom(SPEECH_BUBBLES.hungry);
  if (stats.happiness < 30) return randomFrom(SPEECH_BUBBLES.sad);
  if (stats.energy < 20) return randomFrom(SPEECH_BUBBLES.tired);
  if (stats.cleanliness < 30) return randomFrom(SPEECH_BUBBLES.dirty);
  return randomFrom(SPEECH_BUBBLES.happy);
}

// ─── Main Component ──────────────────────────────────────────────────────────
export default function PuppyGame() {
  const [phase, setPhase] = useState<'naming' | 'playing'>('naming');
  const [puppyName, setPuppyName] = useState('');
  const [stats, setStats] = useState<PuppyStats>({
    hunger: 30,
    happiness: 70,
    cleanliness: 80,
    energy: 70,
  });
  const [action, setAction] = useState<PuppyAction>('idle');
  const [speechBubble, setSpeechBubble] = useState('');
  const [showBubble, setShowBubble] = useState(false);
  const [droplets, setDroplets] = useState<{ id: number; x: number; y: number }[]>([]);
  const [hearts, setHearts] = useState<{ id: number; x: number; y: number }[]>([]);
  const [zzzs, setZzzs] = useState<{ id: number; delay: number }[]>([]);
  const [charIdx, setCharIdx] = useState(0);
  const [actionLock, setActionLock] = useState(false);

  const dropletIdRef = useRef(0);
  const heartIdRef = useRef(0);
  const zzzIdRef = useRef(0);
  const decayRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const bubbleTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ── Load from localStorage ──
  useEffect(() => {
    // 멍멍이 카페는 이현이 전용 게임
    setCharIdx(4); // 이현 = index 4

    const saved = localStorage.getItem(SAVE_KEY);
    if (saved) {
      try {
        const data: SaveState = JSON.parse(saved);
        setPuppyName(data.name);
        // Apply time-based decay
        const elapsed = (Date.now() - data.lastSaved) / DECAY_INTERVAL;
        const decayed: PuppyStats = {
          hunger: clamp(data.stats.hunger + Math.floor(elapsed * 3), 0, 100),
          happiness: clamp(data.stats.happiness - Math.floor(elapsed * 2), 0, 100),
          cleanliness: clamp(data.stats.cleanliness - Math.floor(elapsed * 1), 0, 100),
          energy: clamp(data.stats.energy - Math.floor(elapsed * 1), 0, 100),
        };
        setStats(decayed);
        setPhase('playing');
      } catch {
        // corrupted save, start fresh
      }
    }
  }, []);

  // ── Save to localStorage ──
  const saveGame = useCallback((name: string, s: PuppyStats) => {
    const data: SaveState = { name, stats: s, lastSaved: Date.now() };
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  }, []);

  // ── Auto-save whenever stats change ──
  useEffect(() => {
    if (phase === 'playing' && puppyName) {
      saveGame(puppyName, stats);
    }
  }, [stats, phase, puppyName, saveGame]);

  // ── Stat decay ──
  useEffect(() => {
    if (phase !== 'playing') return;

    decayRef.current = setInterval(() => {
      setStats(prev => {
        const next: PuppyStats = {
          hunger: clamp(prev.hunger + 3, 0, 100),
          happiness: clamp(prev.happiness - 2, 0, 100),
          cleanliness: clamp(prev.cleanliness - 1, 0, 100),
          energy: clamp(prev.energy - 1, 0, 100),
        };
        return next;
      });
    }, DECAY_INTERVAL);

    return () => {
      if (decayRef.current) clearInterval(decayRef.current);
    };
  }, [phase]);

  // ── Auto speech bubble ──
  useEffect(() => {
    if (phase !== 'playing') return;

    const showRandomBubble = () => {
      if (action !== 'idle') return;
      const text = getSpeechBubble('idle', stats);
      setSpeechBubble(text);
      setShowBubble(true);
      setTimeout(() => setShowBubble(false), 2500);
    };

    // Show one right away
    const t = setTimeout(showRandomBubble, 1000);
    bubbleTimerRef.current = setInterval(showRandomBubble, 8000);

    return () => {
      clearTimeout(t);
      if (bubbleTimerRef.current) clearInterval(bubbleTimerRef.current);
    };
  }, [phase, action, stats]);

  // ── Action handlers ──
  const doAction = useCallback((act: PuppyAction, statChanges: Partial<PuppyStats>, bubble: string) => {
    if (actionLock) return;
    setActionLock(true);
    setAction(act);
    playSound(act);

    // Show speech bubble
    setSpeechBubble(bubble);
    setShowBubble(true);

    // Apply stat changes
    setStats(prev => ({
      hunger: clamp(prev.hunger + (statChanges.hunger || 0), 0, 100),
      happiness: clamp(prev.happiness + (statChanges.happiness || 0), 0, 100),
      cleanliness: clamp(prev.cleanliness + (statChanges.cleanliness || 0), 0, 100),
      energy: clamp(prev.energy + (statChanges.energy || 0), 0, 100),
    }));

    // Add effects
    if (act === 'bathing') {
      const newDroplets = Array.from({ length: 8 }, () => ({
        id: dropletIdRef.current++,
        x: 30 + Math.random() * 40,
        y: 20 + Math.random() * 30,
      }));
      setDroplets(newDroplets);
    }

    if (act === 'eating' || act === 'playing') {
      const newHearts = Array.from({ length: 4 }, () => ({
        id: heartIdRef.current++,
        x: 35 + Math.random() * 30,
        y: 25 + Math.random() * 20,
      }));
      setHearts(newHearts);
    }

    if (act === 'sleeping') {
      const newZzzs = Array.from({ length: 3 }, (_, i) => ({
        id: zzzIdRef.current++,
        delay: i * 0.5,
      }));
      setZzzs(newZzzs);
    }

    // Return to idle after duration
    setTimeout(() => {
      setAction('idle');
      setShowBubble(false);
      setActionLock(false);
      setDroplets([]);
      setHearts([]);
      setZzzs([]);
    }, ACTION_DURATION);
  }, [actionLock]);

  const feedPuppy = useCallback(() => {
    doAction('eating', { hunger: -25, happiness: 10 }, randomFrom(SPEECH_BUBBLES.eating));
  }, [doAction]);

  const playWithPuppy = useCallback(() => {
    doAction('playing', { happiness: 25, energy: -15 }, randomFrom(SPEECH_BUBBLES.playing));
  }, [doAction]);

  const walkPuppy = useCallback(() => {
    doAction('walking', { happiness: 15, energy: -10, cleanliness: -10 }, randomFrom(SPEECH_BUBBLES.walking));
  }, [doAction]);

  const bathePuppy = useCallback(() => {
    doAction('bathing', { cleanliness: 30 }, randomFrom(SPEECH_BUBBLES.bathing));
  }, [doAction]);

  const sleepPuppy = useCallback(() => {
    doAction('sleeping', { energy: 30 }, randomFrom(SPEECH_BUBBLES.sleeping));
  }, [doAction]);

  const handleStartGame = useCallback(() => {
    if (!puppyName.trim()) return;
    setPhase('playing');
    saveGame(puppyName.trim(), stats);
  }, [puppyName, stats, saveGame]);

  const handleResetGame = useCallback(() => {
    localStorage.removeItem(SAVE_KEY);
    setPhase('naming');
    setPuppyName('');
    setStats({ hunger: 30, happiness: 70, cleanliness: 80, energy: 70 });
    setAction('idle');
  }, []);

  // ── Character info ──
  const char = CHARACTERS[charIdx] || CHARACTERS[0];

  // ── Stat bar config ──
  const statBars: { label: string; emoji: string; value: number; color: string; bgColor: string; inverted?: boolean }[] = [
    { label: '배고픔', emoji: '🍖', value: stats.hunger, color: '#FF6B6B', bgColor: '#FFE0E0', inverted: true },
    { label: '행복', emoji: '😊', value: stats.happiness, color: '#FFD93D', bgColor: '#FFF5CC' },
    { label: '청결', emoji: '🫧', value: stats.cleanliness, color: '#6BB5FF', bgColor: '#E0F0FF' },
    { label: '에너지', emoji: '⚡', value: stats.energy, color: '#6BCB77', bgColor: '#E0FFE5' },
  ];

  // ── Naming Screen ──
  if (phase === 'naming') {
    return (
      <div style={{
        width: '100vw',
        height: '100dvh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(180deg, #FFF5F5 0%, #FFE8EC 50%, #FFDEE4 100%)',
        fontFamily: '"Gowun Dodum", "Apple SD Gothic Neo", sans-serif',
        padding: 20,
        boxSizing: 'border-box',
        overflow: 'hidden',
      }}>
        <style dangerouslySetInnerHTML={{ __html: keyframesCSS }} />

        <div style={{ marginBottom: 20 }}>
          <img
            src="/puppy/puppy-happy.png"
            alt="강아지"
            style={{
              width: 200,
              height: 200,
              objectFit: 'contain',
              animation: 'puppy-bounce 1.5s ease-in-out infinite',
            }}
          />
        </div>

        <h1 style={{
          fontSize: 28,
          color: '#D4648A',
          marginBottom: 8,
          textAlign: 'center',
        }}>
          🐶 멍멍이 카페 🐶
        </h1>

        <p style={{
          fontSize: 18,
          color: '#888',
          marginBottom: 24,
          textAlign: 'center',
        }}>
          이현이의 강아지 이름을 지어주세요!
        </p>

        <div style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 16,
          width: '100%',
          maxWidth: 320,
        }}>
          <input
            type="text"
            value={puppyName}
            onChange={e => setPuppyName(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') handleStartGame(); }}
            placeholder="강아지 이름..."
            maxLength={10}
            style={{
              width: '100%',
              padding: '14px 20px',
              fontSize: 20,
              borderRadius: 20,
              border: '3px solid #FFB6C1',
              outline: 'none',
              textAlign: 'center',
              fontFamily: 'inherit',
              background: '#FFF',
              color: '#333',
            }}
          />

          <button
            onClick={handleStartGame}
            disabled={!puppyName.trim()}
            style={{
              width: '100%',
              padding: '14px 0',
              fontSize: 22,
              fontWeight: 'bold',
              borderRadius: 20,
              border: 'none',
              cursor: puppyName.trim() ? 'pointer' : 'default',
              background: puppyName.trim()
                ? 'linear-gradient(135deg, #FF9A9E 0%, #FECFEF 100%)'
                : '#DDD',
              color: puppyName.trim() ? '#FFF' : '#AAA',
              fontFamily: 'inherit',
              boxShadow: puppyName.trim()
                ? '0 4px 15px rgba(255,154,158,0.4)'
                : 'none',
              transition: 'all 0.2s',
            }}
          >
            시작하기! 🐾
          </button>
        </div>
      </div>
    );
  }

  // ── Playing Screen ──
  const puppyImage = getPuppyImage(stats, action);
  const puppyAnim = getAnimationStyle(action, stats);

  return (
    <div style={{
      width: '100vw',
      height: '100dvh',
      display: 'flex',
      flexDirection: 'column',
      background: 'linear-gradient(180deg, #FFF8F0 0%, #FFE8EC 50%, #FFDEE4 100%)',
      fontFamily: '"Gowun Dodum", "Apple SD Gothic Neo", sans-serif',
      overflow: 'hidden',
      position: 'relative',
      userSelect: 'none',
    }}>
      <style dangerouslySetInnerHTML={{ __html: keyframesCSS }} />

      {/* ── Top bar: Character + Name + Reset ── */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        padding: '8px 12px',
        gap: 10,
        flexShrink: 0,
      }}>
        <img
          src={char.img}
          alt={char.name}
          style={{
            width: 56,
            height: 56,
            borderRadius: '50%',
            border: '3px solid #FFB6C1',
            objectFit: 'cover',
            background: '#FFF',
          }}
        />
        <div style={{ flex: 1 }}>
          <div style={{
            fontSize: 14,
            color: '#999',
          }}>
            이현이의 멍멍이 카페
          </div>
          <div style={{
            fontSize: 22,
            fontWeight: 'bold',
            color: '#D4648A',
          }}>
            ❤️ {puppyName}
          </div>
        </div>
        <button
          onClick={handleResetGame}
          style={{
            padding: '6px 12px',
            fontSize: 13,
            borderRadius: 12,
            border: '2px solid #DDD',
            background: '#FFF',
            color: '#999',
            cursor: 'pointer',
            fontFamily: 'inherit',
          }}
        >
          초기화
        </button>
      </div>

      {/* ── Stat Bars ── */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: '6px 10px',
        padding: '0 12px 8px',
        flexShrink: 0,
      }}>
        {statBars.map(bar => {
          const displayValue = bar.inverted ? (100 - bar.value) : bar.value;
          const isLow = bar.inverted ? (bar.value > 70) : (bar.value < 30);
          return (
            <div key={bar.label} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ fontSize: 20, flexShrink: 0 }}>{bar.emoji}</span>
              <div style={{
                flex: 1,
                height: 24,
                borderRadius: 12,
                background: bar.bgColor,
                overflow: 'hidden',
                position: 'relative',
                border: `2px solid ${isLow ? bar.color : 'transparent'}`,
                animation: isLow ? 'stat-pulse 1s ease-in-out infinite' : 'none',
              }}>
                <div style={{
                  height: '100%',
                  width: `${displayValue}%`,
                  borderRadius: 12,
                  background: bar.color,
                  transition: 'width 0.5s ease',
                }} />
                <span style={{
                  position: 'absolute',
                  right: 8,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  fontSize: 12,
                  fontWeight: 'bold',
                  color: displayValue > 50 ? '#FFF' : '#666',
                  textShadow: displayValue > 50 ? '0 1px 2px rgba(0,0,0,0.3)' : 'none',
                }}>
                  {displayValue}%
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* ── Puppy Area (Center) ── */}
      <div style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        minHeight: 0,
      }}>
        {/* Speech Bubble */}
        {showBubble && (
          <div style={{
            position: 'absolute',
            top: '5%',
            left: '50%',
            transform: 'translateX(-50%)',
            background: '#FFF',
            borderRadius: 20,
            padding: '10px 20px',
            fontSize: 20,
            fontWeight: 'bold',
            color: '#555',
            boxShadow: '0 4px 20px rgba(0,0,0,0.1)',
            animation: 'bubble-float 2.5s ease-in-out forwards',
            zIndex: 10,
            whiteSpace: 'nowrap',
          }}>
            {speechBubble}
            <div style={{
              position: 'absolute',
              bottom: -10,
              left: '50%',
              transform: 'translateX(-50%)',
              width: 0,
              height: 0,
              borderLeft: '10px solid transparent',
              borderRight: '10px solid transparent',
              borderTop: '12px solid #FFF',
            }} />
          </div>
        )}

        {/* Puppy Image */}
        <div style={{
          position: 'relative',
          width: '70%',
          maxWidth: 350,
          aspectRatio: '1',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}>
          <img
            src={puppyImage}
            alt={puppyName}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              ...puppyAnim,
              filter: action === 'sleeping' ? 'brightness(0.85)' : 'none',
            }}
          />

          {/* Bath droplets */}
          {droplets.map(d => (
            <div
              key={d.id}
              style={{
                position: 'absolute',
                left: `${d.x}%`,
                top: `${d.y}%`,
                fontSize: 20,
                animation: 'droplet 1s ease-in forwards',
                pointerEvents: 'none',
              }}
            >
              💧
            </div>
          ))}

          {/* Hearts */}
          {hearts.map(h => (
            <div
              key={h.id}
              style={{
                position: 'absolute',
                left: `${h.x}%`,
                top: `${h.y}%`,
                fontSize: 24,
                animation: 'heart-float 1.5s ease-out forwards',
                pointerEvents: 'none',
              }}
            >
              ❤️
            </div>
          ))}

          {/* ZZZ for sleeping */}
          {zzzs.map(z => (
            <div
              key={z.id}
              style={{
                position: 'absolute',
                right: '10%',
                top: '15%',
                fontSize: 28,
                fontWeight: 'bold',
                color: '#B388FF',
                animation: `zzz-float 2s ease-in-out ${z.delay}s infinite`,
                pointerEvents: 'none',
              }}
            >
              Z
            </div>
          ))}
        </div>
      </div>

      {/* ── Action Buttons ── */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(5, 1fr)',
        gap: 8,
        padding: '8px 10px 16px',
        flexShrink: 0,
      }}>
        {[
          { emoji: '🍖', label: '밥주기', fn: feedPuppy, disabled: stats.hunger <= 0 },
          { emoji: '🎾', label: '놀아주기', fn: playWithPuppy, disabled: stats.energy < 15 },
          { emoji: '🚶', label: '산책', fn: walkPuppy, disabled: stats.energy < 10 },
          { emoji: '🛁', label: '목욕', fn: bathePuppy, disabled: stats.cleanliness >= 100 },
          { emoji: '😴', label: '재우기', fn: sleepPuppy, disabled: stats.energy >= 100 },
        ].map(btn => (
          <button
            key={btn.label}
            onClick={btn.fn}
            disabled={actionLock || btn.disabled}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 2,
              padding: '10px 4px',
              borderRadius: 20,
              border: 'none',
              cursor: (actionLock || btn.disabled) ? 'default' : 'pointer',
              background: (actionLock || btn.disabled)
                ? '#E8E8E8'
                : 'linear-gradient(135deg, #FFF 0%, #FFE8EC 100%)',
              boxShadow: (actionLock || btn.disabled)
                ? 'none'
                : '0 3px 10px rgba(0,0,0,0.1)',
              opacity: (actionLock || btn.disabled) ? 0.5 : 1,
              fontFamily: 'inherit',
              transition: 'all 0.15s',
              WebkitTapHighlightColor: 'transparent',
            }}
            onPointerDown={e => {
              if (!actionLock && !btn.disabled) {
                (e.currentTarget as HTMLElement).style.animation = 'btn-press 0.2s ease';
                setTimeout(() => {
                  try { (e.currentTarget as HTMLElement).style.animation = ''; } catch {}
                }, 200);
              }
            }}
          >
            <span style={{ fontSize: 32, lineHeight: 1 }}>{btn.emoji}</span>
            <span style={{
              fontSize: 13,
              fontWeight: 'bold',
              color: (actionLock || btn.disabled) ? '#BBB' : '#777',
            }}>
              {btn.label}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
