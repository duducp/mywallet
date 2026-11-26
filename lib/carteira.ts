import type { Cotacao, Lancamento } from '@/lib/supabase';

export const EPS = 1e-9;
const TOL = 5e-9;

export type Posicao = {
  simbolo: string;
  nome: string;
  plataforma: string;
  saldo: number;
  custo: number;
  medio: number;
  cotacao: number | null;
  valorAtual: number | null;
  lucro: number | null;
  pct: number | null;
  realizado: number;
};

const fmtData = (d: string) => d.split('-').reverse().join('/');

// Ordem cronológica: data, compras antes de vendas no mesmo dia, depois ordem de criação.
// É a mesma ordem usada pela trava de saldo no banco.
export function ordenar(ls: Lancamento[]): Lancamento[] {
  return [...ls].sort((a, b) => {
    if (a.data !== b.data) return a.data < b.data ? -1 : 1;
    if (a.tipo !== b.tipo) return (a.tipo === 'venda' ? 1 : 0) - (b.tipo === 'venda' ? 1 : 0);
    if (a.created_at !== b.created_at) return a.created_at < b.created_at ? -1 : 1;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}

// Posições por ativo + plataforma, com preço médio. Cada venda consome o saldo ao preço médio da hora.
export function calcularCarteira(ls: Lancamento[], cotacoes: Cotacao[]) {
  const cot = new Map(cotacoes.map((c) => [c.simbolo.toUpperCase(), c.cotacao] as [string, number]));
  const mapa = new Map<string, { simbolo: string; nome: string; plataforma: string; saldo: number; custo: number; realizado: number }>();
  const resultado = new Map<string, number>();

  for (const l of ordenar(ls)) {
    const k = JSON.stringify([l.simbolo, l.plataforma]);
    let p = mapa.get(k);
    if (!p) {
      p = { simbolo: l.simbolo, nome: l.nome, plataforma: l.plataforma, saldo: 0, custo: 0, realizado: 0 };
      mapa.set(k, p);
    }
    p.nome = l.nome;
    if (l.tipo !== 'venda') {
      p.saldo += l.quantidade;
      if (l.tipo === 'compra') p.custo += l.valor;
    } else {
      const medio = p.saldo > EPS ? p.custo / p.saldo : 0;
      const qtdCoberta = Math.min(l.quantidade, Math.max(p.saldo, 0));
      const custoVendido = qtdCoberta * medio;
      const lucro = l.valor - custoVendido;
      p.realizado += lucro;
      resultado.set(l.id, lucro);
      p.saldo -= l.quantidade;
      p.custo -= custoVendido;
      if (p.saldo < EPS) { p.saldo = 0; p.custo = 0; }
    }
  }

  const posicoes: Posicao[] = [...mapa.values()].map((p) => {
    const aberto = p.saldo > EPS;
    const c = cot.get(p.simbolo.toUpperCase()) ?? null;
    const valorAtual = aberto && c != null ? p.saldo * c : null;
    const lucro = valorAtual != null ? valorAtual - p.custo : null;
    const pct = lucro != null && p.custo > 0 ? (lucro / p.custo) * 100 : null;
    return {
      simbolo: p.simbolo, nome: p.nome, plataforma: p.plataforma,
      saldo: aberto ? p.saldo : 0, custo: aberto ? p.custo : 0, medio: aberto ? p.custo / p.saldo : 0,
      cotacao: c, valorAtual, lucro, pct, realizado: p.realizado,
    };
  });

  return { posicoes, resultado };
}

// Primeiro dia em que o saldo de um ativo numa plataforma fica negativo (ou null).
function primeiroSaldoNegativo(ls: Lancamento[], simbolo: string, plataforma: string): string | null {
  let saldo = 0;
  for (const l of ordenar(ls.filter((x) => x.simbolo === simbolo && x.plataforma === plataforma))) {
    saldo += l.tipo === 'venda' ? -l.quantidade : l.quantidade;
    if (saldo < -TOL) return l.data;
  }
  return null;
}

// Simula uma mudança (novo/alterado e/ou removido) e diz se deixaria algum saldo negativo.
export function validarSaldo(ls: Lancamento[], mudanca: { novo?: Lancamento; removerId?: string }): string | null {
  const antigoId = mudanca.removerId ?? mudanca.novo?.id;
  const antigo = antigoId ? ls.find((l) => l.id === antigoId) : undefined;
  let lista = ls.filter((l) => l.id !== antigoId);
  if (mudanca.novo) lista = [...lista, mudanca.novo];

  const chaves = new Map<string, [string, string]>();
  const add = (s: string, p: string) => chaves.set(JSON.stringify([s, p]), [s, p]);
  if (antigo) add(antigo.simbolo, antigo.plataforma);
  if (mudanca.novo) add(mudanca.novo.simbolo, mudanca.novo.plataforma);

  for (const [s, p] of chaves.values()) {
    const dia = primeiroSaldoNegativo(lista, s, p);
    if (dia) return `Saldo insuficiente: isso deixaria o saldo de ${s} na ${p} negativo em ${fmtData(dia)}.`;
  }
  return null;
}
