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
  destaques?: DestaqueCripto[];
  /** Ausente quando o usuário ainda não registrou dinheiro. */
  dinheiro?: DinheiroAnalise;
  aviso: string;
};
