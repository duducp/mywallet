'use client';

import { useCallback, useEffect, useState } from 'react';
import { fetchPlanning, readPlanningCache } from '@/lib/planning-data';
import type { Planning } from '@/lib/planning';
import { registerRefresh } from '@/lib/refresh';

/**
 * Limites e repetições. `null` enquanto carrega, em falha ou sem as tabelas:
 * é um complemento, então quem usa só esconde a parte dele.
 */
export function usePlanning() {
  const [planning, setPlanning] = useState<Planning | null>(readPlanningCache);

  const reload = useCallback(async () => {
    try {
      setPlanning(await fetchPlanning());
    } catch {
      // Mantém o que já estava na tela.
    }
  }, []);

  useEffect(() => { void reload(); }, [reload]);
  useEffect(() => registerRefresh(reload), [reload]);

  return { planning, reload };
}
