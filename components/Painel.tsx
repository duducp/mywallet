'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowDown, ArrowUp, Banknote, Bitcoin, Filter, LayoutGrid, List, LogOut, Pencil, Plus, RefreshCw, Sparkles, Trash2, User } from 'lucide-react';
import { supabase, buscarCotacoes, buscarLancamentos, brl, type Cotacao, type Lancamento } from '@/lib/supabase';
import { calcularCarteira, EPS, type Posicao } from '@/lib/carteira';
import { guardarCache, lerCache, limparCache } from '@/lib/cache';
import { hoje, resolverId, fmtData, fmtQtd } from '@/lib/util';
import Chat from '@/components/Chat';
import FormLancamento from '@/components/FormLancamento';
import TickerPrecos from '@/components/TickerPrecos';
import { Button } from '@/components/base/buttons/button';
import IconeCripto from '@/components/IconeCripto';
import CampoData from '@/components/CampoData';

type Visao = 'tabela' | 'cards';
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

const classe = (v: number | null) => (v == null ? '' : v >= 0 ? 'lucro' : 'prejuizo');
const rotuloTipo = (t: string) => (t === 'compra' ? 'Compra' : t === 'venda' ? 'Venda' : 'Ganho');

// vazios ficam sempre no fim, qualquer que seja a direção
function comparar(a: number | string | null, b: number | string | null, dir: Dir): number {
  if (a == null && b == null) return 0;
  if (a == null) return 1;
  if (b == null) return -1;
  const r = a < b ? -1 : a > b ? 1 : 0;
  return dir === 'asc' ? r : -r;
}

function Pct({ v }: { v: number | null }) {
  if (v == null) return <>-</>;
  return <span className={`pill ${classe(v)}`}>{v >= 0 ? '+' : ''}{v.toFixed(2)}%</span>;
}

