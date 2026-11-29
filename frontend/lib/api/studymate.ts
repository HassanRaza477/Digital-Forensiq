const BASE = process.env.NEXT_PUBLIC_STUDYMATE_API_URL ?? '';

export type ChatMsg = { role: 'user' | 'assistant'; content: string };

export async function streamChat(
  messages: ChatMsg[],
  onToken: (token: string) => void,
  onDone: () => void,
  onError: (msg: string) => void
): Promise<void> {
  const controller = new AbortController();
  let timedOut = false;

  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort();
    onError('Jawab nahi aaya — dobara koshish karein.');
  }, 60_000);

  try {
    const res = await fetch(`${BASE}/api/studymate/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages }),
      signal: controller.signal,
    });

    if (!res.ok) {
      let errorMsg = `Server error (${res.status})`;
      try {
        const errJson = await res.json();
        if (errJson.error) {
          errorMsg = errJson.error;
        }
      } catch {
        // use fallback status
      }
      onError(errorMsg);
      return;
    }

    if (!res.body) {
      onError('No response stream');
      return;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        const data = line.slice(6).trim();
        if (data === '[DONE]') continue;
        try {
          const json = JSON.parse(data);
          if (json.token) onToken(json.token);
          if (json.error) onError(json.error);
        } catch {
          // skip malformed
        }
      }
    }
    onDone();
  } catch (e: unknown) {
    if (timedOut) {
      // Already handled by timeout callback
      return;
    }
    if (e instanceof Error && e.name === 'AbortError') {
      onError('Jawab nahi aaya — dobara koshish karein.');
      return;
    }
    onError(e instanceof Error ? e.message : 'Network error');
  } finally {
    clearTimeout(timeoutId);
  }
}
