export type BrandContext = 'account' | 'platform';

export type Brand = {
  name: string;
  /** Arquivo em `public/marcas/<slug>.png`. */
  slug: string;
  contexts: BrandContext[];
  aliases?: string[];
};

/**
 * Bancos, fintechs e plataformas de cripto oferecidos como sugestão nos campos
 * Conta e Plataforma. Os ícones são locais (`public/marcas`), com fallback de
 * iniciais quando o nome é livre.
 */
export const BRANDS: Brand[] = [
  // Bancos digitais e fintechs
  { name: 'Nubank', slug: 'nubank', contexts: ['account', 'platform'], aliases: ['Nu'] },
  { name: 'Itaú', slug: 'itau', contexts: ['account'], aliases: ['Itau'] },
  { name: 'Bradesco', slug: 'bradesco', contexts: ['account'] },
  { name: 'Banco do Brasil', slug: 'banco-do-brasil', contexts: ['account'], aliases: ['BB'] },
  { name: 'Caixa', slug: 'caixa', contexts: ['account'], aliases: ['Caixa Econômica'] },
  { name: 'Santander', slug: 'santander', contexts: ['account'] },
  { name: 'Inter', slug: 'inter', contexts: ['account', 'platform'], aliases: ['Banco Inter'] },
  { name: 'C6 Bank', slug: 'c6-bank', contexts: ['account'], aliases: ['C6'] },
  { name: 'BTG Pactual', slug: 'btg-pactual', contexts: ['account'], aliases: ['BTG'] },
  { name: 'Sicredi', slug: 'sicredi', contexts: ['account'] },
  { name: 'Sicoob', slug: 'sicoob', contexts: ['account'] },
  { name: 'XP', slug: 'xp', contexts: ['account'], aliases: ['XP Investimentos'] },
  { name: 'PicPay', slug: 'picpay', contexts: ['account', 'platform'] },
  { name: 'Mercado Pago', slug: 'mercado-pago', contexts: ['account', 'platform'], aliases: ['MercadoPago'] },
  { name: 'PagBank', slug: 'pagbank', contexts: ['account'], aliases: ['PagSeguro'] },
  { name: 'Stone', slug: 'stone', contexts: ['account'] },
  { name: 'Wise', slug: 'wise', contexts: ['account'] },
  { name: 'Revolut', slug: 'revolut', contexts: ['account'] },
  { name: 'Neon', slug: 'neon', contexts: ['account'] },
  { name: 'Next', slug: 'next', contexts: ['account'] },

  // Exchanges, corretoras e carteiras
  { name: 'Binance', slug: 'binance', contexts: ['platform'] },
  { name: 'Coinbase', slug: 'coinbase', contexts: ['platform'] },
  { name: 'Kraken', slug: 'kraken', contexts: ['platform'] },
  { name: 'OKX', slug: 'okx', contexts: ['platform'] },
  { name: 'KuCoin', slug: 'kucoin', contexts: ['platform'] },
  { name: 'Bybit', slug: 'bybit', contexts: ['platform'] },
  { name: 'Bitget', slug: 'bitget', contexts: ['platform'] },
  { name: 'Mercado Bitcoin', slug: 'mercado-bitcoin', contexts: ['platform'], aliases: ['MercadoBTC', 'MB'] },
  { name: 'Foxbit', slug: 'foxbit', contexts: ['platform'] },
  { name: 'NovaDAX', slug: 'novadax', contexts: ['platform'] },
  { name: 'Ripio', slug: 'ripio', contexts: ['platform'] },
  { name: 'Bitso', slug: 'bitso', contexts: ['platform'] },
  { name: 'MetaMask', slug: 'metamask', contexts: ['platform'] },
  { name: 'Trust Wallet', slug: 'trust-wallet', contexts: ['platform'], aliases: ['TrustWallet'] },
  { name: 'Ledger', slug: 'ledger', contexts: ['platform'] },
  { name: 'Exodus', slug: 'exodus', contexts: ['platform'] },
];

/** Chave de comparação: sem acento, caixa baixa e só letras/números. */
export const brandKey = (valor: string) => valor
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/[^a-z0-9]/g, '');

export function brandsFor(context: BrandContext): Brand[] {
  return BRANDS.filter((brand) => brand.contexts.includes(context));
}

export function brandByName(nome: string): Brand | undefined {
  const alvo = brandKey(nome);
  if (!alvo) return undefined;
  return BRANDS.find((brand) =>
    [brand.name, ...(brand.aliases ?? [])].some((variacao) => brandKey(variacao) === alvo),
  );
}

/**
 * Opções de um campo de marca (conta ou plataforma): o que a pessoa já usou
 * primeiro, depois o catálogo, sem repetir a mesma marca com grafias
 * diferentes (a chave é `brandKey`).
 */
export function opcoesDeMarca(usadas: string[], catalogo: Brand[]): { value: string; label: string; brand: string }[] {
  const porNome = new Map<string, { value: string; label: string; brand: string }>();
  for (const nome of usadas) porNome.set(brandKey(nome), { value: nome, label: nome, brand: nome });
  for (const brand of catalogo) porNome.set(brandKey(brand.name), { value: brand.name, label: brand.name, brand: brand.name });
  return [...porNome.values()];
}
