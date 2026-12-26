'use client';

import type { ReactNode } from 'react';
import { LightbulbLinear } from 'solar-icon-set';
import type { Transaction } from '@/lib/wallet';
import { isPlatformTransfer, isPurchase, isSale, transactionTotal, type Position } from '@/lib/wallet';
import { useValues } from '@/lib/privacy';
import { Money } from '@/components/ui/money';
import { MaskedValue } from '@/components/ui/masked-value';
import { AccentIcon } from '@/components/ui/accent-icon';
import { cx } from '@/utils/cx';

type Insight = { text: ReactNode; alert?: boolean };

function timeSince(data: string): string {
  const startsAt = new Date(`${data}T12:00:00`).getTime();
  if (Number.isNaN(startsAt)) return '';
  const days = Math.max(0, Math.floor((Date.now() - startsAt) / 86400000));
  if (days === 0) return 'hoje';
  if (days === 1) return 'há 1 dia';
  if (days < 30) return `há ${days} dias`;
  if (days < 365) {
    const months = Math.floor(days / 30);
    return `há ${months} ${months === 1 ? 'mês' : 'meses'}`;
  }
  const years = Math.floor(days / 365);
  return `há ${years} ${years === 1 ? 'ano' : 'anos'}`;
}

function oldestItem(transactions: Transaction[]): Transaction | null {
  if (!transactions.length) return null;
  return [...transactions].sort((a, b) => {
    if (a.data !== b.data) return a.data < b.data ? -1 : 1;
    return a.created_at < b.created_at ? -1 : 1;
  })[0];
}

function InsightsCard({ insights }: { insights: Insight[] }) {
  if (!insights.length) return null;
  return (
    <>
      <div className='flex items-start gap-3'>
        <AccentIcon dimension={10}>
          <LightbulbLinear size={18} aria-hidden />
        </AccentIcon>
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
              className={cx('mt-1.5 size-1.5 shrink-0 rounded-full', item.alert ? 'bg-state-warning-text' : 'bg-accent-500')}
            />
            <span className='min-w-0'>{item.text}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

export function InsightsPosicao({ positionItem, transactions, netWorth }: {
  positionItem: Position;
  transactions: Transaction[];
  netWorth: number;
}) {
  const { hidden } = useValues();
  const fromPosition = transactions.filter(
    (l) => l.simbolo === positionItem.symbol && l.plataforma === positionItem.platform,
  );
  const first = oldestItem(fromPosition);
  const weight = netWorth > 0 && positionItem.currentValue != null
    ? (positionItem.currentValue / netWorth) * 100
    : null;
  const difference = positionItem.quote != null && positionItem.average > 0
    ? ((positionItem.quote - positionItem.average) / positionItem.average) * 100
    : null;

  const insights: Insight[] = [];

  if (weight != null) {
    insights.push({
      text: (
        <>
          Esta posição representa <MaskedValue kind='pct' value={weight} sign={false} decimals={1} /> do seu patrimônio.
          {' '}Concentrações acima de 25% costumam ser consideradas altas.
        </>
      ),
      alert: !hidden && weight > 25,
    });
  }

  if (difference != null && !hidden) {
    insights.push({
      text: (
        <>
          A cotação atual está <MaskedValue kind='pct' value={Math.abs(difference)} sign={false} decimals={1} />{' '}
          {difference >= 0 ? 'acima' : 'abaixo'} do seu preço médio.
        </>
      ),
    });
  }

  if (first) {
    insights.push({
      text: <>Seu primeiro lançamento neste ativo e plataforma foi {timeSince(first.data)}.</>,
    });
  }

  if (positionItem.realized > 0 && !hidden) {
    insights.push({
      text: (
        <>
          Você já realizou <Money value={positionItem.realized} /> em lucro nesta posição.
        </>
      ),
    });
  }

  return <InsightsCard insights={insights.slice(0, 3)} />;
}

export function InsightsLancamento({ transaction, transactions, positionItem }: {
  transaction: Transaction;
  transactions: Transaction[];
  positionItem: Position | null;
}) {
  const ofAsset = transactions.filter(
    (l) => l.simbolo === transaction.simbolo && l.plataforma === transaction.plataforma,
  );
  const purchases = ofAsset.filter(isPurchase).length;
  const sales = ofAsset.filter(isSale).length;
  const share = positionItem && positionItem.cost > 0
    ? (transactionTotal(transaction) / positionItem.cost) * 100
    : null;

  const insights: Insight[] = [];

  if (share != null) {
    insights.push({
      text: (
        <>
          Este lançamento representa <MaskedValue kind='pct' value={share} sign={false} decimals={1} /> do custo atual da posição.
        </>
      ),
    });
  }

  insights.push({
    text: (
      <>
        Você tem {ofAsset.length} {ofAsset.length === 1 ? 'lançamento' : 'lançamentos'} em{' '}
        {transaction.simbolo} na {transaction.plataforma}
        {purchases || sales ? ` (${purchases} ${purchases === 1 ? 'compra' : 'compras'}, ${sales} ${sales === 1 ? 'venda' : 'vendas'})` : ''}.
      </>
    ),
  });

  if (positionItem?.quote != null && transaction.cotacao > 0 && transaction.tipo !== 'venda' && !isPlatformTransfer(transaction)) {
    const variation = ((positionItem.quote - transaction.cotacao) / transaction.cotacao) * 100;
    insights.push({
      text: (
        <>
          Desde este lançamento, a cotação variou <MaskedValue kind='pct' value={variation} decimals={1} />.
        </>
      ),
    });
  }

  return <InsightsCard insights={insights.slice(0, 3)} />;
}