export default function Painel({ email }: { email: string }) {
  const router = useRouter();
  const [lancs, setLancs] = useState<Lancamento[]>(() => lerCache()?.lancs ?? []);
  const [cots, setCots] = useState<Cotacao[]>(() => lerCache()?.cots ?? []);
  const [aba, setAba] = useState<Aba>('lancamentos');
  const [filtro, setFiltro] = useState(FILTRO_VAZIO);
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  const [ordemL, setOrdemL] = useState<{ campo: CampoL; dir: Dir }>({ campo: 'data', dir: 'desc' });
  const [ordemP, setOrdemP] = useState<{ campo: CampoP; dir: Dir }>({ campo: 'custo', dir: 'desc' });
  const [statusBusca, setStatusBusca] = useState('');
  const [chatAberto, setChatAberto] = useState(false);
  const [novo, setNovo] = useState<{ tipo: 'compra' | 'venda' | 'ganho'; simbolo?: string; plataforma?: string } | null>(null);
  const [apagarAlvo, setApagarAlvo] = useState<Lancamento | null>(null);
  const [senhaApagar, setSenhaApagar] = useState('');
  const [erroApagar, setErroApagar] = useState('');
  const [apagando, setApagando] = useState(false);
  const [visao, setVisao] = useState<Visao>(() => {
    if (typeof window === 'undefined') return 'tabela';
    try {
      const s = localStorage.getItem('visao');
      if (s === 'tabela' || s === 'cards') return s;
    } catch {}
    return window.innerWidth < 720 ? 'cards' : 'tabela';
  });

  function mudarVisao(v: Visao) {
    setVisao(v);
    try { localStorage.setItem('visao', v); } catch {}
  }

  const carregar = useCallback(async () => {
    try {
      const [l, c] = await Promise.all([buscarLancamentos(), buscarCotacoes()]);
      setLancs(l);
      setCots(c);
      guardarCache(l, c);
    } catch (e) {
      alert('Erro ao carregar: ' + (e as Error).message);
    }
  }, []);

  useEffect(() => { carregar(); }, [carregar]);
  // deixa as telas de cadastro prontas antes do toque
  useEffect(() => { router.prefetch('/nova'); }, [router]);

  useEffect(() => {
    if (!novo) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setNovo(null); };
    document.addEventListener('keydown', onKey);
    const anterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = anterior;
    };
  }, [novo]);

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
    const { error: eSenha } = await supabase.auth.signInWithPassword({ email, password: senhaApagar });
    if (eSenha) { setErroApagar('Senha incorreta.'); setApagando(false); return; }
    const { error } = await supabase.from('lancamentos').delete().eq('id', apagarAlvo.id);
    setApagando(false);
    if (error) { setErroApagar(error.message); return; }
    cancelarApagar();
    carregar();
  }

  async function buscarPrecos() {
    const simbolos = [...new Set(posicoes.filter((p) => Math.abs(p.saldo) > EPS).map((p) => p.simbolo))];
    if (!simbolos.length) { setStatusBusca('Nenhum ativo em carteira.'); return; }
    setStatusBusca('Buscando...');
    try {
      const ids = new Map<string, string>();
      for (const s of simbolos) {
        const cg = await resolverId({
          coingecko_id: cots.find((c) => c.simbolo === s)?.coingecko_id ?? lancs.find((l) => l.simbolo === s)?.coingecko_id ?? null,
          simbolo: s,
        });
        if (cg) ids.set(s, cg);
      }
      const idsUnicos = [...new Set(ids.values())];
      if (!idsUnicos.length) { setStatusBusca('Não achei essas moedas na CoinGecko. Use o botão Cotação.'); return; }
      const resp = await fetch(`/api/coingecko/prices?ids=${encodeURIComponent(idsUnicos.join(','))}`);
      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      const precos = await resp.json();
      const { data: u } = await supabase.auth.getUser();
      const uid = u.user?.id;
      if (!uid) throw new Error('Sessão inválida');
      const linhas: { user_id: string; simbolo: string; cotacao: number; data_cotacao: string; coingecko_id: string }[] = [];
      ids.forEach((cg, s) => {
        const p = precos[cg]?.brl;
        if (p != null && p > 0) linhas.push({ user_id: uid, simbolo: s, cotacao: p, data_cotacao: hoje(), coingecko_id: cg });
      });
      if (linhas.length) {
        const { error } = await supabase.from('cotacoes_atuais').upsert(linhas, { onConflict: 'user_id,simbolo' });
        if (error) throw new Error(error.message);
      }
      setStatusBusca(linhas.length ? 'Preços atualizados.' : 'Nenhum preço encontrado.');
      carregar();
    } catch (e) {
      setStatusBusca('Falha ao buscar na CoinGecko: ' + (e as Error).message);
    }
  }

  const irVender = (simbolo: string, plataforma: string) =>
    setNovo({ tipo: 'venda', simbolo, plataforma });

  return (
    <div className='mx-auto w-full max-w-[1180px] pb-24'>
      <div className='mb-6 flex flex-wrap items-center justify-between gap-3'>
        <div className='flex items-center gap-3'>
          <div className='grid size-10 place-items-center rounded-xl bg-accent-600 text-white'>
            <Bitcoin size={20} />
          </div>
          <div>
            <h1 className='text-title-3-semibold text-text-primary'>MyWallet</h1>
            <p className='text-body-2-regular text-text-tertiary'>{email}</p>
          </div>
        </div>
        <div className='flex gap-2'>
          <Button variant='secondary' size='small' leadingIcon={User} onClick={() => router.push('/conta')}>Conta</Button>
          <Button variant='secondary' size='small' leadingIcon={LogOut} onClick={() => { limparCache(); supabase.auth.signOut(); }}>Sair</Button>
        </div>
      </div>

      <TickerPrecos itens={ticker} />

      <div className='mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4'>
        <div className='rounded-2xl border border-border-button-default bg-background-secondary-default p-4'>
          <p className='text-body-2-regular text-text-tertiary'>Investido (em carteira)</p>
          <p className='mt-1 text-title-3-semibold text-text-primary'>{brl(investido)}</p>
        </div>
        <div className='rounded-2xl border border-border-button-default bg-background-secondary-default p-4'>
          <p className='text-body-2-regular text-text-tertiary'>Valor atual</p>
          <p className='mt-1 text-title-3-semibold text-text-primary'>{brl(atual)}</p>
        </div>
        <div className='rounded-2xl border border-border-button-default bg-background-secondary-default p-4'>
          <p className='text-body-2-regular text-text-tertiary'>Lucro / Prejuízo (carteira)</p>
          <p className={`mt-1 text-title-3-semibold ${naoReal >= 0 ? 'text-state-success-text' : 'text-text-error-primary'}`}>
            {brl(naoReal)} <span className='text-body-2-regular'>({pctTotal.toFixed(2)}%)</span>
          </p>
        </div>
        <div className='rounded-2xl border border-border-button-default bg-background-secondary-default p-4'>
          <p className='text-body-2-regular text-text-tertiary'>Lucro realizado (vendas)</p>
          <p className={`mt-1 text-title-3-semibold ${realizado >= 0 ? 'text-state-success-text' : 'text-text-error-primary'}`}>{brl(realizado)}</p>
        </div>
      </div>
      {semCot > 0 && <p className='mb-3 text-body-2-regular text-text-tertiary'>{semCot} ativo(s) em carteira sem cotação: toque em Atualizar preços ou use o botão de cotação na aba Posições.</p>}

      <div className='mb-3 flex flex-wrap items-center gap-2'>
        <div className='inline-flex rounded-xl bg-background-tertiary-default p-1'>
          <button
            className={`h-8 rounded-lg px-3 text-body-2-medium transition ${aba === 'lancamentos' ? 'bg-background-primary-default text-text-primary shadow-xs' : 'text-text-tertiary hover:text-text-primary'}`}
            onClick={() => setAba('lancamentos')}
          >Lançamentos</button>
          <button
            className={`h-8 rounded-lg px-3 text-body-2-medium transition ${aba === 'posicoes' ? 'bg-background-primary-default text-text-primary shadow-xs' : 'text-text-tertiary hover:text-text-primary'}`}
            onClick={() => setAba('posicoes')}
          >Posições</button>
        </div>
        <div className='ml-auto inline-flex rounded-xl bg-background-tertiary-default p-1'>
          <button
            className={`grid size-8 place-items-center rounded-lg transition ${visao === 'cards' ? 'bg-background-primary-default text-text-primary shadow-xs' : 'text-text-tertiary hover:text-text-primary'}`}
            onClick={() => mudarVisao('cards')} aria-label='Ver em cards'
          ><LayoutGrid size={15} /></button>
          <button
            className={`grid size-8 place-items-center rounded-lg transition ${visao === 'tabela' ? 'bg-background-primary-default text-text-primary shadow-xs' : 'text-text-tertiary hover:text-text-primary'}`}
            onClick={() => mudarVisao('tabela')} aria-label='Ver em tabela'
          ><List size={15} /></button>
        </div>
      </div>

      <div className='mb-3 flex flex-wrap items-center gap-2'>
        <Button variant='secondary' size='small' leadingIcon={Filter} onClick={() => setFiltrosAbertos((v) => !v)}>
          Filtros{nFiltros > 0 ? ` (${nFiltros})` : ''}
        </Button>
        {nFiltros > 0 && <Button variant='ghost' size='small' onClick={() => setFiltro(FILTRO_VAZIO)}>Limpar</Button>}
        <Button variant='secondary' size='small' leadingIcon={RefreshCw} onClick={buscarPrecos}>Atualizar preços</Button>
        <div className='ml-auto flex items-center gap-2'>
          <select
            className='h-8 rounded-lg border border-border-button-default bg-background-primary-default px-2 text-body-2-regular text-text-primary outline-none'
            value={ordemAtual.campo} onChange={(e) => mudarCampoOrdem(e.target.value)} aria-label='Ordenar por'
          >
            {opcoesOrdem.map((o) => <option key={o.v} value={o.v}>Ordenar: {o.t}</option>)}
          </select>
          <Button
            variant='secondary' size='small' iconOnly leadingIcon={ordemAtual.dir === 'desc' ? ArrowDown : ArrowUp}
            onClick={inverterOrdem} aria-label='Inverter ordem'
            title={ordemAtual.dir === 'desc' ? 'Do maior para o menor' : 'Do menor para o maior'}
          />
        </div>
        {statusBusca && <span className='w-full text-body-2-regular text-text-tertiary'>{statusBusca}</span>}
      </div>

      {filtrosAbertos && (
        <div className='mb-4 rounded-2xl border border-border-button-default bg-background-secondary-default p-4'>
          <div className='grid gap-3 sm:grid-cols-2 lg:grid-cols-4'>
            <div>
              <label className='mb-1 block text-body-medium text-text-primary'>Ativo</label>
              <select className='h-9 w-full rounded-2lg bg-background-tertiary-default px-3 text-body-regular text-text-primary outline-none' value={filtro.ativo} onChange={(e) => setFiltro((p) => ({ ...p, ativo: e.target.value }))}>
                <option value=''>Todos</option>
                {ativos.map((a) => <option key={a} value={a}>{a}</option>)}
              </select>
            </div>
            <div>
              <label className='mb-1 block text-body-medium text-text-primary'>Plataforma</label>
              <select className='h-9 w-full rounded-2lg bg-background-tertiary-default px-3 text-body-regular text-text-primary outline-none' value={filtro.plataforma} onChange={(e) => setFiltro((p) => ({ ...p, plataforma: e.target.value }))}>
                <option value=''>Todas</option>
                {plataformas.map((a) => <option key={a} value={a}>{a}</option>)}
              </select>
            </div>
            <div>
              <label className='mb-1 block text-body-medium text-text-primary'>De</label>
              <CampoData value={filtro.de} onChange={(iso) => setFiltro((p) => ({ ...p, de: iso }))} />
            </div>
            <div>
              <label className='mb-1 block text-body-medium text-text-primary'>Até</label>
              <CampoData value={filtro.ate} onChange={(iso) => setFiltro((p) => ({ ...p, ate: iso }))} />
            </div>
          </div>
          <p className='mt-3 text-body-2-regular text-text-tertiary'>Ativo e plataforma valem para tudo. O período vale só para a lista de lançamentos.</p>
        </div>
      )}

      {aba === 'lancamentos' && lista.length === 0 && (
        <div className='rounded-2xl border border-border-button-default bg-background-secondary-default p-8 text-center text-body-regular text-text-tertiary'>{lancs.length === 0 ? 'Nenhum lançamento ainda. Toque em Novo lançamento ou fale com o assistente para começar.' : 'Nenhum lançamento com esses filtros.'}</div>
      )}

      {aba === 'lancamentos' && lista.length > 0 && visao === 'tabela' && (
        <div className='overflow-hidden rounded-2xl border border-border-button-default bg-background-secondary-default'>
          <div className='tabela tabela-board overflow-x-auto'>
            <table className='w-full border-collapse'>
              <thead>
                <tr>
                  <th>#</th><th>Data</th><th>Ativo</th><th>Tipo</th><th>Plataforma</th><th>Quantidade</th>
                  <th>Cotação</th><th>Valor</th><th>Resultado</th><th></th>
                </tr>
              </thead>
              <tbody>
                {lista.map((l) => {
                  const res = resultado.get(l.id) ?? null;
                  return (
                    <tr key={l.id}>
                      <td>{l.numero ?? '-'}</td>
                      <td>{fmtData(l.data)}</td>
                      <td><div className='cripto'><IconeCripto simbolo={l.simbolo} /><div>{l.nome}<div className='sub' style={{ margin: 0 }}>{l.simbolo}</div></div></div></td>
                      <td><span className={`rounded-full border px-2 py-0.5 text-caption-1-semibold ${l.tipo === 'compra' ? 'border-transparent bg-accent-50 text-accent-700' : l.tipo === 'ganho' ? 'border-transparent bg-state-success-base text-state-success-text' : 'border-border-button-default bg-background-tertiary-default text-text-secondary'}`}>{rotuloTipo(l.tipo)}</span></td>
                      <td>{l.plataforma}</td>
                      <td>{fmtQtd(l.quantidade)}</td>
                      <td>{brl(l.cotacao)}</td>
                      <td>{brl(l.valor)}</td>
                      <td className={l.tipo === 'venda' ? classe(res) : ''}>{l.tipo === 'venda' && res != null ? brl(res) : '-'}</td>
                      <td><div className='flex gap-1'>
                        <Button variant='secondary' size='small' iconOnly leadingIcon={Pencil} title='Editar' aria-label='Editar' onClick={() => router.push('/editar/' + l.id)} />
                        <Button variant='secondary' size='small' iconOnly leadingIcon={Trash2} title='Apagar' aria-label='Apagar' onClick={() => apagar(l)} />
                      </div></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {aba === 'lancamentos' && lista.length > 0 && visao === 'cards' && (
        <div className='cards'>
          {lista.map((l) => {
            const res = resultado.get(l.id) ?? null;
            return (
              <div className='flex flex-col gap-3 rounded-2xl border border-border-button-default bg-background-secondary-default p-4 shadow-card' key={l.id}>
                <div className='flex items-center justify-between gap-3'>
                  <div className='cripto'>
                    <IconeCripto simbolo={l.simbolo} />
                    <div>{l.nome}<div className='sub' style={{ margin: 0 }}>#{l.numero ?? '-'} · {l.simbolo} · {l.plataforma}</div></div>
                  </div>
                  <span className={`rounded-full border px-2 py-0.5 text-caption-1-semibold ${l.tipo === 'compra' ? 'border-transparent bg-accent-50 text-accent-700' : l.tipo === 'ganho' ? 'border-transparent bg-state-success-base text-state-success-text' : 'border-border-button-default bg-background-tertiary-default text-text-secondary'}`}>{rotuloTipo(l.tipo)}</span>
                </div>

                <div className='flex items-center justify-between gap-3 rounded-xl bg-background-tertiary-default p-3'>
                  <div>
                    <div className='text-caption-1-regular text-text-tertiary'>{l.tipo === 'compra' ? 'Valor investido' : l.tipo === 'venda' ? 'Valor recebido' : 'Valor de aquisição'}</div>
                    <div className='text-title-3-semibold text-text-primary'>{brl(l.valor)}</div>
                  </div>
                  {l.tipo === 'venda' && res != null && (
                    <div style={{ textAlign: 'right' }}>
                      <div className='text-caption-1-regular text-text-tertiary'>Resultado</div>
                      <div className={classe(res)}>{brl(res)}</div>
                    </div>
                  )}
                </div>

                <div className='grid grid-cols-2 gap-3'>
                  <div><div className='text-caption-1-regular text-text-tertiary'>Data</div><div className='text-body-2-medium text-text-primary'>{fmtData(l.data)}</div></div>
                  <div><div className='text-caption-1-regular text-text-tertiary'>Quantidade</div><div className='text-body-2-medium text-text-primary'>{fmtQtd(l.quantidade)}</div></div>
                  <div><div className='text-caption-1-regular text-text-tertiary'>Cotação</div><div className='text-body-2-medium text-text-primary'>{brl(l.cotacao)}</div></div>
                </div>

                <div className='flex gap-2'>
                  <Button variant='secondary' size='small' leadingIcon={Pencil} onClick={() => router.push('/editar/' + l.id)}>Editar</Button>
                  <Button variant='secondary' size='small' iconOnly leadingIcon={Trash2} aria-label='Apagar' onClick={() => apagar(l)} />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {aba === 'posicoes' && abertas.length === 0 && (
        <div className='rounded-2xl border border-border-button-default bg-background-secondary-default p-8 text-center text-body-regular text-text-tertiary'>{posicoes.some((p) => Math.abs(p.saldo) > EPS) ? 'Nenhuma posição com esses filtros.' : 'Você não tem saldo em nenhum ativo agora.'}</div>
      )}

      {aba === 'posicoes' && abertas.length > 0 && visao === 'tabela' && (
        <div className='overflow-hidden rounded-2xl border border-border-button-default bg-background-secondary-default'>
          <div className='tabela tabela-board overflow-x-auto'>
            <table className='w-full border-collapse'>
              <thead>
                <tr>
                  <th>Ativo</th><th>Plataforma</th><th>Saldo</th><th>Preço médio</th><th>Custo</th>
                  <th>Cotação</th><th>Valor atual</th><th>Lucro / Prejuízo</th><th>%</th><th>Realizado</th><th></th>
                </tr>
              </thead>
              <tbody>
                {abertas.map((p) => (
                  <tr key={p.simbolo + '|' + p.plataforma}>
                    <td><div className='cripto'><IconeCripto simbolo={p.simbolo} /><div>{p.nome}<div className='sub' style={{ margin: 0 }}>{p.simbolo}</div></div></div></td>
                    <td>{p.plataforma}</td>
                    <td>{fmtQtd(p.saldo)}</td>
                    <td>{brl(p.medio)}</td>
                    <td>{brl(p.custo)}</td>
                    <td>{p.cotacao != null ? brl(p.cotacao) : '-'}</td>
                    <td>{brl(p.valorAtual)}</td>
                    <td className={classe(p.lucro)}>{brl(p.lucro)}</td>
                    <td><Pct v={p.pct} /></td>
                    <td className={classe(p.realizado)}>{brl(p.realizado)}</td>
                    <td><div className='flex gap-1'>
                      <Button variant='secondary' size='small' iconOnly leadingIcon={Banknote} title='Vender' aria-label='Vender' onClick={() => irVender(p.simbolo, p.plataforma)} />
                      <Button variant='secondary' size='small' iconOnly leadingIcon={RefreshCw} title='Atualizar cotação' aria-label='Cotação' onClick={() => router.push('/cotacao/' + encodeURIComponent(p.simbolo))} />
                    </div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {aba === 'posicoes' && abertas.length > 0 && visao === 'cards' && (
        <div className='cards'>
          {abertas.map((p) => (
            <div className='flex flex-col gap-3 rounded-2xl border border-border-button-default bg-background-secondary-default p-4 shadow-card' key={p.simbolo + '|' + p.plataforma}>
              <div className='flex items-center justify-between gap-3'>
                <div className='cripto'>
                  <IconeCripto simbolo={p.simbolo} />
                  <div>{p.nome}<div className='sub' style={{ margin: 0 }}>{p.simbolo} · {p.plataforma}</div></div>
                </div>
                <Pct v={p.pct} />
              </div>

              <div className='rounded-xl bg-background-tertiary-default p-3'>
                <div>
                  <div className='text-caption-1-regular text-text-tertiary'>Lucro / Prejuízo</div>
                  <div className={`text-title-3-semibold ${classe(p.lucro)}`}>{brl(p.lucro)}</div>
                </div>
              </div>

              <div className='grid grid-cols-2 gap-3'>
                <div><div className='text-caption-1-regular text-text-tertiary'>Saldo</div><div className='text-body-2-medium text-text-primary'>{fmtQtd(p.saldo)}</div></div>
                <div><div className='text-caption-1-regular text-text-tertiary'>Preço médio</div><div className='text-body-2-medium text-text-primary'>{brl(p.medio)}</div></div>
                <div><div className='text-caption-1-regular text-text-tertiary'>Custo</div><div className='text-body-2-medium text-text-primary'>{brl(p.custo)}</div></div>
                <div><div className='text-caption-1-regular text-text-tertiary'>Cotação atual</div><div className='text-body-2-medium text-text-primary'>{p.cotacao != null ? brl(p.cotacao) : '-'}</div></div>
                <div><div className='text-caption-1-regular text-text-tertiary'>Valor atual</div><div className='text-body-2-medium text-text-primary'>{brl(p.valorAtual)}</div></div>
                <div><div className='text-caption-1-regular text-text-tertiary'>Realizado</div><div className={`text-body-2-medium ${classe(p.realizado)}`}>{brl(p.realizado)}</div></div>
              </div>

              <div className='flex gap-2'>
                <Button variant='secondary' size='small' leadingIcon={Banknote} onClick={() => irVender(p.simbolo, p.plataforma)}>Vender</Button>
                <Button variant='secondary' size='small' leadingIcon={RefreshCw} onClick={() => router.push('/cotacao/' + encodeURIComponent(p.simbolo))}>Cotação</Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {apagarAlvo && (
        <div className='overlay' onClick={cancelarApagar}>
          <div className='w-full max-w-md rounded-3xl border border-border-button-default bg-background-secondary-default p-6 shadow-card' onClick={(e) => e.stopPropagation()}>
            <h3>Apagar lançamento #{apagarAlvo.numero ?? '-'}?</h3>
            <div className='dica' style={{ marginTop: 0 }}>
              {rotuloTipo(apagarAlvo.tipo)} de {apagarAlvo.simbolo} em {fmtData(apagarAlvo.data)}. Digite sua senha para confirmar.
            </div>
            <div style={{ marginTop: 12 }}>
              <input
                type='password'
                value={senhaApagar}
                onChange={(e) => setSenhaApagar(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') confirmarApagar(); }}
                autoComplete='current-password'
                placeholder='Sua senha'
                autoFocus
              />
            </div>
            <div className='aviso'>{erroApagar}</div>
            <div className='linha-botoes'>
              <button className='perigo' onClick={confirmarApagar} disabled={apagando}>{apagando ? 'Apagando...' : 'Apagar'}</button>
              <button className='sec' onClick={cancelarApagar}>Cancelar</button>
            </div>
          </div>
        </div>
      )}

      <div className='py-7 text-center text-body-2-regular text-text-tertiary'>
        v{process.env.NEXT_PUBLIC_APP_VERSION} · {process.env.NEXT_PUBLIC_COMMIT} · {process.env.NEXT_PUBLIC_BUILD_LABEL}
      </div>

      {novo && (
        <div className='overlay modal-lancamento' onClick={() => setNovo(null)}>
          <div className='dialogo lancamento-modal' onClick={(e) => e.stopPropagation()}>
            <FormLancamento
              modal
              inicial={novo}
              onFechar={() => setNovo(null)}
              onSalvo={() => { setNovo(null); carregar(); }}
            />
          </div>
        </div>
      )}

      <button className='fixed bottom-[5.5rem] right-5 z-40 inline-flex h-12 items-center gap-2 rounded-full border border-border-button-default bg-background-primary-default px-4 text-body-2-medium text-text-primary shadow-lg transition hover:bg-background-primary-hover' onClick={() => setChatAberto(true)} aria-label='Abrir assistente'><Sparkles size={18} /><span className='hidden sm:inline'>Assistente</span></button>
      <button className='fixed bottom-6 right-5 z-40 inline-flex h-12 items-center gap-2 rounded-full bg-accent-600 px-4 text-body-2-medium text-white shadow-lg transition hover:opacity-90' onClick={() => setNovo({ tipo: 'compra' })} aria-label='Novo lançamento'><Plus size={22} /><span className='hidden sm:inline'>Novo lançamento</span></button>

      <Chat aberto={chatAberto} onFechar={() => setChatAberto(false)} onMudou={carregar} />
    </div>
  );
}
