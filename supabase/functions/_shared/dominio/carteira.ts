// Módulo puro compartilhado entre o app (Next) e as Edge Functions (Deno).
// Não importe nada aqui: o Deno exige extensão .ts e o Next usa o alias @/.

// Compras e vendas na mesma tabela. A venda não aponta para uma compra:
// vale pelo ativo + plataforma, e o saldo nunca pode ficar negativo.
export type Lancamento = {
  id: string;
  numero?: number;
  tipo: 'compra' | 'venda' | 'ganho';
  simbolo: string;
  nome: string;
  coingecko_id: string | null;
  plataforma: string;
  data: string;
  quantidade: number;
  valor: number;
  taxa: number;
  cotacao: number;
  created_at: string;
};

export type Cotacao = {
  simbolo: string;
  cotacao: number;
  data_cotacao: string;
  coingecko_id: string | null;
};

/** Converte a linha crua do banco (numeric vem como string) em Lancamento. */
export function normalizarLancamento(l: Record<string, unknown>): Lancamento {
  return {
    ...(l as unknown as Lancamento),
    numero: Number(l.numero),
    quantidade: Number(l.quantidade),
    valor: Number(l.valor),
    taxa: Number(l.taxa ?? 0),
    cotacao: Number(l.cotacao),
  };
}

export const EPS = 1e-9;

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

/** Resumo do patrimônio para o card e para o impacto dos alertas. */
export function resumoCarteira(posicoes: Posicao[]) {
  const comCotacao = posicoes.filter((p) => p.valorAtual != null);
  const atual = comCotacao.reduce((s, p) => s + (p.valorAtual ?? 0), 0);
  const investido = comCotacao.reduce((s, p) => s + p.custo, 0);
  const naoReal = atual - investido;
  return { atual, investido, naoReal, pct: investido ? (naoReal / investido) * 100 : 0 };
}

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

// Valor total do lançamento: compra paga a taxa, venda recebe o líquido.
export const totalLancamento = (l: Pick<Lancamento, 'tipo' | 'valor' | 'taxa'>) =>
  l.tipo === 'compra' ? l.valor + l.taxa : l.tipo === 'venda' ? l.valor - l.taxa : l.valor;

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
      p.custo += totalLancamento(l);
    } else {
      const medio = p.saldo > EPS ? p.custo / p.saldo : 0;
      const qtdCoberta = Math.min(l.quantidade, Math.max(p.saldo, 0));
      const custoVendido = qtdCoberta * medio;
      const lucro = totalLancamento(l) - custoVendido;
      p.realizado += lucro;
      resultado.set(l.id, lucro);
      p.saldo -= l.quantidade;
      p.custo -= custoVendido;
    }
  }

  const posicoes: Posicao[] = [...mapa.values()].map((p) => {
    const aberto = p.saldo > EPS;
    const negativo = p.saldo < -EPS;
    const c = cot.get(p.simbolo.toUpperCase()) ?? null;
    const valorAtual = (aberto || negativo) && c != null ? p.saldo * c : null;
    const lucro = valorAtual != null ? valorAtual - p.custo : null;
    const pct = lucro != null && p.custo > 0 ? (lucro / p.custo) * 100 : null;
    return {
      simbolo: p.simbolo, nome: p.nome, plataforma: p.plataforma,
      saldo: aberto || negativo ? p.saldo : 0, custo: aberto ? p.custo : 0, medio: aberto ? p.custo / p.saldo : 0,
      cotacao: c, valorAtual, lucro, pct, realizado: p.realizado,
    };
  });

  return { posicoes, resultado };
}

/** Completa valor, quantidade e cotação a partir de dois dos três. */
export function completarCompra(valor: number | null, qtd: number | null, cot: number | null) {
  const faltando = [valor, qtd, cot].filter((x) => x == null).length;
  if (faltando > 1) return null;
  if (valor == null) valor = qtd! * cot!;
  else if (qtd == null) qtd = valor / cot!;
  else if (cot == null) cot = valor / qtd;
  return { valor: valor!, qtd: qtd!, cot: cot! };
}

/** Como completarCompra, mas só devolve trio finito e positivo. */
export function compraCompleta(valor: number | null, qtd: number | null, cot: number | null) {
  const c = completarCompra(valor, qtd, cot);
  const ok = (n: number) => Number.isFinite(n) && n > 0;
  return c && ok(c.valor) && ok(c.qtd) && ok(c.cot) ? c : null;
}
