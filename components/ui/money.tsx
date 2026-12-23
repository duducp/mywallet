'use client';

import { cx } from '@/utils/cx';
import { useValues } from '@/lib/privacy';
import { Maskable, usePeek } from '@/components/ui/masked-value';

/** Cor de uma variação: verde sobe, vermelho cai, `neutro` quando zero. */
export function changeTone(value: number, neutral = 'text-text-secondary') {
  return value > 0 ? 'text-state-success-text' : value < 0 ? 'text-text-error-primary' : neutral;
}

export function Money({ value, tone = 'auto', className }: {
  value: number | null;
  tone?: 'auto' | 'neutro' | 'sucesso' | 'erro';
  className?: string;
}) {
  const { hidden, brl, marketBrl } = useValues();
  // Só há máscara (e gesto) quando existir valor real para esconder.
  const maskable = hidden && value != null && Number.isFinite(value);
  const { peeking, props } = usePeek(maskable);
  const masked = maskable && !peeking;
  // Oculto: sempre neutro para não vazar o sinal (lucro/prejuízo). Mesmo
  // espiando, mantém neutro para evitar um flash de cor.
  const color = hidden || tone === 'neutro'
    ? 'text-text-primary'
    : tone === 'sucesso'
      ? 'text-state-success-text'
      : tone === 'erro'
        ? 'text-text-error-primary'
        : value == null
          ? 'text-text-primary'
          : value > 0
            ? 'text-state-success-text'
            : value < 0
              ? 'text-text-error-primary'
              : 'text-text-secondary';

  return (
    <Maskable
      maskable={maskable}
      masked={masked}
      props={props}
      label='Valor oculto'
      className={cx(color, className)}
    >
      {peeking ? marketBrl(value) : brl(value)}
    </Maskable>
  );
}

export function Delta({ value, className }: { value: number | null; className?: string }) {
  const { hidden, pct, marketPct } = useValues();
  const maskable = hidden && value != null && Number.isFinite(value);
  const { peeking, props } = usePeek(maskable);
  if (value == null) return <span className={cx('text-text-tertiary', className)}>-</span>;
  const masked = maskable && !peeking;
  return (
    <Maskable
      maskable={maskable}
      masked={masked}
      props={props}
      label='Percentual oculto'
      className={cx(
        hidden ? 'text-text-primary' : changeTone(value),
        className,
      )}
    >
      {peeking ? marketPct(value) : pct(value)}
    </Maskable>
  );
}

export function DeltaPill({ value, className }: { value: number | null; className?: string }) {
  const { hidden, pct, marketPct } = useValues();
  const maskable = hidden && value != null && Number.isFinite(value);
  const { peeking, props } = usePeek(maskable);

  if (value == null) {
    return <span className={cx('inline-flex rounded-full border border-border-button-default bg-background-tertiary-default px-2 py-0.5 text-caption-1-semibold text-text-tertiary', className)}>-</span>;
  }

  const positive = value > 0;
  const neutral = value === 0;
  const masked = maskable && !peeking;
  return (
    <Maskable
      maskable={maskable}
      masked={masked}
      props={props}
      label='Percentual oculto'
      className={cx(
        'inline-flex items-center rounded-full px-2 py-0.5 text-caption-1-semibold',
        hidden
          ? 'border border-border-button-default bg-background-tertiary-default text-text-primary'
          : neutral
            ? 'border border-border-button-default bg-background-tertiary-default text-text-secondary'
            : positive
              ? 'bg-state-success-base text-state-success-text'
              : 'bg-background-tertiary-error text-text-error-primary',
        className,
      )}
    >
      {peeking ? marketPct(value) : pct(value)}
    </Maskable>
  );
}
