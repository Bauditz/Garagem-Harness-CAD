import react from '@vitejs/plugin-react';
import { Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { defineConfig } from 'vitest/config';
import { version } from './package.json';

/** Versão instalável: só funciona em um endereço https, por isso fica fora do arquivo offline. */
const installable = (): Plugin => ({
  name: 'garagem-pwa',
  transformIndexHtml: () => [
    { tag: 'link', attrs: { rel: 'manifest', href: './manifest.webmanifest' }, injectTo: 'head' },
    { tag: 'link', attrs: { rel: 'apple-touch-icon', href: './icon-192.png' }, injectTo: 'head' },
    { tag: 'meta', attrs: { name: 'theme-color', content: '#131c2e' }, injectTo: 'head' },
    {
      tag: 'script',
      children: "navigator.serviceWorker?.register('./sw.js').catch(() => undefined);",
      injectTo: 'body',
    },
  ],
});

// `npm run build` gera um único dist/index.html, que abre com duplo clique e sem internet.
// `npm run build:pwa` gera dist-pwa/, a mesma coisa pronta para instalar em tablet ou celular.
export default defineConfig(({ mode }) => {
  const pwa = mode === 'pwa';
  return {
    base: './',
    plugins: [react(), viteSingleFile(), ...(pwa ? [installable()] : [])],
    publicDir: pwa ? 'pwa' : false,
    define: { __APP_VERSION__: JSON.stringify(version) },
    build: { outDir: pwa ? 'dist-pwa' : 'dist' },
    test: { include: ['tests/**/*.test.ts'], setupFiles: ['tests/setup.ts'] },
  };
});
