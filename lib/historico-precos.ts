export type MudancaPreco = {
  simbolo: string;
  nome: string;
  anterior: number;
  novo: number;
  variacao: number;
  saldo: number;
  impacto: number;
};

export type ResumoPrecos = {
  mudancas: MudancaPreco[];
  antes: { atual: number; naoReal: number; pct: number };
  depois: { atual: number; naoReal: number; pct: number };
  quando: number;
};

export const LIMITE_HISTORICO_PRECOS = 10;

const CHAVE = 'mywallet:historico-precos';

function ehNumero(valor: unknown): valor is number {
  return typeof valor === 'number' && Number.isFinite(valor);
}

function ehResumo(valor: unknown): valor is ResumoPrecos {
  if (!valor || typeof valor !== 'object') return false;
  const r = valor as Partial<ResumoPrecos>;
  if (!ehNumero(r.quando) || !Array.isArray(r.mudancas)) return false;
  if (!r.antes || !r.depois) return false;
  if (!ehNumero(r.antes.atual) || !ehNumero(r.antes.naoReal) || !ehNumero(r.antes.pct)) return false;
  if (!ehNumero(r.depois.atual) || !ehNumero(r.depois.naoReal) || !ehNumero(r.depois.pct)) return false;
  return r.mudancas.every((m) => !!m
    && typeof m.simbolo === 'string'
    && typeof m.nome === 'string'
    && ehNumero(m.anterior)
    && ehNumero(m.novo)
    && ehNumero(m.variacao)
    && ehNumero(m.saldo)
    && ehNumero(m.impacto));
}

/** Histórico da sessão; devolve [] se o armazenamento estiver ausente ou inválido. */
export function lerHistoricoPrecos(): ResumoPrecos[] {
  if (typeof window === 'undefined') return [];
  try {
    const bruto = sessionStorage.getItem(CHAVE);
    if (!bruto) return [];
    const lista: unknown = JSON.parse(bruto);
    if (!Array.isArray(lista)) return [];
    return lista.filter(ehResumo).slice(-LIMITE_HISTORICO_PRECOS);
  } catch {
    return [];
  }
}

export function guardarHistoricoPrecos(lista: ResumoPrecos[]) {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(CHAVE, JSON.stringify(lista.slice(-LIMITE_HISTORICO_PRECOS)));
  } catch {
    // Armazenamento cheio ou indisponível: o histórico fica só em memória.
  }
}

export function limparHistoricoPrecos() {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.removeItem(CHAVE);
  } catch {
    // Sem o que limpar/indisponível.
  }
}
