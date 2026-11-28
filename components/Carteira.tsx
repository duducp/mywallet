'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AddCircleLinear, AltArrowDownLinear, AltArrowRightLinear, AltArrowUpLinear, CloseCircleLinear, FilterLinear, MaximizeSquareMinimalisticLinear, MoneyBagLinear, PenLinear, RefreshLinear, TrashBinTrashLinear } from 'solar-icon-set';
import { supabase, type Lancamento } from '@/lib/supabase';
import { EPS, totalLancamento, type Posicao } from '@/lib/carteira';
import { fmtData } from '@/lib/util';
import { useDadosCarteira } from '@/lib/use-carteira';
import { comRetorno } from '@/lib/retorno';
import { ComTooltip, IconeBotao } from '@/components/ui/icone-botao';
import { Button } from '@/components/base/buttons/button';
import { Input } from '@/components/base/input/input';
import IconeCripto from '@/components/IconeCripto';
import CampoData from '@/components/CampoData';
import { PageHeader } from '@/components/ui/page-header';
import { Money } from '@/components/ui/money';
import { Valor } from '@/components/ui/valor';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Dialog } from '@/components/ui/dialog';
import { Skeleton, SkeletonLinhas } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { DataView, type Coluna } from '@/components/ui/data-view';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';
import { useShell } from '@/components/ui/shell-context';
import { ListaAtivos } from '@/components/carteira/ListaAtivos';
import { DadosLancamento, DadosPosicao } from '@/components/Detalhes';
import { useValores } from '@/lib/privacidade';

type Aba = 'lancamentos' | 'posicoes';
type Dir = 'asc' | 'desc';
type CampoL = 'data' | 'numero' | 'valor' | 'resultado' | 'cotacao' | 'quantidade';
type CampoP = 'custo' | 'lucro' | 'cotacao' | 'saldo' | 'ativo';

const FILTRO_VAZIO = { ativo: '', plataforma: '', de: '', ate: '' };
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

const rotuloTipo = (t: string) => (t === 'compra' ? 'Compra' : t === 'venda' ? 'Venda' : 'Ganho');
const badgeTipo = (t: string) => t === 'compra'
  ? 'bg-accent-50 text-accent-700 dark:bg-accent-900/60 dark:text-accent-300'
  : t === 'ganho'
    ? 'bg-state-success-base text-state-success-text'
    : 'bg-background-tertiary-error text-text-error-primary';

