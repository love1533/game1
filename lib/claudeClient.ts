// ─── Browser-side Claude API wrapper ────────────────────────────────

export type PlayerAge = 'elementary' | 'middle';

export async function askClaude(
  prompt: string,
  playerAge: PlayerAge,
  context?: string,
): Promise<string> {
  const res = await fetch('/api/claude', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, playerAge, context }),
  });

  if (!res.ok) {
    console.error('Claude API error:', res.status);
    return '';
  }

  const data = await res.json();
  return data.response || '';
}
