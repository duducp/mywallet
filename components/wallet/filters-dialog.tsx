'use client';

import type { Dispatch, SetStateAction } from 'react';
import { Button } from '@/components/base/buttons/button';
import { Dialog } from '@/components/ui/dialog';
import DateField from '@/components/ui/DateField';
import { NativeSelect } from '@/components/ui/native-select';

export type WalletFilter = { asset: string; platform: string; de: string; until: string };

/** Filtros e ordenação da Carteira (no mobile vira bottom sheet pelo Dialog). */
export function FiltersDialog({ isOpen, onClose, filter, setFiltro, assets, platforms, sortOptions, currentOrder, onChangeSortField, onChangeDirection }: {
  isOpen: boolean;
  onClose: () => void;
  filter: WalletFilter;
  setFiltro: Dispatch<SetStateAction<WalletFilter>>;
  assets: string[];
  platforms: string[];
  sortOptions: { v: string; t: string }[];
  currentOrder: { field: string; dir: 'asc' | 'desc' };
  onChangeSortField: (field: string) => void;
  onChangeDirection: (dir: 'asc' | 'desc') => void;
}) {
  return (
    <Dialog isOpen={isOpen} onClose={onClose} title='Filtros e ordenação' className='max-w-lg'>
      <div className='mt-4 grid gap-3 sm:grid-cols-2'>
        <label className='text-body-2-medium text-text-primary'>
          Ativo
          <NativeSelect className='mt-1' value={filter.asset} onChange={(e) => setFiltro((p) => ({ ...p, asset: e.target.value }))}>
            <option value=''>Todos</option>
            {assets.map((a) => <option key={a} value={a}>{a}</option>)}
          </NativeSelect>
        </label>
        <label className='text-body-2-medium text-text-primary'>
          Plataforma
          <NativeSelect className='mt-1' value={filter.platform} onChange={(e) => setFiltro((p) => ({ ...p, platform: e.target.value }))}>
            <option value=''>Todas</option>
            {platforms.map((a) => <option key={a} value={a}>{a}</option>)}
          </NativeSelect>
        </label>
        <div>
          <span className='mb-1 block text-body-2-medium text-text-primary'>De</span>
          <DateField value={filter.de} onChange={(iso) => setFiltro((p) => ({ ...p, de: iso }))} />
        </div>
        <div>
          <span className='mb-1 block text-body-2-medium text-text-primary'>Até</span>
          <DateField value={filter.until} onChange={(iso) => setFiltro((p) => ({ ...p, until: iso }))} />
        </div>
        <label className='text-body-2-medium text-text-primary'>
          Ordenar por
          <NativeSelect className='mt-1' value={currentOrder.field} onChange={(e) => onChangeSortField(e.target.value)}>
            {sortOptions.map((o) => <option key={o.v} value={o.v}>{o.t}</option>)}
          </NativeSelect>
        </label>
        <label className='text-body-2-medium text-text-primary sm:col-span-2'>
          Direção
          <NativeSelect className='mt-1' value={currentOrder.dir} onChange={(e) => onChangeDirection(e.target.value === 'asc' ? 'asc' : 'desc')}>
            <option value='desc'>Decrescente</option>
            <option value='asc'>Crescente</option>
          </NativeSelect>
        </label>
      </div>
      <p className='mt-3 text-body-2-regular text-text-tertiary'>
        Ativo e plataforma valem para tudo. O período vale só para os lançamentos e
        a ordenação vale para a seção que abriu este diálogo.
      </p>
      <div className='mt-5 flex gap-2'>
        <Button variant='secondary' className='flex-1' onClick={() => setFiltro({ asset: '', platform: '', de: '', until: '' })}>Limpar</Button>
        <Button className='flex-1' onClick={onClose}>Aplicar</Button>
      </div>
    </Dialog>
  );
}
