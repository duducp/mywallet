'use client';

import { useEffect, type ComponentType, type ReactNode } from 'react';
import { CalendarLinear } from 'solar-icon-set';
import { cx } from '@/utils/cx';
import { Button } from '@/components/base/buttons/button';
import { Skeleton } from '@/components/ui/skeleton';
import { RotuloCarregando } from '@/components/ui/spinner';
import CampoData from '@/components/ui/CampoData';

// Esqueleto compartilhado das telas de cadastro (cripto e dinheiro): cards de
// seção na coluna esquerda, card Resumo sticky na direita e barra fixa de
// salvar no mobile.

type Icone = ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;

export function LayoutFormulario({ children }: { children: ReactNode }) {
  return <div className='grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]'>{children}</div>;
}

export function SkeletonFormulario() {
  return (
    <div className='grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]'>
      <div className='space-y-3'><Skeleton className='h-10 w-full' /><Skeleton className='h-36 w-full rounded-3xl' /></div>
      <Skeleton className='h-48 w-full rounded-3xl' />
    </div>
  );
}

/** Título de um card de seção, com ícone. */
export function TituloSecao({ icone: Icone, children }: { icone: Icone; children: ReactNode }) {
  return (
    <h2 className='flex items-center gap-2 text-title-3-semibold text-text-primary'>
      <Icone className='size-5 text-foreground-icon-tertiary' aria-hidden />
      {children}
    </h2>
  );
}

/** Campo de data com rótulo e ícone de calendário. */
export function CampoDataRotulado({ rotulo = 'Data', value, onChange, className }: {
  rotulo?: string;
  value: string;
  onChange: (iso: string) => void;
  className?: string;
}) {
  return (
    <div className={className}>
      <span className='mb-1 flex items-center gap-1.5 text-body-2-medium text-text-secondary'>
        <CalendarLinear className='size-4 text-foreground-icon-quaternary' aria-hidden />
        {rotulo}
      </span>
      <CampoData value={value} onChange={onChange} />
    </div>
  );
}

/** Linha do resumo com ícone: mantém o texto como informação principal. */
export function LinhaResumo({ icone: Icone, rotulo, children, className }: {
  icone: Icone;
  rotulo: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className='flex items-center justify-between gap-3'>
      <span className='inline-flex shrink-0 items-center gap-1.5 text-body-2-regular text-text-tertiary'>
        <Icone className='size-4 text-foreground-icon-quaternary' aria-hidden />
        {rotulo}
      </span>
      <span className={cx('truncate text-body-2-medium text-text-primary', className)}>{children}</span>
    </div>
  );
}

/**
 * Salvar/Cancelar no card Resumo (desktop) e a barra fixa com o total e
 * Salvar no mobile, que some com o teclado aberto (classe barra-formulario).
 */
export function AcoesFormulario({ salvando, rotuloSalvar, iconeSalvar, onSalvar, onCancelar, rotuloTotal, total }: {
  salvando: boolean;
  rotuloSalvar: ReactNode;
  iconeSalvar?: Icone;
  onSalvar: () => void;
  onCancelar: () => void;
  rotuloTotal: string;
  total: ReactNode;
}) {
  return (
    <>
      <div className='mt-5 hidden flex-col gap-2 lg:flex'>
        <Button onClick={onSalvar} disabled={salvando} leadingIcon={iconeSalvar} className='w-full'>
          <RotuloCarregando carregando={salvando} texto='Salvando'>{rotuloSalvar}</RotuloCarregando>
        </Button>
        <Button variant='secondary' onClick={onCancelar} disabled={salvando} className='w-full'>Cancelar</Button>
      </div>

      <div className='barra-formulario fixed inset-x-0 bottom-[var(--vv-keyboard,0px)] z-30 border-t border-separator-border bg-background-primary-default/95 px-4 pb-[calc(var(--spacing)*3_+_env(safe-area-inset-bottom))] pt-3 backdrop-blur lg:hidden'>
        <div className='mx-auto flex max-w-[560px] items-center gap-3'>
          <div className='min-w-0 flex-1'>
            <p className='text-caption-1-medium text-text-tertiary'>{rotuloTotal}</p>
            <p className='text-title-3-semibold tabular-nums text-text-primary'>{total}</p>
          </div>
          <Button onClick={onSalvar} disabled={salvando}>
            <RotuloCarregando carregando={salvando} texto='Salvando'>Salvar</RotuloCarregando>
          </Button>
        </div>
      </div>
    </>
  );
}

/** Avisa o pai (guarda de saída em /nova) quando há dados não salvos. */
export function useAvisoSujo(sujo: boolean, onSujoChange?: (sujo: boolean) => void) {
  useEffect(() => {
    onSujoChange?.(sujo);
  }, [sujo, onSujoChange]);
}
