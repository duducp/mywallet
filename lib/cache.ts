import type { Quote, Transaction } from '@/lib/wallet';
import { createMemoryCache } from '@/lib/memory-cache';

// Guarda o que já foi carregado da carteira, para as telas de cadastro e de
// detalhes abrirem na hora. A carteira sempre revalida ao montar.
export const walletCache = createMemoryCache<{ transactions: Transaction[]; quotes: Quote[] }>();

export const readCache = walletCache.read;
export const saveCache = (transactions: Transaction[], quotes: Quote[]) => walletCache.write({ transactions, quotes });
