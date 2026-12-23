'use client';

import { useCallback, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { WadOfMoneyLinear, WalletLinear } from 'solar-icon-set';
import { returnDestination } from '@/lib/return-to';
import { PageHeader } from '@/components/ui/page-header';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { DiscardConfirm } from '@/components/ui/discard-confirm';
import TransactionForm from '@/components/wallet/TransactionForm';
import EntryForm from '@/components/finance/EntryForm';

type Tab = 'crypto' | 'money';

const tabFrom = (value: string | null): Tab => (value === 'crypto' ? 'crypto' : 'money');

// Um só fluxo de cadastro: abas trocam entre o lançamento de cripto e a
// movimentação de dinheiro sem sair da página.
export default function NewEntry() {
  const router = useRouter();
  const params = useSearchParams();
  const tab = tabFrom(params.get('tab'));
  const de = params.get('from');
  // Aberto a partir da Carteira, o formulário volta para lá; nesse caso a seta
  // faz sentido também no desktop.
  const cameFromWallet = !!de && de.startsWith('/wallet');

  const [dirty, setSujo] = useState(false);
  const [pending, setPendente] = useState<(() => void) | null>(null);

  // Toda saída (voltar, cancelar ou trocar de aba) passa por aqui: com dados
  // preenchidos, pergunta antes de descartá-los.
  const requestExit = useCallback((action: () => void) => {
    if (!dirty) { action(); return; }
    setPendente(() => action);
  }, [dirty]);

  const defaultDestination = tab === 'money' ? '/wallet?tab=money' : '/';
  const exit = () => requestExit(() => router.push(returnDestination(de, defaultDestination)));

  function switchTab(newItem: Tab) {
    if (newItem === tab) return;
    requestExit(() => {
      setSujo(false);
      const nextItem = new URLSearchParams(params.toString());
      if (newItem === 'crypto') nextItem.set('tab', 'crypto');
      else nextItem.delete('tab');
      const search = nextItem.toString();
      router.replace(`/new${search ? `?${search}` : ''}`, { scroll: false });
    });
  }

  const confirming = pending != null;

  return (
    <div className='pb-4'>
      <PageHeader
        title='Novo lançamento'
        subtitle='Dinheiro ou cripto, no mesmo lugar'
        back
        backOnDesktop={!cameFromWallet}
        onBack={exit}
      />

      <div className='mb-4'>
        <SegmentedControl
          label='O que registrar'
          value={tab}
          onChange={switchTab}
          expand
          options={[
            { value: 'money', label: 'Dinheiro', icon: WadOfMoneyLinear },
            { value: 'crypto', label: 'Cripto', icon: WalletLinear },
          ]}
        />
      </div>

      {tab === 'money' ? (
        <EntryForm hideHeader onDirtyChange={setSujo} onExit={exit} />
      ) : (
        <TransactionForm hideHeader onDirtyChange={setSujo} onExit={exit} />
      )}

      <DiscardConfirm
        isOpen={confirming}
        title={tab === 'money' ? 'Descartar movimentação?' : 'Descartar lançamento?'}
        onContinue={() => setPendente(null)}
        onDiscard={() => {
          const action = pending;
          setPendente(null);
          action?.();
        }}
      />
    </div>
  );
}
