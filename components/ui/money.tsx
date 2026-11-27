'use client';

import { cx } from '@/utils/cx';
import { useValores } from '@/lib/privacidade';

export function Money({ valor, tom = 'auto', className }: {
  valor: number | null;
  tom?: 'auto' | 'neutro' | 'sucesso' | 'erro';
  className?: string;
}) {
  const { oculto, brl } = useValores();
  // Só há máscara (e rótulo oculto) quando existir valor real para esconder.
  const mascarado = oculto && valor != null && Number.isFinite(valor);
  // Oculto: sempre neutro para não vazar o sinal (lucro/prejuízo).
  const cor = oculto || tom === 'neutro'
    ? 'text-text-primary'
    : tom === 'sucesso'
      ? 'text-state-success-text'
      : tom === 'erro'
        ? 'text-text-error-primary'
        : valor == null
          ? 'text-text-primary'
          : valor >= 0
            ? 'text-state-success-text'
            : 'text-text-error-primary';

  return (
    <span className={cx('tabular-nums', cor, className)}>
      <span aria-hidden={mascarado ? true : undefined}>{brl(valor)}</span>
      {mascarado ? <span className='sr-only'>Valor oculto</span> : null}
    </span>
  );
}

export function Delta({ valor, className }: { valor: number | null; className?: string }) {
  const { oculto, pct } = useValores();
  if (valor == null) return <span className={cx('text-text-tertiary', className)}>-</span>;
  return (
    <span className={cx('tabular-nums', oculto ? 'text-text-primary' : valor >= 0 ? 'text-state-success-text' : 'text-text-error-primary', className)}>
      <span aria-hidden={oculto ? true : undefined}>{pct(valor)}</span>
      {oculto ? <span className='sr-only'>Percentual oculto</span> : null}
    </span>
  );
}

export function DeltaPill({ valor, className }: { valor: number | null; className?: string }) {
  const { oculto, pct } = useValores();

  if (valor == null) {
    return <span className={cx('inline-flex rounded-full border border-border-button-default bg-background-tertiary-default px-2 py-0.5 text-caption-1-semibold text-text-tertiary', className)}>-</span>;
  }

  const positivo = valor >= 0;
  return (
    <span
      className={cx(
        'inline-flex items-center rounded-full px-2 py-0.5 text-caption-1-semibold tabular-nums',
        oculto
          ? 'border border-border-button-default bg-background-tertiary-default text-text-primary'
          : positivo
            ? 'bg-state-success-base text-state-success-text'
            : 'bg-background-tertiary-error text-text-error-primary',
        className,
      )}
    >
      <span aria-hidden={oculto ? true : undefined}>{pct(valor)}</span>
      {oculto ? <span className='sr-only'>Percentual oculto</span> : null}
    </span>
  );
}
