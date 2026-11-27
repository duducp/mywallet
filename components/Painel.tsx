'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowDown, ArrowUp, Banknote, Filter, Pencil, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import { supabase, buscarCotacoes, buscarLancamentos, brl, type Cotacao, type Lancamento } from '@/lib/supabase';
import { calcularCarteira, EPS, type Posicao } from '@/lib/carteira';
import { guardarCache, lerCache } from '@/lib/cache';
import { fmtData, fmtQtd, hoje, resolverId } from '@/lib/util';
import TickerPrecos from '@/components/TickerPrecos';
import { Button } from '@/components/base/buttons/button';
import { Input } from '@/components/base/input/input';
import IconeCripto from '@/components/IconeCripto';
import CampoData from '@/components/CampoData';
import { PageHeader } from '@/components/ui/page-header';
import { Surface } from '@/components/ui/surface';
import { Stat } from '@/components/ui/stat';
import { Money, Delta } from '@/components/ui/money';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Dialog } from '@/components/ui/dialog';
import { Skeleton, SkeletonLinhas } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { DataView, type Coluna } from '@/components/ui/data-view';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';
import { useShell } from '@/components/ui/app-shell';

type Aba = 'lancamentos' | 'posicoes';
type Dir = 'asc' | 'desc';
type CampoL = 'data' | 'numero' | 'valor' | 'resultado' | 'cotacao' | 'quantidade';
type CampoP = 'custo' | 'lucro' | 'cotacao' | 'saldo' | 'ativo';

const FILTRO_VAZIO = { ativo: '', plataforma: '', de: '', ate: '' };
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

// vazios ficam sempre no fim, qualquer que seja a direção
function comparar(a: number | string | null, b: number | string | null, dir: Dir): number {
  if (a == null && b == null) return 0;
  if (a == null) return 1;
  if (b == null) return -1;
  const r = a < b ? -1 : a > b ? 1 : 0;
  return dir === 'asc' ? r : -r;
}

