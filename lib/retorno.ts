const DESTINOS = new Set([
  '/',
  '/carteira',
  '/carteira?aba=lancamentos',
  '/analise',
  '/conta',
  '/finance',
]);

/** Destino de volta validado; valor ausente ou fora da allowlist usa `padrao`. */
export function destinoRetorno(bruto: string | null, padrao = '/'): string {
  return bruto && DESTINOS.has(bruto) ? bruto : padrao;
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
    return aba === 'lancamentos' ? '/carteira?aba=lancamentos' : '/carteira';
  }
  if (pathname.startsWith('/detalhes')) return destinoRetorno(de ?? null, '/carteira');
  if (pathname.startsWith('/finance')) return '/finance';
  if (pathname.startsWith('/analise')) return '/analise';
  if (pathname.startsWith('/conta')) return '/conta';
  return '/';
}
