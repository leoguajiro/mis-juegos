/* Neon Highway — service worker (modo sin conexión).
   Guarda el juego en caché la primera vez que se abre. La página
   (HTML) se pide primero a la red para recibir siempre la última
   versión; el resto (motor, modelos, fuentes) sale de la caché.
   Cambia CACHE al publicar una versión nueva. */
var CACHE = 'neon-highway-v3-2026-12-16a';
var CORE = [
  './',
  'index.html',
  'css/style.css',
  'js/game.js',
  'js/traffic-models-data.js',
  'manifest.webmanifest',
  'assets/vendor/babylon.custom.min.js',
  'assets/vendor/meshopt_decoder.js',
  'assets/models/superdeportivo.glb',
  'assets/models/sedan.glb',
  'assets/fonts/orbitron-latin-600-normal.woff2',
  'assets/fonts/orbitron-latin-800-normal.woff2',
  'assets/fonts/rajdhani-latin-500-normal.woff2',
  'assets/fonts/rajdhani-latin-600-normal.woff2',
  'assets/fonts/rajdhani-latin-700-normal.woff2',
  'assets/icons/icon-192.png',
  'assets/icons/icon-512.png',
  'assets/icons/apple-touch-icon.png'
];
self.addEventListener('install', function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){ return c.addAll(CORE); }).then(function(){ return self.skipWaiting(); }));
});
self.addEventListener('activate', function(e){
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.filter(function(k){ return k.indexOf('neon-highway-') === 0 && k !== CACHE; }).map(function(k){ return caches.delete(k); }));
  }).then(function(){ return self.clients.claim(); }));
});
self.addEventListener('fetch', function(e){
  var req = e.request;
  if(req.method !== 'GET') return;
  var url = new URL(req.url);
  if(url.origin !== location.origin) return;
  var isPage = req.mode === 'navigate' || /\.html$|\/$/.test(url.pathname);
  if(isPage || /\.(js|css|webmanifest)$/.test(url.pathname)){
    // Network first: always the newest code when online
    e.respondWith(fetch(req).then(function(res){
      var copy = res.clone(); caches.open(CACHE).then(function(c){ c.put(req, copy); });
      return res;
    }).catch(function(){ return caches.match(req).then(function(r){ return r || caches.match('index.html'); }); }));
    return;
  }
  // Heavy, versioned assets: cache first
  e.respondWith(caches.match(req).then(function(r){
    return r || fetch(req).then(function(res){
      if(res.ok){ var copy = res.clone(); caches.open(CACHE).then(function(c){ c.put(req, copy); }); }
      return res;
    });
  }));
});
