'use client';

import { useEffect, type ComponentType, type ReactNode } from 'react';
import { CalendarLinear } from 'solar-icon-set';
import { cx } from '@/utils/cx';
import { Button } from '@/components/base/buttons/button';
import { Skeleton } from '@/components/ui/skeleton';
import { LoadingLabel } from '@/components/ui/spinner';
import DateField from '@/components/ui/DateField';

// Esqueleto compartilhado das telas de cadastro (cripto e dinheiro): cards de
// seção na coluna esquerda, card Resumo sticky na direita e barra fixa de
// salvar no mobile.

type IconComponent = ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;

export function FormLayout({ children }: { children: ReactNode }) {
  return <div className='grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]'>{children}</div>;
}

export function FormSkeleton() {
  return (
    <div className='grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]'>
      <div className='space-y-3'><Skeleton className='h-10 w-full' /><Skeleton className='h-36 w-full rounded-3xl' /></div>
      <Skeleton className='h-48 w-full rounded-3xl' />
    </div>
  );
}

/** Título de um card de seção, com ícone. */
export function SectionTitle({ icon: IconComponent, children }: { icon: IconComponent; children: ReactNode }) {
  return (
    <h2 className='flex items-center gap-2 text-title-3-semibold text-text-primary'>
      <IconComponent className='size-5 text-foreground-icon-tertiary' aria-hidden />
      {children}
    </h2>
  );
}

/** Campo de data com rótulo e ícone de calendário. */
export function LabeledDateField({ label = 'Data', value, onChange, className }: {
  label?: string;
  value: string;
  onChange: (iso: string) => void;
  className?: string;
}) {
  return (
    <div className={className}>
      <span className='mb-1 flex items-center gap-1.5 text-body-2-medium text-text-secondary'>
        <CalendarLinear className='size-4 text-foreground-icon-quaternary' aria-hidden />
        {label}
      </span>
      <DateField value={value} onChange={onChange} />
    </div>
  );
}

/** Linha do resumo com ícone: mantém o texto como informação principal. */
export function SummaryLine({ icon: IconComponent, label, children, className }: {
  icon: IconComponent;
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className='flex items-center justify-between gap-3'>
      <span className='inline-flex shrink-0 items-center gap-1.5 text-body-2-regular text-text-tertiary'>
        <IconComponent className='size-4 text-foreground-icon-quaternary' aria-hidden />
        {label}
      </span>
      <span className={cx('truncate text-body-2-medium text-text-primary', className)}>{children}</span>
    </div>
  );
}

/**
 * Salvar/Cancelar no card Resumo (desktop) e a barra fixa com o total e
 * Salvar no mobile, que some com o teclado aberto (classe form-bar).
 */
export function FormActions({ saving, saveLabel, saveIcon, onSave, onCancel, totalLabel, total }: {
  saving: boolean;
  saveLabel: ReactNode;
  saveIcon?: IconComponent;
  onSave: () => void;
  onCancel: () => void;
  totalLabel: string;
  total: ReactNode;
}) {
  return (
    <>
      <div className='mt-5 hidden flex-col gap-2 lg:flex'>
        <Button onClick={onSave} disabled={saving} leadingIcon={saveIcon} className='w-full'>
          <LoadingLabel loading={saving} text='Salvando'>{saveLabel}</LoadingLabel>
        </Button>
        <Button variant='secondary' onClick={onCancel} disabled={saving} className='w-full'>Cancelar</Button>
      </div>

      <div className='form-bar fixed inset-x-0 bottom-[var(--vv-keyboard,0px)] z-30 border-t border-separator-border bg-background-primary-default/95 px-4 pb-[calc(var(--spacing)*3_+_env(safe-area-inset-bottom))] pt-3 backdrop-blur lg:hidden'>
        <div className='mx-auto flex max-w-[560px] items-center gap-3'>
          <div className='min-w-0 flex-1'>
            <p className='text-caption-1-medium text-text-tertiary'>{totalLabel}</p>
            <p className='text-title-3-semibold tabular-nums text-text-primary'>{total}</p>
          </div>
          <Button onClick={onSave} disabled={saving}>
            <LoadingLabel loading={saving} text='Salvando'>Salvar</LoadingLabel>
          </Button>
        </div>
      </div>
    </>
  );
}

/** Avisa o pai (guarda de saída em /nova) quando há dados não salvos. */
export function useDirtyNotice(dirty: boolean, onDirtyChange?: (dirty: boolean) => void) {
  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);
}
