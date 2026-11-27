export type Tendencia = 'alta' | 'baixa' | 'lateral';
export type Sugestao = 'manter' | 'comprar_aos_poucos' | 'vender_parcial' | 'aguardar';
export type Risco = 'baixo' | 'medio' | 'alto';

export type AtivoAnalise = {
  simbolo: string;
  nome: string;
  plataforma: string;
  tendencia: Tendencia;
  sugestao: Sugestao;
  confianca: number;
  suporte: number | null;
  resistencia: number | null;
  cenario_positivo: string;
  cenario_negativo: string;
  motivo: string;
  // métricas calculadas no servidor
  saldo: number;
  precoMedio: number;
  precoAtual: number | null;
  valorAtual: number | null;
  lucro: number | null;
  lucroPct: number | null;
  peso: number;
  variacao7d: number | null;
  variacao30d: number | null;
  rsi14: number | null;
  minimo30: number | null;
  maximo30: number | null;
};

export type AnaliseMercado = {
  geradoEm: string;
  resumo: string;
  risco: Risco;
  diversificacao: string;
  alertas: string[];
  ativos: AtivoAnalise[];
  aviso: string;
};

// Última análise salva do usuário (RLS filtra por user_id). Usada pelas telas
// que só querem exibir a dica já gerada, sem disparar uma nova análise.
export async function buscarAnaliseSalva(): Promise<AnaliseMercado | null> {
  const { supabase } = await import('@/lib/supabase');
  const { data, error } = await supabase
    .from('analises_mercado')
    .select('analise')
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data?.analise as AnaliseMercado | undefined) ?? null;
}
