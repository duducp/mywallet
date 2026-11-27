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
import { brl as brlOriginal } from '@/lib/supabase';
import { fmtQtd } from '@/lib/util';

export const CHAVE_VALORES = 'mywallet:valores-ocultos';

const MASCARA_BRL = 'R$ ••••••';
const MASCARA_QTD = '••••';
const MASCARA_PCT = '••••%';

function lerOculto(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(CHAVE_VALORES) === '1';
  } catch {
    return false;
  }
}

function salvarOculto(oculto: boolean) {
  try {
    localStorage.setItem(CHAVE_VALORES, oculto ? '1' : '0');
  } catch {
    // Storage bloqueado: mantém apenas nesta sessão.
  }
}

type Privacidade = {
  oculto: boolean;
  alternar: () => void;
};

const PADRAO: Privacidade = { oculto: false, alternar: () => {} };

const Ctx = createContext<Privacidade>(PADRAO);

export function PrivacidadeProvider({ children }: { children: ReactNode }) {
  const [oculto, setOculto] = useState(lerOculto);

  useEffect(() => {
    const aoMudar = (e: StorageEvent) => {
      if (e.key === CHAVE_VALORES || e.key === null) setOculto(lerOculto());
    };
    window.addEventListener('storage', aoMudar);
    return () => window.removeEventListener('storage', aoMudar);
  }, []);

  const alternar = useCallback(() => {
    setOculto((atual) => {
      const proximo = !atual;
      salvarOculto(proximo);
      return proximo;
    });
  }, []);

  const valor = useMemo(() => ({ oculto, alternar }), [oculto, alternar]);

  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

let avisou = false;

export function usePrivacidade(): Privacidade {
  const valor = useContext(Ctx);
  if (process.env.NODE_ENV !== 'production' && valor === PADRAO && !avisou) {
    avisou = true;
    console.warn('[privacidade] usePrivacidade fora do PrivacidadeProvider; valores ficam visíveis e o olho fica inerte.');
  }
  return valor;
}

export type FormatoPct = {
  /** Mostra "+" para valores maiores ou iguais a zero (inclui zero). Padrão: true. */
  sinal?: boolean;
  /** Casas decimais. Padrão: 2. */
  casas?: number;
};

function formatarPct(n: number, { sinal = true, casas = 2 }: FormatoPct = {}) {
  return `${sinal && n >= 0 ? '+' : ''}${(n === 0 ? 0 : n).toLocaleString('pt-BR', {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  })}%`;
}

export function useValores() {
  const { oculto } = usePrivacidade();

  return useMemo(() => ({
    oculto,
    brl: (n: number | null) =>
      n == null || isNaN(n) ? '-' : oculto ? MASCARA_BRL : brlOriginal(n),
    qtd: (n: number | null) =>
      n == null || isNaN(n) ? '-' : oculto ? MASCARA_QTD : fmtQtd(n),
    // Versão sem máscara, usada para "espiar" um valor oculto.
    qtdVisivel: (n: number | null) =>
      n == null || isNaN(n) ? '-' : fmtQtd(n),
    pct: (n: number | null, { sinal = true, casas = 2 }: FormatoPct = {}) =>
      n == null || isNaN(n)
        ? '-'
        : oculto
          ? MASCARA_PCT
          : formatarPct(n, { sinal, casas }),
    // Dados de mercado nunca são mascarados.
    brlMercado: (n: number | null) => (n == null || isNaN(n) ? '-' : brlOriginal(n)),
    pctMercado: (n: number | null, opcoes?: FormatoPct) =>
      n == null || isNaN(n) ? '-' : formatarPct(n, opcoes),
  }), [oculto]);
}
