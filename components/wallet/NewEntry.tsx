'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { WadOfMoneyLinear, WalletLinear } from 'solar-icon-set';
import { returnDestination } from '@/lib/return-to';
import { PageHeader } from '@/components/ui/page-header';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { useExitGuard } from '@/components/ui/use-exit-guard';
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

  const { setDirty, requestExit, dialog } = useExitGuard(
    tab === 'money' ? 'Descartar movimentação?' : 'Descartar lançamento?',
  );

  const defaultDestination = tab === 'money' ? '/wallet?tab=money' : '/';
  const exit = () => requestExit(() => router.push(returnDestination(de, defaultDestination)));

  function switchTab(newItem: Tab) {
    if (newItem === tab) return;
    requestExit(() => {
      setDirty(false);
      const nextItem = new URLSearchParams(params.toString());
      if (newItem === 'crypto') nextItem.set('tab', 'crypto');
      else nextItem.delete('tab');
      // Valem só para o formulário que está saindo (`type` existe nos dois).
      for (const key of ['type', 'direction', 'symbol', 'platform', 'repeat']) nextItem.delete(key);
      const search = nextItem.toString();
      router.replace(`/new${search ? `?${search}` : ''}`, { scroll: false });
    });
  }

  return (
    <div className='pb-4'>
      <PageHeader
        title='Novo lançamento'
        subtitle='Dinheiro ou cripto, no mesmo lugar'
        back
        backOnDesktop={!cameFromWallet}
        onBack={exit}
        assistant={false}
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
        <EntryForm hideHeader onDirtyChange={setDirty} onExit={exit} />
      ) : (
        <TransactionForm hideHeader onDirtyChange={setDirty} onExit={exit} />
      )}

      {dialog}
    </div>
  );
}
