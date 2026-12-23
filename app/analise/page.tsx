'use client';

import { useMemo, useEffect, useRef, useState } from 'react';
import { AltArrowDownLinear, MagicStickLinear, RefreshLinear, WalletLinear, WalletMoneyLinear, InfoCircleLinear, WidgetLinear } from 'solar-icon-set';
import { cx } from '@/utils/cx';
import { supabase } from '@/lib/supabase';
import { useSessao } from '@/lib/useSessao';
import { useValores } from '@/lib/privacidade';
import { PageHeader } from '@/components/ui/page-header';
import { IconeBotao } from '@/components/ui/icone-botao';
import { Surface } from '@/components/ui/surface';
import { Valor } from '@/components/ui/valor';
import { Spinner } from '@/components/ui/spinner';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { Stat } from '@/components/ui/stat';
import { Delta, Money } from '@/components/ui/money';
import { Button } from '@/components/base/buttons/button';
import IconeCripto from '@/components/ui/IconeCripto';
import { useToast } from '@/components/ui/toast';
import { classeNavSecao, classeNavSecoes } from '@/components/ui/nav-secoes';
import { chamarFuncao } from '@/lib/funcoes';
import {
  ESTILO_RISCO,
  ESTILO_SAUDE,
  ESTILO_SUGESTAO,
  ESTILO_TENDENCIA,
  ROTULO_RISCO,
  ROTULO_SAUDE,
  ROTULO_SUGESTAO,
  ROTULO_SUGESTAO_CURTO,
  rotuloTendencia,
  type AnaliseMercado,
  type AtivoAnalise,
  type DestaqueCripto,
  type DestaqueDinheiro,
  type DinheiroAnalise,
  type Sugestao,
} from '@/lib/analise';

const ETAPAS = ['Lendo suas posições…', 'Buscando o histórico de 30 dias…', 'Analisando com IA…'];

const SECOES_ANALISE = [
  { id: 'panorama', rotulo: 'Panorama', icone: WidgetLinear },
  { id: 'ativos', rotulo: 'Ativos', icone: WalletLinear },
  { id: 'dinheiro', rotulo: 'Dinheiro', icone: WalletMoneyLinear },
] as const;

type SecaoAnalise = (typeof SECOES_ANALISE)[number]['id'];

function Pct({ valor, usuario = false }: { valor: number | null; usuario?: boolean }) {
  const v = useValores();
  if (valor == null) return <span className='text-text-tertiary'>—</span>;
  const cor = usuario && v.oculto
    ? 'text-text-primary'
    : valor > 0 ? 'text-state-success-text' : valor < 0 ? 'text-text-error-primary' : 'text-text-tertiary';
  return (
    <span className={`tabular-nums ${cor}`}>
      {usuario ? <Valor tipo='pct' valor={valor} /> : v.pctMercado(valor)}
    </span>
  );
}

