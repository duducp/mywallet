'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AddCircleLinear, BillListLinear } from 'solar-icon-set';
import { useFinancialEntries } from '@/lib/use-finance';
import { accountBalances, currentMonth, monthKey, summaryOf, type EntryKind, type FinancialEntry } from '@/lib/finance';
import { fmtData } from '@/lib/formato';
import { comRetorno } from '@/lib/retorno';
import { Button } from '@/components/base/buttons/button';
import { PageHeader } from '@/components/ui/page-header';
import { Surface } from '@/components/ui/surface';
import { Money } from '@/components/ui/money';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { EmptyState } from '@/components/ui/empty-state';
import { SkeletonLista } from '@/components/ui/skeleton';
import { DataView } from '@/components/ui/data-view';
import { EntryDialog } from '@/components/finance/EntryDialog';
import { CartaoMovimentacao } from '@/components/finance/cartao-movimentacao';
import { ContasCard } from '@/components/finance/ContasCard';
import { CaixinhaCard } from '@/components/finance/CaixinhaCard';
import { DialogoDetalheConta } from '@/components/finance/DialogoDetalheConta';
import { DialogoAjustarSaldo } from '@/components/finance/DialogoAjustarSaldo';
import { useColunasMovimentacoes } from '@/components/finance/colunas-movimentacoes';
import { ChipFiltro } from '@/components/ui/chip-filtro';
import { BotaoFiltros, BotaoNova, CabecalhoLista, contar, FiltrosAtivos, VazioFiltros } from '@/components/ui/cabecalho-lista';
import { ResumoMes } from '@/components/finance/ResumoMes';
import { DialogoFiltrosDinheiro, type OrdemDinheiro } from '@/components/finance/dialogo-filtros-dinheiro';

type Filtro = 'all' | EntryKind;

