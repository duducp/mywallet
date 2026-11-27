import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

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
  cotacao: number;
  created_at: string;
};

export type Cotacao = {
  simbolo: string;
  cotacao: number;
  data_cotacao: string;
  coingecko_id: string | null;
};

function normalizar(l: any): Lancamento {
  return { ...l, numero: Number(l.numero), quantidade: Number(l.quantidade), valor: Number(l.valor), cotacao: Number(l.cotacao) };
}

// Busca TODOS os lançamentos (em páginas), porque o saldo depende do histórico inteiro.
export async function buscarLancamentos(cliente: SupabaseClient = supabase): Promise<Lancamento[]> {
  const todos: Lancamento[] = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await cliente
      .from('lancamentos').select('*')
      .order('created_at', { ascending: true }).order('id', { ascending: true })
      .range(de, de + 999);
    if (error) throw new Error(error.message);
    todos.push(...(data ?? []).map(normalizar));
    if (!data || data.length < 1000) break;
  }
  return todos;
}

export async function buscarCotacoes(cliente: SupabaseClient = supabase): Promise<Cotacao[]> {
  const [manual, global] = await Promise.all([
    cliente.from('cotacoes_atuais').select('simbolo, cotacao, data_cotacao, coingecko_id'),
    cliente.from('precos_mercado').select('simbolo, preco_brl, atualizado_em, coingecko_id'),
  ]);
  if (manual.error) throw new Error(manual.error.message);
  const mapa = new Map<string, Cotacao>();
  const diaGlobal = new Map<string, string>();
  if (!global.error) {
    for (const g of global.data ?? []) {
      const chave = g.simbolo.toUpperCase();
      const dia = String(g.atualizado_em ?? '').slice(0, 10);
      mapa.set(chave, {
        simbolo: g.simbolo,
        cotacao: Number(g.preco_brl),
        data_cotacao: dia,
        coingecko_id: g.coingecko_id,
      });
      if (dia) diaGlobal.set(chave, dia);
    }
  }
  for (const m of manual.data ?? []) {
    const chave = m.simbolo.toUpperCase();
    // A cotação manual só prevalece quando é do mesmo dia ou mais recente que
    // o preço global; caso contrário ela ficaria congelando o ativo para sempre.
    const diaManual = String(m.data_cotacao ?? '').slice(0, 10);
    const dia = diaGlobal.get(chave);
    if (dia && diaManual && diaManual < dia) continue;
    mapa.set(chave, {
      simbolo: m.simbolo,
      cotacao: Number(m.cotacao),
      data_cotacao: m.data_cotacao,
      coingecko_id: m.coingecko_id,
    });
  }
  return [...mapa.values()];
}

export function completarCompra(valor: number | null, qtd: number | null, cot: number | null) {
  const faltando = [valor, qtd, cot].filter((x) => x == null).length;
  if (faltando > 1) return null;
  if (valor == null) valor = qtd! * cot!;
  else if (qtd == null) qtd = valor / cot!;
  else if (cot == null) cot = valor / qtd;
  return { valor: valor!, qtd: qtd!, cot: cot! };
}

export const brl = (n: number | null) =>
  n == null || isNaN(n) ? '-' : n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
