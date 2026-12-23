'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AddCircleLinear, DocumentTextLinear, FilterLinear } from 'solar-icon-set';
import type { Lancamento } from '@/lib/supabase';
import { EPS, totalLancamento, type Posicao } from '@/lib/carteira';
import { fmtData } from '@/lib/util';
import { useDadosCarteira } from '@/lib/use-carteira';
import { comRetorno } from '@/lib/retorno';
import { ChipFiltro } from '@/components/ui/chip-filtro';
import { Button } from '@/components/base/buttons/button';
import { PageHeader } from '@/components/ui/page-header';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Skeleton, SkeletonLinhas } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { IconeBotao } from '@/components/ui/icone-botao';
import { DataView } from '@/components/ui/data-view';
import { ErroCargaCarteira } from '@/components/carteira/erro-carga-carteira';
import { useShell } from '@/components/shell/shell-context';
import Finance from '@/components/finance/Finance';
import { ListaAtivos } from '@/components/carteira/ListaAtivos';
import { CryptoMonthSummary } from '@/components/carteira/CryptoMonthSummary';
import { CartaoLancamento } from '@/components/carteira/cartao-lancamento';
import { useColunasLancamentos } from '@/components/carteira/colunas-lancamentos';
import { DialogoFiltros, type FiltroCarteira } from '@/components/carteira/dialogo-filtros';
import { DialogoApagarLancamento } from '@/components/carteira/dialogo-apagar';
import { DialogoDetalheLancamento, DialogoDetalhePosicao } from '@/components/carteira/dialogos-detalhe';

type Aba = 'cripto' | 'dinheiro';
// Dinheiro é a aba inicial; `posicoes` e `lancamentos` são URLs antigas de Cripto.
const abaDe = (url: string | null): Aba =>
  url === 'cripto' || url === 'lancamentos' || url === 'posicoes' ? 'cripto' : 'dinheiro';
type SecaoOrdem = 'posicoes' | 'lancamentos';
type Dir = 'asc' | 'desc';
type CampoL = 'data' | 'numero' | 'valor' | 'resultado' | 'cotacao' | 'quantidade';
type CampoP = 'custo' | 'lucro' | 'cotacao' | 'saldo' | 'ativo';

const FILTRO_VAZIO: FiltroCarteira = { ativo: '', plataforma: '', de: '', ate: '' };
// A lista é renderizada em blocos; os cálculos continuam usando todos os
// lançamentos (custo médio e realizado).
const PAGINA_LANCAMENTOS = 50;
const OPCOES_L: { v: CampoL; t: string }[] = [
  { v: 'data', t: 'Data' },
  { v: 'numero', t: 'Número' },
  { v: 'valor', t: 'Valor investido/recebido' },
  { v: 'resultado', t: 'Resultado' },
  { v: 'cotacao', t: 'Cotação' },
  { v: 'quantidade', t: 'Quantidade' },
];
const OPCOES_P: { v: CampoP; t: string }[] = [
  { v: 'custo', t: 'Valor investido' },
  { v: 'lucro', t: 'Resultado' },
  { v: 'cotacao', t: 'Cotação' },
  { v: 'saldo', t: 'Quantidade' },
  { v: 'ativo', t: 'Ativo' },
];

// vazios ficam sempre no fim, qualquer que seja a direção
function comparar(a: number | string | null, b: number | string | null, dir: Dir): number {
  if (a == null && b == null) return 0;
  if (a == null) return 1;
  if (b == null) return -1;
  const r = a < b ? -1 : a > b ? 1 : 0;
  return dir === 'asc' ? r : -r;
}

