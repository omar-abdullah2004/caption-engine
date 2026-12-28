import 'dotenv/config';
import express from 'express';

import path from 'path';
import { fileURLToPath } from 'url';
import { getDb } from './db.js';
import routes from './routes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function main() {
  // Initialize database before accepting requests
  await getDb();
  console.log('✅ Database initialized');

  const app = express();
  const PORT = process.env.PORT || 3001;

  app.disable('x-powered-by');
  app.get('/api/health', async (req, res) => {
    let n8n = false;
    try { n8n = (await fetch('http://127.0.0.1:5678/healthz', { signal: AbortSignal.timeout(2000) })).ok; } catch {}
    res.json({ status: 'ok', n8n, provider: 'n8n' });
  });
  app.use(express.json({ limit: '15mb' }));

  // API routes
  app.use('/api', routes);

  app.use('/api', (req, res) => res.status(404).json({ error: 'API route not found.' }));

  // Serve static files in production
  const distPath = path.join(__dirname, '..', 'dist');
  app.use(express.static(distPath));
  app.get('*', (req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });

  app.use((err, req, res, next) => {
    res.status(err.type === 'entity.too.large' ? 413 : 400).json({ error: err.type === 'entity.too.large' ? 'Image is too large. Maximum 10 MB.' : 'Invalid request.' });
  });

  app.listen(PORT, '127.0.0.1', () => {
    console.log(`🚀 Caption Engine server running on http://localhost:${PORT}`);
    console.log('Caption generation uses the local n8n web workflow.');
  });
}

main().catch((err) => {
  console.error('❌ Failed to start server:', err);
  process.exit(1);
});
