'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchPlanning, readPlanningCache } from '@/lib/planning-data';
import type { Planning } from '@/lib/planning';
import { registerRefresh } from '@/lib/refresh';

/**
 * Limites e repetições. `null` enquanto carrega, em falha ou sem as tabelas:
 * é um complemento, então quem usa só esconde a parte dele.
 */
export function usePlanning() {
  const [planning, setPlanning] = useState<Planning | null>(readPlanningCache);

  const requestRef = useRef(0);

  const reload = useCallback(async () => {
    const id = ++requestRef.current;
    try {
      const next = await fetchPlanning();
      if (id === requestRef.current) setPlanning(next);
    } catch {
      // Mantém o que já estava na tela.
    }
  }, []);

  useEffect(() => {
    void reload();
    // Resposta atrasada não pode tocar no estado depois da saída.
    return () => { requestRef.current += 1; };
  }, [reload]);
  useEffect(() => registerRefresh(reload), [reload]);

  return { planning, reload };
}
