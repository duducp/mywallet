import { brl } from '@/lib/supabase';
import { cx } from '@/utils/cx';

export function Money({ valor, tom = 'auto', className }: {
  valor: number | null;
  tom?: 'auto' | 'neutro' | 'sucesso' | 'erro';
  className?: string;
}) {
  const cor = tom === 'neutro'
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
  return <span className={cx('tabular-nums', cor, className)}>{brl(valor)}</span>;
}

export function Delta({ valor, className }: { valor: number | null; className?: string }) {
  if (valor == null) return <span className={cx('text-text-tertiary', className)}>-</span>;
  return (
    <span className={cx('tabular-nums', valor >= 0 ? 'text-state-success-text' : 'text-text-error-primary', className)}>
      {valor >= 0 ? '+' : ''}{valor.toFixed(2)}%
    </span>
  );
}

export function DeltaPill({ valor, className }: { valor: number | null; className?: string }) {
  if (valor == null) {
    return <span className={cx('inline-flex rounded-full bg-background-tertiary-default px-2 py-0.5 text-caption-1-semibold text-text-tertiary', className)}>-</span>;
  }
  const positivo = valor >= 0;
  return (
    <span
      className={cx(
        'inline-flex items-center rounded-full px-2 py-0.5 text-caption-1-semibold tabular-nums',
        positivo ? 'bg-state-success-base text-state-success-text' : 'bg-background-tertiary-error text-text-error-primary',
        className,
      )}
    >
      {positivo ? '+' : ''}{valor.toFixed(2)}%
    </span>
  );
}