function AtivoCard({ a }: { a: AtivoAnalise }) {
  const v = useValores();
  return (
    <Surface className='p-4'>
      <div className='flex items-start justify-between gap-3'>
        <div className='flex min-w-0 items-center gap-2.5'>
          <IconeCripto simbolo={a.simbolo} />
          <div className='min-w-0'>
            <p className='truncate text-body-medium text-text-primary'>{a.nome}</p>
            <p className='truncate text-caption-1-regular text-text-tertiary'>{a.simbolo} · {a.plataforma}</p>
          </div>
        </div>
        <div className='flex shrink-0 flex-col items-end gap-1'>
          <span className={`rounded-full px-2.5 py-1 text-caption-1-semibold ${ESTILO_SUGESTAO[a.sugestao]}`}>
            {ROTULO_SUGESTAO[a.sugestao]}
          </span>
          <span className={`text-caption-1-semibold ${ESTILO_TENDENCIA[a.tendencia]}`}>
            {rotuloTendencia(a.tendencia)}
          </span>
        </div>
      </div>

      <div className='mt-3 grid grid-cols-3 gap-x-3 gap-y-2 border-y border-separator-border py-3 text-caption-1-regular'>
        <div>
          <p className='text-text-tertiary'>Sua posição</p>
          <p className='text-body-2-medium tabular-nums text-text-primary'><Valor tipo='qtd' valor={a.saldo} /> {a.simbolo}</p>
        </div>
        <div>
          <p className='text-text-tertiary'>Valor atual</p>
          <p className='text-body-2-medium tabular-nums text-text-primary'><Valor tipo='brl' valor={a.valorAtual} /></p>
        </div>
        <div className='text-right'>
          <p className='text-text-tertiary'>Resultado</p>
          <p className='text-body-2-medium tabular-nums'><Pct valor={a.lucroPct} usuario /></p>
        </div>
      </div>

      <div className='mt-3 grid grid-cols-3 gap-x-3 gap-y-2 text-caption-1-regular'>
        <div><p className='text-text-tertiary'>Preço atual</p><p className='text-body-2-medium tabular-nums text-text-primary'>{v.brlMercado(a.precoAtual)}</p></div>
        <div><p className='text-text-tertiary'>Preço médio</p><p className='text-body-2-medium tabular-nums text-text-primary'><Valor tipo='brl' valor={a.precoMedio} /></p></div>
        <div><p className='text-text-tertiary'>Peso</p><p className='text-body-2-medium tabular-nums text-text-primary'><Valor tipo='pct' valor={a.peso} sinal={false} casas={1} /></p></div>
        <div><p className='text-text-tertiary'>7 dias</p><p className='text-body-2-medium'><Pct valor={a.variacao7d} /></p></div>
        <div><p className='text-text-tertiary'>30 dias</p><p className='text-body-2-medium'><Pct valor={a.variacao30d} /></p></div>
        <div><p className='text-text-tertiary'>RSI (14)</p><p className='text-body-2-medium tabular-nums text-text-primary'>{a.rsi14 != null ? a.rsi14.toFixed(0) : '—'}</p></div>
      </div>

      <details className='group mt-3 border-t border-separator-border pt-3'>
        <summary className='flex cursor-pointer list-none items-center justify-between gap-2 text-caption-1-semibold text-text-secondary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring'>
          <span>Cenários e leitura</span>
          <span className='flex items-center gap-2 text-text-tertiary'>
            <span className='text-caption-1-regular'>{a.confianca}% de confiança</span>
            <AltArrowDownLinear size={14} className='transition-transform group-open:rotate-180' aria-hidden />
          </span>
        </summary>

        <div className='mt-3 flex flex-col gap-2'>
          <div className='grid grid-cols-2 gap-2'>
            <div className='rounded-xl border border-border-button-default bg-background-primary-default p-2.5'>
              <p className='text-caption-1-regular text-text-tertiary'>Suporte</p>
              <p className='text-body-2-medium tabular-nums text-text-primary'>{a.suporte != null ? v.brlMercado(a.suporte) : '—'}</p>
            </div>
            <div className='rounded-xl border border-border-button-default bg-background-primary-default p-2.5'>
              <p className='text-caption-1-regular text-text-tertiary'>Resistência</p>
              <p className='text-body-2-medium tabular-nums text-text-primary'>{a.resistencia != null ? v.brlMercado(a.resistencia) : '—'}</p>
            </div>
          </div>

          <div className='grid gap-2 sm:grid-cols-2'>
            <div className='rounded-xl border border-border-button-default bg-background-primary-default p-2.5'>
              <p className='text-caption-1-semibold text-state-success-text'>Cenário positivo</p>
              <p className='mt-1 text-caption-1-regular text-text-secondary'>{a.cenario_positivo}</p>
            </div>
            <div className='rounded-xl border border-border-button-default bg-background-primary-default p-2.5'>
              <p className='text-caption-1-semibold text-text-error-primary'>Cenário de risco</p>
              <p className='mt-1 text-caption-1-regular text-text-secondary'>{a.cenario_negativo}</p>
            </div>
          </div>

          <div>
            <p className='text-caption-1-regular text-text-tertiary'>Leitura</p>
            <p className='mt-0.5 text-caption-1-regular text-text-secondary'>{a.motivo}</p>
          </div>

          <div className='h-1.5 overflow-hidden rounded-full bg-background-tertiary-default'>
            <div className='h-full rounded-full bg-accent-600' style={{ width: `${Math.max(4, Math.min(100, a.confianca))}%` }} />
          </div>
        </div>
      </details>
    </Surface>
  );
}

