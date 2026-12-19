import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';
import type {Connect, PreviewServer, ViteDevServer} from 'vite';
import {createGiftApi} from './server/giftApi.ts';

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, process.cwd(), ['GIFT_', 'NEXT_PUBLIC_SUPABASE_']);
  const mountGiftApi = (server: ViteDevServer | PreviewServer) => {
    const { app, close } = createGiftApi(env);
    const handleApi: Connect.NextHandleFunction = app;
    server.middlewares.use((req, res, next) => {
      const pathname = req.url?.split('?')[0];
      if (pathname === '/api' || pathname?.startsWith('/api/')) {
        handleApi(req, res, next);
        return;
      }
      next();
    });
    server.httpServer?.once('close', close);
  };

  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'gift-api',
        configureServer: mountGiftApi,
        configurePreviewServer: mountGiftApi,
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': import.meta.dirname,
      },
    },
    server: {
      fs: {
        deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.data/**', '**/gifts.sqlite*'],
      },
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
