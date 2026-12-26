export type BrandContext = 'account' | 'platform';

export type Brand = {
  name: string;
  /** Arquivo em `public/brands/<slug>.png`. */
  slug: string;
  contexts: BrandContext[];
  aliases?: string[];
};

/**
 * Bancos, fintechs e plataformas de cripto oferecidos como sugestão nos campos
 * Conta e Plataforma. Os ícones são locais (`public/brands`), com fallback de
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
export const brandKey = (value: string) => value
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/[^a-z0-9]/g, '');

export function brandsFor(context: BrandContext): Brand[] {
  return BRANDS.filter((brand) => brand.contexts.includes(context));
}

export function brandByName(name: string): Brand | undefined {
  const target = brandKey(name);
  if (!target) return undefined;
  return BRANDS.find((brand) =>
    [brand.name, ...(brand.aliases ?? [])].some((variation) => brandKey(variation) === target),
  );
}

/**
 * Grafia única de uma conta: a que a pessoa já usa, senão a do catálogo.
 * Assim “nubank”, “Nubank” e “Nu” não viram três contas.
 */
export function canonicalAccount(name: string, used: string[]): string {
  const clean = name.trim().split(/\s+/).join(' ');
  if (used.includes(clean)) return clean;
  const key = brandKey(clean);
  if (!key) return clean;
  const catalogName = brandByName(clean)?.name;
  return used.find((account) => brandKey(account) === key)
    ?? used.find((account) => catalogName && brandByName(account)?.name === catalogName)
    ?? catalogName
    ?? clean;
}

/**
 * Opções de um campo de marca (conta ou plataforma): o que a pessoa já usou
 * primeiro, depois o catálogo, sem repetir a mesma marca com grafias
 * diferentes (a chave é `brandKey`).
 */
export function brandOptions(used: string[], catalog: Brand[]): { value: string; label: string; brand: string }[] {
  const byName = new Map<string, { value: string; label: string; brand: string }>();
  for (const name of used) byName.set(brandKey(name), { value: name, label: name, brand: name });
  for (const brand of catalog) byName.set(brandKey(brand.name), { value: brand.name, label: brand.name, brand: brand.name });
  return [...byName.values()];
}
