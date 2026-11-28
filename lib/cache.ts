import type { Cotacao, Lancamento } from '@/lib/supabase';
import { limparHistoricoPrecos } from '@/lib/historico-precos';
import { clearFinanceCache } from '@/lib/finance-cache';

// Guarda em memória o que já foi carregado, para as telas de cadastro abrirem na hora.
// Some ao sair da conta.
let dados: { lancs: Lancamento[]; cots: Cotacao[] } | null = null;

export const lerCache = () => dados;
export const guardarCache = (lancs: Lancamento[], cots: Cotacao[]) => { dados = { lancs, cots }; };
const limparCache = () => { dados = null; };

// Limpa tudo o que é local da conta: cache em memória e histórico da sessão.
export const limparSessaoLocal = () => {
  limparCache();
  clearFinanceCache();
  limparHistoricoPrecos();
};
