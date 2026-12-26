const DESTINATIONS = new Set([
  '/',
  '/wallet',
  '/wallet?tab=crypto',
  '/wallet?tab=crypto&section=transactions',
  '/wallet?tab=crypto&section=distribution',
  '/wallet?tab=money',
  '/analysis',
  '/account',
]);

// A aba Dinheiro guarda o mês aberto na URL; o retorno precisa preservá-lo.
const MONEY_IN_MONTH = /^\/wallet\?tab=money&month=\d{4}-\d{2}$/;

/** Destino de volta validado; valor ausente ou fora da allowlist usa `padrao`. */
export function returnDestination(raw: string | null, fallback = '/'): string {
  return raw && (DESTINATIONS.has(raw) || MONEY_IN_MONTH.test(raw)) ? raw : fallback;
}

/** Acrescenta `de` ao href preservando a query existente. */
export function withReturn(href: string, de: string): string {
  const [path, search = ''] = href.split('?');
  const params = new URLSearchParams(search);
  params.set('from', de);
  return `${path}?${params.toString()}`;
}

/** Cadastro no mesmo assunto da tela atual: Cripto abre cripto, o resto dinheiro. */
export function newEntryHref(de: string): string {
  return withReturn(de.startsWith('/wallet?tab=crypto') ? '/new?tab=crypto' : '/new', de);
}

/** Rota atual como destino de retorno (com a aba da Carteira). */
export function currentReturn(pathname: string, tab?: string | null, de?: string | null): string {
  if (pathname.startsWith('/wallet')) {
    // `posicoes`/`lancamentos` seguem aceitos: as duas seções vivem em Cripto.
    return tab === 'crypto'
      ? '/wallet?tab=crypto'
      : '/wallet';
  }
  if (pathname.startsWith('/details')) return returnDestination(de ?? null, '/wallet?tab=crypto');
  if (pathname.startsWith('/finance')) return '/wallet?tab=money';
  if (pathname.startsWith('/analysis')) return '/analysis';
  if (pathname.startsWith('/account')) return '/account';
  return '/';
}
