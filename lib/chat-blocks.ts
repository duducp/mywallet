type PositionBlockItem = {
  simbolo: string;
  plataforma: string;
  saldo: number;
  valorAtual: number | null;
  lucro: number | null;
  lucroPct: number | null;
  precoMedio: number;
  cotacao: number | null;
};

export type ConfirmationBlock = {
  tipo: 'confirmacao';
  id?: string;
  operacao: 'compra' | 'venda' | 'ganho';
  simbolo: string;
  plataforma: string;
  data: string;
  quantidade: number;
  valor: number;
  taxa?: number;
  cotacao: number;
};

export type MoneyEntryBlock = {
  tipo: 'movimentacao';
  id?: string;
  movimento: 'entrada' | 'saida' | 'transferencia' | 'guardar_caixinha' | 'resgatar_caixinha';
  descricao: string;
  categoria: string;
  conta?: string | null;
  /** Conta de destino, só em transferência. */
  contaDestino?: string | null;
  valor: number;
  data: string;
};

export type Block =
  | {
      tipo: 'carteira';
      posicoes: PositionBlockItem[];
      realizado: number;
      dinheiro?: { entradas: number; saidas: number; saldo: number; caixinha?: number } | null;
    }
  | MoneyEntryBlock
  | { tipo: 'cotacoes'; itens: { simbolo: string; preco: number | null }[] }
  | {
      tipo: 'lancamento';
      id?: string;
      operacao: 'compra' | 'venda' | 'ganho';
      simbolo: string;
      plataforma: string;
      data: string;
      quantidade: number;
      valor: number;
      taxa?: number;
      cotacao: number;
    }
  | ConfirmationBlock;
