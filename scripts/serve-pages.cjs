// Servidor estático que imita o GitHub Pages (site em /foca-app/ e 404.html como fallback). Uso: node scripts/serve-pages.cjs dist [porta]
const http = require('http'), fs = require('fs'), path = require('path');
const root = process.argv[2], prefix = '/foca-app';
const types = { '.html':'text/html', '.js':'application/javascript', '.css':'text/css', '.png':'image/png', '.ico':'image/x-icon', '.json':'application/json', '.ttf':'font/ttf' };
http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  if (!url.startsWith(prefix)) { res.writeHead(404); return res.end('fora do site'); }
  let file = path.join(root, url.slice(prefix.length));
  let status = 200;
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    const idx = path.join(file, 'index.html');
    if (fs.existsSync(idx)) file = idx; else { file = path.join(root, '404.html'); status = 404; } // como o GitHub Pages
  }
  res.writeHead(status, { 'content-type': types[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}).listen(Number(process.argv[3] || 4320));
