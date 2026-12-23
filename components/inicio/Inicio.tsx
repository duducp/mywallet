'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AddCircleLinear, BellOffLinear, GraphUpLinear, RefreshLinear } from 'solar-icon-set';
import { supabase } from '@/lib/supabase';
import { EPS, resumoCarteira } from '@/lib/carteira';
import { MOEDAS } from '@/lib/util';
import { fetchComSessao } from '@/lib/api';
import { registrarAtualizacao } from '@/lib/atualizar';
import { IconeBotao } from '@/components/ui/icone-botao';
import TickerPrecos from '@/components/inicio/TickerPrecos';
import { Button } from '@/components/base/buttons/button';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton, SkeletonLinhas } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { ErroCargaCarteira } from '@/components/carteira/erro-carga-carteira';
import { useShell } from '@/components/shell/shell-context';
import { CartaoPatrimonio } from '@/components/carteira/CartaoPatrimonio';
import { DicasAssistente } from '@/components/carteira/DicasAssistente';
import { useAlertasPrecos } from '@/components/inicio/use-alertas-precos';
import { DialogoPrecos } from '@/components/inicio/DialogoPrecos';
import { DialogoAnalise } from '@/components/inicio/DialogoAnalise';
import { FinanceOverview } from '@/components/inicio/FinanceOverview';
import { CryptoOverview } from '@/components/inicio/CryptoOverview';
import { useDadosCarteira } from '@/lib/use-carteira';
import { useFinancialEntries } from '@/lib/use-finance';
import { cashBalance } from '@/lib/finance';
import { variacao24h } from '@/lib/historico-carteira';
import type { AnaliseMercado } from '@/lib/analise';

// Ativos sempre presentes na faixa de preços, além dos que estão em carteira.
const DESTAQUES = ['BTC', 'ETH', 'XAUT', 'USDT', 'SOL'] as const;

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
  const { abrirChat, nome, assistenteAberto } = useShell();
  const { lancs, cots, posicoes, atualizadoEm, idsAtivos, series7d, carregando, erroCarga, versao, carregar } = useDadosCarteira();
  const { entries: entriesFin, loading: finCarregando } = useFinancialEntries({ silencioso: true });
  const [precosDestaque, setPrecosDestaque] = useState<Record<string, { preco: number; variacao: number | null }>>({});
  const [visivel, setVisivel] = useState(true);
  const [analise, setAnalise] = useState<AnaliseMercado | null>(null);
  const [analiseNova, setAnaliseNova] = useState<AnaliseMercado | null>(null);
  const [analiseCarregando, setAnaliseCarregando] = useState(true);
  const [modalAnaliseAberto, setModalAnaliseAberto] = useState(false);
  const geradoAnaliseRef = useRef<string | null>(null);

  const alertas = useAlertasPrecos({
    lancs,
    cots,
    versao,
    visivel,
    bloqueado: modalAnaliseAberto || assistenteAberto,
  });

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
    if (!analiseNova || modalAnaliseAberto || assistenteAberto) return;
    if (!visivel || alertas.modalAberto) return;
    setModalAnaliseAberto(true);
  }, [analiseNova, modalAnaliseAberto, visivel, alertas.modalAberto, assistenteAberto]);

  function fecharAnaliseNova() {
    setModalAnaliseAberto(false);
    setAnaliseNova(null);
  }

  // Preços de destaque da faixa de rolagem, mesmo sem o ativo em carteira.
  const ultimoDestaqueRef = useRef(0);
  const buscarDestaques = useCallback(async () => {
    ultimoDestaqueRef.current = Date.now();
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

  // Realtime/60s também revalida os destaques, com folga de 30 s.
  useEffect(() => {
    if (!versao) return;
    if (Date.now() - ultimoDestaqueRef.current < 30_000) return;
    void buscarDestaques();
  }, [versao, buscarDestaques]);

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
    router.prefetch('/carteira?aba=cripto');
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
  // Saldo acumulado de dinheiro: entra no patrimônio total e no card do mês.
  // Dinheiro disponível nas contas; a caixinha é somada (ou não) no card.
  const dinheiro = useMemo(() => cashBalance(entriesFin), [entriesFin]);
  const semDadosFinance = !finCarregando && entriesFin.length === 0;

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

      {erroCarga && lancs.length === 0 && semDadosFinance ? (
        <ErroCargaCarteira onTentar={() => carregar(true)} />
      ) : carregando ? (
        <div className='space-y-3' aria-busy>
          <Skeleton className='h-56 w-full rounded-3xl' />
          <SkeletonLinhas linhas={5} />
        </div>
      ) : lancs.length === 0 && semDadosFinance ? (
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
            dinheiro={dinheiro}
            entries={entriesFin}
            investido={resumo.investido}
            realizado={realizado}
            naoReal={resumo.naoReal}
            pctNaoReal={resumo.pct}
            semDados={semDados}
            carregando={carregando}
          />

          <FinanceOverview entries={entriesFin} loading={finCarregando} />

          {lancs.length > 0 ? (
            <CryptoOverview
              ativos={posicoes.filter((p) => p.saldo > EPS).length}
              atual={resumo.atual}
              investido={resumo.investido}
              naoReal={resumo.naoReal}
              pct={resumo.pct}
            />
          ) : null}

          {temSaldo || analise?.dinheiro ? (
            <DicasAssistente
              analise={analise}
              carregando={analiseCarregando}
              posicoes={posicoes}
              onAbrir={() => router.push('/analise')}
            />
          ) : null}
        </>
      )}

      <DialogoPrecos alertas={alertas} />

      <DialogoAnalise
        aberto={modalAnaliseAberto && !!analiseNova && !alertas.modalAberto}
        analise={analiseNova}
        onFechar={fecharAnaliseNova}
        onVerAnalise={() => { fecharAnaliseNova(); router.push('/analise'); }}
      />
    </div>
  );
}
