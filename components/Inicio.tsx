'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AddCircleLinear, AltArrowLeftLinear, AltArrowRightLinear, BellOffLinear, GraphUpLinear, RefreshLinear, WalletLinear } from 'solar-icon-set';
import { supabase } from '@/lib/supabase';
import { EPS, type Posicao } from '@/lib/carteira';
import { MOEDAS } from '@/lib/util';
import { fetchComSessao } from '@/lib/api';
import { registrarAtualizacao } from '@/lib/atualizar';
import { DURACOES_SILENCIO } from '@/lib/alertas-precos';
import type { MudancaPreco } from '@/lib/historico-precos';
import { ComTooltip, IconeBotao } from '@/components/ui/icone-botao';
import TickerPrecos from '@/components/TickerPrecos';
import IconeCripto from '@/components/IconeCripto';
import { Button } from '@/components/base/buttons/button';
import { PageHeader } from '@/components/ui/page-header';
import { DeltaPill, Money } from '@/components/ui/money';
import { Valor } from '@/components/ui/valor';
import { Dialog } from '@/components/ui/dialog';
import { Skeleton, SkeletonLinhas } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { useShell } from '@/components/ui/shell-context';
import { CartaoPatrimonio } from '@/components/carteira/CartaoPatrimonio';
import { DicasAssistente } from '@/components/carteira/DicasAssistente';
import { useAlertasPrecos } from '@/components/inicio/use-alertas-precos';
import { useDadosCarteira } from '@/lib/use-carteira';
import { variacao24h } from '@/lib/historico-carteira';
import { cx } from '@/utils/cx';
import { useValores } from '@/lib/privacidade';
import type { AnaliseMercado, Risco } from '@/lib/analise';

// Ativos sempre presentes na faixa de preços, além dos que estão em carteira.
const DESTAQUES = ['BTC', 'ETH', 'XAUT', 'USDT', 'SOL'] as const;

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
  return { atual, investido, naoReal, pct: investido ? (naoReal / investido) * 100 : 0 };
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

