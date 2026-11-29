'use client';

import { useCallback, useEffect, useState } from 'react';
import { COMPONENTES_PADRAO, type PatrimonioComponentes } from '@/lib/patrimonio';

const KEY = 'mywallet:patrimonio-componentes';

function ler(): PatrimonioComponentes {
  if (typeof window === 'undefined') return COMPONENTES_PADRAO;
  try {
    const salvo = localStorage.getItem(KEY);
    if (!salvo) return COMPONENTES_PADRAO;
    const valor = JSON.parse(salvo) as Partial<PatrimonioComponentes>;
    return {
      cripto: valor.cripto !== false,
      dinheiro: valor.dinheiro !== false,
      caixinha: valor.caixinha === true,
    };
  } catch {
    return COMPONENTES_PADRAO;
  }
}

/**
 * Quais partes entram no patrimônio total. Cripto e dinheiro vêm marcados;
 * a caixinha começa fora. A preferência fica neste aparelho.
 */
export function usePatrimonioOpcoes() {
  const [opcoes, setOpcoes] = useState<PatrimonioComponentes>(COMPONENTES_PADRAO);

  useEffect(() => {
    setOpcoes(ler());
  }, []);

  const alternar = useCallback((componente: keyof PatrimonioComponentes) => {
    setOpcoes((atual) => {
      const proximo = { ...atual, [componente]: !atual[componente] };
      localStorage.setItem(KEY, JSON.stringify(proximo));
      return proximo;
    });
  }, []);

  return { opcoes, alternar };
}