function TextoDestaque({ d }: { d: DestaqueDinheiro }) {
  if (d.tipo === 'maior_categoria') {
    return (
      <>
        Seu maior gasto foi em <strong className='font-medium text-text-primary'>{d.rotulo}</strong>:{' '}
        <Valor tipo='brl' valor={d.valor} /> ({d.pct.toFixed(0).replace('.', ',')}% das saídas).
      </>
    );
  }
  if (d.tipo === 'categoria_variacao') {
    return (
      <>
        <strong className='font-medium text-text-primary'>{d.rotulo}</strong> subiu <Valor tipo='pct' valor={d.variacaoPct} /> em
        relação a {d.mesAnterior}.
      </>
    );
  }
  if (d.tipo === 'saidas' || d.tipo === 'entradas') {
    const rotulo = d.tipo === 'saidas' ? 'saídas' : 'entradas';
    if (d.variacaoPct == null) return <>Sem {rotulo} em {d.mesAnterior} para comparar.</>;
    return (
      <>
        Suas {rotulo} estão <Valor tipo='pct' valor={Math.abs(d.variacaoPct)} />{' '}
        {d.variacaoPct >= 0 ? 'maiores' : 'menores'} que em {d.mesAnterior}.
      </>
    );
  }
  if (d.tipo === 'media_diaria') {
    return <>Média de <Valor tipo='brl' valor={d.valor} /> por dia nos {d.dias} dias do mês.</>;
  }
  if (d.tipo === 'maior_saida') {
    const [ano, mes, dia] = d.data.split('-');
    return (
      <>
        Maior saída: <strong className='font-medium text-text-primary'>{d.descricao}</strong> —{' '}
        <Valor tipo='brl' valor={d.valor} /> em {dia}/{mes}/{ano}.
      </>
    );
  }
  if (d.tipo === 'conta_negativa') {
    return <>A conta <strong className='font-medium text-text-primary'>{d.nome}</strong> está negativa em <Valor tipo='brl' valor={Math.abs(d.valor)} />.</>;
  }
  return d.saldo >= 0 ? (
    <>
      Você guardou <Valor tipo='brl' valor={d.saldo} /> este mês
      {d.pct != null ? <> (<Valor tipo='pct' valor={d.pct} /> das entradas)</> : null}.
    </>
  ) : (
    <>As saídas passaram as entradas em <Valor tipo='brl' valor={Math.abs(d.saldo)} /> este mês.</>
  );
}

function TextoDestaqueCripto({ d }: { d: DestaqueCripto }) {
  if (d.tipo === 'ativo_variacao') {
    return (
      <>
        <strong className='font-medium text-text-primary'>{d.nome}</strong> {d.positivo ? 'subiu' : 'caiu'}{' '}
        <Valor tipo='pct' valor={Math.abs(d.variacaoPct)} /> em 30 dias.
      </>
    );
  }
  if (d.tipo === 'maior_posicao') {
    return (
      <>
        Sua maior posição é <strong className='font-medium text-text-primary'>{d.simbolo}</strong>, com{' '}
        <Valor tipo='pct' valor={d.pesoPct} /> da carteira.
      </>
    );
  }
  if (d.tipo === 'resultado') {
    return (
      <>
        Resultado não realizado: <Money valor={d.valor} />
        {d.pct != null ? <> (<Delta valor={d.pct} />)</> : null}.
      </>
    );
  }
  return (
    <>
      A carteira está concentrada em <strong className='font-medium text-text-primary'>{d.simbolo}</strong> (
      <Valor tipo='pct' valor={d.pesoPct} />).
    </>
  );
}

