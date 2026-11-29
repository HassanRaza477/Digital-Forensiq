// src/lib/embeddings.ts

const OPENROUTER_EMBEDDING_URL = 'https://openrouter.ai/api/v1/embeddings';
// NVIDIA model 2048-dim hai. Agar Liquid use karein to 1024 hoga.
const EMBEDDING_MODEL = 'nvidia/nemotron-3-embed-1b:free';
export const EMBEDDING_DIMENSION = 2048; // Qdrant collection banate waqt isi dimension ka use karein

export async function embed(text: string): Promise<number[]> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error('OPENROUTER_API_KEY missing');

  const res = await fetch(OPENROUTER_EMBEDDING_URL, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      // OpenRouter headers (optional but recommended)
      'HTTP-Referer': process.env.FRONTEND_URL ?? 'https://your-app.vercel.app',
      'X-Title': 'AI StudyMate',
    },
    body: JSON.stringify({
      model: EMBEDDING_MODEL,
      input: text,
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Embedding failed: ${res.status} ${err}`);
  }

  const json = await res.json();
  // OpenAI-compatible response: { data: [{ embedding: [...] }] }
  return json.data[0].embedding;
}

export async function embedBatch(texts: string[]): Promise<number[][]> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error('OPENROUTER_API_KEY missing');

  // OpenRouter batch input support karta hai, lekin free tier pe
  // 200 req/day ki limit ko dhyan mein rakhte hue batch size chhota rakhein.
  // Yahan hum simple rakhte hue ek-ek karke bhej rahe hain.
  // Aap chahain to `input: texts` bhi bhej sakte hain (ek request mein).
  const results: number[][] = [];
  for (const text of texts) {
    const emb = await embed(text);
    results.push(emb);
    // Rate limit se bachne ke liye thora delay
    await new Promise(r => setTimeout(r, 100));
  }
  return results;
}