export default function Painel() {
  const router = useRouter();
  const { abrirChat } = useShell();
  const { mostrar } = useToast();
  const [lancs, setLancs] = useState<Lancamento[]>(() => lerCache()?.lancs ?? []);
  const [cots, setCots] = useState<Cotacao[]>(() => lerCache()?.cots ?? []);
  const [carregando, setCarregando] = useState(() => !lerCache());
  const [salvandoPrecos, setSalvandoPrecos] = useState(false);
  const [aba, setAba] = useState<Aba>('lancamentos');
  const [filtro, setFiltro] = useState(FILTRO_VAZIO);
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  const [ordemL, setOrdemL] = useState<{ campo: CampoL; dir: Dir }>({ campo: 'data', dir: 'desc' });
  const [ordemP, setOrdemP] = useState<{ campo: CampoP; dir: Dir }>({ campo: 'custo', dir: 'desc' });
  const [apagarAlvo, setApagarAlvo] = useState<Lancamento | null>(null);
  const [senhaApagar, setSenhaApagar] = useState('');
  const [erroApagar, setErroApagar] = useState('');
  const [apagando, setApagando] = useState(false);

  const carregar = useCallback(async () => {
    try {
      const [l, c] = await Promise.all([buscarLancamentos(), buscarCotacoes()]);
      setLancs(l);
      setCots(c);
      guardarCache(l, c);
    } catch (e) {
      mostrar('Erro ao carregar: ' + (e as Error).message, 'erro');
    } finally {
      setCarregando(false);
    }
  }, [mostrar]);

  useEffect(() => { carregar(); }, [carregar]);

  useEffect(() => {
    const atualizar = () => { carregar(); };
    window.addEventListener('mywallet:atualizar-dados', atualizar);
    return () => window.removeEventListener('mywallet:atualizar-dados', atualizar);
  }, [carregar]);

  const { posicoes, resultado } = useMemo(() => calcularCarteira(lancs, cots), [lancs, cots]);
  const ticker = useMemo(() => {
    const vistos = new Set<string>();
    const itens: { simbolo: string; preco: number; variacao: number | null }[] = [];
    for (const p of posicoes) {
      if (p.saldo <= EPS || p.cotacao == null || vistos.has(p.simbolo)) continue;
      vistos.add(p.simbolo);
      itens.push({
        simbolo: p.simbolo,
        preco: p.cotacao,
        variacao: p.medio > 0 ? ((p.cotacao - p.medio) / p.medio) * 100 : null,
      });
    }
    return itens;
  }, [posicoes]);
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
        case 'valor': return l.valor;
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

  const comCot = abertas.filter((p) => p.valorAtual != null);
  const investido = comCot.reduce((s, p) => s + p.custo, 0);
  const atual = comCot.reduce((s, p) => s + (p.valorAtual ?? 0), 0);
  const naoReal = atual - investido;
  const pctTotal = investido ? (naoReal / investido) * 100 : 0;
  const realizado = posAP.reduce((s, p) => s + p.realizado, 0);
  const semCot = abertas.length - comCot.length;
  const temSaldo = posicoes.some((p) => Math.abs(p.saldo) > EPS);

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

  async function buscarPrecos() {
    const simbolos = [...new Set(posicoes.filter((p) => Math.abs(p.saldo) > EPS).map((p) => p.simbolo))];
    if (!simbolos.length) { mostrar('Nenhum ativo em carteira.', 'info'); return; }
    setSalvandoPrecos(true);
    try {
      const resolvidos = await Promise.all(
        simbolos.map(async (s) => ({
          simbolo: s,
          id: await resolverId({
            coingecko_id: cots.find((c) => c.simbolo === s)?.coingecko_id ?? lancs.find((l) => l.simbolo === s)?.coingecko_id ?? null,
            simbolo: s,
          }),
        })),
      );
      const idsUnicos = [...new Set(resolvidos.filter((r) => r.id).map((r) => r.id!))];
      if (!idsUnicos.length) { mostrar('Não achei essas moedas na CoinGecko. Use o botão Cotação.', 'erro'); return; }

      const resp = await fetch(`/api/coingecko/prices?ids=${encodeURIComponent(idsUnicos.join(','))}`);
      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      const precos = await resp.json();

      const { data: u } = await supabase.auth.getUser();
      const uid = u.user?.id;
      if (!uid) throw new Error('Sessão inválida');

      const linhas = resolvidos.flatMap(({ simbolo, id }) => {
        const p = id ? precos[id]?.brl : null;
        return p != null && p > 0
          ? [{ user_id: uid, simbolo, cotacao: p, data_cotacao: hoje(), coingecko_id: id! }]
          : [];
      });

      if (linhas.length) {
        const { error } = await supabase.from('cotacoes_atuais').upsert(linhas, { onConflict: 'user_id,simbolo' });
        if (error) throw new Error(error.message);
      }
      mostrar(linhas.length ? 'Preços atualizados.' : 'Nenhum preço encontrado.', linhas.length ? 'sucesso' : 'info');
      carregar();
    } catch (e) {
      mostrar('Falha ao buscar na CoinGecko: ' + (e as Error).message, 'erro');
    } finally {
      setSalvandoPrecos(false);
    }
  }

  const irVender = (simbolo: string, plataforma: string) => {
    const q = new URLSearchParams({ tipo: 'venda', simbolo, plataforma });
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
        <span className={`inline-flex rounded-full px-2 py-0.5 text-caption-1-semibold ${l.tipo === 'compra' ? 'bg-accent-50 text-accent-700' : l.tipo === 'ganho' ? 'bg-state-success-base text-state-success-text' : 'bg-background-tertiary-default text-text-secondary'}`}>
          {rotuloTipo(l.tipo)}
        </span>
      ),
    },
    { chave: 'plataforma', titulo: 'Plataforma', render: (l) => l.plataforma },
    { chave: 'quantidade', titulo: 'Quantidade', alinhamento: 'direita', render: (l) => fmtQtd(l.quantidade) },
    { chave: 'cotacao', titulo: 'Cotação', alinhamento: 'direita', render: (l) => brl(l.cotacao) },
    { chave: 'valor', titulo: 'Valor', alinhamento: 'direita', render: (l) => brl(l.valor) },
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

  const colunasPos: Coluna<Posicao>[] = [
    {
      chave: 'ativo',
      titulo: 'Ativo',
      principal: true,
      render: (p) => (
        <div className='flex items-center gap-2.5'>
          <IconeCripto simbolo={p.simbolo} />
          <div className='min-w-0'>
            <p className='truncate text-body-medium text-text-primary'>{p.nome}</p>
            <p className='truncate text-caption-1-regular text-text-tertiary'>{p.simbolo} · {p.plataforma}</p>
          </div>
        </div>
      ),
    },
    { chave: 'plataforma', titulo: 'Plataforma', render: (p) => p.plataforma },
    { chave: 'saldo', titulo: 'Saldo', alinhamento: 'direita', render: (p) => fmtQtd(p.saldo) },
    { chave: 'medio', titulo: 'Preço médio', alinhamento: 'direita', render: (p) => brl(p.medio) },
    { chave: 'custo', titulo: 'Custo', alinhamento: 'direita', render: (p) => brl(p.custo) },
    { chave: 'cotacao', titulo: 'Cotação', alinhamento: 'direita', render: (p) => (p.cotacao != null ? brl(p.cotacao) : '-') },
    { chave: 'valorAtual', titulo: 'Valor atual', alinhamento: 'direita', render: (p) => brl(p.valorAtual) },
    { chave: 'lucro', titulo: 'Lucro / Prejuízo', alinhamento: 'direita', render: (p) => <Money valor={p.lucro} /> },
    { chave: 'pct', titulo: '%', alinhamento: 'direita', render: (p) => <Delta valor={p.pct} /> },
    { chave: 'realizado', titulo: 'Realizado', alinhamento: 'direita', render: (p) => <Money valor={p.realizado} /> },
  ];

  return (
    <div className='pb-4'>
      <PageHeader
        titulo='Carteira'
        subtitulo='Sua posição consolidada por ativo e plataforma'
        acoes={
          <Button variant='secondary' size='small' leadingIcon={RefreshCw} onClick={buscarPrecos} disabled={salvandoPrecos || carregando}>
            {salvandoPrecos ? <><Spinner className='me-1.5' /> Atualizando</> : 'Atualizar preços'}
          </Button>
        }
      />

      <TickerPrecos itens={ticker} />

      <Surface className='mb-4 overflow-hidden p-5 lg:p-7'>
        {carregando ? (
          <div className='grid gap-6 lg:grid-cols-[1.3fr_1fr] lg:items-center' aria-busy>
            <div className='space-y-2'>
              <Skeleton className='h-4 w-40' />
              <Skeleton className='h-10 w-56 lg:h-12' />
              <Skeleton className='h-4 w-44' />
            </div>
            <div className='grid grid-cols-2 gap-4 border-t border-separator-border pt-4 lg:border-s lg:border-t-0 lg:ps-6 lg:pt-0'>
              <div className='space-y-2'><Skeleton className='h-4 w-20' /><Skeleton className='h-7 w-28' /></div>
              <div className='space-y-2'><Skeleton className='h-4 w-24' /><Skeleton className='h-7 w-28' /></div>
            </div>
          </div>
        ) : (
          <div className='grid gap-6 lg:grid-cols-[1.3fr_1fr] lg:items-center'>
            <div className='min-w-0'>
              <p className='text-body-2-medium text-text-tertiary'>Patrimônio em carteira</p>
              <p className='mt-1 text-[2rem] font-semibold leading-tight tracking-tight tabular-nums text-text-primary lg:text-[2.5rem]'>
                {brl(atual)}
              </p>
              <div className='mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-body-2-regular'>
                <Delta valor={pctTotal} className='text-body-2-semibold' />
                <Money valor={naoReal} tom='auto' className='text-body-2-semibold' />
                <span className='text-text-tertiary'>não realizado</span>
              </div>
            </div>
            <div className='grid grid-cols-2 gap-4 border-t border-separator-border pt-4 lg:border-s lg:border-t-0 lg:ps-6 lg:pt-0'>
              <Stat rotulo='Investido' valor={<span className='tabular-nums'>{brl(investido)}</span>} />
              <Stat rotulo='Lucro realizado' valor={<Money valor={realizado} />} />
            </div>
          </div>
        )}
      </Surface>

      {!carregando && semCot > 0 && (
        <p className='mb-3 text-body-2-regular text-text-tertiary'>
          {semCot} ativo(s) sem cotação. Use “Atualizar preços” ou registre a cotação na aba Posições.
        </p>
      )}

      <div className='mb-3 flex flex-wrap items-center gap-2'>
        <SegmentedControl
          rotulo='Seção da carteira'
          valor={aba}
          onChange={setAba}
          opcoes={[
            { valor: 'lancamentos', rotulo: 'Lançamentos' },
            { valor: 'posicoes', rotulo: 'Posições' },
          ]}
        />
        <div className='ms-auto flex items-center gap-2'>
          <Button variant='secondary' size='small' leadingIcon={Filter} onClick={() => setFiltrosAbertos(true)}>
            Filtros{nFiltros > 0 ? ` (${nFiltros})` : ''}
          </Button>
          <Button variant='secondary' size='small' leadingIcon={ordemAtual.dir === 'desc' ? ArrowDown : ArrowUp} onClick={inverterOrdem} aria-label='Inverter ordenação'>
            Ordem
          </Button>
        </div>
      </div>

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

      {carregando ? (
        <div className='space-y-3' aria-busy>
          <Skeleton className='h-16 w-full rounded-2xl' />
          <SkeletonLinhas linhas={5} />
        </div>
      ) : aba === 'lancamentos' ? (
        lista.length === 0 ? (
          <EmptyState
            icone={lancs.length === 0 ? Plus : Filter}
            titulo={lancs.length === 0 ? 'Nenhum lançamento ainda' : 'Nada com esses filtros'}
            descricao={lancs.length === 0 ? 'Registre sua primeira compra ou peça ajuda ao assistente.' : 'Ajuste ou limpe os filtros para ver seus lançamentos.'}
          >
            {lancs.length === 0 ? (
              <>
                <Button onClick={() => router.push('/nova')} leadingIcon={Plus}>Novo lançamento</Button>
                <Button variant='secondary' onClick={abrirChat}>Falar com o assistente</Button>
              </>
            ) : (
              <Button variant='secondary' onClick={() => setFiltro(FILTRO_VAZIO)}>Limpar filtros</Button>
            )}
          </EmptyState>
        ) : (
          <DataView
            itens={lista}
            colunas={colunasLanc}
            chave={(l) => l.id}
            acoes={(l) => (
              <>
                <Button variant='secondary' size='small' iconOnly leadingIcon={Pencil} title='Editar' aria-label='Editar' onClick={() => router.push('/editar/' + l.id)} />
                <Button variant='secondary' size='small' iconOnly leadingIcon={Trash2} title='Apagar' aria-label='Apagar' onClick={() => apagar(l)} />
              </>
            )}
          />
        )
      ) : abertas.length === 0 ? (
        <EmptyState
          icone={Filter}
          titulo={temSaldo ? 'Nada com esses filtros' : 'Você não tem saldo em nenhum ativo'}
          descricao={temSaldo ? 'Ajuste os filtros para ver suas posições.' : 'Registre uma compra para começar a acompanhar suas posições.'}
        >
          <Button onClick={() => router.push('/nova')} leadingIcon={Plus}>Novo lançamento</Button>
        </EmptyState>
      ) : (
        <DataView
          itens={abertas}
          colunas={colunasPos}
          chave={(p) => p.simbolo + '|' + p.plataforma}
          acoes={(p) => (
            <>
              <Button variant='secondary' size='small' leadingIcon={Banknote} onClick={() => irVender(p.simbolo, p.plataforma)}>Vender</Button>
              <Button variant='secondary' size='small' iconOnly leadingIcon={RefreshCw} title='Atualizar cotação' aria-label='Atualizar cotação' onClick={() => router.push('/cotacao/' + encodeURIComponent(p.simbolo))} />
            </>
          )}
        />
      )}

      <Dialog aberto={filtrosAbertos} onFechar={() => setFiltrosAbertos(false)} titulo='Filtros e ordenação' className='max-w-lg'>
        <div className='mt-4 grid gap-3 sm:grid-cols-2'>
          <label className='text-body-2-medium text-text-primary'>
            Ativo
            <select className='mt-1 h-9 w-full rounded-2lg bg-background-tertiary-default px-3 text-body-regular text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring' value={filtro.ativo} onChange={(e) => setFiltro((p) => ({ ...p, ativo: e.target.value }))}>
              <option value=''>Todos</option>
              {ativos.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
          </label>
          <label className='text-body-2-medium text-text-primary'>
            Plataforma
            <select className='mt-1 h-9 w-full rounded-2lg bg-background-tertiary-default px-3 text-body-regular text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring' value={filtro.plataforma} onChange={(e) => setFiltro((p) => ({ ...p, plataforma: e.target.value }))}>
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
            <select className='mt-1 h-9 w-full rounded-2lg bg-background-tertiary-default px-3 text-body-regular text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring' value={ordemAtual.campo} onChange={(e) => mudarCampoOrdem(e.target.value)}>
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

      <p className='py-7 text-center text-caption-1-regular text-text-tertiary'>
        v{process.env.NEXT_PUBLIC_APP_VERSION} · {process.env.NEXT_PUBLIC_COMMIT}
      </p>
    </div>
  );
}

function Chip({ children, onLimpar }: { children: React.ReactNode; onLimpar: () => void }) {
  return (
    <span className='inline-flex items-center gap-1 rounded-full border border-border-button-default bg-background-secondary-default pe-1 ps-2.5 py-1 text-caption-1-medium text-text-secondary'>
      {children}
      <button type='button' onClick={onLimpar} aria-label='Remover filtro' className='grid size-4 place-items-center rounded-full hover:bg-background-tertiary-hover'>
        <X size={12} />
      </button>
    </span>
  );
}
