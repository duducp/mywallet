'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { WadOfMoneyLinear, WalletLinear } from 'solar-icon-set';
import { destinoRetorno } from '@/lib/retorno';
import { PageHeader } from '@/components/ui/page-header';
import { SegmentedControl } from '@/components/ui/segmented-control';
import FormLancamento from '@/components/FormLancamento';
import EntryForm from '@/components/finance/EntryForm';

type Aba = 'cripto' | 'dinheiro';

const abaDe = (valor: string | null): Aba => (valor === 'dinheiro' ? 'dinheiro' : 'cripto');

// Um só fluxo de cadastro: abas trocam entre o lançamento de cripto e a
// movimentação de dinheiro sem sair da página.
export default function NovoLancamento() {
  const router = useRouter();
  const params = useSearchParams();
  const aba = abaDe(params.get('aba'));
  const de = params.get('de');
  // Aberto a partir da Carteira, o formulário volta para lá; nesse caso a seta
  // faz sentido também no desktop.
  const veioDaCarteira = !!de && de.startsWith('/carteira');

  function mudarAba(nova: Aba) {
    if (nova === aba) return;
    const proxima = new URLSearchParams(params.toString());
    if (nova === 'dinheiro') proxima.set('aba', 'dinheiro');
    else proxima.delete('aba');
    const busca = proxima.toString();
    router.replace(`/nova${busca ? `?${busca}` : ''}`, { scroll: false });
  }

  return (
    <div className='pb-4'>
      <PageHeader
        titulo='Novo lançamento'
        subtitulo='Cripto ou dinheiro, no mesmo lugar'
        voltar
        voltarNoDesktop={!veioDaCarteira}
        onVoltar={() => router.push(destinoRetorno(de, aba === 'dinheiro' ? '/carteira?aba=dinheiro' : '/'))}
      />

      <div className='mb-4'>
        <SegmentedControl
          rotulo='O que registrar'
          valor={aba}
          onChange={mudarAba}
          expandir
          opcoes={[
            { valor: 'cripto', rotulo: 'Cripto', icone: WalletLinear },
            { valor: 'dinheiro', rotulo: 'Dinheiro', icone: WadOfMoneyLinear },
          ]}
        />
      </div>

      {aba === 'dinheiro' ? <EntryForm ocultarCabecalho /> : <FormLancamento ocultarCabecalho />}
    </div>
  );
}
