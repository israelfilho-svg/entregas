// =============================================
// sw.js — Service worker
// Arquivos do app: tenta a rede primeiro (sempre a versão mais nova)
// e cai no cache quando estiver sem internet.
// Chamadas ao backend (outro domínio) passam direto, sem cache.
// Ao mudar a lista de arquivos, aumente VERSAO.
// =============================================
var VERSAO = 'entregas-v2';
var ARQUIVOS = [
  './', 'index.html', 'vendedor.html', 'motoboy.html', 'gerencial.html',
  'manifest.webmanifest', 'css/app.css',
  'js/config.js', 'js/core/api.js', 'js/core/ui.js', 'js/core/pwa.js', 'js/core/modulo.js',
  'js/gerencial/usuarios.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSAO).then(function (c) { return c.addAll(ARQUIVOS); }));
  self.skipWaiting();
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (nomes) {
      return Promise.all(nomes.filter(function (n) { return n !== VERSAO; })
        .map(function (n) { return caches.delete(n); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;

  e.respondWith(
    fetch(req).then(function (resp) {
      if (resp.ok) {
        var copia = resp.clone();
        caches.open(VERSAO).then(function (c) { c.put(req, copia); });
      }
      return resp;
    }).catch(function () {
      return caches.match(req, { ignoreSearch: true }).then(function (r) {
        return r || caches.match('index.html');
      });
    })
  );
});
