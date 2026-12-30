import { env, validateEnv } from './config/env.js';
import { connectDB } from './config/db.js';
import { createApp } from './app.js';

async function start() {
  const warnings = validateEnv();
  for (const w of warnings) {
    console.warn(`[ClearBrief Config] ${w}`);
  }

  try {
    await connectDB();
  } catch (err) {
    console.error('[ClearBrief DB] Initial connection failed:', err.message);
    console.warn('[ClearBrief] Server will still start so /api/health and /api/analyze remain reachable.');
  }

  const app = createApp();
  app.listen(env.port, () => {
    console.log(`[ClearBrief API] Listening on http://localhost:${env.port}`);
    console.log(`[ClearBrief API] Environment: ${env.nodeEnv}`);
    console.log(`[ClearBrief API] Allowed origins: ${env.clientUrls.join(', ')}`);
  });
}

start();
