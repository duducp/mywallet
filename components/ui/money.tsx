'use client';

import { cx } from '@/utils/cx';
import { useValores } from '@/lib/privacidade';
import { useEspiar } from '@/components/ui/valor';

export function Money({ valor, tom = 'auto', className }: {
  valor: number | null;
  tom?: 'auto' | 'neutro' | 'sucesso' | 'erro';
  className?: string;
}) {
  const { oculto, brl, brlMercado } = useValores();
  // Só há máscara (e gesto) quando existir valor real para esconder.
  const mascaravel = oculto && valor != null && Number.isFinite(valor);
  const { espiando, props } = useEspiar(mascaravel);
  const mascarado = mascaravel && !espiando;
  // Oculto: sempre neutro para não vazar o sinal (lucro/prejuízo). Mesmo
  // espiando, mantém neutro para evitar um flash de cor.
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
    <span
      {...props}
      role={mascarado ? 'button' : undefined}
      tabIndex={mascarado ? 0 : undefined}
      aria-label={mascarado ? 'Valor oculto. Mantenha pressionado para ver.' : undefined}
      title={mascarado ? 'Mantenha pressionado para ver' : undefined}
      className={cx(
        'tabular-nums',
        mascaravel &&
          'cursor-pointer touch-manipulation select-none [-webkit-touch-callout:none] outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring',
        mascarado && 'underline decoration-dotted underline-offset-2',
        cor,
        className,
      )}
    >
      <span aria-hidden={mascarado ? true : undefined}>{espiando ? brlMercado(valor) : brl(valor)}</span>
    </span>
  );
}

export function Delta({ valor, className }: { valor: number | null; className?: string }) {
  const { oculto, pct, pctMercado } = useValores();
  const mascaravel = oculto && valor != null && Number.isFinite(valor);
  const { espiando, props } = useEspiar(mascaravel);
  if (valor == null) return <span className={cx('text-text-tertiary', className)}>-</span>;
  const mascarado = mascaravel && !espiando;
  return (
    <span
      {...props}
      role={mascarado ? 'button' : undefined}
      tabIndex={mascarado ? 0 : undefined}
      aria-label={mascarado ? 'Percentual oculto. Mantenha pressionado para ver.' : undefined}
      title={mascarado ? 'Mantenha pressionado para ver' : undefined}
      className={cx(
        'tabular-nums',
        oculto ? 'text-text-primary' : valor >= 0 ? 'text-state-success-text' : 'text-text-error-primary',
        mascaravel &&
          'cursor-pointer touch-manipulation select-none [-webkit-touch-callout:none] outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring',
        mascarado && 'underline decoration-dotted underline-offset-2',
        className,
      )}
    >
      <span aria-hidden={mascarado ? true : undefined}>{espiando ? pctMercado(valor) : pct(valor)}</span>
    </span>
  );
}

export function DeltaPill({ valor, className }: { valor: number | null; className?: string }) {
  const { oculto, pct, pctMercado } = useValores();
  const mascaravel = oculto && valor != null && Number.isFinite(valor);
  const { espiando, props } = useEspiar(mascaravel);

  if (valor == null) {
    return <span className={cx('inline-flex rounded-full border border-border-button-default bg-background-tertiary-default px-2 py-0.5 text-caption-1-semibold text-text-tertiary', className)}>-</span>;
  }

  const positivo = valor >= 0;
  const mascarado = mascaravel && !espiando;
  return (
    <span
      {...props}
      role={mascarado ? 'button' : undefined}
      tabIndex={mascarado ? 0 : undefined}
      aria-label={mascarado ? 'Percentual oculto. Mantenha pressionado para ver.' : undefined}
      title={mascarado ? 'Mantenha pressionado para ver' : undefined}
      className={cx(
        'inline-flex items-center rounded-full px-2 py-0.5 text-caption-1-semibold tabular-nums',
        oculto
          ? 'border border-border-button-default bg-background-tertiary-default text-text-primary'
          : positivo
            ? 'bg-state-success-base text-state-success-text'
            : 'bg-background-tertiary-error text-text-error-primary',
        mascaravel &&
          'cursor-pointer touch-manipulation select-none [-webkit-touch-callout:none] outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring',
        mascarado && 'underline decoration-dotted underline-offset-2',
        className,
      )}
    >
      <span aria-hidden={mascarado ? true : undefined}>{espiando ? pctMercado(valor) : pct(valor)}</span>
    </span>
  );
}