function Campo({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div className='min-w-0'>
      <dt className='text-caption-1-regular text-text-tertiary'>{rotulo}</dt>
      <dd className='truncate text-body-2-medium text-text-primary'>{children}</dd>
    </div>
  );
}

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
  const { mostrar } = useToast();
  const v = useValores();
  const { lancs, posicoes, resultado, series7d, carregando, erroCarga, carregar } = useDadosCarteira();
  const [aba, setAba] = useState<Aba>(abaUrl === 'lancamentos' ? 'lancamentos' : 'posicoes');
  const [filtro, setFiltro] = useState(FILTRO_VAZIO);
  const [visiveisL, setVisiveisL] = useState(PAGINA_LANCAMENTOS);
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  const [ordemL, setOrdemL] = useState<{ campo: CampoL; dir: Dir }>({ campo: 'data', dir: 'desc' });
  const [ordemP, setOrdemP] = useState<{ campo: CampoP; dir: Dir }>({ campo: 'custo', dir: 'desc' });
  const [apagarAlvo, setApagarAlvo] = useState<Lancamento | null>(null);
  const [senhaApagar, setSenhaApagar] = useState('');
  const [erroApagar, setErroApagar] = useState('');
  const [apagando, setApagando] = useState(false);
  const [detalheLanc, setDetalheLanc] = useState<Lancamento | null>(null);
  const [detalhePos, setDetalhePos] = useState<Posicao | null>(null);

  // Mantém a aba sincronizada com a navegação inferior (Carteira / Lançamentos).
  useEffect(() => {
    setAba(abaUrl === 'lancamentos' ? 'lancamentos' : 'posicoes');
  }, [abaUrl]);

  // Filtro ou ordenação novos voltam para o primeiro bloco da lista.
  useEffect(() => {
    setVisiveisL(PAGINA_LANCAMENTOS);
  }, [filtro, ordemL]);

  // Deixa as telas mais usadas pré-carregadas para a navegação parecer instantânea.
  useEffect(() => {
    router.prefetch('/nova');
    router.prefetch('/analise');
    router.prefetch('/conta');
    router.prefetch('/');
  }, [router]);

  const deAtual = aba === 'lancamentos' ? '/carteira?aba=lancamentos' : '/carteira';

  function mudarAba(nova: Aba) {
    if (nova === aba) return;
    setAba(nova);
    router.push(nova === 'lancamentos' ? '/carteira?aba=lancamentos' : '/carteira', { scroll: false });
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

  const opcoesOrdem = aba === 'lancamentos' ? OPCOES_L : OPCOES_P;
  const ordemAtual = aba === 'lancamentos' ? ordemL : ordemP;
  function mudarCampoOrdem(v: string) {
    if (aba === 'lancamentos') setOrdemL((o) => ({ ...o, campo: v as CampoL }));
    else setOrdemP((o) => ({ ...o, campo: v as CampoP }));
  }
  function inverterOrdem() {
    const inv = (d: Dir): Dir => (d === 'asc' ? 'desc' : 'asc');
    if (aba === 'lancamentos') setOrdemL((o) => ({ ...o, dir: inv(o.dir) }));
    else setOrdemP((o) => ({ ...o, dir: inv(o.dir) }));
  }

  function apagar(l: Lancamento) {
    setApagarAlvo(l);
    setSenhaApagar('');
    setErroApagar('');
  }

  function cancelarApagar() {
    setApagarAlvo(null);
    setSenhaApagar('');
    setErroApagar('');
  }

  // confirma com a senha antes de apagar
  async function confirmarApagar() {
    if (!apagarAlvo || apagando) return;
    setErroApagar('');
    if (!senhaApagar) { setErroApagar('Digite sua senha.'); return; }
    setApagando(true);
    const { data: u } = await supabase.auth.getUser();
    const email = u.user?.email;
    if (!email) { setErroApagar('Sessão inválida.'); setApagando(false); return; }
    const { error: eSenha } = await supabase.auth.signInWithPassword({ email, password: senhaApagar });
    if (eSenha) { setErroApagar('Senha incorreta.'); setApagando(false); return; }
    const { error } = await supabase.from('lancamentos').delete().eq('id', apagarAlvo.id);
    setApagando(false);
    if (error) { setErroApagar(error.message); return; }
    cancelarApagar();
    mostrar('Lançamento apagado.', 'sucesso');
    carregar();
  }

  const irVender = (simbolo: string, plataforma: string) => {
    const q = new URLSearchParams({ tipo: 'venda', simbolo, plataforma, de: deAtual });
    router.push(`/nova?${q.toString()}`);
  };

  const colunasLanc: Coluna<Lancamento>[] = [
    { chave: 'numero', titulo: '#', render: (l) => <span className='text-text-tertiary'>{l.numero ?? '-'}</span> },
    { chave: 'data', titulo: 'Data', render: (l) => fmtData(l.data) },
    {
      chave: 'ativo',
      titulo: 'Ativo',
      principal: true,
      render: (l) => (
        <div className='flex items-center gap-2.5'>
          <IconeCripto simbolo={l.simbolo} />
          <div className='min-w-0'>
            <p className='truncate text-body-medium text-text-primary'>{l.nome}</p>
            <p className='truncate text-caption-1-regular text-text-tertiary'>#{l.numero ?? '-'} · {l.simbolo} · {l.plataforma}</p>
          </div>
        </div>
      ),
    },
    {
      chave: 'tipo',
      titulo: 'Tipo',
      render: (l) => (
        <span className={`inline-flex rounded-full px-2.5 py-0.5 text-caption-1-semibold ${badgeTipo(l.tipo)}`}>
          {rotuloTipo(l.tipo)}
        </span>
      ),
    },
    { chave: 'plataforma', titulo: 'Plataforma', render: (l) => l.plataforma },
    { chave: 'quantidade', titulo: 'Quantidade', alinhamento: 'direita', render: (l) => <Valor tipo='qtd' valor={l.quantidade} /> },
    { chave: 'cotacao', titulo: 'Cotação', alinhamento: 'direita', render: (l) => v.brlMercado(l.cotacao) },
    {
      chave: 'valor',
      titulo: 'Valor total',
      alinhamento: 'direita',
      render: (l) => (
        <span className='tabular-nums'>
          <Valor tipo='brl' valor={totalLancamento(l)} />
          {l.taxa > 0 ? <span className='block text-caption-1-regular text-text-tertiary'>taxa <Valor tipo='brl' valor={l.taxa} /></span> : null}
        </span>
      ),
    },
    {
      chave: 'resultado',
      titulo: 'Resultado',
      alinhamento: 'direita',
      render: (l) => {
        const r = resultado.get(l.id) ?? null;
        return l.tipo === 'venda' && r != null ? <Money valor={r} /> : '-';
      },
    },
  ];

  const acoesFiltro = (
    <>
      <Button variant='secondary' size='small' leadingIcon={FilterLinear} onClick={() => setFiltrosAbertos(true)} className='rounded-full'>
        Filtros{nFiltros > 0 ? ` (${nFiltros})` : ''}
      </Button>
      <Button variant='secondary' size='small' leadingIcon={ordemAtual.dir === 'desc' ? AltArrowDownLinear : AltArrowUpLinear} onClick={inverterOrdem} aria-label='Inverter ordenação' className='rounded-full'>
        Ordem
      </Button>
    </>
  );

  return (
    <div className='pb-4'>
      <PageHeader
        titulo='Carteira'
        subtitulo='Posições e lançamentos'
      />

      {!carregando && !semDados && semCot > 0 && (
        <p className='mb-3 text-body-2-regular text-text-tertiary'>
          {semCot} ativo(s) sem cotação. O preço aparece quando a CoinGecko reconhece o identificador do ativo.
        </p>
      )}

      <div className='mb-3'>
        <SegmentedControl
          rotulo='Seção da carteira'
          valor={aba}
          onChange={mudarAba}
          className='w-auto'
          opcoes={[
            { valor: 'posicoes', rotulo: 'Ativos' },
            { valor: 'lancamentos', rotulo: 'Lançamentos' },
          ]}
        />
      </div>

      {aba === 'lancamentos' ? (
        <div className='mb-3 flex items-center justify-end gap-2'>
          {acoesFiltro}
        </div>
      ) : null}

      {nFiltros > 0 && (
        <div className='mb-3 flex flex-wrap gap-1.5'>
          {filtro.ativo && <Chip onLimpar={() => setFiltro((p) => ({ ...p, ativo: '' }))}>{filtro.ativo}</Chip>}
          {filtro.plataforma && <Chip onLimpar={() => setFiltro((p) => ({ ...p, plataforma: '' }))}>{filtro.plataforma}</Chip>}
          {filtro.de && <Chip onLimpar={() => setFiltro((p) => ({ ...p, de: '' }))}>de {fmtData(filtro.de)}</Chip>}
          {filtro.ate && <Chip onLimpar={() => setFiltro((p) => ({ ...p, ate: '' }))}>até {fmtData(filtro.ate)}</Chip>}
          <button type='button' onClick={() => setFiltro(FILTRO_VAZIO)} className='px-2 text-caption-1-medium text-text-tertiary underline-offset-2 hover:underline'>
            Limpar tudo
          </button>
        </div>
      )}

      {erroCarga && lancs.length === 0 ? (
        <EmptyState
          icone={RefreshLinear}
          titulo='Não consegui carregar sua carteira'
          descricao='Verifique sua conexão e tente de novo.'
        >
          <Button onClick={() => carregar(true)} leadingIcon={RefreshLinear}>Tentar de novo</Button>
        </EmptyState>
      ) : carregando ? (
        <div className='space-y-3' aria-busy>
          <Skeleton className='h-16 w-full rounded-3xl' />
          <SkeletonLinhas linhas={5} />
        </div>
      ) : aba === 'lancamentos' ? (
        lista.length === 0 ? (
          <EmptyState
            icone={lancs.length === 0 ? AddCircleLinear : FilterLinear}
            titulo={lancs.length === 0 ? 'Nenhum lançamento ainda' : 'Nada com esses filtros'}
            descricao={lancs.length === 0 ? 'Registre sua primeira compra ou peça ajuda ao assistente.' : 'Ajuste ou limpe os filtros para ver seus lançamentos.'}
          >
            {lancs.length === 0 ? (
              <>
                <Button onClick={() => router.push(comRetorno('/nova', deAtual))} leadingIcon={AddCircleLinear}>Novo lançamento</Button>
                <Button variant='secondary' onClick={abrirChat}>Falar com o assistente</Button>
              </>
            ) : (
              <Button variant='secondary' onClick={() => setFiltro(FILTRO_VAZIO)}>Limpar filtros</Button>
            )}
          </EmptyState>
        ) : (
          <>
            <DataView
              itens={listaVisivel}
              colunas={colunasLanc}
              chave={(l) => l.id}
              onItemClick={(l) => setDetalheLanc(l)}
              rotuloItem={(l) => `Ver detalhes do lançamento #${l.numero ?? '-'} de ${l.simbolo}`}
              card={(l) => {
              const res = resultado.get(l.id) ?? null;
              const total = totalLancamento(l);
              return (
                <article className='rounded-3xl border border-border-button-default bg-background-secondary-default p-4 shadow-card'>
                  <div className='flex items-center justify-between gap-3'>
                    <div className='flex min-w-0 items-center gap-2.5'>
                      <IconeCripto simbolo={l.simbolo} />
                      <div className='min-w-0'>
                        <p className='truncate text-body-medium text-text-primary'>{l.nome}</p>
                        <p className='truncate text-caption-1-regular text-text-tertiary'>#{l.numero ?? '-'} · {l.simbolo} · {l.plataforma}</p>
                      </div>
                    </div>
                    <span className='flex shrink-0 items-center gap-2'>
                      <span className={`inline-flex rounded-full px-2.5 py-0.5 text-caption-1-semibold ${badgeTipo(l.tipo)}`}>
                        {rotuloTipo(l.tipo)}
                      </span>
                      <AltArrowRightLinear size={16} className='text-text-tertiary' aria-hidden />
                    </span>
                  </div>

                  <div className='mt-4 flex items-end justify-between gap-3'>
                    <div className='min-w-0'>
                      <p className='text-caption-1-medium text-text-tertiary'>
                        {l.tipo === 'compra' ? 'Total pago' : l.tipo === 'venda' ? 'Total recebido' : 'Valor de aquisição'}
                      </p>
                      <p className='text-title-2-semibold tabular-nums text-text-primary'><Valor tipo='brl' valor={total} /></p>
                    </div>
                    {l.tipo === 'venda' && res != null ? (
                      <div className='shrink-0 text-right'>
                        <p className='text-caption-1-medium text-text-tertiary'>Resultado</p>
                        <Money valor={res} className='text-body-medium' />
                      </div>
                    ) : null}
                  </div>

                  <dl className='mt-3 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-separator-border pt-3'>
                    <Campo rotulo='Data'>{fmtData(l.data)}</Campo>
                    <Campo rotulo='Quantidade'><Valor tipo='qtd' valor={l.quantidade} /></Campo>
                    <Campo rotulo='Cotação'>{v.brlMercado(l.cotacao)}</Campo>
                    {l.taxa > 0 ? <Campo rotulo='Taxa'><Valor tipo='brl' valor={l.taxa} /></Campo> : null}
                  </dl>
                </article>
              );
            }}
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
        )
      ) : abertas.length === 0 ? (
        <EmptyState
          icone={FilterLinear}
          titulo={temSaldo ? 'Nada com esses filtros' : 'Você não tem saldo em nenhum ativo'}
          descricao={temSaldo ? 'Ajuste os filtros para ver suas posições.' : 'Registre uma compra para começar a acompanhar suas posições.'}
        >
          <Button onClick={() => router.push(comRetorno('/nova', deAtual))} leadingIcon={AddCircleLinear}>Novo lançamento</Button>
        </EmptyState>
      ) : (
        <ListaAtivos
          posicoes={abertas}
          series7d={series7d}
          plataformas={plataformas}
          plataformaAtiva={filtro.plataforma}
          onFiltrarPlataforma={(nome) => setFiltro((p) => ({ ...p, plataforma: p.plataforma === nome ? '' : nome }))}
          onAbrir={setDetalhePos}
          acoes={acoesFiltro}
        />
      )}

      <Dialog aberto={filtrosAbertos} onFechar={() => setFiltrosAbertos(false)} titulo='Filtros e ordenação' className='max-w-lg'>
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
          <label className='text-body-2-medium text-text-primary sm:col-span-2'>
            Ordenar por
            <select className='mt-1 h-10 w-full rounded-xl border border-border-button-default bg-background-primary-default px-3 text-body-regular text-text-primary outline-none transition-colors focus-visible:ring-2 focus-visible:ring-border-focus-ring' value={ordemAtual.campo} onChange={(e) => mudarCampoOrdem(e.target.value)}>
              {opcoesOrdem.map((o) => <option key={o.v} value={o.v}>{o.t}</option>)}
            </select>
          </label>
        </div>
        <p className='mt-3 text-body-2-regular text-text-tertiary'>Ativo e plataforma valem para tudo. O período vale só para a lista de lançamentos.</p>
        <div className='mt-5 flex gap-2'>
          <Button variant='secondary' className='flex-1' onClick={() => setFiltro(FILTRO_VAZIO)}>Limpar</Button>
          <Button className='flex-1' onClick={() => setFiltrosAbertos(false)}>Aplicar</Button>
        </div>
      </Dialog>

      <Dialog aberto={!!apagarAlvo} onFechar={cancelarApagar} titulo={`Apagar lançamento #${apagarAlvo?.numero ?? '-'}?`}>
        <p className='mt-2 text-body-2-regular text-text-tertiary'>
          {apagarAlvo ? `${rotuloTipo(apagarAlvo.tipo)} de ${apagarAlvo.simbolo} em ${fmtData(apagarAlvo.data)}. Digite sua senha para confirmar.` : ''}
        </p>
        <div className='mt-4'>
          <Input
            label='Sua senha'
            type='password'
            autoComplete='current-password'
            value={senhaApagar}
            onChange={setSenhaApagar}
            errorMessage={erroApagar || undefined}
            isInvalid={!!erroApagar}
            placeholder='Sua senha'
            autoFocus
          />
        </div>
        <div className='mt-5 flex gap-2'>
          <Button variant='secondary' className='flex-1' onClick={cancelarApagar}>Cancelar</Button>
          <Button variant='danger' className='flex-1' onClick={confirmarApagar} disabled={apagando}>
            {apagando ? <><Spinner className='me-1.5' /> Apagando</> : 'Apagar'}
          </Button>
        </div>
      </Dialog>

      <Dialog
        aberto={!!detalheLanc}
        onFechar={() => setDetalheLanc(null)}
        titulo={detalheLanc ? `Lançamento #${detalheLanc.numero ?? '-'}` : 'Lançamento'}
        acaoCabecalho={detalheLanc ? (
          <IconeBotao
            icone={MaximizeSquareMinimalisticLinear}
            rotulo='Expandir detalhes'
            onClick={() => {
              const id = detalheLanc.id;
              setDetalheLanc(null);
              router.push(comRetorno(`/detalhes?tipo=lancamento&id=${encodeURIComponent(id)}`, deAtual));
            }}
          />
        ) : undefined}
      >
        {detalheLanc ? (
          <>
            <DadosLancamento
              lancamento={detalheLanc}
              resultado={resultado.get(detalheLanc.id) ?? null}
            />
            <div className='mt-5 flex flex-col gap-2 sm:flex-row'>
              <Button
                variant='secondary'
                className='flex-1'
                leadingIcon={PenLinear}
                onClick={() => {
                  const id = detalheLanc.id;
                  setDetalheLanc(null);
                  router.push(comRetorno('/editar/' + id, deAtual));
                }}
              >
                Editar
              </Button>
              <Button
                variant='danger'
                className='flex-1'
                leadingIcon={TrashBinTrashLinear}
                onClick={() => {
                  const l = detalheLanc;
                  setDetalheLanc(null);
                  apagar(l);
                }}
              >
                Apagar
              </Button>
            </div>
          </>
        ) : null}
      </Dialog>

      <Dialog
        aberto={!!detalhePos}
        onFechar={() => setDetalhePos(null)}
        titulo={detalhePos ? `${detalhePos.simbolo} · ${detalhePos.plataforma}` : 'Posição'}
        acaoCabecalho={detalhePos ? (
          <IconeBotao
            icone={MaximizeSquareMinimalisticLinear}
            rotulo='Expandir detalhes'
            onClick={() => {
              const q = new URLSearchParams({
                tipo: 'posicao',
                simbolo: detalhePos.simbolo,
                plataforma: detalhePos.plataforma,
              });
              setDetalhePos(null);
              router.push(comRetorno('/detalhes?' + q.toString(), deAtual));
            }}
          />
        ) : undefined}
      >
        {detalhePos ? (
          <>
            <DadosPosicao
              posicao={detalhePos}
              patrimonio={posicoes.reduce((s, p) => s + (p.valorAtual ?? 0), 0)}
            />
            <Button
              className='mt-5 w-full'
              leadingIcon={MoneyBagLinear}
              onClick={() => {
                const p = detalhePos;
                setDetalhePos(null);
                irVender(p.simbolo, p.plataforma);
              }}
            >
              Vender
            </Button>
          </>
        ) : null}
      </Dialog>
    </div>
  );
}

function Chip({ children, onLimpar }: { children: React.ReactNode; onLimpar: () => void }) {
  return (
    <span className='inline-flex items-center gap-1 rounded-full border border-border-button-default bg-background-secondary-default pe-1 ps-2.5 py-1 text-caption-1-medium text-text-secondary'>
      {children}
      <ComTooltip rotulo='Remover filtro'>
        <button type='button' onClick={onLimpar} aria-label='Remover filtro' className='grid size-4 place-items-center rounded-full hover:bg-background-tertiary-hover'>
          <CloseCircleLinear size={12} />
        </button>
      </ComTooltip>
    </span>
  );
}
