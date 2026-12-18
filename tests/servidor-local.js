// Servidor de desenvolvimento: serve o app e responde a API com o backend
// rodando sobre uma planilha simulada em memória (nada vai para o Google).
// Rodar: node tests/servidor-local.js [porta]
// Na saída aparecem os usuários de teste e as senhas.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { criarAmbiente } = require('./ambiente');

const PORTA = Number(process.argv[2]) || 8080;
const RAIZ = path.join(__dirname, '..');
const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.png': 'image/png',
  '.webmanifest': 'application/manifest+json', '.json': 'application/json'
};

const amb = criarAmbiente();
amb.ctx.instalar();
amb.ctx.criarUsuariosDeTeste();
console.log(amb.logs.filter(l => /SUP|VEN|MOT|GER/.test(l)).join('\n'));

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/api' && req.method === 'POST') {
    let corpo = '';
    req.on('data', c => (corpo += c));
    req.on('end', () => {
      const r = amb.ctx.doPost({ postData: { contents: corpo } });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(r.texto);
    });
    return;
  }
  if (url.pathname === '/js/config.js') {
    res.writeHead(200, { 'Content-Type': TIPOS['.js'] });
    res.end("var API_URL = location.origin + '/api';");
    return;
  }
  const arq = path.join(RAIZ, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
  if (!arq.startsWith(RAIZ) || arq.includes(`${path.sep}legado${path.sep}`) || !fs.existsSync(arq) || fs.statSync(arq).isDirectory()) {
    res.writeHead(404); res.end('não encontrado'); return;
  }
  res.writeHead(200, { 'Content-Type': TIPOS[path.extname(arq)] || 'application/octet-stream' });
  fs.createReadStream(arq).pipe(res);
}).listen(PORTA, () => console.log(`\nApp em http://localhost:${PORTA}`));
