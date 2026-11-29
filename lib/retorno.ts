const DESTINOS = new Set([
  '/',
  '/carteira',
  '/carteira?aba=cripto',
  '/carteira?aba=lancamentos',
  '/carteira?aba=dinheiro',
  '/analise',
  '/conta',
]);

// A aba Dinheiro guarda o mês aberto na URL; o retorno precisa preservá-lo.
const DINHEIRO_NO_MES = /^\/carteira\?aba=dinheiro&month=\d{4}-\d{2}$/;

/** Destino de volta validado; valor ausente ou fora da allowlist usa `padrao`. */
export function destinoRetorno(bruto: string | null, padrao = '/'): string {
  return bruto && (DESTINOS.has(bruto) || DINHEIRO_NO_MES.test(bruto)) ? bruto : padrao;
}

/** Acrescenta `de` ao href preservando a query existente. */
export function comRetorno(href: string, de: string): string {
  const [caminho, busca = ''] = href.split('?');
  const params = new URLSearchParams(busca);
  params.set('de', de);
  return `${caminho}?${params.toString()}`;
}

/** Rota atual como destino de retorno (com a aba da Carteira). */
export function retornoAtual(pathname: string, aba?: string | null, de?: string | null): string {
  if (pathname.startsWith('/carteira')) {
    // `posicoes`/`lancamentos` seguem aceitos: as duas seções vivem em Cripto.
    return aba === 'cripto' || aba === 'lancamentos' || aba === 'posicoes'
      ? '/carteira?aba=cripto'
      : '/carteira';
  }
  if (pathname.startsWith('/detalhes')) return destinoRetorno(de ?? null, '/carteira?aba=cripto');
  if (pathname.startsWith('/finance')) return '/carteira?aba=dinheiro';
  if (pathname.startsWith('/analise')) return '/analise';
  if (pathname.startsWith('/conta')) return '/conta';
  return '/';
}
