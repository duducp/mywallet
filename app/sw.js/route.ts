import { NextResponse } from 'next/server';

// A versão entra no corpo do worker a cada build. Como o conteúdo muda,
// o navegador detecta a atualização e o cliente pode avisar o usuário.
const VERSAO =
  process.env.NEXT_PUBLIC_COMMIT ||
  process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ||
  'dev';

const CORPO = `
const VERSAO = ${JSON.stringify(VERSAO)};

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    await self.clients.claim();
    const clientes = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const cliente of clientes) {
      cliente.postMessage({ tipo: 'versao-ativa', versao: VERSAO });
    }
  })());
});

self.addEventListener('message', (event) => {
  const dados = event.data || {};
  if (dados.tipo === 'ativar') self.skipWaiting();
  if (dados.tipo === 'versao') {
    event.source?.postMessage({ tipo: 'versao', versao: VERSAO });
  }
});

self.addEventListener('fetch', () => {
  // Sem respondWith: o app continua sempre buscando a versão atual na rede.
});
`;

export function GET() {
  return new NextResponse(CORPO, {
    headers: {
      'content-type': 'application/javascript; charset=utf-8',
      'cache-control': 'no-cache, no-store, must-revalidate',
    },
  });
}
