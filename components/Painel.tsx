'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AddCircleLinear, AltArrowDownLinear, AltArrowLeftLinear, AltArrowRightLinear, AltArrowUpLinear, BellOffLinear, CloseCircleLinear, FilterLinear, HistoryLinear, MoneyBagLinear, PenLinear, RefreshLinear, TrashBinTrashLinear } from 'solar-icon-set';
import { supabase, buscarCotacoes, buscarLancamentos, type Cotacao, type Lancamento } from '@/lib/supabase';
import { calcularCarteira, EPS, totalLancamento, type Posicao } from '@/lib/carteira';
import { guardarCache, lerCache } from '@/lib/cache';
import { fmtData, MOEDAS } from '@/lib/util';
import { fetchComSessao } from '@/lib/api';
import { registrarAtualizacao } from '@/lib/atualizar';
import { DURACOES_SILENCIO, lerModoAlerta, precosSilenciados, reativarPrecos, salvarModoAlerta, silenciarPrecos, silenciadoAte, type ModoAlertaPrecos } from '@/lib/alertas-precos';
import { guardarHistoricoPrecos, lerHistoricoPrecos, LIMITE_HISTORICO_PRECOS, type MudancaPreco, type ResumoPrecos } from '@/lib/historico-precos';
import { ComTooltip, IconeBotao } from '@/components/ui/icone-botao';
import TickerPrecos from '@/components/TickerPrecos';
import { Button } from '@/components/base/buttons/button';
import { Input } from '@/components/base/input/input';
import IconeCripto from '@/components/IconeCripto';
import CampoData from '@/components/CampoData';
import { PageHeader } from '@/components/ui/page-header';
import { Surface } from '@/components/ui/surface';
import { Stat } from '@/components/ui/stat';
import { Money, Delta, DeltaPill } from '@/components/ui/money';
import { Valor } from '@/components/ui/valor';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Dialog } from '@/components/ui/dialog';
import { Skeleton, SkeletonLinhas } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { DataView, type Coluna } from '@/components/ui/data-view';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';
import { useShell } from '@/components/ui/app-shell';
import { DicasAnalise } from '@/components/DicasAnalise';
import { cx } from '@/utils/cx';
import { useValores } from '@/lib/privacidade';
import type { AnaliseMercado, Risco } from '@/lib/analise';

type Aba = 'lancamentos' | 'posicoes';
type Dir = 'asc' | 'desc';
type CampoL = 'data' | 'numero' | 'valor' | 'resultado' | 'cotacao' | 'quantidade';
type CampoP = 'custo' | 'lucro' | 'cotacao' | 'saldo' | 'ativo';

const FILTRO_VAZIO = { ativo: '', plataforma: '', de: '', ate: '' };
// Ativos sempre presentes na faixa de preços, além dos que estão em carteira.
const DESTAQUES = ['BTC', 'ETH', 'XAUT', 'USDT', 'SOL'] as const;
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

const ESTILO_RISCO: Record<Risco, string> = {
  baixo: 'bg-state-success-base text-state-success-text',
  medio: 'bg-state-warning-base text-state-warning-text',
  alto: 'bg-background-tertiary-error text-text-error-primary',
};

function resumoCarteira(posicoes: Posicao[]) {
  const comCotacao = posicoes.filter((p) => p.valorAtual != null);
  const atual = comCotacao.reduce((s, p) => s + (p.valorAtual ?? 0), 0);
  const investido = comCotacao.reduce((s, p) => s + p.custo, 0);
  const naoReal = atual - investido;
  return { atual, naoReal, pct: investido ? (naoReal / investido) * 100 : 0 };
}

function LinhaMudanca({ m }: { m: MudancaPreco }) {
  const v = useValores();
  return (
    <div className='flex items-center justify-between gap-3 rounded-xl border border-border-button-default bg-background-primary-default px-3 py-2'>
      <div className='flex min-w-0 items-center gap-2.5'>
        <IconeCripto simbolo={m.simbolo} tamanho={28} />
        <div className='min-w-0'>
          <p className='truncate text-body-2-medium text-text-primary'>{m.nome}</p>
          <p className='truncate text-caption-1-regular text-text-tertiary'>{m.simbolo} · <Valor tipo='qtd' valor={m.saldo} /></p>
        </div>
      </div>
      <div className='shrink-0 text-right'>
        <p className='text-caption-1-regular text-text-tertiary line-through'>{v.brlMercado(m.anterior)}</p>
        <p className='text-body-2-semibold tabular-nums text-text-primary'>{v.brlMercado(m.novo)}</p>
        <p className={`text-caption-1-semibold tabular-nums ${m.variacao > 0 ? 'text-state-success-text' : m.variacao < 0 ? 'text-text-error-primary' : 'text-text-tertiary'}`}>
          {v.pctMercado(m.variacao)}
        </p>
      </div>
    </div>
  );
}

// Versão compacta: só a hora quando é de hoje, senão data + hora.
function atualizacaoCurta(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  if (d.toDateString() === new Date().toDateString()) return `às ${hora}`;
  const dia = d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  return `${dia} ${hora}`;
}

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

