'use client';

import { useCallback, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { WadOfMoneyLinear, WalletLinear } from 'solar-icon-set';
import { destinoRetorno } from '@/lib/retorno';
import { PageHeader } from '@/components/ui/page-header';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { ConfirmarDescarte } from '@/components/ui/confirmar-descarte';
import FormLancamento from '@/components/carteira/FormLancamento';
import EntryForm from '@/components/finance/EntryForm';

type Aba = 'cripto' | 'dinheiro';

const abaDe = (valor: string | null): Aba => (valor === 'cripto' ? 'cripto' : 'dinheiro');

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

  const [sujo, setSujo] = useState(false);
  const [pendente, setPendente] = useState<(() => void) | null>(null);

  // Toda saída (voltar, cancelar ou trocar de aba) passa por aqui: com dados
  // preenchidos, pergunta antes de descartá-los.
  const pedirSaida = useCallback((acao: () => void) => {
    if (!sujo) { acao(); return; }
    setPendente(() => acao);
  }, [sujo]);

  const destinoPadrao = aba === 'dinheiro' ? '/carteira?aba=dinheiro' : '/';
  const sair = () => pedirSaida(() => router.push(destinoRetorno(de, destinoPadrao)));

  function trocarAba(nova: Aba) {
    if (nova === aba) return;
    pedirSaida(() => {
      setSujo(false);
      const proxima = new URLSearchParams(params.toString());
      if (nova === 'cripto') proxima.set('aba', 'cripto');
      else proxima.delete('aba');
      const busca = proxima.toString();
      router.replace(`/nova${busca ? `?${busca}` : ''}`, { scroll: false });
    });
  }

  const confirmando = pendente != null;

  return (
    <div className='pb-4'>
      <PageHeader
        titulo='Novo lançamento'
        subtitulo='Dinheiro ou cripto, no mesmo lugar'
        voltar
        voltarNoDesktop={!veioDaCarteira}
        onVoltar={sair}
      />

      <div className='mb-4'>
        <SegmentedControl
          rotulo='O que registrar'
          valor={aba}
          onChange={trocarAba}
          expandir
          opcoes={[
            { valor: 'dinheiro', rotulo: 'Dinheiro', icone: WadOfMoneyLinear },
            { valor: 'cripto', rotulo: 'Cripto', icone: WalletLinear },
          ]}
        />
      </div>

      {aba === 'dinheiro' ? (
        <EntryForm ocultarCabecalho onSujoChange={setSujo} onSair={sair} />
      ) : (
        <FormLancamento ocultarCabecalho onSujoChange={setSujo} onSair={sair} />
      )}

      <ConfirmarDescarte
        aberto={confirmando}
        titulo={aba === 'dinheiro' ? 'Descartar movimentação?' : 'Descartar lançamento?'}
        onContinuar={() => setPendente(null)}
        onDescartar={() => {
          const acao = pendente;
          setPendente(null);
          acao?.();
        }}
      />
    </div>
  );
}
