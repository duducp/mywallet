'use client';

import { cx } from '@/utils/cx';
import { useValores } from '@/lib/privacidade';
import { Mascaravel, useEspiar } from '@/components/ui/valor';

/** Cor de uma variação: verde sobe, vermelho cai, `neutro` quando zero. */
export function tomVariacao(valor: number, neutro = 'text-text-secondary') {
  return valor > 0 ? 'text-state-success-text' : valor < 0 ? 'text-text-error-primary' : neutro;
}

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
          : valor > 0
            ? 'text-state-success-text'
            : valor < 0
              ? 'text-text-error-primary'
              : 'text-text-secondary';

  return (
    <Mascaravel
      mascaravel={mascaravel}
      mascarado={mascarado}
      props={props}
      rotulo='Valor oculto'
      className={cx(cor, className)}
    >
      {espiando ? brlMercado(valor) : brl(valor)}
    </Mascaravel>
  );
}

export function Delta({ valor, className }: { valor: number | null; className?: string }) {
  const { oculto, pct, pctMercado } = useValores();
  const mascaravel = oculto && valor != null && Number.isFinite(valor);
  const { espiando, props } = useEspiar(mascaravel);
  if (valor == null) return <span className={cx('text-text-tertiary', className)}>-</span>;
  const mascarado = mascaravel && !espiando;
  return (
    <Mascaravel
      mascaravel={mascaravel}
      mascarado={mascarado}
      props={props}
      rotulo='Percentual oculto'
      className={cx(
        oculto ? 'text-text-primary' : tomVariacao(valor),
        className,
      )}
    >
      {espiando ? pctMercado(valor) : pct(valor)}
    </Mascaravel>
  );
}

export function DeltaPill({ valor, className }: { valor: number | null; className?: string }) {
  const { oculto, pct, pctMercado } = useValores();
  const mascaravel = oculto && valor != null && Number.isFinite(valor);
  const { espiando, props } = useEspiar(mascaravel);

  if (valor == null) {
    return <span className={cx('inline-flex rounded-full border border-border-button-default bg-background-tertiary-default px-2 py-0.5 text-caption-1-semibold text-text-tertiary', className)}>-</span>;
  }

  const positivo = valor > 0;
  const neutro = valor === 0;
  const mascarado = mascaravel && !espiando;
  return (
    <Mascaravel
      mascaravel={mascaravel}
      mascarado={mascarado}
      props={props}
      rotulo='Percentual oculto'
      className={cx(
        'inline-flex items-center rounded-full px-2 py-0.5 text-caption-1-semibold',
        oculto
          ? 'border border-border-button-default bg-background-tertiary-default text-text-primary'
          : neutro
            ? 'border border-border-button-default bg-background-tertiary-default text-text-secondary'
            : positivo
              ? 'bg-state-success-base text-state-success-text'
              : 'bg-background-tertiary-error text-text-error-primary',
        className,
      )}
    >
      {espiando ? pctMercado(valor) : pct(valor)}
    </Mascaravel>
  );
}
