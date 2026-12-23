import type { ReactNode } from 'react';
import { cx } from '@/utils/cx';

/** Pílula de status/tipo; a cor vem do mapa de estilo de cada domínio. */
export function Badge({ className, compacto = false, children }: {
  className?: string;
  /** Padding menor, para listas densas e cabeçalhos de cartão. */
  compacto?: boolean;
  children: ReactNode;
}) {
  return (
    <span
      className={cx(
        'inline-flex shrink-0 rounded-full py-0.5 text-caption-1-semibold',
        compacto ? 'px-2' : 'px-2.5',
        className,
      )}
    >
      {children}
    </span>
  );
}
