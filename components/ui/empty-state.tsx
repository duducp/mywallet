import type { ComponentType, ReactNode } from 'react';
import { cx } from '@/utils/cx';

type IconComponent = ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;

export function EmptyState({ icon: IconComponent, title, description, children, className }: {
  icon: IconComponent;
  title: string;
  description?: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx('flex flex-col items-center rounded-3xl border border-dashed border-border-button-default bg-background-secondary-default px-6 py-12 text-center', className)}>
      <div className='mb-3 grid size-12 place-items-center rounded-2xl bg-background-tertiary-default text-text-tertiary'>
        <IconComponent className='size-5' aria-hidden />
      </div>
      <p className='text-body-medium text-text-primary'>{title}</p>
      {description ? <p className='mt-1 max-w-sm text-body-2-regular text-text-tertiary'>{description}</p> : null}
      {children ? <div className='mt-4 flex flex-wrap justify-center gap-2'>{children}</div> : null}
    </div>
  );
}
