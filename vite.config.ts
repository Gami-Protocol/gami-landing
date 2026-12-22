import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/** Runs api/gamify.ts during `npm run dev`. In production Vercel runs it as a function. */
const devApi = (): Plugin => ({
  name: 'gami-dev-api',
  configureServer(server) {
    server.middlewares.use('/api/gamify', (req, res) => {
      void (async () => {
        const { GET } = await server.ssrLoadModule('/api/gamify.ts');
        const answer: Response = await GET(new Request(`http://localhost${req.originalUrl}`));
        res.statusCode = answer.status;
        answer.headers.forEach((value, name) => res.setHeader(name, value));
        res.end(await answer.text());
      })().catch((e: unknown) => {
        res.statusCode = 500;
        res.end(String(e));
      });
    });
  },
});

export default defineConfig({
  plugins: [react(), devApi()],
  build: { target: 'es2020', sourcemap: false },
  test: { environment: 'node', include: ['{src,api}/**/*.test.ts'] },
});
