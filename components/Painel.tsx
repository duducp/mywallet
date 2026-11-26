'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowDown, ArrowUp, Banknote, Bitcoin, Filter, LayoutGrid, List, LogOut, Pencil, Plus, RefreshCw, Sparkles, Trash2, User } from 'lucide-react';
import { supabase, buscarCotacoes, buscarLancamentos, brl, type Cotacao, type Lancamento } from '@/lib/supabase';
import { calcularCarteira, validarSaldo, EPS, type Posicao } from '@/lib/carteira';
import { guardarCache, lerCache, limparCache } from '@/lib/cache';
import { hoje, resolverId, fmtData, fmtQtd } from '@/lib/util';
import Chat from '@/components/Chat';
import FormLancamento from '@/components/FormLancamento';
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
    return posAP.filter((p) => p.saldo > EPS).sort((a, b) => comparar(chave(a), chave(b), ordemP.dir));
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
    const msg = validarSaldo(lancs, { removerId: l.id });
    if (msg) { alert('Não dá para apagar este lançamento. ' + msg); return; }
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
    const simbolos = [...new Set(posicoes.filter((p) => p.saldo > EPS).map((p) => p.simbolo))];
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
    <div className='container'>
      <div className='topo'>
        <div className='marca'><div className='logo'><Bitcoin size={22} /></div><div><h1>MyWallet</h1><div className='sub'>{email}</div></div></div>
        <div className='topo-acoes'>
          <button className='sec' onClick={() => router.push('/conta')}><User size={16} />Conta</button>
          <button className='sec' onClick={() => { limparCache(); supabase.auth.signOut(); }}><LogOut size={16} />Sair</button>
        </div>
      </div>

      <div className='resumo'>
        <div className='stat'><div className='rotulo'>Investido (em carteira)</div><div className='valor'>{brl(investido)}</div></div>
        <div className='stat'><div className='rotulo'>Valor atual</div><div className='valor'>{brl(atual)}</div></div>
        <div className={`stat ${naoReal >= 0 ? 'verde' : 'vermelho'}`}><div className='rotulo'>Lucro / Prejuízo (carteira)</div><div className={`valor ${classe(naoReal)}`}>{brl(naoReal)} <small>({pctTotal.toFixed(2)}%)</small></div></div>
        <div className={`stat ${realizado >= 0 ? 'verde' : 'vermelho'}`}><div className='rotulo'>Lucro realizado (vendas)</div><div className={`valor ${classe(realizado)}`}>{brl(realizado)}</div></div>
      </div>
      {semCot > 0 && <div className='dica' style={{ marginTop: -8, marginBottom: 14 }}>{semCot} ativo(s) em carteira sem cotação: toque em Atualizar preços ou use o botão de cotação na aba Posições.</div>}

      <div className='barra'>
        <div className='alternar esq'>
          <button className={aba === 'lancamentos' ? 'ativo' : ''} onClick={() => setAba('lancamentos')}>Lançamentos</button>
          <button className={aba === 'posicoes' ? 'ativo' : ''} onClick={() => setAba('posicoes')}>Posições</button>
        </div>
        <div className='alternar'>
          <button className={visao === 'cards' ? 'ativo' : ''} onClick={() => mudarVisao('cards')} aria-label='Ver em cards'><LayoutGrid size={15} /></button>
          <button className={visao === 'tabela' ? 'ativo' : ''} onClick={() => mudarVisao('tabela')} aria-label='Ver em tabela'><List size={15} /></button>
        </div>
      </div>

      <div className='barra'>
        <button className='sec' onClick={() => setFiltrosAbertos((v) => !v)}>
          <Filter size={15} />Filtros{nFiltros > 0 && <span className='badge'>{nFiltros}</span>}
        </button>
        {nFiltros > 0 && <button className='sec' onClick={() => setFiltro(FILTRO_VAZIO)}>Limpar</button>}
        <button className='sec' onClick={buscarPrecos}><RefreshCw size={15} />Atualizar preços</button>
        <div className='ordenar'>
          <select value={ordemAtual.campo} onChange={(e) => mudarCampoOrdem(e.target.value)} aria-label='Ordenar por'>
            {opcoesOrdem.map((o) => <option key={o.v} value={o.v}>Ordenar: {o.t}</option>)}
          </select>
          <button
            className='sec'
            onClick={inverterOrdem}
            aria-label='Inverter ordem'
            title={ordemAtual.dir === 'desc' ? 'Do maior para o menor' : 'Do menor para o maior'}
          >
            {ordemAtual.dir === 'desc' ? <ArrowDown size={15} /> : <ArrowUp size={15} />}
          </button>
        </div>
        {statusBusca && <span className='dica' style={{ margin: 0, width: '100%' }}>{statusBusca}</span>}
      </div>

      {filtrosAbertos && (
        <div className='card filtros'>
          <div className='filtros-grid'>
            <div>
              <label>Ativo</label>
              <select value={filtro.ativo} onChange={(e) => setFiltro((p) => ({ ...p, ativo: e.target.value }))}>
                <option value=''>Todos</option>
                {ativos.map((a) => <option key={a} value={a}>{a}</option>)}
              </select>
            </div>
            <div>
              <label>Plataforma</label>
              <select value={filtro.plataforma} onChange={(e) => setFiltro((p) => ({ ...p, plataforma: e.target.value }))}>
                <option value=''>Todas</option>
                {plataformas.map((a) => <option key={a} value={a}>{a}</option>)}
              </select>
            </div>
            <div><label>De</label><CampoData value={filtro.de} onChange={(iso) => setFiltro((p) => ({ ...p, de: iso }))} /></div>
            <div><label>Até</label><CampoData value={filtro.ate} onChange={(iso) => setFiltro((p) => ({ ...p, ate: iso }))} /></div>
          </div>
          <div className='dica'>Ativo e plataforma valem para tudo. O período vale só para a lista de lançamentos.</div>
        </div>
      )}

      {aba === 'lancamentos' && lista.length === 0 && (
        <div className='card vazio'>{lancs.length === 0 ? 'Nenhum lançamento ainda. Toque em Novo lançamento ou fale com o assistente para começar.' : 'Nenhum lançamento com esses filtros.'}</div>
      )}

      {aba === 'lancamentos' && lista.length > 0 && visao === 'tabela' && (
        <div className='card'>
          <div className='tabela'>
            <table>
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
                      <td><span className={`tag t-${l.tipo}`}>{rotuloTipo(l.tipo)}</span></td>
                      <td>{l.plataforma}</td>
                      <td>{fmtQtd(l.quantidade)}</td>
                      <td>{l.tipo === 'ganho' ? '—' : brl(l.cotacao)}</td>
                      <td>{l.tipo === 'ganho' ? '—' : brl(l.valor)}</td>
                      <td className={l.tipo === 'venda' ? classe(res) : ''}>{l.tipo === 'venda' && res != null ? brl(res) : '-'}</td>
                      <td><div className='acoes'>
                        <button className='sec' title='Editar' aria-label='Editar' onClick={() => router.push('/editar/' + l.id)}><Pencil size={15} /></button>
                        <button className='perigo' title='Apagar' aria-label='Apagar' onClick={() => apagar(l)}><Trash2 size={15} /></button>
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
              <div className='op' key={l.id}>
                <div className='op-topo'>
                  <div className='cripto'>
                    <IconeCripto simbolo={l.simbolo} />
                    <div>{l.nome}<div className='sub' style={{ margin: 0 }}>#{l.numero ?? '-'} · {l.simbolo} · {l.plataforma}</div></div>
                  </div>
                  <span className={`tag t-${l.tipo}`}>{rotuloTipo(l.tipo)}</span>
                </div>

                <div className='op-resultado'>
                  <div>
                    <div className='k'>{l.tipo === 'compra' ? 'Valor investido' : l.tipo === 'venda' ? 'Valor recebido' : 'Ganho'}</div>
                    <div className='grande'>{l.tipo === 'ganho' ? 'Custo R$ 0,00' : brl(l.valor)}</div>
                  </div>
                  {l.tipo === 'venda' && res != null && (
                    <div style={{ textAlign: 'right' }}>
                      <div className='k'>Resultado</div>
                      <div className={classe(res)}>{brl(res)}</div>
                    </div>
                  )}
                </div>

                <div className='op-info'>
                  <div><div className='k'>Data</div><div className='v'>{fmtData(l.data)}</div></div>
                  <div><div className='k'>Quantidade</div><div className='v'>{fmtQtd(l.quantidade)}</div></div>
                  <div><div className='k'>Cotação</div><div className='v'>{l.tipo === 'ganho' ? '—' : brl(l.cotacao)}</div></div>
                </div>

                <div className='op-acoes'>
                  <button className='sec' onClick={() => router.push('/editar/' + l.id)}><Pencil size={15} />Editar</button>
                  <button className='perigo' aria-label='Apagar' onClick={() => apagar(l)}><Trash2 size={15} /></button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {aba === 'posicoes' && abertas.length === 0 && (
        <div className='card vazio'>{posicoes.some((p) => p.saldo > EPS) ? 'Nenhuma posição com esses filtros.' : 'Você não tem saldo em nenhum ativo agora.'}</div>
      )}

      {aba === 'posicoes' && abertas.length > 0 && visao === 'tabela' && (
        <div className='card'>
          <div className='tabela'>
            <table>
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
                    <td><div className='acoes'>
                      <button className='sec' title='Vender' aria-label='Vender' onClick={() => irVender(p.simbolo, p.plataforma)}><Banknote size={15} /></button>
                      <button className='sec' title='Atualizar cotação' aria-label='Cotação' onClick={() => router.push('/cotacao/' + encodeURIComponent(p.simbolo))}><RefreshCw size={15} /></button>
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
            <div className='op' key={p.simbolo + '|' + p.plataforma}>
              <div className='op-topo'>
                <div className='cripto'>
                  <IconeCripto simbolo={p.simbolo} />
                  <div>{p.nome}<div className='sub' style={{ margin: 0 }}>{p.simbolo} · {p.plataforma}</div></div>
                </div>
                <Pct v={p.pct} />
              </div>

              <div className='op-resultado'>
                <div>
                  <div className='k'>Lucro / Prejuízo</div>
                  <div className={`grande ${classe(p.lucro)}`}>{brl(p.lucro)}</div>
                </div>
              </div>

              <div className='op-info'>
                <div><div className='k'>Saldo</div><div className='v'>{fmtQtd(p.saldo)}</div></div>
                <div><div className='k'>Preço médio</div><div className='v'>{brl(p.medio)}</div></div>
                <div><div className='k'>Custo</div><div className='v'>{brl(p.custo)}</div></div>
                <div><div className='k'>Cotação atual</div><div className='v'>{p.cotacao != null ? brl(p.cotacao) : '-'}</div></div>
                <div><div className='k'>Valor atual</div><div className='v'>{brl(p.valorAtual)}</div></div>
                <div><div className='k'>Realizado</div><div className={`v ${classe(p.realizado)}`}>{brl(p.realizado)}</div></div>
              </div>

              <div className='op-acoes'>
                <button className='sec' onClick={() => irVender(p.simbolo, p.plataforma)}><Banknote size={15} />Vender</button>
                <button className='sec' onClick={() => router.push('/cotacao/' + encodeURIComponent(p.simbolo))}><RefreshCw size={15} />Cotação</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {apagarAlvo && (
        <div className='overlay' onClick={cancelarApagar}>
          <div className='dialogo' onClick={(e) => e.stopPropagation()}>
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

      <div className='versao'>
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

      <button className='fab-chat' onClick={() => setChatAberto(true)} aria-label='Abrir assistente'><Sparkles size={18} /><span className='txt'>Assistente</span></button>
      <button className='fab' onClick={() => setNovo({ tipo: 'compra' })} aria-label='Novo lançamento'><Plus size={22} /><span className='txt'>Novo lançamento</span></button>

      <Chat aberto={chatAberto} onFechar={() => setChatAberto(false)} onMudou={carregar} />
    </div>
  );
}
