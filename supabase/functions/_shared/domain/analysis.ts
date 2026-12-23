// Módulo puro compartilhado entre o app (Next) e as Edge Functions (Deno).
// Não importe nada aqui: o Deno exige extensão .ts e o Next usa o alias @/.

// Contrato do JSON salvo em analises_mercado.analise.
export type Trend = 'alta' | 'baixa' | 'lateral';
export type Suggestion = 'manter' | 'comprar_aos_poucos' | 'vender_parcial' | 'aguardar';
export type Risk = 'baixo' | 'medio' | 'alto';
export type MoneyHealth = 'boa' | 'atencao' | 'critica';

export type MoneyHighlight =
  | { tipo: 'maior_categoria'; rotulo: string; valor: number; pct: number }
  | { tipo: 'categoria_variacao'; rotulo: string; variacaoPct: number; mesAnterior: string }
  | { tipo: 'saidas'; variacaoPct: number | null; mesAnterior: string }
  | { tipo: 'entradas'; variacaoPct: number | null; mesAnterior: string }
  | { tipo: 'economia'; saldo: number; pct: number | null }
  | { tipo: 'media_diaria'; valor: number; dias: number }
  | { tipo: 'maior_saida'; descricao: string; valor: number; data: string }
  | { tipo: 'conta_negativa'; nome: string; valor: number };

export type CryptoHighlight =
  | { tipo: 'ativo_variacao'; simbolo: string; nome: string; variacaoPct: number; janela: '7d' | '30d'; positivo: boolean }
  | { tipo: 'maior_posicao'; simbolo: string; nome: string; pesoPct: number }
  | { tipo: 'resultado'; valor: number; pct: number | null }
  | { tipo: 'concentracao'; simbolo: string; pesoPct: number };

export type MoneyAnalysis = {
  resumo: string;
  saude: MoneyHealth;
  alertas: string[];
  sugestoes: string[];
  destaques: MoneyHighlight[];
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

export type AssetAnalysis = {
  simbolo: string;
  nome: string;
  plataforma: string;
  tendencia: Trend;
  sugestao: Suggestion;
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

export type MarketAnalysis = {
  geradoEm: string;
  resumo: string;
  risco: Risk;
  diversificacao: string;
  alertas: string[];
  ativos: AssetAnalysis[];
  /** Destaques calculados no servidor a partir das métricas dos ativos. */
  destaques?: CryptoHighlight[];
  /** Ausente quando o usuário ainda não registrou dinheiro. */
  dinheiro?: MoneyAnalysis;
  aviso: string;
};
