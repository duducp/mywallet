import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const URL_SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const CHAVE_SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(
  URL_SUPABASE,
  CHAVE_SUPABASE,
  // `passkey` já vem habilitado por padrão no SDK atual; a flag fica pela
  // compatibilidade com o piso ^2.116.0. `recoveryCodes` ainda é experimental.
  { auth: { experimental: { passkey: true, recoveryCodes: true } } }
);

// Cliente descartável para conferir a senha atual sem substituir a sessão
// principal (que pode estar em AAL2 por causa do segundo fator).
export function criarClienteVerificacao() {
  return createClient(URL_SUPABASE, CHAVE_SUPABASE, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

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

function normalizar(l: any): Lancamento {
  return { ...l, numero: Number(l.numero), quantidade: Number(l.quantidade), valor: Number(l.valor), taxa: Number(l.taxa ?? 0), cotacao: Number(l.cotacao) };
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
  const { data, error } = await cliente
    .from('precos_mercado')
    .select('simbolo, preco_brl, atualizado_em, coingecko_id');
  if (error) throw new Error(error.message);
  return (data ?? []).map((g) => ({
    simbolo: g.simbolo,
    cotacao: Number(g.preco_brl),
    data_cotacao: String(g.atualizado_em ?? '').slice(0, 10),
    coingecko_id: g.coingecko_id,
  }));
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
