import { walletCache } from '@/lib/cache';
import { clearFinanceCache } from '@/lib/finance-cache';
import { clearPlanningCache } from '@/lib/planning-data';
import { clearPriceHistory } from '@/lib/price-history';

// Limpa tudo o que é local da conta: caches em memória e histórico da sessão.
export const clearLocalSession = () => {
  walletCache.clear();
  clearFinanceCache();
  clearPlanningCache();
  clearPriceHistory();
};
