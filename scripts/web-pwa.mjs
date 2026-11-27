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
  `<meta name="theme-color" content="#F7F7F8" media="(prefers-color-scheme: light)" />`,
  `<meta name="theme-color" content="#0B0B0D" media="(prefers-color-scheme: dark)" />`,
  `<meta name="mobile-web-app-capable" content="yes" />`,
  `<meta name="apple-mobile-web-app-capable" content="yes" />`,
  `<meta name="apple-mobile-web-app-title" content="Foca" />`,
  `<meta name="apple-mobile-web-app-status-bar-style" content="default" />`,
  `<link rel="apple-touch-icon" href="${base}/apple-touch-icon.png" />`,
  `<link rel="manifest" href="${base}/manifest.webmanifest" />`,
].join('\n    ');

// No computador (tela larga), abre o app dentro da moldura de iPhone (celular.html).
// Não redireciona: no celular, dentro da própria moldura, no app instalado (standalone) ou com ?moldura=0.
const frameRedirect = `<script>
      (function () {
        try {
          var q = new URLSearchParams(location.search);
          var standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
          var desktop = window.matchMedia('(min-width: 820px) and (hover: hover) and (pointer: fine)').matches;
          if (window.top === window.self && desktop && !standalone && q.get('moldura') !== '0') {
            location.replace('${base}/celular.html?src=' + encodeURIComponent(location.pathname + location.search + location.hash));
          }
        } catch (e) {}
      })();
    </script>`;

if (!html.includes('rel="manifest"')) html = html.replace('<meta charset="utf-8" />', `<meta charset="utf-8" />\n    ${frameRedirect}`).replace('</head>', `    ${tags}\n  </head>`);
html = html.replace('<html lang="en">', '<html lang="pt-BR">');
writeFileSync(file, html);
// Fallback de SPA no GitHub Pages: rotas abertas diretamente (ou recarregadas) carregam o app.
copyFileSync(file, join(dir, '404.html'));
console.log('index.html ajustado para PWA');
