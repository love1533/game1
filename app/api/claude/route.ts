import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';

// Lazy init — avoids crash when ANTHROPIC_API_KEY is not set at build time
let _client: Anthropic | null = null;
function getClient(): Anthropic {
  if (!_client) {
    _client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY || '' });
  }
  return _client;
}

// Simple in-memory rate limiting (per IP, 20 requests per minute)
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT = 20;
const RATE_WINDOW_MS = 60_000;

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(ip);
  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_LIMIT) return false;
  entry.count++;
  return true;
}

export async function POST(req: NextRequest) {
  try {
    // Rate limiting
    const ip = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown';
    if (!checkRateLimit(ip)) {
      return NextResponse.json(
        { error: '요청이 너무 많아요. 잠시 후 다시 시도해주세요!' },
        { status: 429 },
      );
    }

    const { prompt, playerAge, context } = await req.json();

    // Validate inputs
    if (!prompt || typeof prompt !== 'string' || prompt.length > 1000) {
      return NextResponse.json({ error: 'Invalid prompt' }, { status: 400 });
    }

    const validAges = ['elementary', 'middle'];
    const age = validAges.includes(playerAge) ? playerAge : 'elementary';

    const systemPrompt = age === 'middle'
      ? '당신은 중학생을 위한 친근한 AI 선생님입니다. 간결하고 명확하게 설명하세요. 이모지를 적절히 사용하세요.'
      : '당신은 초등학생을 위한 재미있고 따뜻한 AI 선생님입니다. 쉽고 재미있게 설명하세요. 이모지를 많이 사용하세요.';

    const messages: Anthropic.MessageParam[] = [
      { role: 'user', content: context ? `${context}\n\n${prompt}` : prompt },
    ];

    const message = await getClient().messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 400,
      system: systemPrompt,
      messages,
    });

    const text = message.content[0].type === 'text' ? message.content[0].text : '';
    return NextResponse.json({ response: text });
  } catch (error) {
    console.error('Claude API error:', error);
    return NextResponse.json(
      { error: 'AI 선생님이 잠시 쉬고 있어요. 나중에 다시 시도해주세요!' },
      { status: 500 },
    );
  }
}
