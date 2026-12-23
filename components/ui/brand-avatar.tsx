'use client';

import { useState } from 'react';
import { brandByName } from '@/lib/brands';
import { cx } from '@/utils/cx';

/** Ícone de uma marca; sem logo conhecida (ou se a imagem falhar), iniciais. */
export function BrandAvatar({ name, size = 18, className }: {
  name: string;
  size?: number;
  className?: string;
}) {
  const brandName = brandByName(name);
  const [failed, setFalhou] = useState(false);
  const initials = name.trim().charAt(0).toUpperCase() || '?';

  if (!brandName || failed) {
    return (
      <span
        aria-hidden
        className={cx(
          'grid shrink-0 place-items-center rounded-full bg-background-tertiary-default text-caption-1-semibold text-text-secondary',
          className,
        )}
        style={{ width: size, height: size, fontSize: Math.max(9, Math.round(size * 0.5)) }}
      >
        {initials}
      </span>
    );
  }

  return (
    <img
      src={`/brands/${brandName.slug}.png`}
      alt=''
      aria-hidden
      width={size}
      height={size}
      loading='lazy'
      onError={() => setFalhou(true)}
      className={cx('shrink-0 rounded-full bg-background-primary-default object-contain', className)}
      style={{ width: size, height: size }}
    />
  );
}
