import type { Cotacao, Lancamento } from '@/lib/supabase';

// Guarda em memória o que já foi carregado, para as telas de cadastro abrirem na hora.
// Some ao sair da conta.
let dados: { lancs: Lancamento[]; cots: Cotacao[] } | null = null;

export const lerCache = () => dados;
export const guardarCache = (lancs: Lancamento[], cots: Cotacao[]) => { dados = { lancs, cots }; };
export const limparCache = () => { dados = null; };
