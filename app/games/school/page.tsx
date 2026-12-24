'use client';

import { useRef, useEffect, useState, useCallback } from 'react';
import { saveScore } from '@/lib/ranking';
import { askClaude } from '@/lib/claudeClient';
import { getWorldMapCharIndex } from '@/lib/selectedCharacter';
import { getPreset } from '@/lib/playerProfile';

// ─── Types ──────────────────────────────────────────────────────────

interface Character {
  name: string;
  emoji: string;
  color: string;
  img: string;
}

interface Question {
  subject: string;
  subjectEmoji: string;
  question: string;
  choices: string[];
  correctIndex: number;
  explanation: string;
}

type GamePhase = 'select' | 'subject' | 'loading' | 'playing' | 'feedback' | 'result';
type Subject = 'korean' | 'math' | 'science' | 'social';

// ─── Constants ──────────────────────────────────────────────────────

const CHARACTERS: Character[] = [
  { name: '승민', emoji: '🤖', color: '#3B82F6', img: '/characters/seungmin.png' },
  { name: '건우', emoji: '🩺', color: '#10B981', img: '/characters/gunwoo.png' },
  { name: '강우', emoji: '👨‍🍳', color: '#F59E0B', img: '/characters/kangwoo.png' },
  { name: '수현', emoji: '💃', color: '#EC4899', img: '/characters/suhyun.png' },
  { name: '이현', emoji: '👸', color: '#FF69B4', img: '/characters/yihyun.png' },
  { name: '준영', emoji: '📚', color: '#6366F1', img: '/characters/junyoung.png' },
  { name: '준우', emoji: '✈️', color: '#0EA5E9', img: '/characters/junwoo.png' },
];

const SUBJECTS: { id: Subject; name: string; emoji: string; color: string; bg: string }[] = [
  { id: 'korean', name: '국어', emoji: '📖', color: '#EF4444', bg: '#FEF2F2' },
  { id: 'math', name: '수학', emoji: '🧮', color: '#3B82F6', bg: '#EFF6FF' },
  { id: 'science', name: '과학', emoji: '🔬', color: '#10B981', bg: '#ECFDF5' },
  { id: 'social', name: '사회', emoji: '🌍', color: '#F59E0B', bg: '#FFFBEB' },
];

const TOTAL_QUESTIONS = 10;
const TIMER_SECONDS = 25;

// ─── TTS (Text-to-Speech) ───────────────────────────────────────────

let cachedKoVoice: SpeechSynthesisVoice | null = null;

function findBestKoreanVoice(): SpeechSynthesisVoice | null {
  if (cachedKoVoice) return cachedKoVoice;
  const voices = window.speechSynthesis.getVoices();
  // Prefer natural-sounding voices (prioritize by name quality)
  const preferred = [
    'Yuna', 'Google 한국의', 'Heami', 'Korean Female',
    'Sora', 'Jian', 'ko-KR-Standard', 'ko-KR-Wavenet',
  ];
  for (const name of preferred) {
    const v = voices.find(v => v.lang.startsWith('ko') && v.name.includes(name));
    if (v) { cachedKoVoice = v; return v; }
  }
  const fallback = voices.find(v => v.lang.startsWith('ko'));
  if (fallback) cachedKoVoice = fallback;
  return cachedKoVoice;
}

