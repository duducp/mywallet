'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircleLinear, CloseCircleLinear, DangerTriangleLinear, InfoCircleLinear } from 'solar-icon-set';
import { cx } from '@/utils/cx';
import { WithTooltip } from '@/components/ui/icon-button';

type Tone = 'sucesso' | 'erro' | 'info';
type Action = { label: string; onClick: () => void };
type Options = { duration?: number | null; action?: Action };
type Toast = {
  id: number;
  tone: Tone;
  text: string;
  action?: Action;
  duration: number | null;
  startsAt: number;
};

const DEFAULT_DURATION = 8000;

const Ctx = createContext<{ show: (text: string, tone?: Tone, options?: Options) => void } | null>(null);

export function useToast() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useToast precisa estar dentro de ToastProvider');
  return ctx;
}

const ICONS: Record<Tone, typeof CheckCircleLinear> = {
  sucesso: CheckCircleLinear,
  erro: DangerTriangleLinear,
  info: InfoCircleLinear,
};

const STYLE: Record<Tone, string> = {
  sucesso: 'border-state-success-base text-state-success-text',
  erro: 'border-border-error-default text-text-error-primary',
  info: 'border-border-button-default text-text-primary',
};

function ToastItem({ t, removeItem }: { t: Toast; removeItem: (id: number) => void }) {
  const [remaining, setRestante] = useState(t.duration ?? 0);
  const IconComponent = ICONS[t.tone];

  useEffect(() => {
    if (t.duration == null) return;
    const end = t.startsAt + t.duration;
    const tick = () => {
      const ms = Math.max(0, end - Date.now());
      setRestante(ms);
      if (ms <= 0) removeItem(t.id);
    };
    tick();
    const timer = window.setInterval(tick, 250);
    return () => window.clearInterval(timer);
  }, [t.id, t.duration, t.startsAt, removeItem]);

  const pct = t.duration ? Math.max(0, Math.min(100, (remaining / t.duration) * 100)) : 100;
  const seconds = t.duration != null ? Math.ceil(remaining / 1000) : null;

  return (
    <div
      role='status'
      className={cx(
        'pointer-events-auto relative flex max-w-sm animate-[toast-in_180ms_ease-out] items-start gap-2.5 overflow-hidden rounded-2xl border bg-background-primary-default px-4 pb-4 pt-3.5 text-body-2-regular shadow-xl motion-reduce:animate-none',
        STYLE[t.tone],
      )}
    >
      <IconComponent size={18} className='mt-0.5 shrink-0' aria-hidden />
      <span className='min-w-0 flex-1 text-text-primary'>{t.text}</span>

      {seconds != null ? (
        <span
          className='mt-0.5 shrink-0 text-caption-1-regular tabular-nums text-text-tertiary'
          aria-label={`Fecha em ${seconds} segundos`}
          title={`Fecha em ${seconds} segundos`}
        >
          {seconds}s
        </span>
      ) : null}

      {t.action ? (
        <button
          type='button'
          onClick={() => { t.action?.onClick(); removeItem(t.id); }}
          className='shrink-0 rounded-lg bg-button-primary px-2.5 py-1 text-caption-1-semibold text-text-white'
        >
          {t.action.label}
        </button>
      ) : null}

      <WithTooltip label='Fechar aviso'>
        <button
          type='button'
          onClick={() => removeItem(t.id)}
          aria-label='Fechar aviso'
          className='-me-1 grid size-6 shrink-0 place-items-center rounded-md text-text-tertiary transition hover:bg-background-tertiary-hover hover:text-text-primary'
        >
          <CloseCircleLinear size={16} />
        </button>
      </WithTooltip>

      {t.duration != null ? (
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

  const removeItem = useCallback((id: number) => {
    setToasts((currentItems) => currentItems.filter((t) => t.id !== id));
  }, []);

  const show = useCallback((text: string, tone: Tone = 'info', options?: Options) => {
    const id = ++seq.current;
    const duration = options?.duration === undefined ? DEFAULT_DURATION : options.duration;
    setToasts((currentItems) => [...currentItems.slice(-2), {
      id,
      tone,
      text,
      action: options?.action,
      duration,
      startsAt: Date.now(),
    }]);
  }, []);

  const value = useMemo(() => ({ show }), [show]);

  return (
    <Ctx.Provider value={value}>
      {children}
      {/* O `inert` que o React Aria aplica fora de um modal alcança este
          container; a marca de top layer mantém o toast clicável por cima de
          qualquer Dialog. */}
      <div
        aria-live='polite'
        data-react-aria-top-layer='true'
        className='pointer-events-none fixed inset-x-4 top-[max(calc(var(--spacing)*4),env(safe-area-inset-top))] z-[80] flex flex-col items-stretch gap-2 sm:inset-x-auto sm:right-6 sm:top-4 sm:items-end'
      >
        {toasts.map((t) => <ToastItem key={t.id} t={t} removeItem={removeItem} />)}
      </div>
    </Ctx.Provider>
  );
}
