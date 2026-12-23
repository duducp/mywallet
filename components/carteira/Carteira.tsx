'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AddCircleLinear, DocumentTextLinear, FilterLinear } from 'solar-icon-set';
import { EPS, type Lancamento, type Posicao } from '@/lib/carteira';
import { fmtData } from '@/lib/formato';
import { useDadosCarteira } from '@/lib/use-carteira';
import { comRetorno } from '@/lib/retorno';
import { ChipFiltro } from '@/components/ui/chip-filtro';
import { Button } from '@/components/base/buttons/button';
import { PageHeader } from '@/components/ui/page-header';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { SkeletonLista } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { IconeBotao } from '@/components/ui/icone-botao';
import { DataView } from '@/components/ui/data-view';
import { BotaoFiltros, BotaoNova, CabecalhoLista, contar, FiltrosAtivos, VazioFiltros } from '@/components/ui/cabecalho-lista';
import { ErroCargaCarteira } from '@/components/carteira/erro-carga-carteira';
import { useShell } from '@/components/shell/shell-context';
import Finance from '@/components/finance/Finance';
import { ListaAtivos } from '@/components/carteira/ListaAtivos';
import { CryptoMonthSummary } from '@/components/carteira/CryptoMonthSummary';
import { CartaoLancamento } from '@/components/carteira/cartao-lancamento';
import { useColunasLancamentos } from '@/components/carteira/colunas-lancamentos';
import { DialogoFiltros } from '@/components/carteira/dialogo-filtros';
import { DialogoApagarLancamento } from '@/components/carteira/dialogo-apagar';
import { DialogoDetalheLancamento, DialogoDetalhePosicao } from '@/components/carteira/dialogos-detalhe';
import { FILTRO_VAZIO, useListaCarteira, type SecaoOrdem } from '@/components/carteira/use-lista-carteira';

type Aba = 'cripto' | 'dinheiro';
// Dinheiro é a aba inicial; `posicoes` e `lancamentos` são URLs antigas de Cripto.
const abaDe = (url: string | null): Aba =>
  url === 'cripto' || url === 'lancamentos' || url === 'posicoes' ? 'cripto' : 'dinheiro';

