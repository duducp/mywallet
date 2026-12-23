import type { ComponentType, ReactNode } from 'react';
import { cx } from '@/utils/cx';
import { IconeDestaque } from '@/components/ui/icone-destaque';

type Icone = ComponentType<{ size?: number }>;

/**
 * Cabeçalho dos cartões de resumo: ícone em destaque, título em caption,
 * subtítulo opcional e um elemento à direita (CTA, valor, seletor).
 */
export function CabecalhoCartao({ icone: Icone, titulo, subtitulo, subtituloCapitalizado = false, lado, className }: {
  icone: Icone;
  titulo: string;
  subtitulo?: ReactNode;
  /** Nome do mês (“dezembro de 2026”) começa em minúscula; capitaliza na tela. */
  subtituloCapitalizado?: boolean;
  lado?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx('flex items-center justify-between gap-3', className)}>
      <div className='flex min-w-0 items-center gap-2.5'>
        <IconeDestaque>
          <Icone size={16} />
        </IconeDestaque>
        <div className='min-w-0'>
          <p className='truncate text-caption-1-medium uppercase tracking-[0.08em] text-text-tertiary'>{titulo}</p>
          {subtitulo != null ? (
            <p className={cx('truncate text-caption-1-regular text-text-tertiary', subtituloCapitalizado && 'capitalize')}>{subtitulo}</p>
          ) : null}
        </div>
      </div>
      {lado}
    </div>
  );
}
