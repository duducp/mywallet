import { cacheCarteira } from '@/lib/cache';
import { clearFinanceCache } from '@/lib/finance-cache';
import { limparHistoricoPrecos } from '@/lib/historico-precos';

// Limpa tudo o que é local da conta: caches em memória e histórico da sessão.
export const limparSessaoLocal = () => {
  cacheCarteira.limpar();
  clearFinanceCache();
  limparHistoricoPrecos();
};
