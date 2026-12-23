import type { Cotacao, Lancamento } from '@/lib/carteira';
import { criarCacheMemoria } from '@/lib/cache-memoria';

// Guarda o que já foi carregado da carteira, para as telas de cadastro e de
// detalhes abrirem na hora. A carteira sempre revalida ao montar.
export const cacheCarteira = criarCacheMemoria<{ lancs: Lancamento[]; cots: Cotacao[] }>();

export const lerCache = cacheCarteira.ler;
export const guardarCache = (lancs: Lancamento[], cots: Cotacao[]) => cacheCarteira.gravar({ lancs, cots });
