export type PriceChange = {
  simbolo: string;
  nome: string;
  anterior: number;
  novo: number;
  variacao: number;
  saldo: number;
  impacto: number;
};

export type PriceSummary = {
  mudancas: PriceChange[];
  antes: { atual: number; naoReal: number; pct: number };
  depois: { atual: number; naoReal: number; pct: number };
  quando: number;
};

export const PRICE_HISTORY_LIMIT = 10;

const STORAGE_KEY = 'mywallet:historico-precos';

function isNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isSummary(value: unknown): value is PriceSummary {
  if (!value || typeof value !== 'object') return false;
  const r = value as Partial<PriceSummary>;
  if (!isNumber(r.quando) || !Array.isArray(r.mudancas)) return false;
  if (!r.antes || !r.depois) return false;
  if (!isNumber(r.antes.atual) || !isNumber(r.antes.naoReal) || !isNumber(r.antes.pct)) return false;
  if (!isNumber(r.depois.atual) || !isNumber(r.depois.naoReal) || !isNumber(r.depois.pct)) return false;
  return r.mudancas.every((m) => !!m
    && typeof m.simbolo === 'string'
    && typeof m.nome === 'string'
    && isNumber(m.anterior)
    && isNumber(m.novo)
    && isNumber(m.variacao)
    && isNumber(m.saldo)
    && isNumber(m.impacto));
}

/** Histórico da sessão; devolve [] se o armazenamento estiver ausente ou inválido. */
export function readPriceHistory(): PriceSummary[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const list: unknown = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    return list.filter(isSummary).slice(-PRICE_HISTORY_LIMIT);
  } catch {
    return [];
  }
}

export function savePriceHistory(list: PriceSummary[]) {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(-PRICE_HISTORY_LIMIT)));
  } catch {
    // Armazenamento cheio ou indisponível: o histórico fica só em memória.
  }
}

export function clearPriceHistory() {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Sem o que limpar/indisponível.
  }
}
