'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { DocumentTextLinear, PrinterLinear } from 'solar-icon-set';
import { EPS, isPurchase, isSale, walletSummary, transactionTotal } from '@/lib/wallet';
import { cashBalance, expenseByCategory, isInternalMove, monthLabel } from '@/lib/finance';
import { useWalletData } from '@/lib/use-wallet';
import { useFinancialEntries } from '@/lib/use-finance';
import { useSession } from '@/lib/useSession';
import { Button } from '@/components/base/buttons/button';
import { PageHeader } from '@/components/ui/page-header';
import { Surface } from '@/components/ui/surface';
import { Money } from '@/components/ui/money';
import { MaskedValue } from '@/components/ui/masked-value';
import { Spinner } from '@/components/ui/spinner';
import { EmptyState } from '@/components/ui/empty-state';

const SHORT_MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

const currentYear = new Date().getFullYear();
const YEARS = [currentYear, currentYear - 1, currentYear - 2, currentYear - 3];

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <Surface className='mb-4 p-4 lg:p-5'>
      <h2 className='text-title-3-semibold text-text-primary'>{title}</h2>
      {description ? <p className='mt-0.5 text-caption-1-regular text-text-tertiary'>{description}</p> : null}
      <div className='mt-4'>{children}</div>
    </Surface>
  );
}

