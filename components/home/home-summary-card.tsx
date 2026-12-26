'use client';

import type { ComponentType, ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { AddCircleLinear, ArrowRightLinear } from 'solar-icon-set';
import { withReturn } from '@/lib/return-to';
import { Button } from '@/components/base/buttons/button';
import { Surface } from '@/components/ui/surface';
import { CardHeader } from '@/components/ui/card-header';

/**
 * Casca do card de resumo da Home: cabeçalho com o atalho para a Carteira
 * e o corpo (métricas, vazio ou carregamento) por conta de quem usa.
 */
export function HomeSummaryCard({ icon, title, subtitle, capitalizedSubtitle, destination, actionLabel, children }: {
  icon: ComponentType<{ size?: number }>;
  title: string;
  subtitle: ReactNode;
  capitalizedSubtitle?: boolean;
  /** Aba da Carteira aberta pelo CTA. */
  destination: string;
  actionLabel: string;
  children: ReactNode;
}) {
  const router = useRouter();
  return (
    <Surface className='mb-4 p-4 max-md:mb-6 max-md:p-5 lg:p-5'>
      <CardHeader
        icon={icon}
        title={title}
        subtitle={subtitle}
        capitalizedSubtitle={capitalizedSubtitle}
        className='items-start'
        side={
          <Button
            variant='secondary'
            size='small'
            trailingIcon={ArrowRightLinear}
            onClick={() => router.push(destination)}
            className='touch-height shrink-0 rounded-full'
          >
            {actionLabel}
          </Button>
        }
      />
      {children}
    </Surface>
  );
}

/** Estado vazio do card: frase curta e o atalho para o primeiro registro. */
export function HomeSummaryEmpty({ text, label, next }: { text: string; label: string; next: string }) {
  const router = useRouter();
  return (
    <>
      <p className='mt-4 text-body-2-regular text-text-secondary'>{text}</p>
      <Button
        variant='secondary'
        size='small'
        leadingIcon={AddCircleLinear}
        onClick={() => router.push(withReturn(next, '/'))}
        className='mt-3'
      >
        {label}
      </Button>
    </>
  );
}

/** Valor principal em destaque e duas métricas abaixo. */
export function HomeSummaryMetrics({ label, main, metrics }: {
  label: string;
  main: ReactNode;
  metrics: [{ label: ReactNode; value: ReactNode }, { label: ReactNode; value: ReactNode }];
}) {
  return (
    <div className='mt-4 border-t border-separator-border pt-4'>
      <p className='text-caption-1-regular text-text-tertiary'>{label}</p>
      <p className='mt-1 text-title-2-semibold'>{main}</p>
      <div className='mt-3 grid grid-cols-2 gap-4'>
        {metrics.map((m, i) => (
          <div key={i}>
            <p className='flex items-center gap-1 text-caption-1-regular text-text-tertiary'>{m.label}</p>
            <div className='mt-1 flex flex-wrap items-center gap-x-2 gap-y-1'>{m.value}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
