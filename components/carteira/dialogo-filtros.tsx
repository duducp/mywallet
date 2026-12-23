'use client';

import type { Dispatch, SetStateAction } from 'react';
import { Button } from '@/components/base/buttons/button';
import { Dialog } from '@/components/ui/dialog';
import CampoData from '@/components/ui/CampoData';

export type FiltroCarteira = { ativo: string; plataforma: string; de: string; ate: string };

/** Filtros e ordenação da Carteira (no mobile vira bottom sheet pelo Dialog). */
export function DialogoFiltros({ aberto, onFechar, filtro, setFiltro, ativos, plataformas, opcoesOrdem, ordemAtual, onMudarCampoOrdem, onMudarDirecao }: {
  aberto: boolean;
  onFechar: () => void;
  filtro: FiltroCarteira;
  setFiltro: Dispatch<SetStateAction<FiltroCarteira>>;
  ativos: string[];
  plataformas: string[];
  opcoesOrdem: { v: string; t: string }[];
  ordemAtual: { campo: string; dir: 'asc' | 'desc' };
  onMudarCampoOrdem: (campo: string) => void;
  onMudarDirecao: (dir: 'asc' | 'desc') => void;
}) {
  return (
    <Dialog aberto={aberto} onFechar={onFechar} titulo='Filtros e ordenação' className='max-w-lg'>
      <div className='mt-4 grid gap-3 sm:grid-cols-2'>
        <label className='text-body-2-medium text-text-primary'>
          Ativo
          <select className='mt-1 h-10 w-full rounded-xl border border-border-button-default bg-background-primary-default px-3 text-body-regular text-text-primary outline-none transition-colors focus-visible:ring-2 focus-visible:ring-border-focus-ring' value={filtro.ativo} onChange={(e) => setFiltro((p) => ({ ...p, ativo: e.target.value }))}>
            <option value=''>Todos</option>
            {ativos.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </label>
        <label className='text-body-2-medium text-text-primary'>
          Plataforma
          <select className='mt-1 h-10 w-full rounded-xl border border-border-button-default bg-background-primary-default px-3 text-body-regular text-text-primary outline-none transition-colors focus-visible:ring-2 focus-visible:ring-border-focus-ring' value={filtro.plataforma} onChange={(e) => setFiltro((p) => ({ ...p, plataforma: e.target.value }))}>
            <option value=''>Todas</option>
            {plataformas.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </label>
        <div>
          <span className='mb-1 block text-body-2-medium text-text-primary'>De</span>
          <CampoData value={filtro.de} onChange={(iso) => setFiltro((p) => ({ ...p, de: iso }))} />
        </div>
        <div>
          <span className='mb-1 block text-body-2-medium text-text-primary'>Até</span>
          <CampoData value={filtro.ate} onChange={(iso) => setFiltro((p) => ({ ...p, ate: iso }))} />
        </div>
        <label className='text-body-2-medium text-text-primary'>
          Ordenar por
          <select className='mt-1 h-10 w-full rounded-xl border border-border-button-default bg-background-primary-default px-3 text-body-regular text-text-primary outline-none transition-colors focus-visible:ring-2 focus-visible:ring-border-focus-ring' value={ordemAtual.campo} onChange={(e) => onMudarCampoOrdem(e.target.value)}>
            {opcoesOrdem.map((o) => <option key={o.v} value={o.v}>{o.t}</option>)}
          </select>
        </label>
        <label className='text-body-2-medium text-text-primary sm:col-span-2'>
          Direção
          <select className='mt-1 h-10 w-full rounded-xl border border-border-button-default bg-background-primary-default px-3 text-body-regular text-text-primary outline-none transition-colors focus-visible:ring-2 focus-visible:ring-border-focus-ring' value={ordemAtual.dir} onChange={(e) => onMudarDirecao(e.target.value === 'asc' ? 'asc' : 'desc')}>
            <option value='desc'>Decrescente</option>
            <option value='asc'>Crescente</option>
          </select>
        </label>
      </div>
      <p className='mt-3 text-body-2-regular text-text-tertiary'>
        Ativo e plataforma valem para tudo. O período vale só para os lançamentos e
        a ordenação vale para a seção que abriu este diálogo.
      </p>
      <div className='mt-5 flex gap-2'>
        <Button variant='secondary' className='flex-1' onClick={() => setFiltro({ ativo: '', plataforma: '', de: '', ate: '' })}>Limpar</Button>
        <Button className='flex-1' onClick={onFechar}>Aplicar</Button>
      </div>
    </Dialog>
  );
}
