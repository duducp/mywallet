// Service worker mínimo para tornar o app instalável.
// Não intercepta respostas: o app continua sempre buscando a versão atual na rede.
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', () => {
  // Sem respondWith: o navegador segue o fluxo normal de rede.
});
