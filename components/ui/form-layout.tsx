'use client';

import { useEffect, useId, type ComponentType, type ReactNode } from 'react';
import { BillListLinear, CalendarLinear } from 'solar-icon-set';
import { cx } from '@/utils/cx';
import { Button } from '@/components/base/buttons/button';
import { Stat } from '@/components/ui/stat';
import { Surface } from '@/components/ui/surface';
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

/** Campo de data com rótulo, ícone de calendário e erro. */
export function LabeledDateField({ label = 'Data', value, onChange, error, className }: {
  label?: string;
  value: string;
  onChange: (iso: string) => void;
  error?: string;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className='mb-1 flex items-center gap-1.5 text-body-2-medium text-text-secondary'>
        <CalendarLinear className='size-4 text-foreground-icon-quaternary' aria-hidden />
        {label}
      </label>
      <DateField id={id} value={value} onChange={onChange} isInvalid={!!error} describedBy={error ? `${id}-error` : undefined} />
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </div>
  );
}

/** Erro abaixo de um campo que não é o `Input` (que já mostra o seu). */
export function FieldError({ id, children }: { id?: string; children?: ReactNode }) {
  if (!children) return null;
  return <p id={id} className='mt-1 text-caption-1-regular text-text-error-primary'>{children}</p>;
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
 * Card Resumo com Salvar/Cancelar no desktop. No mobile o resumo repetiria os
 * campos logo acima, então fica só a barra fixa com o total e Salvar, que some
 * com o teclado aberto (classe form-bar).
 */
export function FormSummary({ children, saving, saveLabel, saveIcon, onSave, onCancel, totalLabel, total, note }: {
  /** Linhas do resumo, só no desktop. */
  children: ReactNode;
  saving: boolean;
  saveLabel: ReactNode;
  saveIcon?: IconComponent;
  onSave: () => void;
  onCancel: () => void;
  totalLabel: string;
  total: ReactNode;
  /** Linha curta abaixo do total na barra do mobile. */
  note?: ReactNode;
}) {
  return (
    <>
      <Surface className='hidden p-5 lg:sticky lg:top-6 lg:block'>
        <SectionTitle icon={BillListLinear}>Resumo</SectionTitle>
        <div className='mt-4 space-y-3'>
          {children}
          <div className='border-t border-separator-border pt-3'>
            <Stat label={totalLabel} value={<span className='tabular-nums'>{total}</span>} />
          </div>
        </div>
        <div className='mt-5 flex flex-col gap-2'>
          <Button onClick={onSave} disabled={saving} leadingIcon={saveIcon} className='w-full'>
            <LoadingLabel loading={saving} text='Salvando'>{saveLabel}</LoadingLabel>
          </Button>
          <Button variant='secondary' onClick={onCancel} disabled={saving} className='w-full'>Cancelar</Button>
        </div>
      </Surface>

      <div className='form-bar fixed inset-x-0 bottom-[var(--vv-keyboard,0px)] z-30 border-t border-separator-border bg-background-primary-default/95 px-4 pb-[calc(var(--spacing)*3_+_env(safe-area-inset-bottom))] pt-3 backdrop-blur lg:hidden'>
        <div className='mx-auto flex max-w-[560px] items-center gap-3'>
          <div className='min-w-0 flex-1'>
            <p className='text-caption-1-medium text-text-tertiary'>{totalLabel}</p>
            <p className='truncate text-title-3-semibold tabular-nums text-text-primary'>{total}</p>
            {note ? <p className='truncate text-caption-1-regular text-text-tertiary'>{note}</p> : null}
          </div>
          <Button onClick={onSave} disabled={saving}>
            <LoadingLabel loading={saving} text='Salvando'>Salvar</LoadingLabel>
          </Button>
        </div>
      </div>
    </>
  );
}

/** Avisa o pai (guarda de saída, useExitGuard) quando há dados não salvos. */
export function useDirtyNotice(dirty: boolean, onDirtyChange?: (dirty: boolean) => void) {
  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);
}
