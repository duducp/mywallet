'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { brl as plainBrl, fmtQty } from '@/lib/format';

const HIDDEN_VALUES_KEY = 'mywallet:valores-ocultos';

const BRL_MASK = 'R$ ••••••';
const QTY_MASK = '••••';
const PCT_MASK = '••••%';

function readHidden(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(HIDDEN_VALUES_KEY) === '1';
  } catch {
    return false;
  }
}

function saveHidden(hidden: boolean) {
  try {
    localStorage.setItem(HIDDEN_VALUES_KEY, hidden ? '1' : '0');
  } catch {
    // Storage bloqueado: mantém apenas nesta sessão.
  }
}

type Privacy = {
  hidden: boolean;
  toggle: () => void;
};

const DEFAULT: Privacy = { hidden: false, toggle: () => {} };

const Ctx = createContext<Privacy>(DEFAULT);

export function PrivacyProvider({ children }: { children: ReactNode }) {
  const [hidden, setOculto] = useState(readHidden);

  useEffect(() => {
    const onChanged = (e: StorageEvent) => {
      if (e.key === HIDDEN_VALUES_KEY || e.key === null) setOculto(readHidden());
    };
    window.addEventListener('storage', onChanged);
    return () => window.removeEventListener('storage', onChanged);
  }, []);

  const toggle = useCallback(() => {
    setOculto((current) => {
      const nextValue = !current;
      saveHidden(nextValue);
      return nextValue;
    });
  }, []);

  const value = useMemo(() => ({ hidden, toggle }), [hidden, toggle]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

let hasWarned = false;

export function usePrivacy(): Privacy {
  const value = useContext(Ctx);
  if (process.env.NODE_ENV !== 'production' && value === DEFAULT && !hasWarned) {
    hasWarned = true;
    console.warn('[privacidade] usePrivacidade fora do PrivacidadeProvider; valores ficam visíveis e o olho fica inerte.');
  }
  return value;
}

type PctFormat = {
  /** Mostra "+" para valores maiores ou iguais a zero (inclui zero). Padrão: true. */
  sign?: boolean;
  /** Casas decimais. Padrão: 2. */
  decimals?: number;
};

function formatPct(n: number, { sign = true, decimals = 2 }: PctFormat = {}) {
  return `${sign && n >= 0 ? '+' : ''}${(n === 0 ? 0 : n).toLocaleString('pt-BR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}%`;
}

export function useValues() {
  const { hidden } = usePrivacy();

  return useMemo(() => ({
    hidden,
    brl: (n: number | null) =>
      n == null || isNaN(n) ? '-' : hidden ? BRL_MASK : plainBrl(n),
    qty: (n: number | null) =>
      n == null || isNaN(n) ? '-' : hidden ? QTY_MASK : fmtQty(n),
    // Versão sem máscara, usada para "espiar" um valor oculto.
    visibleQty: (n: number | null) =>
      n == null || isNaN(n) ? '-' : fmtQty(n),
    pct: (n: number | null, { sign = true, decimals = 2 }: PctFormat = {}) =>
      n == null || isNaN(n)
        ? '-'
        : hidden
          ? PCT_MASK
          : formatPct(n, { sign, decimals }),
    // Dados de mercado nunca são mascarados.
    marketBrl: (n: number | null) => (n == null || isNaN(n) ? '-' : plainBrl(n)),
    marketPct: (n: number | null, options?: PctFormat) =>
      n == null || isNaN(n) ? '-' : formatPct(n, options),
  }), [hidden]);
}
