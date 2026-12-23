'use client';

import { Button } from '@/components/base/buttons/button';
import { Dialog } from '@/components/ui/dialog';
import { SelectNativo } from '@/components/ui/select-nativo';

export type OrdemDinheiro = 'recentes' | 'antigas';

/** Filtros e ordenação da aba Dinheiro, no mesmo formato do diálogo da Cripto. */
export function DialogoFiltrosDinheiro({ aberto, onFechar, conta, setConta, contas, ordem, setOrdem }: {
  aberto: boolean;
  onFechar: () => void;
  conta: string;
  setConta: (conta: string) => void;
  contas: string[];
  ordem: OrdemDinheiro;
  setOrdem: (ordem: OrdemDinheiro) => void;
}) {
  return (
    <Dialog aberto={aberto} onFechar={onFechar} titulo='Filtros e ordenação' className='max-w-lg'>
      <div className='mt-4 grid gap-3 sm:grid-cols-2'>
        <label className='text-body-2-medium text-text-primary sm:col-span-2'>
          Conta
          <SelectNativo
            className='mt-1'
            value={conta}
            onChange={(e) => setConta(e.target.value)}
          >
            <option value=''>Todas</option>
            {contas.map((nome) => <option key={nome} value={nome}>{nome}</option>)}
          </SelectNativo>
        </label>
        <label className='text-body-2-medium text-text-primary sm:col-span-2'>
          Ordenar por
          <SelectNativo
            className='mt-1'
            value={ordem}
            onChange={(e) => setOrdem(e.target.value === 'antigas' ? 'antigas' : 'recentes')}
          >
            <option value='recentes'>Mais recentes</option>
            <option value='antigas'>Mais antigas</option>
          </SelectNativo>
        </label>
      </div>
      <p className='mt-3 text-body-2-regular text-text-tertiary'>
        Entradas, saídas e transferências ficam no seletor acima da lista.
      </p>
      <div className='mt-5 flex gap-2'>
        <Button
          variant='secondary'
          className='flex-1'
          onClick={() => { setConta(''); setOrdem('recentes'); }}
        >
          Limpar
        </Button>
        <Button className='flex-1' onClick={onFechar}>Aplicar</Button>
      </div>
    </Dialog>
  );
}