export default function Painel() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const abaUrl = searchParams.get('aba');
  const { abrirChat } = useShell();
  const { mostrar } = useToast();
  const v = useValores();
  const [lancs, setLancs] = useState<Lancamento[]>(() => lerCache()?.lancs ?? []);
  const [cots, setCots] = useState<Cotacao[]>(() => lerCache()?.cots ?? []);
  const [precosDestaque, setPrecosDestaque] = useState<Record<string, { preco: number; variacao: number | null }>>({});
  const [carregando, setCarregando] = useState(() => !lerCache());
  const [atualizadoEm, setAtualizadoEm] = useState<string | null>(null);
  const [atualizacoes, setAtualizacoes] = useState<ResumoPrecos[]>([]);
  const [indiceAtualizacao, setIndiceAtualizacao] = useState(0);
  const [modalPrecosAberto, setModalPrecosAberto] = useState(false);
  const [mostrarTodosAtivos, setMostrarTodosAtivos] = useState(false);
  const [visivel, setVisivel] = useState(true);
  const [silencioAte, setSilencioAte] = useState(0);
  const [modoAlerta, setModoAlerta] = useState<ModoAlertaPrecos>('modal');
  const atualizacoesRef = useRef<ResumoPrecos[]>([]);
  const modalPrecosAbertoRef = useRef(false);
  const ultimoResumoVistoRef = useRef<number | null>(null);
  const lancsRef = useRef<Lancamento[]>(lancs);
  const cotsRef = useRef<Cotacao[]>(cots);
  const primeiraCarga = useRef(true);
  // Mantém o formatador de moeda atual sem recriar `carregar` ao alternar a privacidade.
  // É dado de mercado (preço do ativo), então nunca é mascarado.
  const brlRef = useRef(v.brlMercado);
  const [analise, setAnalise] = useState<AnaliseMercado | null>(null);
  const [analiseNova, setAnaliseNova] = useState<AnaliseMercado | null>(null);
  const [analiseCarregando, setAnaliseCarregando] = useState(true);
  const [modalAnaliseAberto, setModalAnaliseAberto] = useState(false);
  const geradoAnaliseRef = useRef<string | null>(null);
  const [erroCarga, setErroCarga] = useState(false);
  const [aba, setAba] = useState<Aba>(abaUrl === 'lancamentos' ? 'lancamentos' : 'posicoes');
  const [filtro, setFiltro] = useState(FILTRO_VAZIO);
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  const [ordemL, setOrdemL] = useState<{ campo: CampoL; dir: Dir }>({ campo: 'data', dir: 'desc' });
  const [ordemP, setOrdemP] = useState<{ campo: CampoP; dir: Dir }>({ campo: 'custo', dir: 'desc' });
  const [apagarAlvo, setApagarAlvo] = useState<Lancamento | null>(null);
  const [senhaApagar, setSenhaApagar] = useState('');
  const [erroApagar, setErroApagar] = useState('');
  const [apagando, setApagando] = useState(false);
  const [detalheLanc, setDetalheLanc] = useState<Lancamento | null>(null);
  const [detalhePos, setDetalhePos] = useState<Posicao | null>(null);

  const abrirResumoPrecos = useCallback(() => {
    const ultima = atualizacoesRef.current[atualizacoesRef.current.length - 1];
    if (!ultima) return;
    ultimoResumoVistoRef.current = ultima.quando;
    modalPrecosAbertoRef.current = true;
    setIndiceAtualizacao(atualizacoesRef.current.length - 1);
    setModalPrecosAberto(true);
  }, []);

  const carregar = useCallback(async (comSkeleton = false) => {    if (comSkeleton) setCarregando(true);
    setErroCarga(false);
    const antesL = lancsRef.current;
    const antesC = cotsRef.current;
    try {
      const [l, c, ultima] = await Promise.all([
        buscarLancamentos(),
        buscarCotacoes(),
        supabase
          .from('precos_mercado')
          .select('atualizado_em')
          .order('atualizado_em', { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);
      if (ultima.data?.atualizado_em) setAtualizadoEm(String(ultima.data.atualizado_em));
      const primeira = primeiraCarga.current;
      primeiraCarga.current = false;

      if (!primeira) {
        const antigas = new Map(antesC.map((x) => [x.simbolo.toUpperCase(), x.cotacao]));
        const { posicoes: posAntes } = calcularCarteira(antesL, antesC);
        const { posicoes: posDepois } = calcularCarteira(l, c);
        const saldoPor = new Map<string, number>();
        for (const p of posDepois) {
          const s = p.simbolo.toUpperCase();
          saldoPor.set(s, (saldoPor.get(s) ?? 0) + p.saldo);
        }

        const mudancas: MudancaPreco[] = [];
        for (const cot of c) {
          const simbolo = cot.simbolo.toUpperCase();
          const ant = antigas.get(simbolo);
          if (ant == null || Math.abs(ant - cot.cotacao) < 1e-9) continue;
          const saldo = saldoPor.get(simbolo) ?? 0;
          if (Math.abs(saldo) <= EPS) continue;
          mudancas.push({
            simbolo,
            nome: l.find((x) => x.simbolo.toUpperCase() === simbolo)?.nome ?? MOEDAS[simbolo]?.nome ?? simbolo,
            anterior: ant,
            novo: cot.cotacao,
            variacao: ant > 0 ? ((cot.cotacao - ant) / ant) * 100 : 0,
            saldo,
            impacto: (cot.cotacao - ant) * saldo,
          });
        }
        mudancas.sort((a, b) => Math.abs(b.impacto) - Math.abs(a.impacto));

        if (mudancas.length) {
          const resumo: ResumoPrecos = {
            mudancas,
            antes: resumoCarteira(posAntes),
            depois: resumoCarteira(posDepois),
            quando: Date.now(),
          };
          const ultima = atualizacoesRef.current[atualizacoesRef.current.length - 1];
          const repetida = ultima != null
            && ultima.depois.atual === resumo.depois.atual
            && ultima.mudancas.length === resumo.mudancas.length
            && ultima.mudancas.every((m, i) => m.simbolo === resumo.mudancas[i].simbolo && m.novo === resumo.mudancas[i].novo);

          if (!repetida) {
            const lista = [...atualizacoesRef.current, resumo].slice(-LIMITE_HISTORICO_PRECOS);
            atualizacoesRef.current = lista;
            setAtualizacoes(lista);
            guardarHistoricoPrecos(lista);
            setIndiceAtualizacao(lista.length - 1);

            const silenciado = precosSilenciados();
            if (silenciado || lerModoAlerta() === 'toast') {
              // Silenciado: só grava para consulta manual. Toast: já avisou.
              ultimoResumoVistoRef.current = resumo.quando;
              if (!silenciado) {
                const primeiro = resumo.mudancas[0];
                const texto = resumo.mudancas.length === 1 && primeiro
                  ? `Preços atualizados: ${primeiro.simbolo} agora ${brlRef.current(primeiro.novo)}`
                  : `Preços atualizados: ${resumo.mudancas.length} ativos`;
                mostrar(texto, 'info', { duracao: 60_000, acao: { rotulo: 'Ver', onClick: abrirResumoPrecos } });
              }
            } else {
              const podeAbrir = document.visibilityState === 'visible'
                && (!document.querySelector('[role="dialog"]') || modalPrecosAbertoRef.current);
              if (podeAbrir) {
                ultimoResumoVistoRef.current = resumo.quando;
                modalPrecosAbertoRef.current = true;
                setModalPrecosAberto(true);
              }
            }
          }
        }
      }

      setLancs(l);
      setCots(c);
      lancsRef.current = l;
      cotsRef.current = c;
      guardarCache(l, c);
    } catch (e) {
      setErroCarga(true);
      mostrar('Erro ao carregar: ' + (e as Error).message, 'erro');
    } finally {
      setCarregando(false);
    }
  }, [mostrar, abrirResumoPrecos]);

  useEffect(() => { carregar(); }, [carregar]);

  useEffect(() => {
    brlRef.current = v.brlMercado;
  }, [v]);

  // Mantém o histórico de preços alinhado com a visibilidade da aba e libera
  // o modal pendente assim que o outro diálogo (filtros/apagar) fecha.
  useEffect(() => {
    const aoMudar = () => setVisivel(document.visibilityState === 'visible');
    aoMudar();
    document.addEventListener('visibilitychange', aoMudar);
    return () => document.removeEventListener('visibilitychange', aoMudar);
  }, []);

  useEffect(() => {
    if (modalPrecosAberto || !visivel || !atualizacoes.length) return;
    if (filtrosAbertos || apagarAlvo || modalAnaliseAberto) return;
    if (lerModoAlerta() !== 'modal') return;
    if (precosSilenciados()) return;
    const ultima = atualizacoes[atualizacoes.length - 1];
    if (!ultima || ultima.quando === ultimoResumoVistoRef.current) return;
    ultimoResumoVistoRef.current = ultima.quando;
    modalPrecosAbertoRef.current = true;
    setIndiceAtualizacao(atualizacoes.length - 1);
    setModalPrecosAberto(true);
  }, [atualizacoes, visivel, filtrosAbertos, apagarAlvo, modalPrecosAberto, modalAnaliseAberto]);

  useEffect(() => {
    setSilencioAte(silenciadoAte());
    setModoAlerta(lerModoAlerta());
  }, []);

  useEffect(() => {
    const historico = lerHistoricoPrecos();
    if (!historico.length) return;
    // Marcar como visto aqui impede a auto-abertura do resumo restaurado.
    ultimoResumoVistoRef.current = historico[historico.length - 1]?.quando ?? null;
    atualizacoesRef.current = historico;
    setAtualizacoes(historico);
    setIndiceAtualizacao(historico.length - 1);
  }, []);

  function reativarNoPainel() {
    reativarPrecos();
    setSilencioAte(0);
    mostrar('Alertas de preço reativados.', 'info');
  }

  function silenciarNoPainel(ms: number, rotulo: string) {
    silenciarPrecos(ms);
    setSilencioAte(Date.now() + ms);
    fecharPrecos();
    mostrar(`Alertas de preço silenciados por ${rotulo}.`, 'info', {
      acao: { rotulo: 'Reativar', onClick: reativarNoPainel },
    });
  }

  function alternarModoNoModal() {
    const novo: ModoAlertaPrecos = modoAlerta === 'modal' ? 'toast' : 'modal';
    setModoAlerta(novo);
    salvarModoAlerta(novo);
    fecharPrecos();
    mostrar(
      novo === 'toast' ? 'Alertas de preço agora aparecem como resumo.' : 'Alertas de preço voltam a abrir o modal.',
      'info',
    );
  }

  function fecharPrecos() {
    modalPrecosAbertoRef.current = false;
    setModalPrecosAberto(false);
    setMostrarTodosAtivos(false);
  }

  // Ao trocar de atualização, volta para o resumo compacto.
  useEffect(() => {
    setMostrarTodosAtivos(false);
  }, [indiceAtualizacao]);

  // Carrega a última análise salva para mostrar dicas na tela principal.
  // A edge function `analises` atualiza a tabela de hora em hora; aqui só
  // relemos o registro de tempos em tempos (o RLS já filtra pelo usuário).
  const carregarAnalise = useCallback(async () => {
    try {
      const { data } = await supabase.from('analises_mercado').select('analise').maybeSingle();
      if (!data?.analise) return;
      const nova = data.analise as AnaliseMercado;
      setAnalise(nova);
      const anterior = geradoAnaliseRef.current;
      if (anterior && nova.geradoEm !== anterior) setAnaliseNova(nova);
      geradoAnaliseRef.current = nova.geradoEm;
    } finally {
      setAnaliseCarregando(false);
    }
  }, []);

  useEffect(() => {
    void carregarAnalise();
    const timer = window.setInterval(() => { void carregarAnalise(); }, 5 * 60_000);
    return () => window.clearInterval(timer);
  }, [carregarAnalise]);

  useEffect(() => {
    if (!analiseNova || modalAnaliseAberto) return;
    if (!visivel || filtrosAbertos || apagarAlvo || modalPrecosAberto) return;
    setModalAnaliseAberto(true);
  }, [analiseNova, modalAnaliseAberto, visivel, filtrosAbertos, apagarAlvo, modalPrecosAberto]);

  function fecharAnaliseNova() {
    setModalAnaliseAberto(false);
    setAnaliseNova(null);
  }

  // Deixa as telas mais usadas pré-carregadas para a navegação parecer instantânea.
  useEffect(() => {
    router.prefetch('/nova');
    router.prefetch('/analise');
    router.prefetch('/conta');
  }, [router]);

  useEffect(() => {
    const atualizar = () => { void carregar(); void carregarAnalise(); };
    window.addEventListener('mywallet:atualizar-dados', atualizar);
    return () => window.removeEventListener('mywallet:atualizar-dados', atualizar);
  }, [carregar, carregarAnalise]);

  // Mantém a aba sincronizada com a navegação inferior (Carteira / Lançamentos).
  useEffect(() => {
    setAba(abaUrl === 'lancamentos' ? 'lancamentos' : 'posicoes');
  }, [abaUrl]);

  // Preços de destaque da faixa de rolagem, mesmo sem o ativo em carteira.
  const buscarDestaques = useCallback(async () => {
    const ids = DESTAQUES.map((s) => MOEDAS[s]?.id).filter(Boolean) as string[];
    try {
      const r = await fetchComSessao(`/api/coingecko/prices?ids=${ids.join(',')}`);
      if (!r.ok) return;
      const j = await r.json();
      const proximo: Record<string, { preco: number; variacao: number | null }> = {};
      for (const s of DESTAQUES) {
        const id = MOEDAS[s]?.id;
        if (!id) continue;
        const preco = Number(j[id]?.brl);
        const variacao = Number(j[id]?.brl_24h_change);
        if (isFinite(preco) && preco > 0) {
          proximo[s] = { preco, variacao: isFinite(variacao) ? variacao : null };
        }
      }
      setPrecosDestaque(proximo);
    } catch {
      // Sem preços extras: a faixa segue com os ativos em carteira.
    }
  }, []);

  useEffect(() => {
    buscarDestaques();
    const timer = window.setInterval(buscarDestaques, 5 * 60_000);
    return () => window.clearInterval(timer);
  }, [buscarDestaques]);

  useEffect(
    () => registrarAtualizacao(async () => {
      await Promise.all([carregar(), buscarDestaques()]);
    }),
    [carregar, buscarDestaques],
  );

  // Tempo real: lançamentos/cotações do usuário e preços globais.
  useEffect(() => {
    let cancelado = false;
    let debounce: number | undefined;

    const agendar = () => {
      window.clearTimeout(debounce);
      debounce = window.setTimeout(() => {
        if (cancelado) return;
        void carregar();
        void buscarDestaques();
      }, 700);
    };

    const canal = supabase.channel('mywallet-tempo-real');

    supabase.auth.getSession().then(({ data }) => {
      if (cancelado) return;
      const uid = data.session?.user.id;
      const filtro = uid ? { filter: `user_id=eq.${uid}` } : {};
      canal
        .on('postgres_changes', { event: '*', schema: 'public', table: 'lancamentos', ...filtro }, agendar)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'precos_mercado' }, agendar)
        .subscribe();
    });

    return () => {
      cancelado = true;
      window.clearTimeout(debounce);
      void supabase.removeChannel(canal);
    };
  }, [carregar, buscarDestaques]);

  // Fallback para quando o Realtime não estiver disponível: foco/visibilidade
  // e uma verificação leve a cada minuto.
  useEffect(() => {
    const atualizar = () => {
      if (document.visibilityState !== 'visible') return;
      void carregar();
      void buscarDestaques();
    };
    const timer = window.setInterval(atualizar, 60_000);
    document.addEventListener('visibilitychange', atualizar);
    window.addEventListener('focus', atualizar);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', atualizar);
      window.removeEventListener('focus', atualizar);
    };
  }, [carregar, buscarDestaques]);

  function mudarAba(nova: Aba) {
    setAba(nova);
    router.replace(nova === 'lancamentos' ? '/?aba=lancamentos' : '/', { scroll: false });
  }

  const { posicoes, resultado } = useMemo(() => calcularCarteira(lancs, cots), [lancs, cots]);
  const ticker = useMemo(() => {
    const vistos = new Set<string>();
    const itens: { simbolo: string; preco: number; variacao: number | null; usuario?: boolean }[] = [];
    for (const p of posicoes) {
      if (p.saldo <= EPS || p.cotacao == null || vistos.has(p.simbolo)) continue;
      vistos.add(p.simbolo);
      itens.push({
        simbolo: p.simbolo,
        preco: p.cotacao,
        variacao: p.medio > 0 ? ((p.cotacao - p.medio) / p.medio) * 100 : null,
        usuario: true,
      });
    }
    for (const s of DESTAQUES) {
      if (vistos.has(s)) continue;
      const destaque = precosDestaque[s];
      if (destaque == null) continue;
      vistos.add(s);
      itens.push({ simbolo: s, preco: destaque.preco, variacao: destaque.variacao });
    }
    return itens;
  }, [posicoes, precosDestaque]);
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
  const semDados = erroCarga && lancs.length === 0;
  const resumoAtual = atualizacoes[indiceAtualizacao] ?? null;
  const deltaAtualizacao = resumoAtual ? resumoAtual.depois.atual - resumoAtual.antes.atual : 0;
  const pctAtualizacao = resumoAtual && resumoAtual.antes.atual > 0 ? (deltaAtualizacao / resumoAtual.antes.atual) * 100 : 0;
  const temMaisAtivos = (resumoAtual?.mudancas.length ?? 0) > 5;
  const mudancasVisiveis = resumoAtual
    ? (mostrarTodosAtivos && temMaisAtivos ? resumoAtual.mudancas : resumoAtual.mudancas.slice(0, 5))
    : [];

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
    { chave: 'saldo', titulo: 'Saldo', alinhamento: 'direita', render: (p) => <Valor tipo='qtd' valor={p.saldo} /> },
    { chave: 'medio', titulo: 'Preço médio', alinhamento: 'direita', render: (p) => <Valor tipo='brl' valor={p.medio} /> },
    { chave: 'cotacao', titulo: 'Cotação', alinhamento: 'direita', render: (p) => (p.cotacao != null ? v.brlMercado(p.cotacao) : '-') },
    { chave: 'valorAtual', titulo: 'Valor atual', alinhamento: 'direita', render: (p) => <Valor tipo='brl' valor={p.valorAtual} /> },
    { chave: 'lucro', titulo: 'Lucro / Prejuízo', alinhamento: 'direita', render: (p) => <Money valor={p.lucro} /> },
    { chave: 'pct', titulo: '%', alinhamento: 'direita', render: (p) => <Delta valor={p.pct} /> },
    { chave: 'realizado', titulo: 'Realizado', alinhamento: 'direita', render: (p) => <Money valor={p.realizado} /> },
  ];

  return (
    <div className='pb-4'>
      <PageHeader
        titulo='Carteira'
        subtitulo='Visão por ativo e plataforma'
        acoes={atualizacoes.length || silencioAte > Date.now() ? (
          <div className='flex items-center gap-2'>
            {atualizacoes.length ? (
              <IconeBotao
                icone={HistoryLinear}
                rotulo={atualizacoes.length > 1 ? `Ver últimas alterações de preço (${atualizacoes.length})` : 'Ver última alteração de preço'}
                onClick={abrirResumoPrecos}
                tamanho={18}
              />
            ) : null}
            {silencioAte > Date.now() ? (
              <IconeBotao
                icone={BellOffLinear}
                rotulo={`Alertas silenciados até ${new Date(silencioAte).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}. Reativar`}
                onClick={reativarNoPainel}
                tamanho={18}
              />
            ) : null}
          </div>
        ) : null}
      />

      <TickerPrecos itens={ticker} />

      {atualizadoEm ? (
        <p
          className='-mt-2 mb-4 flex items-center justify-end gap-1.5 text-caption-1-regular text-text-tertiary'
          title={new Date(atualizadoEm).toLocaleString('pt-BR')}
        >
          <RefreshLinear size={12} className='shrink-0' aria-hidden />
          <span className='tabular-nums'>Atualizado {atualizacaoCurta(atualizadoEm)}</span>
        </p>
      ) : null}

      <Surface className='relative mb-4 overflow-hidden p-5 lg:p-7'>
        <div aria-hidden className='pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent-500/60 to-transparent' />
        {carregando ? (
          <div className='relative grid gap-6 lg:grid-cols-[1.3fr_1fr] lg:items-center' aria-busy>
            <div className='space-y-2'>
              <Skeleton className='h-3 w-32' />
              <Skeleton className='h-10 w-56 lg:h-12' />
              <Skeleton className='h-5 w-40' />
            </div>
            <div className='grid grid-cols-2 gap-4 border-t border-separator-border pt-4 lg:border-s lg:border-t-0 lg:ps-6 lg:pt-0'>
              <div className='space-y-2'><Skeleton className='h-3 w-20' /><Skeleton className='h-6 w-28' /></div>
              <div className='space-y-2'><Skeleton className='h-3 w-24' /><Skeleton className='h-6 w-28' /></div>
            </div>
          </div>
        ) : (
          <div className='relative grid gap-6 lg:grid-cols-[1.3fr_1fr] lg:items-center'>
            <div className='min-w-0'>
              <p className='text-caption-1-medium uppercase tracking-[0.08em] text-text-tertiary'>Patrimônio em carteira</p>
              <p className='mt-2 text-[2.25rem] font-semibold leading-none tracking-tight tabular-nums text-text-primary lg:text-[3rem]'>
                {semDados ? '—' : <Valor tipo='brl' valor={atual} />}
              </p>
              {semDados ? (
                <p className='mt-3 text-body-2-regular text-text-tertiary'>Sem dados para exibir</p>
              ) : (
                <div className='mt-3.5 flex flex-wrap items-center gap-x-2.5 gap-y-1.5'>
                  <DeltaPill valor={pctTotal} />
                  <Money valor={naoReal} tom='auto' className='text-body-2-semibold' />
                  <span className='text-body-2-regular text-text-tertiary'>não realizado</span>
                </div>
              )}
            </div>
            <div className='grid grid-cols-2 gap-4 border-t border-separator-border pt-4 lg:border-s lg:border-t-0 lg:ps-6 lg:pt-0'>
              <Stat rotulo='Investido' valor={semDados ? '—' : <Valor tipo='brl' valor={investido} />} />
              <Stat rotulo='Lucro realizado' valor={semDados ? '—' : <Money valor={realizado} />} />
            </div>
          </div>
        )}
      </Surface>

      {temSaldo ? (
        <DicasAnalise
          analise={analise}
          carregando={analiseCarregando}
          posicoes={posicoes}
          onAbrir={() => router.push('/analise')}
        />
      ) : null}

      {!carregando && !semDados && semCot > 0 && (
        <p className='mb-3 text-body-2-regular text-text-tertiary'>
          {semCot} ativo(s) sem cotação. O preço aparece quando a CoinGecko reconhece o identificador do ativo.
        </p>
      )}

      <div className='mb-3 flex flex-col gap-2 sm:flex-row sm:items-center'>
        <SegmentedControl
          rotulo='Seção da carteira'
          valor={aba}
          onChange={mudarAba}
          className='w-full sm:w-auto'
          opcoes={[
            { valor: 'lancamentos', rotulo: 'Lançamentos' },
            { valor: 'posicoes', rotulo: 'Posições' },
          ]}
        />
        <div className='flex items-center gap-2 sm:ms-auto'>
          <Button variant='secondary' size='small' leadingIcon={FilterLinear} onClick={() => setFiltrosAbertos(true)} className='rounded-full'>
            Filtros{nFiltros > 0 ? ` (${nFiltros})` : ''}
          </Button>
          <Button variant='secondary' size='small' leadingIcon={ordemAtual.dir === 'desc' ? AltArrowDownLinear : AltArrowUpLinear} onClick={inverterOrdem} aria-label='Inverter ordenação' className='rounded-full'>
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
                <Button onClick={() => router.push('/nova')} leadingIcon={AddCircleLinear}>Novo lançamento</Button>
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
        )
      ) : abertas.length === 0 ? (
        <EmptyState
          icone={FilterLinear}
          titulo={temSaldo ? 'Nada com esses filtros' : 'Você não tem saldo em nenhum ativo'}
          descricao={temSaldo ? 'Ajuste os filtros para ver suas posições.' : 'Registre uma compra para começar a acompanhar suas posições.'}
        >
          <Button onClick={() => router.push('/nova')} leadingIcon={AddCircleLinear}>Novo lançamento</Button>
        </EmptyState>
      ) : (
        <DataView
          itens={abertas}
          colunas={colunasPos}
          chave={(p) => p.simbolo + '|' + p.plataforma}
          onItemClick={(p) => setDetalhePos(p)}
          rotuloItem={(p) => `Ver detalhes de ${p.simbolo} na ${p.plataforma}`}
          card={(p) => (
            <article className='rounded-3xl border border-border-button-default bg-background-secondary-default p-4 shadow-card'>
              <div className='flex items-center justify-between gap-3'>
                <div className='flex min-w-0 items-center gap-2.5'>
                  <IconeCripto simbolo={p.simbolo} />
                  <div className='min-w-0'>
                    <p className='truncate text-body-medium text-text-primary'>{p.nome}</p>
                    <p className='truncate text-caption-1-regular text-text-tertiary'>{p.simbolo} · {p.plataforma}</p>
                  </div>
                </div>
                <span className='flex shrink-0 items-center gap-2'>
                  <DeltaPill valor={p.pct} />
                  <AltArrowRightLinear size={16} className='text-text-tertiary' aria-hidden />
                </span>
              </div>

              <div className='mt-4 flex items-end justify-between gap-3'>
                <div className='min-w-0'>
                  <p className='text-caption-1-medium text-text-tertiary'>Valor atual</p>
                  <p className='text-title-2-semibold tabular-nums text-text-primary'>
                    {p.valorAtual != null ? <Valor tipo='brl' valor={p.valorAtual} /> : '—'}
                  </p>
                </div>
                <div className='shrink-0 text-right'>
                  <p className='text-caption-1-medium text-text-tertiary'>Lucro</p>
                  <Money valor={p.lucro} className='text-body-medium' />
                </div>
              </div>

              <dl className='mt-3 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-separator-border pt-3'>
                <Campo rotulo='Saldo'><Valor tipo='qtd' valor={p.saldo} /></Campo>
                <Campo rotulo='Preço médio'><Valor tipo='brl' valor={p.medio} /></Campo>
                <Campo rotulo='Cotação'>{p.cotacao != null ? v.brlMercado(p.cotacao) : '-'}</Campo>
                <Campo rotulo='Realizado'><Money valor={p.realizado} tom='neutro' /></Campo>
              </dl>

            </article>
          )}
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

      <Dialog aberto={modalPrecosAberto && !!resumoAtual} onFechar={fecharPrecos} titulo='Preços atualizados' className='max-w-lg'>
        {resumoAtual ? (
          <div className='mt-3'>
            {atualizacoes.length > 1 ? (
              <div className='mb-4 flex items-center justify-between gap-2 rounded-xl border border-border-button-default bg-background-tertiary-default p-1.5'>
                <ComTooltip rotulo='Atualização anterior'>
                  <Button
                    variant='secondary'
                    size='small'
                    iconOnly
                    leadingIcon={AltArrowLeftLinear}
                    aria-label='Atualização anterior'
                    disabled={indiceAtualizacao === 0}
                    onClick={() => setIndiceAtualizacao((i) => Math.max(0, i - 1))}
                  />
                </ComTooltip>
                <div className='min-w-0 text-center'>
                  <p className='text-caption-1-semibold text-text-secondary'>
                    Atualização {indiceAtualizacao + 1} de {atualizacoes.length}
                  </p>
                  <p className='text-caption-1-regular tabular-nums text-text-tertiary'>
                    {new Date(resumoAtual.quando).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                  </p>
                </div>
                <ComTooltip rotulo='Próxima atualização'>
                  <Button
                    variant='secondary'
                    size='small'
                    iconOnly
                    leadingIcon={AltArrowRightLinear}
                    aria-label='Próxima atualização'
                    disabled={indiceAtualizacao >= atualizacoes.length - 1}
                    onClick={() => setIndiceAtualizacao((i) => Math.min(atualizacoes.length - 1, i + 1))}
                  />
                </ComTooltip>
              </div>
            ) : null}

            <p className='text-body-2-regular text-text-tertiary'>
              {resumoAtual.mudancas.length === 1
                ? '1 ativo teve o preço atualizado.'
                : `${resumoAtual.mudancas.length} ativos tiveram o preço atualizado.`}
            </p>

            <div className='mt-3 rounded-2xl bg-background-primary-default p-3'>
              <div className='flex items-start justify-between gap-3'>
                <div className='min-w-0'>
                  <p className='text-caption-1-regular text-text-tertiary'>Valor da carteira</p>
                  <p className='text-caption-1-regular text-text-tertiary line-through'><Valor tipo='brl' valor={resumoAtual.antes.atual} /></p>
                  <p className='text-title-3-semibold tabular-nums text-text-primary'><Valor tipo='brl' valor={resumoAtual.depois.atual} /></p>
                </div>
                <div className='shrink-0 text-right'>
                  <DeltaPill valor={pctAtualizacao} />
                  <Money valor={deltaAtualizacao} className='mt-1 block text-body-2-medium' />
                </div>
              </div>
            </div>

            <div className='mt-3'>
              <div
                className={cx(
                  'flex flex-col gap-1.5',
                  mostrarTodosAtivos && temMaisAtivos && 'max-h-[42dvh] overflow-y-auto pe-1',
                )}
                style={mostrarTodosAtivos && temMaisAtivos ? {
                  maskImage: 'linear-gradient(to bottom, transparent 0, black 14px, black calc(100% - 14px), transparent 100%)',
                  WebkitMaskImage: 'linear-gradient(to bottom, transparent 0, black 14px, black calc(100% - 14px), transparent 100%)',
                } : undefined}
              >
                {mudancasVisiveis.map((m) => <LinhaMudanca key={m.simbolo} m={m} />)}
              </div>

              {temMaisAtivos ? (
                <Button
                  variant='ghost'
                  size='small'
                  className='mt-2 -ms-1'
                  onClick={() => setMostrarTodosAtivos((v) => !v)}
                >
                  {mostrarTodosAtivos ? 'Mostrar menos' : `Ver todos os ${resumoAtual.mudancas.length} ativos`}
                </Button>
              ) : null}
            </div>

            <div className='mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-separator-border pt-3 text-caption-1-regular text-text-tertiary'>
              <div className='flex flex-wrap items-center gap-x-3 gap-y-1'>
                <span className='font-medium'>Silenciar:</span>
                {DURACOES_SILENCIO.map((d) => (
                  <button
                    key={d.rotulo}
                    type='button'
                    onClick={() => silenciarNoPainel(d.ms, d.rotulo)}
                    className='text-accent-600 transition hover:underline dark:text-accent-400'
                  >
                    {d.rotulo}
                  </button>
                ))}
              </div>
              <button
                type='button'
                onClick={alternarModoNoModal}
                className='text-caption-1-semibold text-accent-600 transition hover:underline dark:text-accent-400'
              >
                {modoAlerta === 'modal' ? 'Usar toast' : 'Usar modal'}
              </button>
            </div>

            <Button className='mt-3 w-full' onClick={fecharPrecos}>Entendi</Button>
          </div>
        ) : null}
      </Dialog>

      <Dialog aberto={modalAnaliseAberto && !!analiseNova} onFechar={fecharAnaliseNova} titulo='Análise atualizada' className='max-w-lg'>
        {analiseNova ? (
          <div className='mt-3'>
            <p className='text-caption-1-regular text-text-tertiary'>
              Gerada em {new Date(analiseNova.geradoEm).toLocaleString('pt-BR', {
                day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
              })}
            </p>

            <div className='mt-3 flex flex-wrap items-center gap-2'>
              <span className={`rounded-full px-2.5 py-1 text-caption-1-semibold ${ESTILO_RISCO[analiseNova.risco]}`}>
                Risco {analiseNova.risco}
              </span>
              <span className='text-caption-1-regular text-text-tertiary'>
                {analiseNova.ativos.length} ativo(s) analisado(s)
              </span>
            </div>

            <p className='mt-3 text-body-2-regular text-text-secondary'>{analiseNova.resumo}</p>

            {analiseNova.alertas.length ? (
              <ul className='mt-3 space-y-1.5'>
                {analiseNova.alertas.slice(0, 3).map((alerta, i) => (
                  <li key={i} className='flex gap-2 text-caption-1-regular text-text-tertiary'>
                    <span className='mt-1.5 size-1.5 shrink-0 rounded-full bg-accent-500' />
                    <span>{alerta}</span>
                  </li>
                ))}
              </ul>
            ) : null}

            <p className='mt-3 text-caption-1-regular text-text-tertiary'>{analiseNova.aviso}</p>

            <div className='mt-4 flex gap-2'>
              <Button variant='secondary' className='flex-1' onClick={fecharAnaliseNova}>Entendi</Button>
              <Button className='flex-1' onClick={() => { fecharAnaliseNova(); router.push('/analise'); }}>Ver análise</Button>
            </div>
          </div>
        ) : null}
      </Dialog>

      <Dialog
        aberto={!!detalheLanc}
        onFechar={() => setDetalheLanc(null)}
        titulo={detalheLanc ? `Lançamento #${detalheLanc.numero ?? '-'}` : 'Lançamento'}
      >
        {detalheLanc ? (
          <>
            <div className='mt-4 flex items-start gap-3'>
              <IconeCripto simbolo={detalheLanc.simbolo} tamanho={36} />
              <div className='min-w-0 flex-1'>
                <p className='truncate text-body-medium text-text-primary'>{detalheLanc.nome}</p>
                <p className='truncate text-caption-1-regular text-text-tertiary'>
                  {detalheLanc.simbolo} · {detalheLanc.plataforma}
                </p>
              </div>
              <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-caption-1-semibold ${badgeTipo(detalheLanc.tipo)}`}>
                {rotuloTipo(detalheLanc.tipo)}
              </span>
            </div>

            <dl className='mt-4 grid grid-cols-2 gap-x-4 gap-y-3 rounded-2xl border border-border-button-default bg-background-tertiary-default/50 p-4'>
              <Campo rotulo='Data'>{fmtData(detalheLanc.data)}</Campo>
              <Campo rotulo='Quantidade'><Valor tipo='qtd' valor={detalheLanc.quantidade} /></Campo>
              <Campo rotulo='Cotação'>{v.brlMercado(detalheLanc.cotacao)}</Campo>
              <Campo rotulo='Valor bruto'><Valor tipo='brl' valor={detalheLanc.valor} /></Campo>
              <Campo rotulo='Taxa'><Valor tipo='brl' valor={detalheLanc.taxa} /></Campo>
              <Campo rotulo='Total efetivo'><Valor tipo='brl' valor={totalLancamento(detalheLanc)} /></Campo>
              {detalheLanc.tipo === 'venda' ? (
                <Campo rotulo='Resultado'><Money valor={resultado.get(detalheLanc.id) ?? null} /></Campo>
              ) : null}
              <Campo rotulo='Registrado em'>
                {new Date(detalheLanc.created_at).toLocaleString('pt-BR', {
                  day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
                })}
              </Campo>
            </dl>

            <div className='mt-5 flex flex-col gap-2 sm:flex-row'>
              <Button variant='secondary' className='flex-1' onClick={() => setDetalheLanc(null)}>Fechar</Button>
              <Button
                variant='secondary'
                className='flex-1'
                leadingIcon={PenLinear}
                onClick={() => {
                  const id = detalheLanc.id;
                  setDetalheLanc(null);
                  router.push('/editar/' + id);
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
      >
        {detalhePos ? (() => {
          const patrimonio = posicoes.reduce((s, p) => s + (p.valorAtual ?? 0), 0);
          const peso = patrimonio > 0 && detalhePos.valorAtual != null
            ? (detalhePos.valorAtual / patrimonio) * 100
            : null;
          return (
            <>
              <div className='mt-4 flex items-start gap-3'>
                <IconeCripto simbolo={detalhePos.simbolo} tamanho={36} />
                <div className='min-w-0 flex-1'>
                  <p className='truncate text-body-medium text-text-primary'>{detalhePos.nome}</p>
                  <p className='truncate text-caption-1-regular text-text-tertiary'>
                    {detalhePos.simbolo} · {detalhePos.plataforma}
                  </p>
                </div>
                <DeltaPill valor={detalhePos.pct} />
              </div>

              <dl className='mt-4 grid grid-cols-2 gap-x-4 gap-y-3 rounded-2xl border border-border-button-default bg-background-tertiary-default/50 p-4'>
                <Campo rotulo='Saldo'><Valor tipo='qtd' valor={detalhePos.saldo} /></Campo>
                <Campo rotulo='Preço médio'><Valor tipo='brl' valor={detalhePos.medio} /></Campo>
                <Campo rotulo='Cotação'>
                  {detalhePos.cotacao != null ? v.brlMercado(detalhePos.cotacao) : '-'}
                </Campo>
                <Campo rotulo='Valor atual'><Valor tipo='brl' valor={detalhePos.valorAtual} /></Campo>
                <Campo rotulo='Custo total'><Valor tipo='brl' valor={detalhePos.custo} /></Campo>
                <Campo rotulo='Lucro / Prejuízo'><Money valor={detalhePos.lucro} /></Campo>
                <Campo rotulo='Variação'><Delta valor={detalhePos.pct} /></Campo>
                <Campo rotulo='Realizado'><Money valor={detalhePos.realizado} tom='neutro' /></Campo>
                <Campo rotulo='Peso na carteira'><Valor tipo='pct' valor={peso} sinal={false} casas={1} /></Campo>
              </dl>

              <div className='mt-5 flex flex-col gap-2 sm:flex-row'>
                <Button variant='secondary' className='flex-1' onClick={() => setDetalhePos(null)}>Fechar</Button>
                <Button
                  className='flex-1'
                  leadingIcon={MoneyBagLinear}
                  onClick={() => {
                    const p = detalhePos;
                    setDetalhePos(null);
                    irVender(p.simbolo, p.plataforma);
                  }}
                >
                  Vender
                </Button>
              </div>
            </>
          );
        })() : null}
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
      <ComTooltip rotulo='Remover filtro'>
        <button type='button' onClick={onLimpar} aria-label='Remover filtro' className='grid size-4 place-items-center rounded-full hover:bg-background-tertiary-hover'>
          <CloseCircleLinear size={12} />
        </button>
      </ComTooltip>
    </span>
  );
}