function speak(text: string, rate = 0.95) {
  if (typeof window === 'undefined' || !window.speechSynthesis) return;
  // Always cancel any ongoing speech first
  window.speechSynthesis.cancel();
  // Clean markdown and special characters from text
  const clean = text
    .replace(/\*\*/g, '')
    .replace(/\*/g, '')
    .replace(/#/g, '')
    .replace(/`/g, '')
    .replace(/~/g, '')
    .replace(/\n/g, ' ')
    .trim();
  setTimeout(() => {
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.lang = 'ko-KR';
    utterance.rate = rate;
    utterance.pitch = 1.0; // natural pitch
    utterance.volume = 1.0;
    const voice = findBestKoreanVoice();
    if (voice) utterance.voice = voice;
    window.speechSynthesis.speak(utterance);
  }, 150);
}

function stopSpeaking() {
  if (typeof window !== 'undefined' && window.speechSynthesis) {
    window.speechSynthesis.cancel();
  }
}

// ─── Audio ──────────────────────────────────────────────────────────

function playSound(type: 'correct' | 'wrong' | 'bell' | 'cheer') {
  try {
    const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    switch (type) {
      case 'correct':
        osc.type = 'sine';
        osc.frequency.setValueAtTime(523, ctx.currentTime);
        osc.frequency.setValueAtTime(659, ctx.currentTime + 0.08);
        osc.frequency.setValueAtTime(784, ctx.currentTime + 0.16);
        gain.gain.setValueAtTime(0.3, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4);
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 0.4);
        break;
      case 'wrong':
        osc.type = 'square';
        osc.frequency.setValueAtTime(200, ctx.currentTime);
        osc.frequency.setValueAtTime(150, ctx.currentTime + 0.15);
        gain.gain.setValueAtTime(0.15, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 0.3);
        break;
      case 'bell': {
        const notes = [880, 1047, 880];
        notes.forEach((freq, i) => {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.connect(g); g.connect(ctx.destination);
          o.type = 'sine';
          o.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.2);
          g.gain.setValueAtTime(0.2, ctx.currentTime + i * 0.2);
          g.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + i * 0.2 + 0.25);
          o.start(ctx.currentTime + i * 0.2);
          o.stop(ctx.currentTime + i * 0.2 + 0.25);
        });
        break;
      }
      case 'cheer': {
        const notes = [523, 659, 784, 1047, 784, 1047];
        notes.forEach((freq, i) => {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.connect(g); g.connect(ctx.destination);
          o.type = 'sine';
          o.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.1);
          g.gain.setValueAtTime(0.2, ctx.currentTime + i * 0.1);
          g.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + i * 0.1 + 0.15);
          o.start(ctx.currentTime + i * 0.1);
          o.stop(ctx.currentTime + i * 0.1 + 0.15);
        });
        break;
      }
    }
  } catch { /* ignore */ }
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ─── Static fallback questions ──────────────────────────────────────

const FALLBACK: Record<Subject, Question[]> = {
  korean: [
    { subject: '국어', subjectEmoji: '📖', question: '"하늘"의 반대말은 무엇일까요?', choices: ['땅', '바다', '산', '구름'], correctIndex: 0, explanation: '하늘의 반대말은 땅이에요! 하늘은 위, 땅은 아래를 뜻하죠.' },
    { subject: '국어', subjectEmoji: '📖', question: '다음 중 명사가 아닌 것은?', choices: ['사과', '예쁘다', '학교', '나무'], correctIndex: 1, explanation: '예쁘다는 형용사예요! 명사는 사물의 이름이에요.' },
    { subject: '국어', subjectEmoji: '📖', question: '받침이 없는 글자는?', choices: ['강', '나', '달', '밤'], correctIndex: 1, explanation: '나는 받침이 없어요! 강, 달, 밤은 모두 받침이 있죠.' },
    { subject: '국어', subjectEmoji: '📖', question: '"빠르다"의 반대말은?', choices: ['느리다', '크다', '작다', '높다'], correctIndex: 0, explanation: '빠르다의 반대말은 느리다예요!' },
    { subject: '국어', subjectEmoji: '📖', question: '동물 이름이 아닌 것은?', choices: ['토끼', '사과', '고양이', '강아지'], correctIndex: 1, explanation: '사과는 과일이지 동물이 아니에요!' },
    { subject: '국어', subjectEmoji: '📖', question: '"크다"의 반대말은?', choices: ['작다', '높다', '길다', '넓다'], correctIndex: 0, explanation: '크다의 반대말은 작다예요!' },
    { subject: '국어', subjectEmoji: '📖', question: '다음 중 과일이 아닌 것은?', choices: ['사과', '바나나', '당근', '포도'], correctIndex: 2, explanation: '당근은 채소예요! 과일이 아니에요.' },
    { subject: '국어', subjectEmoji: '📖', question: '"ㅂ"으로 시작하는 동물은?', choices: ['비둘기', '코끼리', '사자', '호랑이'], correctIndex: 0, explanation: '비둘기가 "ㅂ"으로 시작해요!' },
    { subject: '국어', subjectEmoji: '📖', question: '"학교"는 몇 글자일까요?', choices: ['1글자', '2글자', '3글자', '4글자'], correctIndex: 1, explanation: '학교는 "학"과 "교", 2글자예요!' },
    { subject: '국어', subjectEmoji: '📖', question: '다음 중 색깔이 아닌 것은?', choices: ['빨강', '파랑', '사과', '노랑'], correctIndex: 2, explanation: '사과는 과일이지 색깔이 아니에요!' },
  ],
  math: [
    { subject: '수학', subjectEmoji: '🧮', question: '15 더하기 27은?', choices: ['42', '41', '43', '40'], correctIndex: 0, explanation: '15 + 27 = 42예요! 일의 자리 5+7=12, 올림 1!' },
    { subject: '수학', subjectEmoji: '🧮', question: '100 빼기 36은?', choices: ['64', '74', '54', '66'], correctIndex: 0, explanation: '100 - 36 = 64예요!' },
    { subject: '수학', subjectEmoji: '🧮', question: '7 곱하기 8은?', choices: ['54', '56', '58', '48'], correctIndex: 1, explanation: '7 × 8 = 56이에요! 구구단 7단!' },
    { subject: '수학', subjectEmoji: '🧮', question: '삼각형의 꼭짓점은 몇 개?', choices: ['2개', '3개', '4개', '5개'], correctIndex: 1, explanation: '삼각형은 꼭짓점이 3개예요!' },
    { subject: '수학', subjectEmoji: '🧮', question: '1시간은 몇 분?', choices: ['30분', '45분', '60분', '100분'], correctIndex: 2, explanation: '1시간 = 60분이에요!' },
    { subject: '수학', subjectEmoji: '🧮', question: '23 더하기 19는?', choices: ['42', '32', '52', '41'], correctIndex: 0, explanation: '23 + 19 = 42예요! 3+9=12, 올림 1!' },
    { subject: '수학', subjectEmoji: '🧮', question: '사각형의 변은 몇 개?', choices: ['3개', '4개', '5개', '6개'], correctIndex: 1, explanation: '사각형은 변이 4개예요!' },
    { subject: '수학', subjectEmoji: '🧮', question: '50 빼기 23은?', choices: ['27', '37', '17', '33'], correctIndex: 0, explanation: '50 - 23 = 27이에요!' },
    { subject: '수학', subjectEmoji: '🧮', question: '5 곱하기 6은?', choices: ['25', '30', '35', '36'], correctIndex: 1, explanation: '5 × 6 = 30이에요! 구구단 5단!' },
    { subject: '수학', subjectEmoji: '🧮', question: '동전 100원 3개는 얼마?', choices: ['200원', '300원', '400원', '500원'], correctIndex: 1, explanation: '100 × 3 = 300원이에요!' },
  ],
  science: [
    { subject: '과학', subjectEmoji: '🔬', question: '식물이 자라는 데 꼭 필요한 것은?', choices: ['햇빛', '텔레비전', '컴퓨터', '자동차'], correctIndex: 0, explanation: '식물은 햇빛으로 광합성을 해서 자라요!' },
    { subject: '과학', subjectEmoji: '🔬', question: '물이 얼면 무엇이 될까요?', choices: ['수증기', '얼음', '이슬', '안개'], correctIndex: 1, explanation: '물이 0도 이하가 되면 얼음이 돼요!' },
    { subject: '과학', subjectEmoji: '🔬', question: '지구에서 가장 가까운 별은?', choices: ['달', '태양', '화성', '금성'], correctIndex: 1, explanation: '태양이 가장 가까운 별! 달은 위성이에요.' },
    { subject: '과학', subjectEmoji: '🔬', question: '무지개는 몇 가지 색?', choices: ['5가지', '6가지', '7가지', '8가지'], correctIndex: 2, explanation: '빨주노초파남보! 7가지 색이에요!' },
    { subject: '과학', subjectEmoji: '🔬', question: '우리 몸에서 가장 단단한 부분은?', choices: ['뼈', '이빨', '손톱', '머리카락'], correctIndex: 1, explanation: '치아의 에나멜이 가장 단단해요!' },
    { subject: '과학', subjectEmoji: '🔬', question: '개구리는 처음에 무엇으로 태어나요?', choices: ['개구리', '올챙이', '알', '새끼'], correctIndex: 2, explanation: '개구리는 알에서 태어나 올챙이가 되고, 그다음 개구리가 돼요!' },
    { subject: '과학', subjectEmoji: '🔬', question: '달은 스스로 빛을 낼까요?', choices: ['네', '아니요', '낮에만', '밤에만'], correctIndex: 1, explanation: '달은 태양 빛을 반사해서 밝아 보이는 거예요!' },
    { subject: '과학', subjectEmoji: '🔬', question: '공룡은 지금도 살고 있나요?', choices: ['네', '아니요', '바다에만', '산에만'], correctIndex: 1, explanation: '공룡은 아주 오래전에 멸종했어요!' },
    { subject: '과학', subjectEmoji: '🔬', question: '나비는 처음에 무엇이었을까요?', choices: ['나비', '애벌레', '달걀', '번데기'], correctIndex: 2, explanation: '알 → 애벌레 → 번데기 → 나비 순서로 자라요!' },
    { subject: '과학', subjectEmoji: '🔬', question: '비가 오려면 하늘에 무엇이 있어야 해요?', choices: ['별', '구름', '무지개', '달'], correctIndex: 1, explanation: '구름 속 물방울이 모여서 비가 돼요!' },
  ],
  social: [
    { subject: '사회', subjectEmoji: '🌍', question: '우리나라의 수도는 어디일까요?', choices: ['부산', '서울', '대구', '인천'], correctIndex: 1, explanation: '대한민국의 수도는 서울이에요!' },
    { subject: '사회', subjectEmoji: '🌍', question: '태극기의 바탕색은?', choices: ['빨강', '파랑', '하양', '검정'], correctIndex: 2, explanation: '태극기 바탕은 흰색! 평화를 뜻해요.' },
    { subject: '사회', subjectEmoji: '🌍', question: '한글을 만든 왕은?', choices: ['세종대왕', '태조', '영조', '정조'], correctIndex: 0, explanation: '세종대왕이 한글을 만들었어요!' },
    { subject: '사회', subjectEmoji: '🌍', question: '교통 신호등에서 건너가도 되는 색은?', choices: ['빨강', '노랑', '초록', '파랑'], correctIndex: 2, explanation: '초록불일 때 건너가요!' },
    { subject: '사회', subjectEmoji: '🌍', question: '우리나라 돈의 단위는?', choices: ['달러', '엔', '원', '유로'], correctIndex: 2, explanation: '대한민국 돈은 원이에요!' },
    { subject: '사회', subjectEmoji: '🌍', question: '1년은 몇 달일까요?', choices: ['10달', '11달', '12달', '13달'], correctIndex: 2, explanation: '1년은 12달이에요! 1월부터 12월까지!' },
    { subject: '사회', subjectEmoji: '🌍', question: '119에 전화하면 누가 올까요?', choices: ['경찰', '소방관', '선생님', '의사'], correctIndex: 1, explanation: '119는 소방서예요! 불이 나거나 다치면 119!' },
    { subject: '사회', subjectEmoji: '🌍', question: '가장 큰 대륙은?', choices: ['아프리카', '아시아', '유럽', '남미'], correctIndex: 1, explanation: '아시아가 세계에서 가장 큰 대륙이에요!' },
    { subject: '사회', subjectEmoji: '🌍', question: '우리나라 국화는?', choices: ['장미', '무궁화', '백합', '튤립'], correctIndex: 1, explanation: '무궁화는 대한민국의 국화예요!' },
    { subject: '사회', subjectEmoji: '🌍', question: '병원에서 일하는 사람은?', choices: ['소방관', '의사', '경찰관', '요리사'], correctIndex: 1, explanation: '의사 선생님이 병원에서 아픈 사람을 치료해요!' },
  ],
};

// ─── Component ──────────────────────────────────────────────────────

export default function SchoolGamePage() {
  const [phase, setPhase] = useState<GamePhase>('select');
  const [selectedChar, setSelectedChar] = useState(-1);
  const [selectedSubject, setSelectedSubject] = useState<Subject>('korean');
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentQ, setCurrentQ] = useState(0);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [timeLeft, setTimeLeft] = useState(TIMER_SECONDS);
  const [selectedAnswer, setSelectedAnswer] = useState(-1);
  const [isCorrect, setIsCorrect] = useState(false);
  const [teacherMood, setTeacherMood] = useState<'normal' | 'happy' | 'thinking' | 'explaining'>('normal');
  const [aiExplanation, setAiExplanation] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [chalkText, setChalkText] = useState('');
  const [chalkAnimating, setChalkAnimating] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const chalkTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Auto-select from world map
  useEffect(() => {
    const idx = getWorldMapCharIndex();
    if (idx >= 0) {
      setSelectedChar(idx);
      setPhase('subject');
    }
    // Warm up speech synthesis
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.getVoices();
    }
  }, []);

  // Timer
  useEffect(() => {
    if (phase !== 'playing') return;
    timerRef.current = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          handleAnswer(-1);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, currentQ]);

  // Chalk writing animation + speak question
  useEffect(() => {
    if (phase === 'playing' && questions[currentQ]) {
      const q = questions[currentQ];
      const fullText = q.question;
      setChalkText('');
      setChalkAnimating(true);

      // Write one character at a time
      let idx = 0;
      const writeChar = () => {
        if (idx <= fullText.length) {
          setChalkText(fullText.slice(0, idx));
          idx++;
          chalkTimerRef.current = setTimeout(writeChar, 50);
        } else {
          setChalkAnimating(false);
        }
      };
      chalkTimerRef.current = setTimeout(writeChar, 400);

      // Speak question + all choices
      setTimeout(() => {
        const choiceText = q.choices.map((c, i) => `${i + 1}번 ${c}`).join(', ');
        speak(`${currentQ + 1}번 문제예요! ${q.question}. 보기는, ${choiceText}, 입니다. 어떤 게 정답일까요?`);
      }, 300);

      return () => {
        if (chalkTimerRef.current) clearTimeout(chalkTimerRef.current);
      };
    }
  }, [phase, currentQ, questions]);

  const generateQuestions = useCallback(async (subject: Subject) => {
    setPhase('loading');
    setTeacherMood('thinking');

    const subjectInfo = SUBJECTS.find(s => s.id === subject)!;
    const charName = selectedChar >= 0 ? CHARACTERS[selectedChar].name : '학생';
    const preset = getPreset(charName);
    const level = preset === 'middle' ? '중학교 1학년' : '초등학교 3-4학년';

    const subjectGreetings: Record<Subject, string> = {
      korean: `자, 오늘은 재미있는 ${subjectInfo.name} 시간이에요! 선생님이 문제를 준비할게요!`,
      math: `${subjectInfo.name} 시간이에요! 오늘도 재미있는 숫자 놀이 해볼까요?`,
      science: `신기한 ${subjectInfo.name} 시간이에요! 오늘은 어떤 비밀을 알아볼까요?`,
      social: `${subjectInfo.name} 시간이에요! 우리가 사는 세상에 대해 배워봐요!`,
    };
    speak(subjectGreetings[subject]);

    // Pick random topics each time for variety
    const topicPools: Record<Subject, string[]> = {
      korean: ['반대말', '같은말(동의어)', '띄어쓰기', '받침 규칙', '의성어/의태어', '문장 완성하기', '낱말 퀴즈', '속담'],
      math: ['덧셈', '뺄셈', '곱셈', '도형', '시계 읽기', '돈 계산', '길이와 무게', '규칙 찾기'],
      science: ['동물', '식물', '날씨', '우주', '우리 몸', '물의 변화', '계절', '곤충'],
      social: ['우리 동네', '명절과 기념일', '직업', '교통과 안전', '지도 보기', '우리나라 상징', '가족', '환경 보호'],
    };
    const topics = shuffle(topicPools[subject]).slice(0, 3).join(', ');
    const randomSeed = Math.floor(Math.random() * 10000);

    try {
      const prompt = `너는 초등학교 선생님이야. ${level} ${subjectInfo.name} 수업에서 4지선다 문제 5개를 만들어줘.
오늘의 주제: ${topics} (랜덤시드: ${randomSeed})
형식: [{"question":"문제 (친근하고 재미있는 말투로)","choices":["보기1","보기2","보기3","보기4"],"correctIndex":0,"explanation":"왜 이게 정답인지 초등학생 눈높이로 쉽고 재미있게 설명"}]
매번 완전히 새로운 문제를 내줘! 같은 문제 반복 금지! JSON만 출력해.`;

      const response = await Promise.race([
        askClaude(prompt, preset),
        new Promise<string>((_, reject) => setTimeout(() => reject('timeout'), 8000)),
      ]);

      if (response) {
        const jsonMatch = (response as string).match(/\[[\s\S]*\]/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          if (Array.isArray(parsed) && parsed.length > 0) {
            const aiQs: Question[] = parsed.map((q: { question: string; choices: string[]; correctIndex: number; explanation: string }) => ({
              subject: subjectInfo.name, subjectEmoji: subjectInfo.emoji,
              question: q.question, choices: q.choices,
              correctIndex: q.correctIndex, explanation: q.explanation,
            }));
            const staticQs = shuffle(FALLBACK[subject]).slice(0, 5);
            setQuestions(shuffle([...staticQs, ...aiQs]).slice(0, TOTAL_QUESTIONS));
            setTeacherMood('normal');
            setPhase('playing');
            playSound('bell');
            speak('자, 문제를 풀어볼까요? 1번 문제입니다!');
            return;
          }
        }
      }
    } catch { /* fallback */ }

    setQuestions(shuffle(FALLBACK[subject]));
    setTeacherMood('normal');
    setPhase('playing');
    playSound('bell');
  }, [selectedChar]);

  const handleAnswer = useCallback((choiceIdx: number) => {
    if (timerRef.current) clearInterval(timerRef.current);

    const q = questions[currentQ];
    const correct = choiceIdx >= 0 && choiceIdx === q.correctIndex;
    const charName = selectedChar >= 0 ? CHARACTERS[selectedChar].name : '친구';
    setSelectedAnswer(choiceIdx);
    setIsCorrect(correct);
    setPhase('feedback');

    if (correct) {
      const bonus = Math.max(10, timeLeft) * 10;
      setScore(prev => prev + bonus);
      setCorrectCount(prev => prev + 1);
      setTeacherMood('happy');
      playSound('correct');
      const praises = [`${charName} 잘했어요! 대단해요!`, `오~ ${charName}! 역시 똑똑하네요!`, `${charName} 맞았어요! 최고예요!`, `와 ${charName}! 정답! 멋져요!`];
      speak(`${praises[Math.floor(Math.random() * praises.length)]} ${q.explanation}`);

      // Correct: also do NOT auto-advance. Wait for "다음 문제" button.
      // (so the student can read the explanation)
    } else {
      // Wrong: do NOT auto-advance. Wait for "다음 문제" button.
      setTeacherMood('explaining');
      playSound('wrong');
      const subjectHints: Record<Subject, string> = {
        korean: '자, 같이 다시 읽어볼까요?',
        math: '차근차근 계산해봐요!',
        science: '자연을 잘 관찰하면 알 수 있어요!',
        social: '우리 생활을 떠올려봐요!',
      };
      const wrongText = choiceIdx < 0
        ? `${charName}, 시간이 다 됐네요! 괜찮아요!`
        : `${charName}, 아쉽지만 괜찮아요!`;
      speak(`${wrongText} 정답은 "${q.choices[q.correctIndex]}" 이에요. ${subjectHints[selectedSubject]} ${q.explanation}`);

      // Get detailed AI explanation
      setAiLoading(true);
      const preset = getPreset(charName);
      askClaude(
        `초등학교 1학년 학생이 "${q.question}" 문제에서 틀렸어. 정답은 "${q.choices[q.correctIndex]}"야. 왜 이게 정답인지 초등학교 1학년이 이해할 수 있게 아주 쉽고 친절하게 2-3문장으로 설명해줘. 비유나 예시를 들어서 재미있게 해줘.`,
        preset
      ).then(response => {
        if (response) {
          const cleanResponse = response.replace(/\*\*/g, '').replace(/\*/g, '').replace(/#/g, '').replace(/`/g, '');
          setAiExplanation(cleanResponse);
          setTimeout(() => speak(cleanResponse, 0.9), 4000);
        }
        setAiLoading(false);
      }).catch(() => setAiLoading(false));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questions, currentQ, timeLeft, score, selectedChar]);

  // "다음 문제" 버튼 (오답 시 사용)
  const goNextQuestion = useCallback(() => {
    stopSpeaking();
    const charName = selectedChar >= 0 ? CHARACTERS[selectedChar].name : '친구';
    if (currentQ + 1 >= questions.length) {
      setPhase('result');
      playSound('cheer');
      saveScore('school', charName, score);
      speak(`수업이 끝났어요! ${charName}, 오늘도 열심히 했어요!`);
    } else {
      setCurrentQ(prev => prev + 1);
      setSelectedAnswer(-1);
      setAiExplanation('');
      setTeacherMood('normal');
      setTimeLeft(TIMER_SECONDS);
      setPhase('playing');
    }
  }, [currentQ, questions.length, score, selectedChar]);

  const startSubject = useCallback((subject: Subject) => {
    setSelectedSubject(subject);
    setCurrentQ(0);
    setScore(0);
    setCorrectCount(0);
    setSelectedAnswer(-1);
    setAiExplanation('');
    setTimeLeft(TIMER_SECONDS);
    generateQuestions(subject);
  }, [generateQuestions]);

  const char = selectedChar >= 0 ? CHARACTERS[selectedChar] : null;
  const subjectInfo = SUBJECTS.find(s => s.id === selectedSubject);

  // ─── Grade ────────────────────────────────────────────────────
  function getGrade() {
    const pct = questions.length > 0 ? (correctCount / questions.length) * 100 : 0;
    if (pct >= 90) return { grade: '수', color: '#F59E0B', msg: '완벽해요! 반장감이에요!' };
    if (pct >= 70) return { grade: '우', color: '#10B981', msg: '잘했어요! 선생님이 칭찬해요!' };
    if (pct >= 50) return { grade: '미', color: '#3B82F6', msg: '괜찮아요! 조금만 더 노력해봐요!' };
    return { grade: '양', color: '#EC4899', msg: '다시 도전하면 더 잘할 수 있어요!' };
  }

  // ─── Teacher image component ──────────────────────────────────
  const teacherImg = (size: number, mood: string) => (
    <div style={{ position: 'relative', display: 'inline-block' }}>
      <img src="/characters/teacher.png" alt="김선생님"
        style={{
          width: size, height: size, borderRadius: '50%', objectFit: 'cover',
          border: `3px solid ${mood === 'happy' ? '#10B981' : mood === 'explaining' ? '#EF4444' : '#F59E0B'}`,
          boxShadow: `0 0 ${mood === 'happy' ? 16 : 8}px ${mood === 'happy' ? 'rgba(16,185,129,0.4)' : 'rgba(0,0,0,0.15)'}`,
        }} />
      {mood === 'happy' && <span style={{ position: 'absolute', top: -8, right: -8, fontSize: size * 0.4 }}>✅</span>}
      {mood === 'explaining' && <span style={{ position: 'absolute', top: -8, right: -8, fontSize: size * 0.4 }}>💭</span>}
      {mood === 'thinking' && <span style={{ position: 'absolute', top: -8, right: -8, fontSize: size * 0.4 }}>🤔</span>}
    </div>
  );

  // ─── Classroom row ────────────────────────────────────────────
  const classroomRow = (rowImg: string, label: string) => (
    <div style={{ position: 'relative' }}>
      <img src={rowImg} alt={label}
        style={{
          width: '100%', height: 'auto',
          objectFit: 'contain', borderRadius: 14,
        }}
        onError={e => { e.currentTarget.style.display = 'none'; }} />
    </div>
  );

  // ─── RENDER ───────────────────────────────────────────────────

  // Character select
  if (phase === 'select') {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'linear-gradient(135deg, #FEF3C7 0%, #FDE68A 100%)', padding: 20 }}>
        {teacherImg(80, 'normal')}
        <h1 style={{ fontSize: 24, fontWeight: 'bold', color: '#92400E', margin: '8px 0 4px' }}>🏫 팔달초등학교</h1>
        <p style={{ fontSize: 14, color: '#B45309', marginBottom: 24 }}>누구로 수업 들을까요?</p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, maxWidth: 320 }}>
          {CHARACTERS.map((c, i) => (
            <button key={c.name} onClick={() => { setSelectedChar(i); setPhase('subject'); speak(`${c.name}, 어서와요!`); }}
              style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, padding: 10, borderRadius: 14, border: 'none', cursor: 'pointer', background: '#fff', boxShadow: '0 2px 8px rgba(0,0,0,0.1)' }}>
              <img src={c.img} alt={c.name} style={{ width: 48, height: 48, borderRadius: '50%', objectFit: 'cover', border: `2px solid ${c.color}` }} />
              <span style={{ fontSize: 11, fontWeight: 'bold', color: '#1F2937' }}>{c.name}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  // Subject select
  if (phase === 'subject') {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', background: 'linear-gradient(180deg, #FEF3C7 0%, #FFFBEB 100%)', padding: 20 }}>
        {/* Chalkboard */}
        <div style={{ background: 'linear-gradient(170deg, #2D5016, #3A6B1E)', borderRadius: 18, padding: '18px 24px', marginTop: 16, marginBottom: 16, color: '#fff', textAlign: 'center', boxShadow: 'inset 0 2px 8px rgba(0,0,0,0.3)', border: '6px solid #8B6914', width: '100%', maxWidth: 380 }}>
          <div style={{ fontSize: 14, opacity: 0.8 }}>📚 1교시 ~ 4교시</div>
          <div style={{ fontSize: 26, fontWeight: 'bold', margin: '6px 0' }}>🏫 팔달초등학교</div>
          <div style={{ fontSize: 16 }}>어떤 수업을 들을까요?</div>
        </div>

        {/* Teacher */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: 16 }}>
          {teacherImg(72, 'normal')}
          <div style={{ fontSize: 13, fontWeight: 'bold', color: '#4A6741', marginTop: 4 }}>김선생님</div>
        </div>

        {/* Subject cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12, maxWidth: 300, width: '100%' }}>
          {SUBJECTS.map(s => (
            <button key={s.id} onClick={() => startSubject(s.id)}
              style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, padding: '18px 12px', borderRadius: 18, background: s.bg, border: `3px solid ${s.color}`, cursor: 'pointer', boxShadow: '0 3px 10px rgba(0,0,0,0.08)', transition: 'transform 0.15s' }}>
              <span style={{ fontSize: 52 }}>{s.emoji}</span>
              <span style={{ fontSize: 20, fontWeight: 'bold', color: s.color }}>{s.name}</span>
            </button>
          ))}
        </div>

        {/* Classroom */}
        <div style={{ marginTop: 20, width: '100%', maxWidth: 340 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, justifyContent: 'center' }}>
            {char && <img src={char.img} alt={char.name} style={{ width: 36, height: 36, borderRadius: '50%', objectFit: 'cover', border: '2px solid #F59E0B' }} />}
            <span style={{ fontSize: 12, color: '#92400E', fontWeight: 'bold' }}>{char?.name}와 친구들</span>
          </div>
          {classroomRow('/characters/classmates-row1.png', '앞줄 친구들')}
          <div style={{ height: 6 }} />
          {classroomRow('/characters/classmates-row2.png', '뒷줄 친구들')}
        </div>
      </div>
    );
  }

  // Loading
  if (phase === 'loading') {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#4A6741', color: '#fff' }}>
        {teacherImg(80, 'thinking')}
        <div style={{ fontSize: 18, fontWeight: 'bold', margin: '12px 0 8px' }}>
          김선생님이 {subjectInfo?.name} 문제를 준비 중...
        </div>
        <div style={{ fontSize: 28, animation: 'bounce 0.6s ease-in-out infinite alternate' }}>📝</div>
        <style>{`@keyframes bounce { 0% { transform: translateY(0); } 100% { transform: translateY(-10px); } }`}</style>
      </div>
    );
  }

  // Playing / Feedback
  if ((phase === 'playing' || phase === 'feedback') && questions[currentQ]) {
    const q = questions[currentQ];
    const isFeedback = phase === 'feedback';

    return (
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: '#FFFBEB', overflow: 'auto' }}>
        {/* ═══ 선생님 (크게) ═══ */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: 12,
          padding: '10px 16px', background: '#FFFBEB',
        }}>
          {teacherImg(72, teacherMood)}
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 18, fontWeight: 'bold', color: '#4A6741' }}>김선생님</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 4 }}>
              <span style={{ background: subjectInfo?.color, color: '#fff', padding: '3px 14px', borderRadius: 10, fontSize: 15, fontWeight: 'bold' }}>
                {subjectInfo?.emoji} {subjectInfo?.name}
              </span>
              <span style={{ fontSize: 15, fontWeight: 'bold', color: '#92400E' }}>⭐ {score}점</span>
            </div>
          </div>
          <span style={{
            fontSize: 24, fontWeight: 'bold',
            color: timeLeft <= 5 ? '#EF4444' : '#92400E',
            animation: timeLeft <= 5 ? 'pulse-timer 0.5s ease-in-out infinite' : 'none',
          }}>
            ⏱ {timeLeft}
          </span>
        </div>

        {/* ═══ CHALKBOARD (크게, 칠판 느낌) ═══ */}
        <div style={{
          background: 'linear-gradient(170deg, #2D5016 0%, #3A6B1E 50%, #2D5016 100%)',
          margin: '0 10px', padding: '20px 20px 16px',
          color: '#fff', position: 'relative',
          border: '8px solid #8B6914',
          borderRadius: 12,
          boxShadow: 'inset 0 3px 16px rgba(0,0,0,0.5), 0 4px 12px rgba(0,0,0,0.15)',
          minHeight: 160,
        }}>
          {/* Chalk dust */}
          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: 0.06, background: 'radial-gradient(circle at 30% 50%, #fff 0%, transparent 60%)', borderRadius: 4 }} />

          {/* 문제 번호 */}
          <div style={{ fontSize: 14, opacity: 0.6, marginBottom: 6 }}>
            {currentQ + 1} / {questions.length}
          </div>

          {/* Question — chalk writing animation */}
          <div style={{
            fontSize: 28, fontWeight: 'bold', lineHeight: 1.7,
            letterSpacing: 1.5,
            textShadow: '1px 1px 2px rgba(0,0,0,0.3)',
            position: 'relative',
            padding: '4px 0',
            minHeight: 60,
          }}>
            <span style={{ opacity: 0.4, fontSize: 15, marginRight: 6 }}>Q{currentQ + 1}.</span>
            {chalkText}
            {chalkAnimating && (
              <span style={{
                display: 'inline-block', width: 3, height: 24,
                background: '#FDE68A', marginLeft: 2,
                animation: 'blink-cursor 0.5s step-end infinite',
                verticalAlign: 'middle',
              }} />
            )}
          </div>
          <style>{`@keyframes blink-cursor { 0%,100% { opacity: 1; } 50% { opacity: 0; } }`}</style>

          {/* Progress dots */}
          <div style={{ display: 'flex', gap: 4, marginTop: 8 }}>
            {questions.map((_, i) => (
              <div key={i} style={{
                width: i === currentQ ? 16 : 8, height: 8, borderRadius: 4,
                background: i < currentQ ? '#86EFAC' : i === currentQ ? '#FDE68A' : 'rgba(255,255,255,0.2)',
                transition: 'all 0.3s',
              }} />
            ))}
          </div>
        </div>

        <style>{`@keyframes pulse-timer { 0%,100% { transform: scale(1); } 50% { transform: scale(1.2); } }`}</style>

        {/* ═══ ANSWER CHOICES (big buttons) ═══ */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, padding: '12px 14px' }}>
          {q.choices.map((choice, i) => {
            let bg = '#fff';
            let border = '#D1D5DB';
            let textColor = '#1F2937';
            if (isFeedback) {
              if (i === q.correctIndex) { bg = '#DCFCE7'; border = '#22C55E'; textColor = '#14532D'; }
              else if (i === selectedAnswer) { bg = '#FEE2E2'; border = '#EF4444'; textColor = '#7F1D1D'; }
              else { bg = '#F9FAFB'; border = '#E5E7EB'; textColor = '#9CA3AF'; }
            }
            return (
              <button key={i}
                onClick={() => { if (phase === 'playing') handleAnswer(i); }}
                disabled={isFeedback}
                style={{
                  padding: '18px 14px', borderRadius: 18, background: bg,
                  border: `3px solid ${border}`, fontSize: 20, fontWeight: 'bold',
                  color: textColor, cursor: phase === 'playing' ? 'pointer' : 'default',
                  boxShadow: '0 3px 8px rgba(0,0,0,0.06)',
                  display: 'flex', alignItems: 'center', gap: 10,
                  transition: 'all 0.15s', minHeight: 56,
                }}>
                <span style={{
                  width: 34, height: 34, borderRadius: '50%', flexShrink: 0,
                  background: isFeedback && i === q.correctIndex ? '#22C55E' : '#F3F4F6',
                  color: isFeedback && i === q.correctIndex ? '#fff' : '#6B7280',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 16, fontWeight: 'bold',
                }}>
                  {isFeedback && i === q.correctIndex ? '✓' : String.fromCharCode(9312 + i)}
                </span>
                <span style={{ textAlign: 'left', lineHeight: 1.3 }}>{choice}</span>
              </button>
            );
          })}
        </div>

        {/* ═══ FEEDBACK AREA ═══ */}
        {isFeedback && (
          <div style={{ padding: '0 14px 10px' }}>
            {/* Teacher explanation bubble */}
            <div style={{
              padding: '12px 16px', borderRadius: 18,
              background: isCorrect ? '#DCFCE7' : '#FEF2F2',
              border: `2px solid ${isCorrect ? '#22C55E' : '#FECACA'}`,
              marginBottom: 8,
            }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                <img src="/characters/teacher.png" alt="선생님"
                  style={{ width: 44, height: 44, borderRadius: '50%', objectFit: 'cover', flexShrink: 0,
                    border: `2px solid ${isCorrect ? '#22C55E' : '#EF4444'}` }} />
                <div>
                  <div style={{ fontSize: 18, fontWeight: 'bold', color: isCorrect ? '#14532D' : '#7F1D1D', marginBottom: 4 }}>
                    {isCorrect ? '✅ 정답! 아주 잘했어요!' : '❌ 아쉬워요! 다시 보자!'}
                  </div>
                  <div style={{ fontSize: 17, color: '#374151', lineHeight: 1.6 }}>{q.explanation}</div>
                </div>
              </div>
            </div>

            {/* AI detailed explanation (wrong only) */}
            {!isCorrect && (
              <div style={{
                padding: '14px 16px', borderRadius: 18,
                background: '#EFF6FF', border: '2px solid #93C5FD',
                marginBottom: 10,
              }}>
                <div style={{ fontSize: 16, fontWeight: 'bold', color: '#1D4ED8', marginBottom: 6 }}>
                  💡 선생님이 더 쉽게 설명해줄게요!
                </div>
                {aiLoading ? (
                  <div style={{ fontSize: 16, color: '#6B7280' }}>설명을 준비하고 있어요... 📝</div>
                ) : aiExplanation ? (
                  <div style={{ fontSize: 16, color: '#1F2937', lineHeight: 1.7 }}>{aiExplanation}</div>
                ) : (
                  <div style={{ fontSize: 16, color: '#6B7280' }}>다시 한번 생각해봐요!</div>
                )}
              </div>
            )}

            {/* "다음 문제" 버튼 (정답/오답 모두) */}
            <button
              onClick={goNextQuestion}
              style={{
                width: '100%', padding: '16px', borderRadius: 16,
                background: isCorrect
                  ? 'linear-gradient(135deg, #10B981, #059669)'
                  : 'linear-gradient(135deg, #667eea, #764ba2)',
                color: '#fff', fontSize: 18, fontWeight: 'bold',
                border: 'none', cursor: 'pointer',
                boxShadow: isCorrect
                  ? '0 4px 12px rgba(16,185,129,0.3)'
                  : '0 4px 12px rgba(102,126,234,0.3)',
                marginTop: 8,
              }}>
              {currentQ + 1 >= questions.length ? '📋 성적표 보기' : '👉 다음 문제로!'}
            </button>
          </div>
        )}

        {/* ═══ CLASSROOM — 이현이 + 친구들 (크게) ═══ */}
        <div style={{
          marginTop: 'auto',
          background: 'linear-gradient(0deg, #FEF3C7 0%, #FFFBEB 100%)',
          padding: '12px 10px 16px',
          borderTop: '2px solid #FDE68A',
        }}>
          {/* 이현이(플레이어) — 친구들과 같은 크기로 */}
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            gap: 12, marginBottom: 10,
          }}>
            {char && (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <img src={char.img} alt={char.name}
                  style={{
                    width: 100, height: 100, borderRadius: 20, objectFit: 'cover',
                    border: '4px solid #F59E0B',
                    boxShadow: '0 4px 20px rgba(245,158,11,0.4)',
                    animation: isFeedback && isCorrect ? 'bounce-student 0.5s ease-in-out 3' : 'none',
                  }} />
                <span style={{ fontSize: 18, fontWeight: 'bold', color: '#92400E', marginTop: 6 }}>
                  {char.name} {isFeedback ? (isCorrect ? '🎉' : '😅') : '✋'}
                </span>
              </div>
            )}
          </div>

          {/* 친구들 — 전체 너비, 안 짤리게 */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <img src="/characters/classmates-row1.png" alt="앞줄 친구들"
              style={{ width: '100%', height: 'auto', objectFit: 'contain', borderRadius: 12 }}
              onError={e => { e.currentTarget.style.display = 'none'; }} />
            <img src="/characters/classmates-row2.png" alt="뒷줄 친구들"
              style={{ width: '100%', height: 'auto', objectFit: 'contain', borderRadius: 12 }}
              onError={e => { e.currentTarget.style.display = 'none'; }} />
          </div>
        </div>

        <style>{`
          @keyframes bounce-student {
            0%, 100% { transform: translateY(0); }
            50% { transform: translateY(-8px); }
          }
        `}</style>
      </div>
    );
  }

  // Result
  if (phase === 'result') {
    const { grade, color, msg } = getGrade();
    return (
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'linear-gradient(180deg, #FEF3C7 0%, #FFFBEB 100%)', padding: 20 }}>
        {/* Teacher */}
        <div style={{ marginBottom: 12 }}>
          {teacherImg(72, correctCount >= questions.length * 0.7 ? 'happy' : 'normal')}
        </div>

        <h2 style={{ fontSize: 20, fontWeight: 'bold', color: '#92400E', marginBottom: 4 }}>
          {subjectInfo?.emoji} {subjectInfo?.name} 수업 끝!
        </h2>

        {/* Report card */}
        <div style={{
          background: '#fff', borderRadius: 22, padding: '20px 28px',
          boxShadow: '0 4px 16px rgba(0,0,0,0.1)', margin: '12px 0',
          minWidth: 260, textAlign: 'center', border: '3px solid #FDE68A',
        }}>
          <div style={{ fontSize: 11, color: '#9CA3AF' }}>📋 성적표</div>
          <div style={{ fontSize: 60, fontWeight: 'bold', color, textShadow: `0 2px 8px ${color}44` }}>{grade}</div>
          <div style={{ fontSize: 14, color: '#6B7280', marginTop: 2 }}>{msg}</div>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 24, marginTop: 14, fontSize: 14, fontWeight: 'bold' }}>
            <div>
              <div style={{ color: '#9CA3AF', fontSize: 11 }}>맞은 개수</div>
              <div style={{ color: '#10B981' }}>{correctCount}/{questions.length}</div>
            </div>
            <div>
              <div style={{ color: '#9CA3AF', fontSize: 11 }}>점수</div>
              <div style={{ color: '#F59E0B' }}>{score}</div>
            </div>
          </div>
        </div>

        {/* Teacher speech */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: 10,
          background: '#fff', borderRadius: 16, padding: '10px 16px', marginBottom: 16,
          boxShadow: '0 2px 8px rgba(0,0,0,0.06)', maxWidth: 320,
        }}>
          <img src="/characters/teacher.png" alt="선생님" style={{ width: 40, height: 40, borderRadius: '50%', objectFit: 'cover' }} />
          <span style={{ fontSize: 13, color: '#4A6741', fontWeight: 'bold', lineHeight: 1.4 }}>
            {correctCount >= questions.length * 0.8 ? `${char?.name || '학생'}! 정말 대단해요! 👏` :
             correctCount >= questions.length * 0.5 ? '열심히 했어요! 다음엔 더 잘할 수 있어요!' :
             '괜찮아요! 복습하고 다시 도전해봐요! 💪'}
          </span>
        </div>

        {/* Classmates cheering */}
        <div style={{ marginBottom: 16, width: '100%', maxWidth: 320 }}>
          <img src="/characters/classmates-row1.png" alt="친구들" style={{ width: '100%', height: 60, objectFit: 'cover', borderRadius: 10 }} onError={e => { e.currentTarget.style.display = 'none'; }} />
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          <button onClick={() => { setPhase('subject'); setCurrentQ(0); setScore(0); setCorrectCount(0); }}
            style={{ padding: '12px 24px', borderRadius: 14, border: 'none', background: subjectInfo?.color || '#667eea', color: '#fff', fontSize: 15, fontWeight: 'bold', cursor: 'pointer' }}>
            다른 과목 듣기
          </button>
          <button onClick={() => window.history.back()}
            style={{ padding: '12px 24px', borderRadius: 14, border: '2px solid #E5E7EB', background: '#fff', color: '#6B7280', fontSize: 15, fontWeight: 'bold', cursor: 'pointer' }}>
            마을로 돌아가기
          </button>
        </div>
      </div>
    );
  }

  return null;
}
