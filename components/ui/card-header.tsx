import type { ComponentType, ReactNode } from 'react';
import { cx } from '@/utils/cx';
import { AccentIcon } from '@/components/ui/accent-icon';

type IconComponent = ComponentType<{ size?: number }>;

/**
 * Cabeçalho dos cartões de resumo: ícone em destaque, título em caption,
 * subtítulo opcional e um elemento à direita (CTA, valor, seletor).
 */
export function CardHeader({ icon: IconComponent, title, subtitle, capitalizedSubtitle = false, side, className }: {
  icon: IconComponent;
  title: string;
  subtitle?: ReactNode;
  /** Nome do mês (“dezembro de 2026”) começa em minúscula; capitaliza na tela. */
  capitalizedSubtitle?: boolean;
  side?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx('flex items-center justify-between gap-3', className)}>
      <div className='flex min-w-0 items-center gap-2.5'>
        <AccentIcon>
          <IconComponent size={16} />
        </AccentIcon>
        <div className='min-w-0'>
          <p className='truncate text-caption-1-medium uppercase tracking-[0.08em] text-text-tertiary'>{title}</p>
          {subtitle != null ? (
            <p className={cx('truncate text-caption-1-regular text-text-tertiary', capitalizedSubtitle && 'first-letter:uppercase')}>{subtitle}</p>
          ) : null}
        </div>
      </div>
      {side}
    </div>
  );
}
