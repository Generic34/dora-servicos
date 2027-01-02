import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  const PORT = Number(process.env.PORT) || 3000;

  // Serve Digital Asset Links for Android TWA verification if present
  app.get('/.well-known/assetlinks.json', (_req, res) => {
    const distFile = path.join(__dirname, 'dist', '.well-known', 'assetlinks.json');
    const publicFile = path.join(__dirname, 'public', '.well-known', 'assetlinks.json');
    const target = fs.existsSync(distFile) ? distFile : publicFile;
    if (fs.existsSync(target)) {
      res.type('application/json').sendFile(target);
      return;
    }
    res.status(404).json([]);
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Dora Social - Serviços rodando em http://localhost:${PORT}`);
  });
}

startServer();
