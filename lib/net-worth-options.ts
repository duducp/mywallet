'use client';

import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_PARTS, type NetWorthParts } from '@/lib/net-worth';

const KEY = 'mywallet:patrimonio-componentes';

function read(): NetWorthParts {
  if (typeof window === 'undefined') return DEFAULT_PARTS;
  try {
    const savedValue = localStorage.getItem(KEY);
    if (!savedValue) return DEFAULT_PARTS;
    const value = JSON.parse(savedValue) as Partial<NetWorthParts>;
    return {
      cripto: value.cripto !== false,
      dinheiro: value.dinheiro !== false,
      caixinha: value.caixinha === true,
    };
  } catch {
    return DEFAULT_PARTS;
  }
}

/**
 * Quais partes entram no patrimônio total. Cripto e dinheiro vêm marcados;
 * a caixinha começa fora. A preferência fica neste aparelho.
 */
export function useNetWorthOptions() {
  const [options, setOpcoes] = useState<NetWorthParts>(DEFAULT_PARTS);

  useEffect(() => {
    setOpcoes(read());
  }, []);

  const toggle = useCallback((part: keyof NetWorthParts) => {
    setOpcoes((current) => {
      const nextValue = { ...current, [part]: !current[part] };
      localStorage.setItem(KEY, JSON.stringify(nextValue));
      return nextValue;
    });
  }, []);

  return { opcoes: options, alternar: toggle };
}
