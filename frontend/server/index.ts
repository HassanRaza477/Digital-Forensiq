import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import studymateRouter from './routes/studymate';

const app = express();

app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '1mb' }));

// Simple request logger (dev help)
app.use((req: Request, _res: Response, next: NextFunction) => {
  console.log(`[${req.method}] ${req.url}`);
  next();
});

// Mount routes
app.use('/api/studymate', studymateRouter);

// Error handler
app.use(
  (err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Express error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
);

// Vercel uses the default export as the handler
export default app;