function DataTable({ columns, rows }: {
  columns: string[];
  rows: { itemKey: string; cells: React.ReactNode[]; highlight?: boolean }[];
}) {
  return (
    <div className='overflow-x-auto'>
      <table className='w-full min-w-[520px] border-collapse text-body-2-regular'>
        <thead>
          <tr className='border-b border-separator-border text-caption-1-medium uppercase tracking-[0.06em] text-text-tertiary'>
            {columns.map((column, position) => (
              <th key={column} className={position === 0 ? 'py-2 pe-3 text-left' : 'py-2 ps-3 text-right'}>{column}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.itemKey} className={row.highlight ? 'border-t border-separator-border font-medium' : 'border-b border-separator-border/60'}>
              {row.cells.map((cell, position) => (
                <td key={position} className={position === 0 ? 'py-2 pe-3 text-left text-text-secondary' : 'py-2 ps-3 text-right tabular-nums text-text-primary'}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function ReportPage() {
  const router = useRouter();
  const ready = useSession();
  const [year, setAno] = useState(currentYear);
  const { transactions, posicoes: positions, result, loading: cryptoLoading } = useWalletData();
  const { entries, loading: moneyLoading } = useFinancialEntries({ silent: true });
  const yearRef = String(year);
  const loading = !ready || cryptoLoading || moneyLoading;

  const months = useMemo(() => {
    const base = Array.from({ length: 12 }, (_, position) => ({
      key: `${yearRef}-${String(position + 1).padStart(2, '0')}`,
      month: position + 1,
      incomes: 0,
      expenses: 0,
      purchases: 0,
      sales: 0,
      result: 0,
    }));
    const byMonth = new Map(base.map((row) => [row.key, row]));

    for (const entry of entries) {
      if (!entry.occurred_on.startsWith(yearRef)) continue;
      const row = byMonth.get(entry.occurred_on.slice(0, 7));
      if (!row) continue;
      if (isInternalMove(entry)) continue;
      if (entry.type === 'income') row.incomes += entry.amount;
      else if (entry.type === 'expense') row.expenses += entry.amount;
    }

    for (const transaction of transactions) {
      if (!transaction.data.startsWith(yearRef)) continue;
      const row = byMonth.get(transaction.data.slice(0, 7));
      if (!row) continue;
      if (isPurchase(transaction)) row.purchases += transactionTotal(transaction);
      else if (isSale(transaction)) {
        row.sales += transactionTotal(transaction);
        row.result += result.get(transaction.id) ?? 0;
      }
    }
    return base;
  }, [entries, transactions, result, yearRef]);

  const totals = useMemo(() => months.reduce((total, row) => ({
    incomes: total.incomes + row.incomes,
    expenses: total.expenses + row.expenses,
    purchases: total.purchases + row.purchases,
    sales: total.sales + row.sales,
    result: total.result + row.result,
  }), { incomes: 0, expenses: 0, purchases: 0, sales: 0, result: 0 }), [months]);

  const categories = useMemo(
    () => expenseByCategory(entries, (entry) => entry.occurred_on.startsWith(yearRef)),
    [entries, yearRef],
  );

  const assets = useMemo(() => {
    const map = new Map<string, { symbol: string; name: string; quantity: number; sale: number; cost: number; result: number }>();
    for (const transaction of transactions) {
      if (!transaction.data.startsWith(yearRef) || !isSale(transaction)) continue;
      const profit = result.get(transaction.id) ?? null;
      const total = transactionTotal(transaction);
      const current = map.get(transaction.simbolo) ?? {
        symbol: transaction.simbolo,
        name: transaction.nome,
        quantity: 0,
        sale: 0,
        cost: 0,
        result: 0,
      };
      current.quantity += transaction.quantidade;
      current.sale += total;
      if (profit != null) {
        current.result += profit;
        current.cost += total - profit;
      }
      map.set(transaction.simbolo, current);
    }
    return [...map.values()].sort((a, b) => b.sale - a.sale);
  }, [transactions, result, yearRef]);

  const openPositions = useMemo(
    () => positions.filter((p) => Math.abs(p.balance) > EPS).sort((a, b) => (b.currentValue ?? 0) - (a.currentValue ?? 0)),
    [positions],
  );
  const currentSummary = useMemo(() => walletSummary(positions), [positions]);
  // Mesmo número da Home: saldo disponível, sem o que está na caixinha.
  const currentMoney = useMemo(() => cashBalance(entries), [entries]);

  const hasData = totals.incomes || totals.expenses || totals.purchases || totals.sales;

  return (
    <div className='pb-4'>
      <PageHeader
        title='Relatório anual'
        subtitle={`Resumo de ${year} para acompanhar e declarar`}
        actions={
          <div className='flex items-center gap-2 print:hidden'>
            <select
              aria-label='Ano do relatório'
              className='h-10 rounded-xl border border-border-button-default bg-background-primary-default px-3 text-body-2-medium text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring'
              value={year}
              onChange={(e) => setAno(Number(e.target.value))}
            >
              {YEARS.map((option) => <option key={option} value={option}>{option}</option>)}
            </select>
            <Button variant='secondary' size='small' leadingIcon={PrinterLinear} onClick={() => window.print()}>
              PDF
            </Button>
          </div>
        }
      />

      <div id='report'>
        <div className='mb-4 hidden print:block'>
          <h1 className='text-title-1-semibold text-text-primary'>Relatório anual — {year}</h1>
          <p className='mt-1 text-body-2-regular text-text-secondary'>
            Resumo de cripto e dinheiro para conferência e declaração.
          </p>
        </div>

        {loading ? (
          <Surface className='flex items-center gap-3 p-4' aria-busy>
            <Spinner className='text-accent-600' />
            <p className='text-body-2-regular text-text-secondary'>Carregando seus dados…</p>
          </Surface>
        ) : !hasData ? (
          <EmptyState
            icon={DocumentTextLinear}
            title={`Nada registrado em ${year}`}
            description='Escolha outro ano ou registre lançamentos e movimentações para montar o relatório.'
          >
            <Button onClick={() => router.push('/new')}>Novo lançamento</Button>
          </EmptyState>
        ) : (
          <>
            <Surface className='mb-4 grid grid-cols-2 gap-4 p-4 sm:grid-cols-4'>
              <div>
                <p className='text-caption-1-medium uppercase tracking-[0.06em] text-text-tertiary'>Entradas</p>
                <p className='mt-1 text-title-3-semibold tabular-nums text-text-primary'><Money value={totals.incomes} tone='neutro' /></p>
              </div>
              <div>
                <p className='text-caption-1-medium uppercase tracking-[0.06em] text-text-tertiary'>Saídas</p>
                <p className='mt-1 text-title-3-semibold tabular-nums text-text-primary'><Money value={totals.expenses} tone='neutro' /></p>
              </div>
              <div>
                <p className='text-caption-1-medium uppercase tracking-[0.06em] text-text-tertiary'>Saldo do ano</p>
                <p className='mt-1 text-title-3-semibold tabular-nums text-text-primary'><Money value={totals.incomes - totals.expenses} /></p>
              </div>
              <div>
                <p className='text-caption-1-medium uppercase tracking-[0.06em] text-text-tertiary'>Resultado cripto</p>
                <p className='mt-1 text-title-3-semibold tabular-nums text-text-primary'><Money value={totals.result} /></p>
              </div>
            </Surface>

            <Section title='Dinheiro por mês' description='Entradas e saídas de todas as contas; transferências não entram.'>
              <DataTable
                columns={['Mês', 'Entradas', 'Saídas', 'Saldo']}
                rows={[...months.map((row) => ({
                  itemKey: row.key,
                  cells: [
                    monthLabel(row.key),
                    <Money key='e' value={row.incomes} tone='neutro' />,
                    <Money key='s' value={row.expenses} tone='neutro' />,
                    <Money key='b' value={row.incomes - row.expenses} />,
                  ],
                })), {
                  itemKey: 'total',
                  highlight: true,
                  cells: [
                    'Total do ano',
                    <Money key='te' value={totals.incomes} tone='neutro' />,
                    <Money key='ts' value={totals.expenses} tone='neutro' />,
                    <Money key='tb' value={totals.incomes - totals.expenses} />,
                  ],
                }]}
              />
            </Section>

            {categories.length ? (
              <Section title='Saídas por categoria' description='Onde o dinheiro foi gasto no ano.'>
                <DataTable
                  columns={['Categoria', 'Valor', 'Participação']}
                  rows={categories.map((category) => ({
                    itemKey: category.label,
                    cells: [
                      category.label,
                      <Money key='v' value={category.value} tone='neutro' />,
                      totals.expenses > 0 ? `${((category.value / totals.expenses) * 100).toFixed(1).replace('.', ',')}%` : '—',
                    ],
                  }))}
                />
              </Section>
            ) : null}

            <Section title='Cripto por mês' description='Compras, vendas e resultado realizado.'>
              <DataTable
                columns={['Mês', 'Compras', 'Vendas', 'Resultado']}
                rows={[...months.map((row) => ({
                  itemKey: row.key,
                  cells: [
                    monthLabel(row.key),
                    <Money key='c' value={row.purchases} tone='neutro' />,
                    <Money key='v' value={row.sales} tone='neutro' />,
                    <Money key='r' value={row.result} />,
                  ],
                })), {
                  itemKey: 'total',
                  highlight: true,
                  cells: [
                    'Total do ano',
                    <Money key='tc' value={totals.purchases} tone='neutro' />,
                    <Money key='tv' value={totals.sales} tone='neutro' />,
                    <Money key='tr' value={totals.result} />,
                  ],
                }]}
              />
            </Section>

            {assets.length ? (
              <Section title='Cripto por ativo' description='Somente as vendas do ano; o custo vem da posição na data da venda.'>
                <DataTable
                  columns={['Ativo', 'Quantidade vendida', 'Valor de venda', 'Custo', 'Resultado']}
                  rows={assets.map((asset) => ({
                    itemKey: asset.symbol,
                    cells: [
                      <span key='a'>{asset.name} <span className='text-text-tertiary'>({asset.symbol})</span></span>,
                      <MaskedValue key='q' kind='qtd' value={asset.quantity} />,
                      <Money key='v' value={asset.sale} tone='neutro' />,
                      <Money key='c' value={asset.cost} tone='neutro' />,
                      <Money key='r' value={asset.result} />,
                    ],
                  }))}
                />
              </Section>
            ) : null}

            {openPositions.length ? (
              <Section title='Posições atuais' description='Retrato de hoje, não só do ano — útil para conferir o patrimônio.'>
                <DataTable
                  columns={['Ativo', 'Quantidade', 'Valor atual']}
                  rows={[
                    ...openPositions.map((positionItem) => ({
                      itemKey: positionItem.symbol + positionItem.platform,
                      cells: [
                        <span key='a'>{positionItem.name} <span className='text-text-tertiary'>({positionItem.symbol} · {positionItem.platform})</span></span>,
                        <MaskedValue key='q' kind='qtd' value={positionItem.balance} />,
                        positionItem.currentValue != null ? <MaskedValue key='v' kind='brl' value={positionItem.currentValue} /> : '—',
                      ],
                    })),
                    {
                      itemKey: 'total',
                      highlight: true,
                      cells: ['Total em cripto', '', <MaskedValue key='t' kind='brl' value={currentSummary.atual} />],
                    },
                  ]}
                />
                <p className='mt-3 text-caption-1-regular text-text-tertiary'>
                  Dinheiro em conta hoje: <Money value={currentMoney} tone='neutro' /> · Patrimônio total:{' '}
                  <Money value={currentSummary.atual + currentMoney} tone='neutro' />
                </p>
              </Section>
            ) : null}

            <Surface className='p-4'>
              <p className='text-caption-1-regular text-text-tertiary'>
                Relatório informativo gerado a partir dos seus lançamentos. Não substitui a apuração oficial
                nem a orientação de um contador; confira os valores antes de declarar.
              </p>
            </Surface>
          </>
        )}
      </div>
    </div>
  );
}
