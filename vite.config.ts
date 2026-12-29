import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [
    react(),
    {
      name: 'local-audio-inventory',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          if (req.url?.split('?')[0] !== '/audio/available.json') {
            next();
            return;
          }
          const root = server.config.root;
          const manifest = JSON.parse(
            readFileSync(resolve(root, 'src/services/pronunciations.json'), 'utf8'),
          ) as Record<string, { file: string }>;
          const words = Object.entries(manifest)
            .filter(([, item]) => {
              const file = resolve(root, 'public/audio', item.file);
              if (!existsSync(file)) return false;
              const bytes = readFileSync(file);
              return (
                bytes.length >= 1000 &&
                bytes.subarray(0, 4).toString() === (item.file.endsWith('.wav') ? 'RIFF' : 'OggS')
              );
            })
            .map(([word]) => word);
          res.setHeader('Content-Type', 'application/json');
          res.setHeader('Cache-Control', 'no-store');
          res.end(JSON.stringify(words));
        });
      },
    },
  ],
  server: { port: 4173, strictPort: true },
  preview: { port: 4173, strictPort: true },
  test: { include: ['src/**/*.test.ts'], environment: 'node' },
});
