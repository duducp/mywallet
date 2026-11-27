'use client';

import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { CheckCircleLinear, CloseCircleLinear, DangerTriangleLinear, InfoCircleLinear } from 'solar-icon-set';
import { cx } from '@/utils/cx';

type Tom = 'sucesso' | 'erro' | 'info';
type Acao = { rotulo: string; onClick: () => void };
type Opcoes = { duracao?: number | null; acao?: Acao };
type Toast = { id: number; tom: Tom; texto: string; acao?: Acao };

const Ctx = createContext<{ mostrar: (texto: string, tom?: Tom, opcoes?: Opcoes) => void } | null>(null);

export function useToast() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useToast precisa estar dentro de ToastProvider');
  return ctx;
}

const ICONE: Record<Tom, typeof CheckCircleLinear> = {
  sucesso: CheckCircleLinear,
  erro: DangerTriangleLinear,
  info: InfoCircleLinear,
};

const ESTILO: Record<Tom, string> = {
  sucesso: 'border-state-success-base text-state-success-text',
  erro: 'border-border-error-default text-text-error-primary',
  info: 'border-border-button-default text-text-primary',
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const seq = useRef(0);

  const remover = useCallback((id: number) => {
    setToasts((atuais) => atuais.filter((t) => t.id !== id));
  }, []);

  const mostrar = useCallback((texto: string, tom: Tom = 'info', opcoes?: Opcoes) => {
    const id = ++seq.current;
    setToasts((atuais) => [...atuais.slice(-2), { id, tom, texto, acao: opcoes?.acao }]);
    const duracao = opcoes?.duracao === undefined ? 4000 : opcoes.duracao;
    if (duracao != null) window.setTimeout(() => remover(id), duracao);
  }, [remover]);

  const valor = useMemo(() => ({ mostrar }), [mostrar]);

  return (
    <Ctx.Provider value={valor}>
      {children}
      <div
        aria-live='polite'
        className='pointer-events-none fixed inset-x-4 bottom-[calc(4.5rem_+_env(safe-area-inset-bottom))] z-[80] flex flex-col items-stretch gap-2 sm:inset-x-auto sm:bottom-auto sm:right-6 sm:top-4 sm:items-end'
      >
        {toasts.map((t) => {
          const Icone = ICONE[t.tom];
          return (
            <div
              key={t.id}
              role='status'
              className={cx(
                'pointer-events-auto flex max-w-sm animate-[toast-in_180ms_ease-out] items-start gap-2.5 rounded-xl border bg-background-primary-default px-3.5 py-3 text-body-2-regular shadow-lg motion-reduce:animate-none',
                ESTILO[t.tom],
              )}
            >
              <Icone size={18} className='mt-0.5 shrink-0' aria-hidden />
              <span className='min-w-0 flex-1 text-text-primary'>{t.texto}</span>
              {t.acao ? (
                <button
                  type='button'
                  onClick={() => { t.acao?.onClick(); remover(t.id); }}
                  className='shrink-0 rounded-lg bg-accent-600 px-2.5 py-1 text-caption-1-semibold text-white transition hover:opacity-90'
                >
                  {t.acao.rotulo}
                </button>
              ) : null}
              <button
                type='button'
                onClick={() => remover(t.id)}
                aria-label='Fechar aviso'
                className='-me-1 grid size-6 shrink-0 place-items-center rounded-md text-text-tertiary transition hover:bg-background-tertiary-hover hover:text-text-primary'
              >
                <CloseCircleLinear size={16} />
              </button>
            </div>
          );
        })}
      </div>
    </Ctx.Provider>
  );
}
