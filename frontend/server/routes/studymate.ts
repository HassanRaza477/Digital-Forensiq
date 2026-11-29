import { Router, type Request, type Response } from 'express';
import { streamChatToResponse, type ChatMsg } from '../lib/openrouter';

const router = Router();

router.get('/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    module: 'studymate',
    runtime: 'node',
    time: new Date().toISOString(),
  });
});

router.post('/chat', async (req: Request, res: Response) => {
  const { messages } = req.body as { messages?: ChatMsg[] };

  if (!Array.isArray(messages) || messages.length === 0) {
    res.status(400).json({ error: 'messages array required' });
    return;
  }
  if (messages.length > 50) {
    res.status(400).json({ error: 'too many messages (max 50)' });
    return;
  }
  for (const m of messages) {
    if (m.role !== 'user' && m.role !== 'assistant') {
      res.status(400).json({ error: 'invalid role' });
      return;
    }
    if (
      typeof m.content !== 'string' ||
      m.content.length === 0 ||
      m.content.length > 8000
    ) {
      res.status(400).json({ error: 'invalid content' });
      return;
    }
  }

  await streamChatToResponse(messages, res);
});

export default router;
