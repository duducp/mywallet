'use client';

import { useMemo } from 'react';
import { isInternalMove, type FinancialEntry } from '@/lib/finance';
import { today } from '@/lib/format';
import { NetWorthChart } from '@/components/wallet/NetWorthChart';
import { MaskedValue } from '@/components/ui/masked-value';

/**
 * Saldo acumulado do mês no mesmo desenho do gráfico da Home (linha/área com
 * eixo e toque). Começa no saldo anterior ao mês e ignora transferências. A
 * caixinha mexe no saldo disponível, mas não conta como entrada nem saída.
 */
export function BalanceLineChart({ entries, month }: { entries: FinancialEntry[]; month: string }) {
  const payloadData = useMemo(() => {
    const [year, mes] = month.split('-').map(Number);
    const totalDays = new Date(year, mes ?? 1, 0).getDate();
    const todayIso = today();
    const limit = todayIso.slice(0, 7) === month
      ? Math.max(1, Math.min(totalDays, Number(todayIso.slice(8, 10))))
      : totalDays;

    const startsAt = `${month}-01`;
    let balance = 0;
    for (const entry of entries) {
      if (entry.type === 'transfer' || entry.occurred_on >= startsAt) continue;
      balance += entry.type === 'income' ? entry.amount : -entry.amount;
    }

    let incomes = 0;
    let expenses = 0;
    const points: { day: number; balance: number }[] = [];
    for (let day = 1; day <= limit; day++) {
      const itemKey = `${month}-${String(day).padStart(2, '0')}`;
      for (const entry of entries) {
        if (entry.type === 'transfer' || entry.occurred_on !== itemKey) continue;
        if (entry.type === 'income') {
          balance += entry.amount;
          if (!isInternalMove(entry)) incomes += entry.amount;
        } else {
          balance -= entry.amount;
          if (!isInternalMove(entry)) expenses += entry.amount;
        }
      }
      points.push({ day, balance });
    }
    return { points, incomes, expenses };
  }, [entries, month]);

  const { points, incomes, expenses } = payloadData;
  if (points.length < 2) return null;

  const first = points[0].balance;
  const last = points[points.length - 1].balance;
  const variation = last - first;
  const series = points.map((point) => ({
    t: Date.parse(`${month}-${String(point.day).padStart(2, '0')}T12:00:00`),
    value: point.balance,
  }));

  return (
    <div>
      <NetWorthChart
        points={series}
        loading={false}
        failed={false}
        coverage={1}
        onReload={() => {}}
        variation={{ absolute: variation, percentage: first !== 0 ? (variation / Math.abs(first)) * 100 : null }}
        height={80}
      />
      <div className='mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-caption-1-regular text-text-tertiary'>
        <span>Entradas <MaskedValue kind='brl' value={incomes} /></span>
        <span>Saídas <MaskedValue kind='brl' value={expenses} /></span>
        <span>Variação <MaskedValue kind='brl' value={variation} /></span>
      </div>
    </div>
  );
}
