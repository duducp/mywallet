'use client';

import { Button } from '@/components/base/buttons/button';
import { Dialog } from '@/components/ui/dialog';
import { NativeSelect } from '@/components/ui/native-select';

export type MoneyOrder = 'recentes' | 'antigas';

/** Filtros e ordenação da aba Dinheiro, no mesmo formato do diálogo da Cripto. */
export function MoneyFiltersDialog({ isOpen, onClose, account, setConta, accounts, category, setCategory, categories, order, setOrdem }: {
  isOpen: boolean;
  onClose: () => void;
  account: string;
  setConta: (account: string) => void;
  accounts: string[];
  category: string;
  setCategory: (category: string) => void;
  categories: string[];
  order: MoneyOrder;
  setOrdem: (order: MoneyOrder) => void;
}) {
  return (
    <Dialog isOpen={isOpen} onClose={onClose} title='Filtros e ordenação' className='max-w-lg'>
      <div className='mt-4 grid gap-3 sm:grid-cols-2'>
        <label className='text-body-2-medium text-text-primary sm:col-span-2'>
          Conta
          <NativeSelect
            className='mt-1'
            value={account}
            onChange={(e) => setConta(e.target.value)}
          >
            <option value=''>Todas</option>
            {accounts.map((name) => <option key={name} value={name}>{name}</option>)}
          </NativeSelect>
        </label>
        <label className='text-body-2-medium text-text-primary sm:col-span-2'>
          Categoria
          <NativeSelect className='mt-1' value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value=''>Todas</option>
            {categories.map((name) => <option key={name} value={name}>{name}</option>)}
          </NativeSelect>
        </label>
        <label className='text-body-2-medium text-text-primary sm:col-span-2'>
          Ordenar por
          <NativeSelect
            className='mt-1'
            value={order}
            onChange={(e) => setOrdem(e.target.value === 'antigas' ? 'antigas' : 'recentes')}
          >
            <option value='recentes'>Mais recentes</option>
            <option value='antigas'>Mais antigas</option>
          </NativeSelect>
        </label>
      </div>
      <p className='mt-3 text-body-2-regular text-text-tertiary'>
        Entradas, saídas e transferências ficam nos botões acima da lista.
      </p>
      <div className='mt-5 flex gap-2'>
        <Button
          variant='secondary'
          className='flex-1'
          onClick={() => { setConta(''); setCategory(''); setOrdem('recentes'); }}
        >
          Limpar
        </Button>
        <Button className='flex-1' onClick={onClose}>Aplicar</Button>
      </div>
    </Dialog>
  );
}