function DinheiroCard({ d }: { d: DinheiroAnalise }) {
  return (
    <Surface id='dinheiro' className='scroll-mt-24 p-5'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <h2 className='text-title-3-semibold text-text-primary'>Dinheiro</h2>
        <span className={`rounded-full px-2.5 py-1 text-caption-1-semibold ${ESTILO_SAUDE[d.saude]}`}>
          {ROTULO_SAUDE[d.saude]}
        </span>
      </div>
      <p className='mt-2 text-body-2-regular text-text-secondary'>{d.resumo}</p>

      <div className='mt-4 grid gap-5 border-t border-separator-border pt-4 md:grid-cols-2'>
        <div>
          <div className='grid grid-cols-2 gap-4'>
            <Stat rotulo='Entradas' valor={<Valor tipo='brl' valor={d.mes.entradas} />} />
            <Stat rotulo='Saídas' valor={<Valor tipo='brl' valor={d.mes.saidas} />} />
            <Stat
              rotulo='Saldo do mês'
              valor={<Money valor={d.mes.saldo} />}
              className='col-span-2'
            />
          </div>
          <p className='mt-2 text-caption-1-regular text-text-tertiary'>{d.mes.rotulo}</p>

          {(d.destaques ?? []).length ? (
            <ul className='mt-3 space-y-1.5'>
              {(d.destaques ?? []).map((item, indice) => (
                <li key={indice} className='flex items-start gap-2 text-body-2-regular text-text-secondary'>
                  <InfoCircleLinear size={14} className='mt-0.5 shrink-0 text-foreground-icon-tertiary' aria-hidden />
                  <span className='min-w-0'><TextoDestaque d={item} /></span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <div>
          {d.categorias.length ? (
            <div>
              <p className='text-caption-1-medium uppercase tracking-[0.06em] text-text-tertiary'>Maiores saídas</p>
              <ul className='mt-2 space-y-2'>
                {d.categorias.map((c) => (
                  <li key={c.rotulo}>
                    <div className='flex items-baseline justify-between gap-3'>
                      <span className='min-w-0 truncate text-body-2-regular text-text-secondary'>{c.rotulo}</span>
                      <span className='shrink-0 text-caption-1-regular tabular-nums text-text-tertiary'>
                        <Valor tipo='brl' valor={c.valor} /> · {c.pct.toFixed(0).replace('.', ',')}%
                      </span>
                    </div>
                    <div className='mt-1 h-1.5 overflow-hidden rounded-full bg-background-tertiary-default' aria-hidden>
                      <div className='h-full rounded-full bg-accent-500' style={{ width: `${Math.min(100, Math.max(1, c.pct))}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {d.alertas.length ? (
            <ul className='mt-3 space-y-1.5 border-t border-separator-border pt-3'>
              {d.alertas.map((alerta) => (
                <li key={alerta} className='flex items-start gap-2 text-caption-1-regular text-text-secondary'>
                  <InfoCircleLinear size={14} className='mt-0.5 shrink-0 text-state-warning-text' aria-hidden />
                  {alerta}
                </li>
              ))}
            </ul>
          ) : null}

      {d.sugestoes.length ? (
        <ul className='mt-4 space-y-1.5 border-t border-separator-border pt-3'>
          {d.sugestoes.map((sugestao) => (
            <li key={sugestao} className='flex items-start gap-2 text-caption-1-regular text-text-secondary'>
              <InfoCircleLinear size={14} className='mt-0.5 shrink-0 text-foreground-icon-tertiary' aria-hidden />
              {sugestao}
            </li>
          ))}
        </ul>
      ) : null}
        </div>
      </div>
    </Surface>
  );
}

export default function AnalisePage() {
  const pronto = useSessao();
  const { mostrar } = useToast();
  const [analise, setAnalise] = useState<AnaliseMercado | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [carregandoInicial, setCarregandoInicial] = useState(true);
  const [erro, setErro] = useState('');
  const [etapa, setEtapa] = useState(ETAPAS[0]);
  const [secaoAtiva, setSecaoAtiva] = useState<SecaoAnalise>('panorama');
  const [filtroSugestao, setFiltroSugestao] = useState<'todas' | Sugestao>('todas');
  const [ordemAtivos, setOrdemAtivos] = useState<'peso' | 'resultado' | 'variacao'>('peso');
  const timer = useRef<number | null>(null);

  // Seções só aparecem quando há dados para elas.
  const secoes = SECOES_ANALISE.filter((secao) =>
    (secao.id !== 'dinheiro' || !!analise?.dinheiro) &&
    (secao.id !== 'ativos' || !!analise?.ativos.length),
  );

  // Destaca na sidebar a seção visível enquanto a página rola.
  useEffect(() => {
    if (!analise) return;
    const alvos = SECOES_ANALISE
      .map(({ id }) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);
    if (!alvos.length) return;

    const observador = new IntersectionObserver(
      (entradas) => {
        const visivel = entradas
          .filter((entrada) => entrada.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (visivel) setSecaoAtiva(visivel.target.id as SecaoAnalise);
      },
      { rootMargin: '-96px 0px -55% 0px' },
    );
    alvos.forEach((el) => observador.observe(el));
    return () => observador.disconnect();
  }, [analise]);

  useEffect(() => () => {
    if (timer.current) window.clearInterval(timer.current);
  }, []);

  // Carrega a última análise salva, sem gastar IA.
  useEffect(() => {
    if (!pronto) return;
    let vivo = true;
    (async () => {
      try {
        const { data } = await supabase
          .from('analises_mercado')
          .select('analise')
          .maybeSingle();
        if (vivo && data?.analise) setAnalise(data.analise as AnaliseMercado);
      } finally {
        if (vivo) setCarregandoInicial(false);
      }
    })();
    return () => { vivo = false; };
  }, [pronto]);

  async function gerar() {
    if (carregando) return;
    setErro('');
    setCarregando(true);
    setEtapa(ETAPAS[0]);
    let indice = 0;
    timer.current = window.setInterval(() => {
      indice = (indice + 1) % ETAPAS.length;
      setEtapa(ETAPAS[indice]);
    }, 2200);

    try {
      const { data: sessao } = await supabase.auth.getSession();
      const token = sessao.session?.access_token;
      if (!token) throw new Error('Sessão inválida. Entre de novo.');
      const r = await chamarFuncao('analises', token);
      const j = await r.json();
      if (!r.ok) throw new Error(j.erro ?? 'Não consegui gerar a análise.');
      setAnalise(j as AnaliseMercado);
      mostrar('Análise atualizada.', 'sucesso');
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      if (timer.current) window.clearInterval(timer.current);
      timer.current = null;
      setCarregando(false);
    }
  }

  if (!pronto) return null;

  const resumoCripto = (analise?.ativos ?? []).reduce(
    (soma, ativo) => {
      soma.valor += ativo.valorAtual ?? 0;
      soma.lucro += ativo.lucro ?? 0;
      soma.custo += ativo.precoMedio * ativo.saldo;
      return soma;
    },
    { valor: 0, lucro: 0, custo: 0 },
  );
  const lucroPct = resumoCripto.custo > 0 ? (resumoCripto.lucro / resumoCripto.custo) * 100 : null;

  const ativosVisiveis = (analise?.ativos ?? [])
    .filter((ativo) => filtroSugestao === 'todas' || ativo.sugestao === filtroSugestao)
    .sort((a, b) => {
      if (ordemAtivos === 'resultado') return (b.lucro ?? 0) - (a.lucro ?? 0);
      if (ordemAtivos === 'variacao') return (b.variacao30d ?? -Infinity) - (a.variacao30d ?? -Infinity);
      return b.peso - a.peso;
    });

  const comSidebar = Boolean(analise) && !carregandoInicial && !carregando;

  return (
    <div className='w-full pb-4'>
      <PageHeader
        titulo='Análises'
        subtitulo='Cenários a partir das suas posições, preços e dinheiro'
        acoes={
          carregando ? (
            <span role='status' aria-label='Gerando análise' className='grid size-10 place-items-center text-text-secondary'>
              <Spinner className='size-4' />
            </span>
          ) : (
            <IconeBotao
              icone={analise ? RefreshLinear : MagicStickLinear}
              rotulo={analise ? 'Atualizar análise' : 'Gerar análise'}
              onClick={gerar}
              disabled={carregandoInicial}
              tamanho={20}
            />
          )
        }
      />

      <div className={cx('w-full', comSidebar ? 'lg:grid lg:grid-cols-[220px_minmax(0,720px)] lg:items-start lg:gap-8' : 'mx-auto max-w-[900px]')}>
        {comSidebar ? (
          <nav
            aria-label='Seções da análise'
            className={classeNavSecoes}
          >
            {secoes.map(({ id, rotulo, icone: Icone }) => {
              const ativa = secaoAtiva === id;
              return (
                <a
                  key={id}
                  href={`#${id}`}
                  onClick={() => setSecaoAtiva(id)}
                  aria-current={ativa ? 'location' : undefined}
                  className={classeNavSecao(ativa)}
                >
                  <Icone size={18} aria-hidden />
                  {rotulo}
                </a>
              );
            })}
          </nav>
        ) : null}

        <div className='min-w-0'>
      <Surface className='mb-4 flex items-start gap-2.5 p-4'>
        <MagicStickLinear size={18} className='mt-0.5 shrink-0 text-accent-600 dark:text-accent-400' />
        <p className='text-caption-1-regular text-text-secondary'>
          A IA combina suas posições com preço atual, variação de 7/30 dias, RSI e faixa de 30 dias, e lê o seu dinheiro do mês (entradas, saídas, categorias e contas). São cenários, não garantias.
          Conteúdo educativo — não é recomendação de investimento.
        </p>
      </Surface>

      {erro ? (
        <div role='alert' className='mb-4 rounded-2xl border border-border-error-default/40 bg-background-tertiary-error px-4 py-3 text-body-2-regular text-text-error-primary'>{erro}</div>
      ) : null}

      {carregandoInicial ? (
        <Surface className='flex items-center gap-3 p-4' aria-busy>
          <Spinner className='text-accent-600' />
          <div>
            <p className='text-body-medium text-text-primary'>Carregando última análise</p>
            <p className='text-caption-1-regular text-text-tertiary'>Buscando o que foi salvo na sua conta…</p>
          </div>
        </Surface>
      ) : carregando ? (
        <div className='space-y-3' aria-busy>
          <Surface className='flex items-center gap-3 p-4'>
            <Spinner className='text-accent-600' />
            <div>
              <p className='text-body-medium text-text-primary'>Gerando análise</p>
              <p className='text-caption-1-regular text-text-tertiary'>{etapa}</p>
            </div>
          </Surface>
          <div className='grid gap-3 sm:grid-cols-2'>
            <Skeleton className='h-48 w-full rounded-3xl' />
            <Skeleton className='h-48 w-full rounded-3xl' />
          </div>
        </div>
      ) : analise ? (
        <div className='space-y-4'>
          <Surface className='grid grid-cols-2 gap-4 p-4 lg:grid-cols-4'>
            <div>
              <p className='text-caption-1-medium uppercase tracking-[0.06em] text-text-tertiary'>Cripto hoje</p>
              <p className='mt-1 text-title-3-semibold tabular-nums text-text-primary'>
                <Valor tipo='brl' valor={resumoCripto.valor} />
              </p>
            </div>
            <div>
              <p className='text-caption-1-medium uppercase tracking-[0.06em] text-text-tertiary'>Não realizado</p>
              <p className='mt-1 flex flex-wrap items-baseline gap-x-2 text-title-3-semibold tabular-nums text-text-primary'>
                <Money valor={resumoCripto.lucro} />
                <Delta valor={lucroPct} className='text-caption-1-semibold' />
              </p>
            </div>
            <div>
              <p className='text-caption-1-medium uppercase tracking-[0.06em] text-text-tertiary'>Risco</p>
              <p className='mt-1'>
                <span className={`inline-flex rounded-full px-2.5 py-1 text-caption-1-semibold ${ESTILO_RISCO[analise.risco]}`}>
                  {ROTULO_RISCO[analise.risco]}
                </span>
              </p>
            </div>
            <div>
              <p className='text-caption-1-medium uppercase tracking-[0.06em] text-text-tertiary'>Dinheiro no mês</p>
              {analise.dinheiro ? (
                <p className='mt-1 flex flex-wrap items-baseline gap-x-2 text-title-3-semibold tabular-nums text-text-primary'>
                  <Money valor={analise.dinheiro.mes.saldo} />
                  <span className={`rounded-full px-2 py-0.5 text-caption-1-semibold ${ESTILO_SAUDE[analise.dinheiro.saude]}`}>
                    {ROTULO_SAUDE[analise.dinheiro.saude]}
                  </span>
                </p>
              ) : (
                <p className='mt-1 text-body-2-regular text-text-tertiary'>Sem dados</p>
              )}
            </div>
          </Surface>

          <Surface id='panorama' className='scroll-mt-24 p-5'>
            <h2 className='text-title-3-semibold text-text-primary'>Panorama</h2>
            <p className='mt-2 text-body-2-regular text-text-secondary'>{analise.resumo}</p>
            <p className='mt-1 text-caption-1-regular text-text-tertiary'>{analise.diversificacao}</p>

            {(analise.destaques ?? []).length ? (
              <ul className='mt-3 space-y-1.5 border-t border-separator-border pt-3'>
                {(analise.destaques ?? []).map((item, indice) => (
                  <li key={indice} className='flex items-start gap-2 text-body-2-regular text-text-secondary'>
                    <InfoCircleLinear size={14} className='mt-0.5 shrink-0 text-foreground-icon-tertiary' aria-hidden />
                    <span className='min-w-0'><TextoDestaqueCripto d={item} /></span>
                  </li>
                ))}
              </ul>
            ) : null}

            {analise.alertas.length ? (
              <ul className='mt-3 space-y-1.5 border-t border-separator-border pt-3'>
                {analise.alertas.map((alerta) => (
                  <li key={alerta} className='flex items-start gap-2 text-caption-1-regular text-text-secondary'>
                    <InfoCircleLinear size={14} className='mt-0.5 shrink-0 text-state-warning-text' aria-hidden />
                    {alerta}
                  </li>
                ))}
              </ul>
            ) : null}

            <p className='mt-3 text-caption-1-regular text-text-tertiary'>
              Gerado em {new Date(analise.geradoEm).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
            </p>
          </Surface>

          {analise.ativos.length ? (
            <div id='ativos' className='scroll-mt-24'>
              <div className='mb-2 flex flex-wrap items-center justify-between gap-2'>
                <div className='flex flex-wrap gap-1.5' role='group' aria-label='Filtrar ativos por sugestão'>
                  {(['todas', 'manter', 'comprar_aos_poucos', 'vender_parcial', 'aguardar'] as const).map((opcao) => {
                    const ativo = filtroSugestao === opcao;
                    return (
                      <button
                        key={opcao}
                        type='button'
                        aria-pressed={ativo}
                        onClick={() => setFiltroSugestao(opcao)}
                        className={`h-9 shrink-0 rounded-full px-3 text-caption-1-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring ${
                          ativo
                            ? 'bg-accent-600 text-text-white'
                            : 'bg-background-tertiary-default text-text-secondary hover:bg-background-tertiary-hover hover:text-text-primary'
                        }`}
                      >
                        {opcao === 'todas' ? 'Todos' : ROTULO_SUGESTAO_CURTO[opcao]}
                      </button>
                    );
                  })}
                </div>
                <select
                  aria-label='Ordenar ativos'
                  className='h-9 rounded-full border border-border-button-default bg-background-primary-default px-3 text-caption-1-semibold text-text-secondary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring'
                  value={ordemAtivos}
                  onChange={(e) => setOrdemAtivos(e.target.value === 'resultado' ? 'resultado' : e.target.value === 'variacao' ? 'variacao' : 'peso')}
                >
                  <option value='peso'>Peso</option>
                  <option value='resultado'>Resultado</option>
                  <option value='variacao'>30 dias</option>
                </select>
              </div>

              <div className='grid gap-3'>
                {ativosVisiveis.map((a) => <AtivoCard key={a.simbolo + a.plataforma} a={a} />)}
              </div>
              {ativosVisiveis.length === 0 ? (
                <p className='py-4 text-center text-body-2-regular text-text-tertiary'>Nenhum ativo com essa sugestão.</p>
              ) : null}
            </div>
          ) : null}

          {analise.dinheiro ? <DinheiroCard d={analise.dinheiro} /> : null}

          <p className='px-1 text-caption-1-regular text-text-tertiary'>{analise.aviso}</p>
        </div>
      ) : (
        <EmptyState
          icone={MagicStickLinear}
          titulo='Entenda o momento dos seus ativos e do seu dinheiro'
          descricao='A análise usa suas posições, o preço atual e o histórico de 30 dias, além do fluxo de dinheiro do mês, para montar cenários e sugestões. Nada é enviado sem você pedir.'
        >
          <Button onClick={gerar} leadingIcon={MagicStickLinear}>Gerar análise agora</Button>
        </EmptyState>
      )}
        </div>
      </div>
    </div>
  );
}