export default function Inicio() {
  const router = useRouter();
  const { abrirChat, nome } = useShell();
  const { lancs, cots, posicoes, atualizadoEm, idsAtivos, series7d, carregando, erroCarga, versao, carregar } = useDadosCarteira();
  const [precosDestaque, setPrecosDestaque] = useState<Record<string, { preco: number; variacao: number | null }>>({});
  const [visivel, setVisivel] = useState(true);
  const [analise, setAnalise] = useState<AnaliseMercado | null>(null);
  const [analiseNova, setAnaliseNova] = useState<AnaliseMercado | null>(null);
  const [analiseCarregando, setAnaliseCarregando] = useState(true);
  const [modalAnaliseAberto, setModalAnaliseAberto] = useState(false);
  const geradoAnaliseRef = useRef<string | null>(null);

  const alertas = useAlertasPrecos({ lancs, cots, versao, visivel, bloqueado: modalAnaliseAberto });

  const primeiroNome = nome.trim().split(/\s+/)[0] ?? '';

  // Mantém o histórico de preços alinhado com a visibilidade da aba.
  useEffect(() => {
    const aoMudar = () => setVisivel(document.visibilityState === 'visible');
    aoMudar();
    document.addEventListener('visibilitychange', aoMudar);
    return () => document.removeEventListener('visibilitychange', aoMudar);
  }, []);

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
    if (!visivel || alertas.modalAberto) return;
    setModalAnaliseAberto(true);
  }, [analiseNova, modalAnaliseAberto, visivel, alertas.modalAberto]);

  function fecharAnaliseNova() {
    setModalAnaliseAberto(false);
    setAnaliseNova(null);
  }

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
    void buscarDestaques();
    const timer = window.setInterval(buscarDestaques, 5 * 60_000);
    return () => window.clearInterval(timer);
  }, [buscarDestaques]);

  useEffect(() => registrarAtualizacao(buscarDestaques), [buscarDestaques]);

  // Recarga disparada pelo pull-to-refresh/online: a carteira é recarregada
  // pelo próprio hook de dados, aqui só a análise e os destaques.
  useEffect(() => {
    const atualizar = () => { void carregarAnalise(); void buscarDestaques(); };
    window.addEventListener('mywallet:atualizar-dados', atualizar);
    return () => window.removeEventListener('mywallet:atualizar-dados', atualizar);
  }, [carregarAnalise, buscarDestaques]);

  // Deixa as telas mais usadas pré-carregadas para a navegação parecer instantânea.
  useEffect(() => {
    router.prefetch('/nova');
    router.prefetch('/carteira');
    router.prefetch('/analise');
    router.prefetch('/conta');
  }, [router]);

  const ticker = useMemo(() => {
    const vistos = new Set<string>();
    const itens: { simbolo: string; preco: number; variacao: number | null }[] = [];
    for (const p of posicoes) {
      if (p.saldo <= EPS || p.cotacao == null || vistos.has(p.simbolo)) continue;
      vistos.add(p.simbolo);
      itens.push({
        simbolo: p.simbolo,
        preco: p.cotacao,
        // Variação de mercado 24h (a mesma para qualquer pessoa), não o
        // resultado da posição do usuário.
        variacao: variacao24h(series7d.get(p.simbolo.toUpperCase())),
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
  }, [posicoes, precosDestaque, series7d]);

  const resumo = resumoCarteira(posicoes);
  const realizado = posicoes.reduce((s, p) => s + p.realizado, 0);
  const semDados = erroCarga && lancs.length === 0;
  const temSaldo = posicoes.some((p) => Math.abs(p.saldo) > EPS);

  return (
    <div className='pb-4'>
      <PageHeader
        titulo={primeiroNome ? `Olá, ${primeiroNome}` : 'Olá'}
        subtitulo='Veja como está sua carteira hoje'
        acoes={alertas.atualizacoes.length || alertas.silencioAte > Date.now() ? (
          <div className='flex items-center gap-2'>
            {alertas.atualizacoes.length ? (
              <IconeBotao
                icone={GraphUpLinear}
                rotulo={alertas.atualizacoes.length > 1 ? `Ver últimas alterações de preço (${alertas.atualizacoes.length})` : 'Ver última alteração de preço'}
                onClick={alertas.abrirResumo}
                tamanho={18}
              />
            ) : null}
            {alertas.silencioAte > Date.now() ? (
              <IconeBotao
                icone={BellOffLinear}
                rotulo={`Alertas silenciados até ${new Date(alertas.silencioAte).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}. Reativar`}
                onClick={alertas.reativar}
                tamanho={18}
              />
            ) : null}
          </div>
        ) : null}
      />

      <div className='mb-4 flex flex-wrap gap-2'>
        <Button leadingIcon={AddCircleLinear} onClick={() => router.push('/nova')}>
          Novo lançamento
        </Button>
        <Button variant='secondary' leadingIcon={WalletLinear} onClick={() => router.push('/carteira')}>
          Ver carteira
        </Button>
      </div>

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
          <Skeleton className='h-56 w-full rounded-3xl' />
          <SkeletonLinhas linhas={5} />
        </div>
      ) : lancs.length === 0 ? (
        <EmptyState
          icone={AddCircleLinear}
          titulo='Sua carteira começa aqui'
          descricao='Registre sua primeira compra ou peça ajuda ao assistente para começar.'
        >
          <Button onClick={() => router.push('/nova')} leadingIcon={AddCircleLinear}>Novo lançamento</Button>
          <Button variant='secondary' onClick={abrirChat}>Falar com o assistente</Button>
        </EmptyState>
      ) : (
        <>
          <CartaoPatrimonio
            lancs={lancs}
            cots={cots}
            ids={idsAtivos}
            atual={resumo.atual}
            investido={resumo.investido}
            realizado={realizado}
            naoReal={resumo.naoReal}
            pctNaoReal={resumo.pct}
            semDados={semDados}
            carregando={carregando}
          />

          {temSaldo ? (
            <DicasAssistente
              analise={analise}
              carregando={analiseCarregando}
              posicoes={posicoes}
              onAbrir={() => router.push('/analise')}
            />
          ) : null}
        </>
      )}

      <Dialog aberto={alertas.modalAberto && !!alertas.resumoAtual} onFechar={alertas.fecharResumo} titulo='Preços atualizados' className='max-w-lg'>
        {alertas.resumoAtual ? (
          <div className='mt-3'>
            {alertas.atualizacoes.length > 1 ? (
              <div className='mb-4 flex items-center justify-between gap-2 rounded-xl border border-border-button-default bg-background-tertiary-default p-1.5'>
                <ComTooltip rotulo='Atualização anterior'>
                  <Button
                    variant='secondary'
                    size='small'
                    iconOnly
                    leadingIcon={AltArrowLeftLinear}
                    aria-label='Atualização anterior'
                    disabled={alertas.indiceAtualizacao === 0}
                    onClick={() => alertas.irPara(alertas.indiceAtualizacao - 1)}
                  />
                </ComTooltip>
                <div className='min-w-0 text-center'>
                  <p className='text-caption-1-semibold text-text-secondary'>
                    Atualização {alertas.indiceAtualizacao + 1} de {alertas.atualizacoes.length}
                  </p>
                  <p className='text-caption-1-regular tabular-nums text-text-tertiary'>
                    {new Date(alertas.resumoAtual.quando).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                  </p>
                </div>
                <ComTooltip rotulo='Próxima atualização'>
                  <Button
                    variant='secondary'
                    size='small'
                    iconOnly
                    leadingIcon={AltArrowRightLinear}
                    aria-label='Próxima atualização'
                    disabled={alertas.indiceAtualizacao >= alertas.atualizacoes.length - 1}
                    onClick={() => alertas.irPara(alertas.indiceAtualizacao + 1)}
                  />
                </ComTooltip>
              </div>
            ) : null}

            <p className='text-body-2-regular text-text-tertiary'>
              {alertas.resumoAtual.mudancas.length === 1
                ? '1 ativo teve o preço atualizado.'
                : `${alertas.resumoAtual.mudancas.length} ativos tiveram o preço atualizado.`}
            </p>

            <div className='mt-3 rounded-2xl bg-background-primary-default p-3'>
              <div className='flex items-start justify-between gap-3'>
                <div className='min-w-0'>
                  <p className='text-caption-1-regular text-text-tertiary'>Valor da carteira</p>
                  <p className='text-caption-1-regular text-text-tertiary line-through'><Valor tipo='brl' valor={alertas.resumoAtual.antes.atual} /></p>
                  <p className='text-title-3-semibold tabular-nums text-text-primary'><Valor tipo='brl' valor={alertas.resumoAtual.depois.atual} /></p>
                </div>
                <div className='shrink-0 text-right'>
                  <DeltaPill valor={alertas.pctAtualizacao} />
                  <Money valor={alertas.deltaAtualizacao} className='mt-1 block text-body-2-medium' />
                </div>
              </div>
            </div>

            <div className='mt-3'>
              <div
                className={cx(
                  'flex flex-col gap-1.5',
                  alertas.mostrarTodosAtivos && alertas.temMaisAtivos && 'max-h-[42dvh] overflow-y-auto pe-1',
                )}
                style={alertas.mostrarTodosAtivos && alertas.temMaisAtivos ? {
                  maskImage: 'linear-gradient(to bottom, transparent 0, black 14px, black calc(100% - 14px), transparent 100%)',
                  WebkitMaskImage: 'linear-gradient(to bottom, transparent 0, black 14px, black calc(100% - 14px), transparent 100%)',
                } : undefined}
              >
                {alertas.mudancasVisiveis.map((m) => <LinhaMudanca key={m.simbolo} m={m} />)}
              </div>

              {alertas.temMaisAtivos ? (
                <Button
                  variant='ghost'
                  size='small'
                  className='mt-2 -ms-1'
                  onClick={alertas.alternarTodos}
                >
                  {alertas.mostrarTodosAtivos ? 'Mostrar menos' : `Ver todos os ${alertas.resumoAtual.mudancas.length} ativos`}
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
                    onClick={() => alertas.silenciar(d.ms, d.rotulo)}
                    className='text-accent-600 transition hover:underline dark:text-accent-400'
                  >
                    {d.rotulo}
                  </button>
                ))}
              </div>
              <button
                type='button'
                onClick={alertas.alternarModo}
                className='text-caption-1-semibold text-accent-600 transition hover:underline dark:text-accent-400'
              >
                {alertas.modoAlerta === 'modal' ? 'Usar toast' : 'Usar modal'}
              </button>
            </div>

            <Button className='mt-3 w-full' onClick={alertas.fecharResumo}>Entendi</Button>
          </div>
        ) : null}
      </Dialog>

      <Dialog aberto={modalAnaliseAberto && !!analiseNova && !alertas.modalAberto} onFechar={fecharAnaliseNova} titulo='Análise atualizada' className='max-w-lg'>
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
    </div>
  );
}