export default function Finance({ embedded = false }: { embedded?: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const { entries, loading, loadError, reload } = useFinancialEntries();
  const [filtro, setFiltro] = useState<Filtro>('all');
  const [conta, setConta] = useState('');
  const [ordem, setOrdem] = useState<OrdemDinheiro>('recentes');
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  const [detalheConta, setDetalheConta] = useState<string | null>(null);
  const [ajusteConta, setAjusteConta] = useState<string | null>(null);
  const [aberta, setAberta] = useState<FinancialEntry | null>(null);

  // Contas conhecidas vêm do próprio histórico (origem e destino).
  const contas = useMemo(() => {
    const nomes = entries
      .flatMap((e) => [e.account, e.account_to])
      .filter((nome): nome is string => typeof nome === 'string' && nome.trim() !== '');
    return [...new Set(nomes)].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [entries]);

  const mesBruto = params.get('month');
  const mes = mesBruto && /^\d{4}-(0[1-9]|1[0-2])$/.test(mesBruto) ? mesBruto : currentMonth();
  const acumulado = useMemo(() => summaryOf(entries).balance, [entries]);
  const saldos = useMemo(() => accountBalances(entries), [entries]);

  function irParaMes(novo: string) {
    const url = embedded ? `/carteira?aba=dinheiro&month=${novo}` : `/finance?month=${novo}`;
    router.replace(url, { scroll: false });
  }

  // O diálogo de filtros só tem a conta; o tipo fica no controle segmentado.
  const nFiltros = conta ? 1 : 0;
  const temFiltro = !!conta || filtro !== 'all';
  const limparFiltros = () => { setFiltro('all'); setConta(''); };

  const visiveis = useMemo(() => {
    const lista = entries
      .filter((e) => monthKey(e.occurred_on) === mes)
      .filter((e) => filtro === 'all' || e.type === filtro)
      .filter((e) => !conta || (e.type === 'transfer' ? e.account === conta || e.account_to === conta : e.account === conta));
    return ordem === 'antigas' ? [...lista].reverse() : lista;
  }, [entries, mes, filtro, conta, ordem]);

  // Número de exibição: posição da movimentação no histórico, do mais antigo
  // para o mais novo (não muda com filtro nem com o mês aberto).
  const numeros = useMemo(() => {
    const ordenadas = [...entries].sort(
      (a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id),
    );
    const mapa = new Map<string, number>();
    ordenadas.forEach((e, i) => mapa.set(e.id, i + 1));
    return mapa;
  }, [entries]);
  const colunas = useColunasMovimentacoes(numeros);

  useEffect(() => {
    router.prefetch('/nova?aba=dinheiro');
    router.prefetch('/');
  }, [router]);

  // Volta para o mês aberto na aba Dinheiro, não só para a aba.
  const retornoDinheiro = embedded ? `/carteira?aba=dinheiro&month=${mes}` : '/carteira?aba=dinheiro';
  const novaMovimentacao = comRetorno('/nova?aba=dinheiro', retornoDinheiro);

  return (
    <div className={embedded ? '' : 'pb-4'}>
      {embedded ? null : (
        <PageHeader
          titulo='Dinheiro'
          subtitulo='Entradas, saídas e transferências do seu dinheiro'
        />
      )}

      <ResumoMes entries={entries} mes={mes} onMudarMes={irParaMes} />

      <CaixinhaCard entries={entries} />

      {saldos.length ? <ContasCard saldos={saldos} ativa={conta} onAbrir={setDetalheConta} /> : null}

      <CabecalhoLista
        titulo='Movimentações'
        contagem={contar(visiveis.length, 'movimentação', 'movimentações')}
        acoes={
          <>
            <BotaoFiltros ativos={nFiltros} onClick={() => setFiltrosAbertos(true)} />
            <BotaoNova rotulo='Nova movimentação' onClick={() => router.push(novaMovimentacao)} />
          </>
        }
      />

      {conta ? (
        <FiltrosAtivos onLimparTudo={filtro !== 'all' ? limparFiltros : undefined}>
          <ChipFiltro onLimpar={() => setConta('')}>{conta}</ChipFiltro>
        </FiltrosAtivos>
      ) : null}

      <SegmentedControl
        rotulo='Filtrar por tipo'
        valor={filtro}
        onChange={setFiltro}
        expandir
        className='w-full sm:w-auto'
        opcoes={[
          { valor: 'all', rotulo: 'Todas' },
          { valor: 'income', rotulo: 'Entradas' },
          { valor: 'expense', rotulo: 'Saídas' },
          { valor: 'transfer', rotulo: 'Transf.', rotuloAcessivel: 'Transferências' },
        ]}
      />

      <div className='mt-4'>
        {loading && !entries.length ? (
          <SkeletonLista />
        ) : loadError && !entries.length ? (
          <EmptyState
            icone={BillListLinear}
            titulo='Não foi possível carregar suas movimentações'
            descricao='Verifique a conexão e tente de novo.'
          >
            <Button variant='secondary' onClick={() => reload(true)}>Tentar de novo</Button>
          </EmptyState>
        ) : !visiveis.length ? (
          temFiltro ? (
            <VazioFiltros descricao='Ajuste ou limpe os filtros para ver suas movimentações.' onLimpar={limparFiltros} />
          ) : (
            <EmptyState
              icone={BillListLinear}
              titulo='Nenhuma movimentação neste mês'
              descricao='Registre uma entrada, saída ou transferência para acompanhar o saldo.'
            >
              <Button leadingIcon={AddCircleLinear} onClick={() => router.push(novaMovimentacao)}>Nova movimentação</Button>
            </EmptyState>
          )
        ) : (
          <div className='flex flex-col gap-4'>
            <DataView
              itens={visiveis}
              colunas={colunas}
              chave={(e) => e.id}
              onItemClick={(e) => setAberta(e)}
              rotuloItem={(e) => `Ver detalhes da movimentação #${numeros.get(e.id) ?? '-'} de ${fmtData(e.occurred_on)}`}
              card={(e) => <CartaoMovimentacao entry={e} numero={numeros.get(e.id)} />}
            />

            <Surface className='flex items-center justify-between gap-2 px-4 py-3'>
              <span className='text-caption-1-regular text-text-tertiary'>Saldo acumulado</span>
              <Money valor={acumulado} className='text-body-2-medium tabular-nums' />
            </Surface>
          </div>
        )}
      </div>

      <EntryDialog
        entry={aberta}
        numero={aberta ? numeros.get(aberta.id) : undefined}
        retorno={retornoDinheiro}
        onFechar={() => setAberta(null)}
        onAtualizada={(descricao) => {
          setAberta((atual) => (atual ? { ...atual, description: descricao } : atual));
          void reload();
        }}
      />

      <DialogoFiltrosDinheiro
        aberto={filtrosAbertos}
        onFechar={() => setFiltrosAbertos(false)}
        conta={conta}
        setConta={setConta}
        contas={contas}
        ordem={ordem}
        setOrdem={setOrdem}
      />

      <DialogoDetalheConta
        conta={detalheConta}
        entries={entries}
        onFechar={() => setDetalheConta(null)}
        onVerMovimentacoes={(nome) => { setConta(nome); setDetalheConta(null); }}
        onAjustar={(nome) => { setAjusteConta(nome); setDetalheConta(null); }}
      />

      <DialogoAjustarSaldo
        conta={ajusteConta}
        saldoAtual={saldos.find((saldo) => saldo.account === ajusteConta)?.balance ?? 0}
        onFechar={() => setAjusteConta(null)}
        onAjustado={() => { setAjusteConta(null); void reload(); }}
      />
    </div>
  );
}
