import type { ReactNode } from 'react';
import { RefreshLinear } from 'solar-icon-set';
import { cx } from '@/utils/cx';

export function Spinner({ className }: { className?: string }) {
  return <RefreshLinear aria-hidden className={cx('size-4 shrink-0 animate-spin motion-reduce:animate-none', className)} />;
}

/** Rótulo de botão assíncrono: troca pelo Spinner + `texto` enquanto roda. */
export function RotuloCarregando({ carregando, texto, children }: {
  carregando: boolean;
  /** O que aparece ao lado do Spinner (ex.: “Salvando”). */
  texto: string;
  children: ReactNode;
}) {
  return carregando ? <><Spinner className='me-1.5' /> {texto}</> : <>{children}</>;
}
