'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircleLinear, CloseCircleLinear, DangerTriangleLinear, InfoCircleLinear } from 'solar-icon-set';
import { cx } from '@/utils/cx';
import { ComTooltip } from '@/components/ui/icone-botao';

type Tom = 'sucesso' | 'erro' | 'info';
type Acao = { rotulo: string; onClick: () => void };
type Opcoes = { duracao?: number | null; acao?: Acao };
type Toast = {
  id: number;
  tom: Tom;
  texto: string;
  acao?: Acao;
  duracao: number | null;
  inicio: number;
};

const DURACAO_PADRAO = 8000;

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

function ToastItem({ t, remover }: { t: Toast; remover: (id: number) => void }) {
  const [restante, setRestante] = useState(t.duracao ?? 0);
  const Icone = ICONE[t.tom];

  useEffect(() => {
    if (t.duracao == null) return;
    const fim = t.inicio + t.duracao;
    const tick = () => {
      const ms = Math.max(0, fim - Date.now());
      setRestante(ms);
      if (ms <= 0) remover(t.id);
    };
    tick();
    const timer = window.setInterval(tick, 250);
    return () => window.clearInterval(timer);
  }, [t.id, t.duracao, t.inicio, remover]);

  const pct = t.duracao ? Math.max(0, Math.min(100, (restante / t.duracao) * 100)) : 100;
  const segundos = t.duracao != null ? Math.ceil(restante / 1000) : null;

  return (
    <div
      role='status'
      className={cx(
        'pointer-events-auto relative flex max-w-sm animate-[toast-in_180ms_ease-out] items-start gap-2.5 overflow-hidden rounded-2xl border bg-background-primary-default px-4 pb-4 pt-3.5 text-body-2-regular shadow-xl motion-reduce:animate-none',
        ESTILO[t.tom],
      )}
    >
      <Icone size={18} className='mt-0.5 shrink-0' aria-hidden />
      <span className='min-w-0 flex-1 text-text-primary'>{t.texto}</span>

      {segundos != null ? (
        <span
          className='mt-0.5 shrink-0 text-caption-1-regular tabular-nums text-text-tertiary'
          aria-label={`Fecha em ${segundos} segundos`}
          title={`Fecha em ${segundos} segundos`}
        >
          {segundos}s
        </span>
      ) : null}

      {t.acao ? (
        <button
          type='button'
          onClick={() => { t.acao?.onClick(); remover(t.id); }}
          className='shrink-0 rounded-lg bg-button-primary px-2.5 py-1 text-caption-1-semibold text-text-white'
        >
          {t.acao.rotulo}
        </button>
      ) : null}

      <ComTooltip rotulo='Fechar aviso'>
        <button
          type='button'
          onClick={() => remover(t.id)}
          aria-label='Fechar aviso'
          className='-me-1 grid size-6 shrink-0 place-items-center rounded-md text-text-tertiary transition hover:bg-background-tertiary-hover hover:text-text-primary'
        >
          <CloseCircleLinear size={16} />
        </button>
      </ComTooltip>

      {t.duracao != null ? (
        <span
          aria-hidden
          className='absolute inset-x-0 bottom-0 h-0.5 bg-current opacity-40 transition-[width] duration-200 ease-linear'
          style={{ width: `${pct}%` }}
        />
      ) : null}
    </div>
  );
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const seq = useRef(0);

  const remover = useCallback((id: number) => {
    setToasts((atuais) => atuais.filter((t) => t.id !== id));
  }, []);

  const mostrar = useCallback((texto: string, tom: Tom = 'info', opcoes?: Opcoes) => {
    const id = ++seq.current;
    const duracao = opcoes?.duracao === undefined ? DURACAO_PADRAO : opcoes.duracao;
    setToasts((atuais) => [...atuais.slice(-2), {
      id,
      tom,
      texto,
      acao: opcoes?.acao,
      duracao,
      inicio: Date.now(),
    }]);
  }, []);

  const valor = useMemo(() => ({ mostrar }), [mostrar]);

  return (
    <Ctx.Provider value={valor}>
      {children}
      {/* O `inert` que o React Aria aplica fora de um modal alcança este
          container; a marca de top layer mantém o toast clicável por cima de
          qualquer Dialog. */}
      <div
        aria-live='polite'
        data-react-aria-top-layer='true'
        className='pointer-events-none fixed inset-x-4 bottom-[calc(var(--spacing)*18_+_env(safe-area-inset-bottom))] z-[80] flex flex-col items-stretch gap-2 sm:inset-x-auto sm:bottom-auto sm:right-6 sm:top-4 sm:items-end'
      >
        {toasts.map((t) => <ToastItem key={t.id} t={t} remover={remover} />)}
      </div>
    </Ctx.Provider>
  );
}
