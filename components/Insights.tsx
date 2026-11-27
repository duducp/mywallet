'use client';

import type { ReactNode } from 'react';
import { LightbulbLinear } from 'solar-icon-set';
import type { Lancamento } from '@/lib/supabase';
import { totalLancamento, type Posicao } from '@/lib/carteira';
import { useValores } from '@/lib/privacidade';
import { Money } from '@/components/ui/money';
import { Valor } from '@/components/ui/valor';

type Insight = { texto: ReactNode; alerta?: boolean };

function tempoDesde(data: string): string {
  const inicio = new Date(`${data}T12:00:00`).getTime();
  if (Number.isNaN(inicio)) return '';
  const dias = Math.max(0, Math.floor((Date.now() - inicio) / 86400000));
  if (dias === 0) return 'hoje';
  if (dias === 1) return 'há 1 dia';
  if (dias < 30) return `há ${dias} dias`;
  if (dias < 365) {
    const meses = Math.floor(dias / 30);
    return `há ${meses} ${meses === 1 ? 'mês' : 'meses'}`;
  }
  const anos = Math.floor(dias / 365);
  return `há ${anos} ${anos === 1 ? 'ano' : 'anos'}`;
}

function maisAntigo(lancs: Lancamento[]): Lancamento | null {
  if (!lancs.length) return null;
  return [...lancs].sort((a, b) => {
    if (a.data !== b.data) return a.data < b.data ? -1 : 1;
    return a.created_at < b.created_at ? -1 : 1;
  })[0];
}

function CartaoInsights({ insights }: { insights: Insight[] }) {
  if (!insights.length) return null;
  return (
    <>
      <div className='flex items-start gap-3'>
        <span className='grid size-10 shrink-0 place-items-center rounded-2xl bg-accent-50 text-accent-700 dark:bg-accent-900/60 dark:text-accent-300'>
          <LightbulbLinear size={18} aria-hidden />
        </span>
        <div className='min-w-0'>
          <p className='text-body-medium text-text-primary'>Você sabia?</p>
          <p className='mt-0.5 text-caption-1-regular text-text-tertiary'>
            Insights calculados a partir dos seus dados.
          </p>
        </div>
      </div>
      <ul className='mt-3.5 space-y-2'>
        {insights.map((item, i) => (
          <li key={i} className='flex gap-2 text-body-2-regular text-text-secondary'>
            <span
              aria-hidden
              className={`mt-1.5 size-1.5 shrink-0 rounded-full ${item.alerta ? 'bg-state-warning-text' : 'bg-accent-500'}`}
            />
            <span className='min-w-0'>{item.texto}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

export function InsightsPosicao({ posicao, lancs, patrimonio }: {
  posicao: Posicao;
  lancs: Lancamento[];
  patrimonio: number;
}) {
  const { oculto } = useValores();
  const daPosicao = lancs.filter(
    (l) => l.simbolo === posicao.simbolo && l.plataforma === posicao.plataforma,
  );
  const primeiro = maisAntigo(daPosicao);
  const peso = patrimonio > 0 && posicao.valorAtual != null
    ? (posicao.valorAtual / patrimonio) * 100
    : null;
  const diferenca = posicao.cotacao != null && posicao.medio > 0
    ? ((posicao.cotacao - posicao.medio) / posicao.medio) * 100
    : null;

  const insights: Insight[] = [];

  if (peso != null) {
    insights.push({
      texto: (
        <>
          Esta posição representa <Valor tipo='pct' valor={peso} sinal={false} casas={1} /> do seu patrimônio.
          {' '}Concentrações acima de 25% costumam ser consideradas altas.
        </>
      ),
      alerta: !oculto && peso > 25,
    });
  }

  if (diferenca != null && !oculto) {
    insights.push({
      texto: (
        <>
          A cotação atual está <Valor tipo='pct' valor={Math.abs(diferenca)} sinal={false} casas={1} />{' '}
          {diferenca >= 0 ? 'acima' : 'abaixo'} do seu preço médio.
        </>
      ),
    });
  }

  if (primeiro) {
    insights.push({
      texto: <>Seu primeiro lançamento neste ativo e plataforma foi {tempoDesde(primeiro.data)}.</>,
    });
  }

  if (posicao.realizado > 0 && !oculto) {
    insights.push({
      texto: (
        <>
          Você já realizou <Money valor={posicao.realizado} /> em lucro nesta posição.
        </>
      ),
    });
  }

  return <CartaoInsights insights={insights.slice(0, 3)} />;
}

export function InsightsLancamento({ lancamento, lancs, posicao }: {
  lancamento: Lancamento;
  lancs: Lancamento[];
  posicao: Posicao | null;
}) {
  const doAtivo = lancs.filter(
    (l) => l.simbolo === lancamento.simbolo && l.plataforma === lancamento.plataforma,
  );
  const compras = doAtivo.filter((l) => l.tipo === 'compra').length;
  const vendas = doAtivo.filter((l) => l.tipo === 'venda').length;
  const participacao = posicao && posicao.custo > 0
    ? (totalLancamento(lancamento) / posicao.custo) * 100
    : null;

  const insights: Insight[] = [];

  if (participacao != null) {
    insights.push({
      texto: (
        <>
          Este lançamento representa <Valor tipo='pct' valor={participacao} sinal={false} casas={1} /> do custo atual da posição.
        </>
      ),
    });
  }

  insights.push({
    texto: (
      <>
        Você tem {doAtivo.length} {doAtivo.length === 1 ? 'lançamento' : 'lançamentos'} em{' '}
        {lancamento.simbolo} na {lancamento.plataforma}
        {compras || vendas ? ` (${compras} ${compras === 1 ? 'compra' : 'compras'}, ${vendas} ${vendas === 1 ? 'venda' : 'vendas'})` : ''}.
      </>
    ),
  });

  if (posicao?.cotacao != null && lancamento.cotacao > 0 && lancamento.tipo !== 'venda') {
    const variacao = ((posicao.cotacao - lancamento.cotacao) / lancamento.cotacao) * 100;
    insights.push({
      texto: (
        <>
          Desde este lançamento, a cotação variou <Valor tipo='pct' valor={variacao} casas={1} />.
        </>
      ),
    });
  }

  return <CartaoInsights insights={insights.slice(0, 3)} />;
}
