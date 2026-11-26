export type PosicaoBloco = {
  simbolo: string;
  plataforma: string;
  saldo: number;
  valorAtual: number | null;
  lucro: number | null;
  lucroPct: number | null;
  precoMedio: number;
  cotacao: number | null;
};

export type Bloco =
  | { tipo: 'carteira'; posicoes: PosicaoBloco[]; realizado: number }
  | { tipo: 'cotacoes'; itens: { simbolo: string; preco: number | null }[] }
  | {
      tipo: 'lancamento';
      operacao: 'compra' | 'venda' | 'ganho';
      simbolo: string;
      plataforma: string;
      data: string;
      quantidade: number;
      valor: number;
      cotacao: number;
    };
