// Ajusta o index.html exportado para o site funcionar como "app" na tela de início do iPhone/Android.
// Uso: node scripts/web-pwa.mjs dist
import { readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2] ?? 'dist';
const base = process.env.EXPO_PUBLIC_BASE_URL ?? '';
const file = join(dir, 'index.html');
let html = readFileSync(file, 'utf8');

const tags = [
  `<meta name="description" content="Provas, trabalhos e tarefas num lugar só, com lembretes e modo foco." />`,
  `<meta name="theme-color" content="#4F46E5" />`,
  `<meta name="mobile-web-app-capable" content="yes" />`,
  `<meta name="apple-mobile-web-app-capable" content="yes" />`,
  `<meta name="apple-mobile-web-app-title" content="Foca" />`,
  `<meta name="apple-mobile-web-app-status-bar-style" content="default" />`,
  `<link rel="apple-touch-icon" href="${base}/apple-touch-icon.png" />`,
  `<link rel="manifest" href="${base}/manifest.webmanifest" />`,
].join('\n    ');

if (!html.includes('rel="manifest"')) html = html.replace('</head>', `    ${tags}\n  </head>`);
html = html.replace('<html lang="en">', '<html lang="pt-BR">');
writeFileSync(file, html);
// Fallback de SPA no GitHub Pages: rotas abertas diretamente (ou recarregadas) carregam o app.
copyFileSync(file, join(dir, '404.html'));
console.log('index.html ajustado para PWA');