export default function Carteira() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const abaUrl = searchParams.get('aba');
  const { abrirChat } = useShell();
  const { lancs, posicoes, resultado, series7d, carregando, erroCarga, carregar } = useDadosCarteira();
  const [aba, setAba] = useState<Aba>(() => abaDe(abaUrl));
  const [filtro, setFiltro] = useState<FiltroCarteira>(FILTRO_VAZIO);
  const [visiveisL, setVisiveisL] = useState(PAGINA_LANCAMENTOS);
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  const [ordemL, setOrdemL] = useState<{ campo: CampoL; dir: Dir }>({ campo: 'data', dir: 'desc' });
  const [ordemP, setOrdemP] = useState<{ campo: CampoP; dir: Dir }>({ campo: 'custo', dir: 'desc' });
  // Qual seção o diálogo de filtros e o botão Ordem estão editando.
  const [secaoOrdem, setSecaoOrdem] = useState<SecaoOrdem>('posicoes');
  const [apagarAlvo, setApagarAlvo] = useState<Lancamento | null>(null);
  const [detalheLanc, setDetalheLanc] = useState<Lancamento | null>(null);
  const [detalhePos, setDetalhePos] = useState<Posicao | null>(null);

  // Mantém a aba sincronizada com a URL (Ativos / Lançamentos / Dinheiro).
  useEffect(() => {
    setAba(abaDe(abaUrl));
  }, [abaUrl]);

  // Filtro ou ordenação novos voltam para o primeiro bloco da lista.
  useEffect(() => {
    setVisiveisL(PAGINA_LANCAMENTOS);
  }, [filtro, ordemL]);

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

  const ativos = useMemo(() => [...new Set(lancs.map((l) => l.simbolo))].sort(), [lancs]);
  const plataformas = useMemo(() => [...new Set(lancs.map((l) => l.plataforma))].sort(), [lancs]);

  const passaAP = (s: string, p: string) => (!filtro.ativo || s === filtro.ativo) && (!filtro.plataforma || p === filtro.plataforma);
  const nFiltros = [filtro.ativo, filtro.plataforma, filtro.de, filtro.ate].filter(Boolean).length;

  // lista de lançamentos: o período vale só aqui
  const lista = useMemo(() => {
    const chave = (l: Lancamento): number | string | null => {
      switch (ordemL.campo) {
        case 'data': return l.data;
        case 'numero': return l.numero ?? null;
        case 'valor': return totalLancamento(l);
        case 'resultado': return l.tipo === 'venda' ? (resultado.get(l.id) ?? null) : null;
        case 'cotacao': return l.cotacao;
        default: return l.quantidade;
      }
    };
    return lancs
      .filter((l) => passaAP(l.simbolo, l.plataforma) && (!filtro.de || l.data >= filtro.de) && (!filtro.ate || l.data <= filtro.ate))
      .sort((a, b) =>
        comparar(chave(a), chave(b), ordemL.dir) ||
        comparar(a.data, b.data, 'desc') ||
        comparar(a.numero ?? 0, b.numero ?? 0, 'desc'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lancs, filtro, ordemL, resultado]);

  const listaVisivel = useMemo(
    () => lista.slice(0, visiveisL),
    [lista, visiveisL],
  );

  const posAP = useMemo(
    () => posicoes.filter((p) => passaAP(p.simbolo, p.plataforma)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [posicoes, filtro]
  );
  const abertas = useMemo(() => {
    const chave = (p: Posicao): number | string | null =>
      ordemP.campo === 'custo' ? p.custo
        : ordemP.campo === 'lucro' ? p.lucro
        : ordemP.campo === 'cotacao' ? p.cotacao
        : ordemP.campo === 'saldo' ? p.saldo
        : p.simbolo;
    return posAP.filter((p) => Math.abs(p.saldo) > EPS).sort((a, b) => comparar(chave(a), chave(b), ordemP.dir));
  }, [posAP, ordemP]);

  const semCot = abertas.length - abertas.filter((p) => p.valorAtual != null).length;
  const temSaldo = posicoes.some((p) => Math.abs(p.saldo) > EPS);
  const semDados = erroCarga && lancs.length === 0;

  const opcoesOrdem = secaoOrdem === 'lancamentos' ? OPCOES_L : OPCOES_P;
  const ordemAtual = secaoOrdem === 'lancamentos' ? ordemL : ordemP;
  function mudarCampoOrdem(campo: string) {
    if (secaoOrdem === 'lancamentos') setOrdemL((o) => ({ ...o, campo: campo as CampoL }));
    else setOrdemP((o) => ({ ...o, campo: campo as CampoP }));
  }
  function mudarDirecao(dir: Dir) {
    if (secaoOrdem === 'lancamentos') setOrdemL((o) => ({ ...o, dir }));
    else setOrdemP((o) => ({ ...o, dir }));
  }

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
    <Button
      variant='secondary'
      size='small'
      leadingIcon={FilterLinear}
      onClick={() => { setSecaoOrdem(secao); setFiltrosAbertos(true); }}
      className='rounded-full'
    >
      Filtros{nFiltros > 0 ? ` (${nFiltros})` : ''}
    </Button>
  );

  const acoesNova = (
    <>
      <IconeBotao
        icone={AddCircleLinear}
        rotulo='Novo lançamento'
        onClick={() => router.push(comRetorno('/nova?aba=cripto', deAtual))}
        className='sm:hidden'
      />
      <Button
        size='small'
        leadingIcon={AddCircleLinear}
        className='rounded-full max-sm:hidden'
        onClick={() => router.push(comRetorno('/nova?aba=cripto', deAtual))}
      >
        Nova
      </Button>
    </>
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
        <div className='mb-3 flex flex-wrap gap-1.5'>
          {filtro.ativo && <ChipFiltro onLimpar={() => setFiltro((p) => ({ ...p, ativo: '' }))}>{filtro.ativo}</ChipFiltro>}
          {filtro.plataforma && <ChipFiltro onLimpar={() => setFiltro((p) => ({ ...p, plataforma: '' }))}>{filtro.plataforma}</ChipFiltro>}
          {filtro.de && <ChipFiltro onLimpar={() => setFiltro((p) => ({ ...p, de: '' }))}>de {fmtData(filtro.de)}</ChipFiltro>}
          {filtro.ate && <ChipFiltro onLimpar={() => setFiltro((p) => ({ ...p, ate: '' }))}>até {fmtData(filtro.ate)}</ChipFiltro>}
          <button type='button' onClick={() => setFiltro(FILTRO_VAZIO)} className='px-2 text-caption-1-medium text-text-tertiary underline-offset-2 hover:underline'>
            Limpar tudo
          </button>
        </div>
      )}

      {aba === 'dinheiro' ? (
        <Finance embedded />
      ) : erroCarga && lancs.length === 0 ? (
        <ErroCargaCarteira onTentar={() => carregar(true)} />
      ) : carregando ? (
        <div className='space-y-3' aria-busy>
          <Skeleton className='h-16 w-full rounded-3xl' />
          <SkeletonLinhas linhas={5} />
        </div>
      ) : lancs.length === 0 ? (
        <EmptyState
          icone={AddCircleLinear}
          titulo='Nenhum lançamento ainda'
          descricao='Registre sua primeira compra ou peça ajuda ao assistente.'
        >
          <Button onClick={() => router.push(comRetorno('/nova?aba=cripto', deAtual))} leadingIcon={AddCircleLinear}>Novo lançamento</Button>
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
              <Button onClick={() => router.push(comRetorno('/nova?aba=cripto', deAtual))} leadingIcon={AddCircleLinear}>Novo lançamento</Button>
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
            <div className='mb-3 flex items-center justify-between gap-3'>
              <div className='min-w-0'>
                <h2 className='text-title-3-semibold text-text-primary'>Lançamentos</h2>
                <p className='text-caption-1-regular text-text-tertiary'>
                  {lista.length} {lista.length === 1 ? 'lançamento' : 'lançamentos'}
                </p>
              </div>
              <div className='flex shrink-0 items-center gap-2'>
                {acoesDe('lancamentos')}
                {acoesNova}
              </div>
            </div>

            {lista.length === 0 ? (
              <EmptyState
                icone={FilterLinear}
                titulo='Nada com esses filtros'
                descricao='Ajuste ou limpe os filtros para ver seus lançamentos.'
              >
                <Button variant='secondary' onClick={() => setFiltro(FILTRO_VAZIO)}>Limpar filtros</Button>
              </EmptyState>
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
                {lista.length > visiveisL ? (
                  <div className='mt-3 flex flex-col items-center gap-1.5'>
                    <Button
                      variant='secondary'
                      onClick={() => setVisiveisL((n) => n + PAGINA_LANCAMENTOS)}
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
