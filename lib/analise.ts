export type Tendencia = 'alta' | 'baixa' | 'lateral';
export type Sugestao = 'manter' | 'comprar_aos_poucos' | 'vender_parcial' | 'aguardar';
export type Risco = 'baixo' | 'medio' | 'alto';
export type SaudeDinheiro = 'boa' | 'atencao' | 'critica';

export type DestaqueDinheiro =
  | { tipo: 'maior_categoria'; rotulo: string; valor: number; pct: number }
  | { tipo: 'categoria_variacao'; rotulo: string; variacaoPct: number; mesAnterior: string }
  | { tipo: 'saidas'; variacaoPct: number | null; mesAnterior: string }
  | { tipo: 'entradas'; variacaoPct: number | null; mesAnterior: string }
  | { tipo: 'economia'; saldo: number; pct: number | null }
  | { tipo: 'media_diaria'; valor: number; dias: number }
  | { tipo: 'maior_saida'; descricao: string; valor: number; data: string }
  | { tipo: 'conta_negativa'; nome: string; valor: number };

export type DestaqueCripto =
  | { tipo: 'ativo_variacao'; simbolo: string; nome: string; variacaoPct: number; janela: '7d' | '30d'; positivo: boolean }
  | { tipo: 'maior_posicao'; simbolo: string; nome: string; pesoPct: number }
  | { tipo: 'resultado'; valor: number; pct: number | null }
  | { tipo: 'concentracao'; simbolo: string; pesoPct: number };

export type DinheiroAnalise = {
  resumo: string;
  saude: SaudeDinheiro;
  alertas: string[];
  sugestoes: string[];
  destaques: DestaqueDinheiro[];
  mes: {
    rotulo: string;
    entradas: number;
    saidas: number;
    saldo: number;
    economiaPct: number | null;
  };
  anterior: { rotulo: string; entradas: number; saidas: number; saldo: number } | null;
  categorias: { rotulo: string; valor: number; pct: number }[];
  contas: { nome: string; saldo: number }[];
};

export const ROTULO_SAUDE: Record<SaudeDinheiro, string> = {
  boa: 'Saudável',
  atencao: 'Atenção',
  critica: 'Crítica',
};

export const ESTILO_SAUDE: Record<SaudeDinheiro, string> = {
  boa: 'bg-state-success-base text-state-success-text',
  atencao: 'bg-state-warning-base text-state-warning-text',
  critica: 'bg-background-tertiary-error text-text-error-primary',
};

// Rótulos e estilos compartilhados pelas telas que mostram a análise.
export const ROTULO_SUGESTAO: Record<Sugestao, string> = {
  manter: 'Manter',
  comprar_aos_poucos: 'Comprar aos poucos',
  vender_parcial: 'Vender parcial',
  aguardar: 'Aguardar',
};

// Versão curta usada nas listas compactas da Home.
export const ROTULO_SUGESTAO_CURTO: Record<Sugestao, string> = {
  manter: 'Manter',
  comprar_aos_poucos: 'Comprar',
  vender_parcial: 'Vender',
  aguardar: 'Aguardar',
};

export const ESTILO_SUGESTAO: Record<Sugestao, string> = {
  manter: 'bg-background-tertiary-default text-text-secondary',
  comprar_aos_poucos: 'bg-state-success-base text-state-success-text',
  vender_parcial: 'bg-background-tertiary-error text-text-error-primary',
  aguardar: 'bg-state-warning-base text-state-warning-text',
};

export const ESTILO_TENDENCIA: Record<Tendencia, string> = {
  alta: 'text-state-success-text',
  baixa: 'text-text-error-primary',
  lateral: 'text-text-tertiary',
};

export const ESTILO_RISCO: Record<Risco, string> = {
  baixo: 'bg-state-success-base text-state-success-text',
  medio: 'bg-state-warning-base text-state-warning-text',
  alto: 'bg-background-tertiary-error text-text-error-primary',
};

export const TOM_RISCO: Record<Risco, string> = {
  baixo: 'text-state-success-text',
  medio: 'text-state-warning-text',
  alto: 'text-text-error-primary',
};

export const ROTULO_RISCO: Record<Risco, string> = {
  baixo: 'Risco baixo',
  medio: 'Risco médio',
  alto: 'Risco alto',
};

export function rotuloTendencia(t: Tendencia) {
  if (t === 'alta') return 'Tendência de alta';
  if (t === 'baixa') return 'Tendência de baixa';
  return 'Tendência lateral';
}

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
  /** Destaques calculados no servidor a partir das métricas dos ativos. */
  destaques?: DestaqueCripto[];
  /** Ausente quando o usuário ainda não registrou dinheiro. */
  dinheiro?: DinheiroAnalise;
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
