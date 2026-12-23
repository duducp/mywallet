import { NextResponse } from 'next/server';

// A versão entra no corpo do worker a cada build. Como o conteúdo muda,
// o navegador detecta a atualização e o cliente pode avisar o usuário.
const VERSION =
  process.env.NEXT_PUBLIC_COMMIT ||
  process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ||
  'dev';

const BODY = `
const VERSION = ${JSON.stringify(VERSION)};

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    await self.clients.claim();
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) {
      client.postMessage({ tipo: 'versao-ativa', versao: VERSION });
    }
  })());
});

self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.tipo === 'ativar') self.skipWaiting();
  if (data.tipo === 'versao') {
    event.source?.postMessage({ tipo: 'versao', versao: VERSION });
  }
});

self.addEventListener('fetch', () => {
  // Sem respondWith: o app continua sempre buscando a versão atual na rede.
});
`;

export function GET() {
  return new NextResponse(BODY, {
    headers: {
      'content-type': 'application/javascript; charset=utf-8',
      'cache-control': 'no-cache, no-store, must-revalidate',
    },
  });
}
