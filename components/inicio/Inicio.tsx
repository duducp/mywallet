'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AddCircleLinear, BellOffLinear, GraphUpLinear, RefreshLinear } from 'solar-icon-set';
import { EPS, resumoCarteira } from '@/lib/carteira';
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
import { useAnaliseSalva } from '@/components/inicio/use-analise-salva';
import { DESTAQUES, usePrecosDestaque } from '@/components/inicio/use-precos-destaque';
import { ehHoje, fmtDiaMes, fmtHora } from '@/lib/formato';

// Versão compacta: só a hora quando é de hoje, senão data + hora.
function atualizacaoCurta(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  const hora = fmtHora(d);
  return ehHoje(d) ? `às ${hora}` : `${fmtDiaMes(d)} ${hora}`;
}

export default function Inicio() {
  const router = useRouter();
  const { abrirChat, nome, assistenteAberto } = useShell();
  const { lancs, cots, posicoes, atualizadoEm, idsAtivos, series7d, carregando, erroCarga, versao, carregar } = useDadosCarteira();
  const { entries: entriesFin, loading: finCarregando } = useFinancialEntries({ silencioso: true });
  const [visivel, setVisivel] = useState(true);
  const { analise, nova: analiseNova, carregando: analiseCarregando, descartarNova } = useAnaliseSalva();
  const [modalAnaliseAberto, setModalAnaliseAberto] = useState(false);
  const precosDestaque = usePrecosDestaque(versao);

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

  useEffect(() => {
    if (!analiseNova || modalAnaliseAberto || assistenteAberto) return;
    if (!visivel || alertas.modalAberto) return;
    setModalAnaliseAberto(true);
  }, [analiseNova, modalAnaliseAberto, visivel, alertas.modalAberto, assistenteAberto]);

  function fecharAnaliseNova() {
    setModalAnaliseAberto(false);
    descartarNova();
  }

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
                rotulo={`Alertas silenciados até ${fmtHora(alertas.silencioAte)}. Reativar`}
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
