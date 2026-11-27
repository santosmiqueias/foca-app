// Ajusta o index.html exportado para o site funcionar como "app" na tela de início do iPhone/Android.
// Uso: node scripts/web-pwa.mjs dist
import { createHash } from 'node:crypto';
import { copyFileSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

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

// Service worker: a versão web abre sem internet depois da primeira visita (não roda dentro da moldura).
// Lista de arquivos para o service worker guardar (todo o JS/CSS e as fontes), e uma versão do build.
function walk(dirPath) {
  return readdirSync(dirPath).flatMap((name) => {
    const full = join(dirPath, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}
const precache = walk(dir)
  .map((file) => relative(dir, file).split('\\').join('/'))
  .filter((path) => /\.(js|css|ttf|woff2?|png|ico)$/.test(path) && !path.endsWith('sw.js') && !path.endsWith('.ttf.png'));
writeFileSync(join(dir, 'precache.json'), JSON.stringify(precache));
const version = createHash('sha1').update(precache.join('|')).digest('hex').slice(0, 10);

const swRegister = `<script>
      if ('serviceWorker' in navigator && window.top === window.self) {
        window.addEventListener('load', function () { navigator.serviceWorker.register('${base}/sw.js?v=${version}', { scope: '${base}/' }).catch(function () {}); });
      }
    </script>`;
if (!html.includes('serviceWorker')) html = html.replace('</body>', `  ${swRegister}\n</body>`);

if (!html.includes('rel="manifest"')) html = html.replace('<meta charset="utf-8" />', `<meta charset="utf-8" />\n    ${frameRedirect}`).replace('</head>', `    ${tags}\n  </head>`);
html = html.replace('<html lang="en">', '<html lang="pt-BR">');
writeFileSync(file, html);
// Fallback de SPA no GitHub Pages: rotas abertas diretamente (ou recarregadas) carregam o app.
copyFileSync(file, join(dir, '404.html'));
console.log('index.html ajustado para PWA');