export default function Carteira() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const abaUrl = searchParams.get('aba');
  const { abrirChat } = useShell();
  const { lancs, posicoes, resultado, series7d, carregando, erroCarga, carregar } = useDadosCarteira();
  const [aba, setAba] = useState<Aba>(() => abaDe(abaUrl));
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  const [apagarAlvo, setApagarAlvo] = useState<Lancamento | null>(null);
  const [detalheLanc, setDetalheLanc] = useState<Lancamento | null>(null);
  const [detalhePos, setDetalhePos] = useState<Posicao | null>(null);
  const {
    filtro, setFiltro, nFiltros, ativos, plataformas,
    lista, listaVisivel, temMais, carregarMais, abertas, semCot,
    setSecaoOrdem, opcoesOrdem, ordemAtual, mudarCampoOrdem, mudarDirecao,
  } = useListaCarteira(lancs, posicoes, resultado);

  // Mantém a aba sincronizada com a URL (Ativos / Lançamentos / Dinheiro).
  useEffect(() => {
    setAba(abaDe(abaUrl));
  }, [abaUrl]);

  // Deixa as telas mais usadas pré-carregadas para a navegação parecer instantânea.
  useEffect(() => {
    router.prefetch('/nova?aba=cripto');
    router.prefetch('/analise');
    router.prefetch('/conta');
    router.prefetch('/');
  }, [router]);

  const deAtual = aba === 'dinheiro' ? '/carteira?aba=dinheiro' : '/carteira?aba=cripto';

  function mudarAba(nova: Aba) {
    if (nova === aba) return;
    setAba(nova);
    router.push(nova === 'cripto' ? '/carteira?aba=cripto' : '/carteira', { scroll: false });
  }

  const temSaldo = posicoes.some((p) => Math.abs(p.saldo) > EPS);
  const semDados = erroCarga && lancs.length === 0;
  const novoLancamento = () => router.push(comRetorno('/nova?aba=cripto', deAtual));

  const irVender = (simbolo: string, plataforma: string) => {
    const q = new URLSearchParams({ tipo: 'venda', simbolo, plataforma, de: deAtual });
    router.push(`/nova?${q.toString()}`);
  };

  function expandirLancamento(l: Lancamento) {
    setDetalheLanc(null);
    router.push(comRetorno(`/detalhes?tipo=lancamento&id=${encodeURIComponent(l.id)}`, deAtual));
  }

  function editarLancamento(l: Lancamento) {
    setDetalheLanc(null);
    router.push(comRetorno('/editar/' + l.id, deAtual));
  }

  function apagarLancamento(l: Lancamento) {
    setDetalheLanc(null);
    setApagarAlvo(l);
  }

  function expandirPosicao(p: Posicao) {
    const q = new URLSearchParams({ tipo: 'posicao', simbolo: p.simbolo, plataforma: p.plataforma });
    setDetalhePos(null);
    router.push(comRetorno('/detalhes?' + q.toString(), deAtual));
  }

  function venderPosicao(p: Posicao) {
    setDetalhePos(null);
    irVender(p.simbolo, p.plataforma);
  }

  const colunasLanc = useColunasLancamentos(resultado);
  const acoesDe = (secao: SecaoOrdem) => (
    <BotaoFiltros ativos={nFiltros} onClick={() => { setSecaoOrdem(secao); setFiltrosAbertos(true); }} />
  );

  return (
    <div className='pb-4'>
      <PageHeader
        titulo='Carteira'
        subtitulo='Suas posições de cripto e o seu dinheiro em um só lugar'
        acoes={
          <IconeBotao
            icone={DocumentTextLinear}
            rotulo='Relatório anual'
            onClick={() => router.push('/relatorio')}
          />
        }
      />

      {!carregando && !semDados && semCot > 0 && aba !== 'dinheiro' && (
        <p className='mb-3 text-body-2-regular text-text-tertiary'>
          {semCot} ativo(s) sem cotação. O preço aparece quando a CoinGecko reconhece o identificador do ativo.
        </p>
      )}

      <div className='mb-3'>
        <SegmentedControl
          rotulo='Seção da carteira'
          valor={aba}
          onChange={mudarAba}
          className='w-full sm:w-auto'
          opcoes={[
            { valor: 'dinheiro', rotulo: 'Dinheiro' },
            { valor: 'cripto', rotulo: 'Cripto' },
          ]}
        />
      </div>

      {nFiltros > 0 && aba !== 'dinheiro' && (
        <FiltrosAtivos onLimparTudo={() => setFiltro(FILTRO_VAZIO)}>
          {filtro.ativo && <ChipFiltro onLimpar={() => setFiltro((p) => ({ ...p, ativo: '' }))}>{filtro.ativo}</ChipFiltro>}
          {filtro.plataforma && <ChipFiltro onLimpar={() => setFiltro((p) => ({ ...p, plataforma: '' }))}>{filtro.plataforma}</ChipFiltro>}
          {filtro.de && <ChipFiltro onLimpar={() => setFiltro((p) => ({ ...p, de: '' }))}>de {fmtData(filtro.de)}</ChipFiltro>}
          {filtro.ate && <ChipFiltro onLimpar={() => setFiltro((p) => ({ ...p, ate: '' }))}>até {fmtData(filtro.ate)}</ChipFiltro>}
        </FiltrosAtivos>
      )}

      {aba === 'dinheiro' ? (
        <Finance embedded />
      ) : erroCarga && lancs.length === 0 ? (
        <ErroCargaCarteira onTentar={() => carregar(true)} />
      ) : carregando ? (
        <SkeletonLista />
      ) : lancs.length === 0 ? (
        <EmptyState
          icone={AddCircleLinear}
          titulo='Nenhum lançamento ainda'
          descricao='Registre sua primeira compra ou peça ajuda ao assistente.'
        >
          <Button onClick={novoLancamento} leadingIcon={AddCircleLinear}>Novo lançamento</Button>
          <Button variant='secondary' onClick={abrirChat}>Falar com o assistente</Button>
        </EmptyState>
      ) : (
        <div className='space-y-6'>
          <CryptoMonthSummary lancs={lancs} resultado={resultado} />

          {abertas.length === 0 ? (
            <EmptyState
              icone={FilterLinear}
              titulo={temSaldo ? 'Nada com esses filtros' : 'Você não tem saldo em nenhum ativo'}
              descricao={temSaldo ? 'Ajuste os filtros para ver suas posições.' : 'Registre uma compra para começar a acompanhar suas posições.'}
            >
              <Button onClick={novoLancamento} leadingIcon={AddCircleLinear}>Novo lançamento</Button>
            </EmptyState>
          ) : (
            <ListaAtivos
              posicoes={abertas}
              series7d={series7d}
              plataformas={plataformas}
              plataformaAtiva={filtro.plataforma}
              onFiltrarPlataforma={(nome) => setFiltro((p) => ({ ...p, plataforma: p.plataforma === nome ? '' : nome }))}
              onAbrir={setDetalhePos}
              acoes={acoesDe('posicoes')}
            />
          )}

          <section aria-label='Lançamentos'>
            <CabecalhoLista
              titulo='Lançamentos'
              contagem={contar(lista.length, 'lançamento', 'lançamentos')}
              acoes={<>{acoesDe('lancamentos')}<BotaoNova rotulo='Novo lançamento' onClick={novoLancamento} /></>}
            />

            {lista.length === 0 ? (
              <VazioFiltros descricao='Ajuste ou limpe os filtros para ver seus lançamentos.' onLimpar={() => setFiltro(FILTRO_VAZIO)} />
            ) : (
              <>
                <DataView
                  itens={listaVisivel}
                  colunas={colunasLanc}
                  chave={(l) => l.id}
                  onItemClick={(l) => setDetalheLanc(l)}
                  rotuloItem={(l) => `Ver detalhes do lançamento #${l.numero ?? '-'} de ${l.simbolo}`}
                  card={(l) => <CartaoLancamento lancamento={l} resultado={resultado.get(l.id) ?? null} />}
                />
                {temMais ? (
                  <div className='mt-3 flex flex-col items-center gap-1.5'>
                    <Button
                      variant='secondary'
                      onClick={carregarMais}
                    >
                      Carregar mais
                    </Button>
                    <span className='text-caption-1-regular text-text-tertiary'>
                      Mostrando {listaVisivel.length} de {lista.length}
                    </span>
                  </div>
                ) : null}
              </>
            )}
          </section>
        </div>
      )}

      <DialogoFiltros
        aberto={filtrosAbertos}
        onFechar={() => setFiltrosAbertos(false)}
        filtro={filtro}
        setFiltro={setFiltro}
        ativos={ativos}
        plataformas={plataformas}
        opcoesOrdem={opcoesOrdem}
        ordemAtual={ordemAtual}
        onMudarCampoOrdem={mudarCampoOrdem}
        onMudarDirecao={mudarDirecao}
      />

      <DialogoApagarLancamento
        lancamento={apagarAlvo}
        onFechar={() => setApagarAlvo(null)}
        onApagado={() => { setApagarAlvo(null); carregar(); }}
      />

      <DialogoDetalheLancamento
        lancamento={detalheLanc}
        resultado={detalheLanc ? (resultado.get(detalheLanc.id) ?? null) : null}
        onFechar={() => setDetalheLanc(null)}
        onExpandir={expandirLancamento}
        onEditar={editarLancamento}
        onApagar={apagarLancamento}
      />

      <DialogoDetalhePosicao
        posicao={detalhePos}
        patrimonio={posicoes.reduce((s, p) => s + (p.valorAtual ?? 0), 0)}
        onFechar={() => setDetalhePos(null)}
        onExpandir={expandirPosicao}
        onVender={venderPosicao}
      />
    </div>
  );
}
