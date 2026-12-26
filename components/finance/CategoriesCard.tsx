'use client';

import { useMemo, useState } from 'react';
import { AddCircleLinear, PenLinear, TagLinear } from 'solar-icon-set';
import { categoryLabel, isInternalMove, monthKey, type FinancialEntry } from '@/lib/finance';
import { categoriesWithoutBudget, spendingByCategory, type Budgets } from '@/lib/planning';
import { deleteBudget, saveBudget } from '@/lib/planning-data';
import { cx } from '@/utils/cx';
import { Surface } from '@/components/ui/surface';
import { Money } from '@/components/ui/money';
import { EmptyState } from '@/components/ui/empty-state';
import { IconButton } from '@/components/ui/icon-button';
import { NativeSelect } from '@/components/ui/native-select';
import { useToast } from '@/components/ui/toast';
import { AmountDialog } from '@/components/finance/AmountDialog';
import { BalanceLineChart } from '@/components/finance/BalanceLineChart';

const SECTION_LABEL = 'text-caption-1-medium uppercase tracking-[0.06em] text-text-tertiary';
/** A partir daqui a barra avisa que o limite está perto. */
const NEAR_LIMIT = 0.8;

/**
 * Para onde foi o dinheiro do mês: saídas por categoria, com o limite de cada
 * uma, e a linha do saldo.
 */
export function CategoriesCard({ entries, month, budgets, onOpenCategory, onBudgetsChanged }: {
  entries: FinancialEntry[];
  month: string;
  /** `null` esconde os limites (tabela ausente ou ainda carregando). */
  budgets: Budgets | null;
  /** Abre o extrato filtrado; recebe o rótulo da categoria. */
  onOpenCategory: (label: string) => void;
  onBudgetsChanged: () => void;
}) {
  const { show } = useToast();
  const [editing, setEditing] = useState<string | null>(null);
  const categories = useMemo(() => spendingByCategory(entries, month, budgets ?? {}), [entries, month, budgets]);
  const total = categories.reduce((sum, category) => sum + category.value, 0);
  const hasFlow = useMemo(
    () => entries.some((e) => e.type !== 'transfer' && !isInternalMove(e) && monthKey(e.occurred_on) === month),
    [entries, month],
  );
  const listed = new Set(categories.map(({ category }) => category));
  const addable = budgets ? categoriesWithoutBudget(budgets).filter(({ value }) => !listed.has(value)) : [];
  const editingBudget = editing ? budgets?.[editing] ?? null : null;

  const finish = (message: string) => {
    setEditing(null);
    show(message, 'sucesso');
    onBudgetsChanged();
  };

  return (
    <div className='grid items-start gap-3 lg:grid-cols-2'>
      {categories.length || addable.length ? (
        <Surface className='p-4 max-md:p-5'>
          <h2 className={SECTION_LABEL}>Saídas por categoria</h2>
          {categories.length ? (
            <ul className='mt-2 space-y-1'>
              {categories.map(({ category, label, value, budget, used }) => {
                const pct = total > 0 ? (value / total) * 100 : 0;
                const pctText = pct > 0 && pct < 1 ? '<1%' : `${Math.round(pct)}%`;
                const over = used != null && used > 1;
                const near = used != null && !over && used >= NEAR_LIMIT;
                const width = used != null ? used * 100 : pct;
                return (
                  <li key={category} className='flex items-center gap-1'>
                    <button
                      type='button'
                      onClick={() => onOpenCategory(label)}
                      aria-label={`Ver saídas de ${label}`}
                      className='-ms-2 min-w-0 flex-1 rounded-xl px-2 py-2 text-start outline-none transition-colors hover:bg-background-secondary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring'
                    >
                      <span className='flex items-baseline justify-between gap-3'>
                        <span className='min-w-0 truncate text-body-2-regular text-text-secondary'>{label}</span>
                        <span className='shrink-0 text-caption-1-regular tabular-nums text-text-tertiary'>
                          <Money value={value} tone='neutro' />
                          {budget != null ? <> de <Money value={budget} tone='neutro' className='text-text-tertiary' /></> : ` · ${pctText}`}
                        </span>
                      </span>
                      <span className='mt-1 block h-1.5 overflow-hidden rounded-full bg-background-tertiary-default' aria-hidden>
                        <span
                          className={cx('block h-full rounded-full', over ? 'bg-text-error-primary' : near ? 'bg-state-warning-text' : 'bg-accent-500')}
                          style={{ width: `${value > 0 ? Math.min(100, Math.max(1, width)) : 0}%` }}
                        />
                      </span>
                      {over || near ? (
                        <span className={cx('mt-1 block text-caption-1-medium', over ? 'text-text-error-primary' : 'text-state-warning-text')}>
                          {over
                            ? <>Passou do limite em <Money value={value - budget!} tone='neutro' className='text-text-error-primary' /></>
                            : <>Restam <Money value={budget! - value} tone='neutro' className='text-state-warning-text' /></>}
                        </span>
                      ) : null}
                    </button>
                    {budgets && category !== 'adjustment' ? (
                      <IconButton
                        icon={PenLinear}
                        dimension={16}
                        label={`${budget != null ? 'Mudar' : 'Definir'} limite de ${label}`}
                        onClick={() => setEditing(category)}
                        className='-me-2'
                      />
                    ) : null}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className='mt-2 text-body-2-regular text-text-tertiary'>Nenhuma saída neste mês.</p>
          )}
          {addable.length ? (
            <label className='mt-3 flex items-center gap-2 border-t border-separator-border pt-3 text-caption-1-medium text-text-secondary'>
              <AddCircleLinear size={16} className='shrink-0' aria-hidden />
              <span className='shrink-0'>Limite em outra</span>
              <NativeSelect value='' onChange={(e) => setEditing(e.target.value || null)}>
                <option value=''>Escolher categoria</option>
                {addable.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
              </NativeSelect>
            </label>
          ) : null}
        </Surface>
      ) : null}

      {hasFlow ? (
        <Surface className='p-4 max-md:p-5'>
          <h2 className={SECTION_LABEL}>Saldo disponível no mês</h2>
          <div className='mt-3'>
            <BalanceLineChart entries={entries} month={month} />
          </div>
        </Surface>
      ) : categories.length || addable.length ? null : (
        <EmptyState
          icon={TagLinear}
          title='Nada para mostrar neste mês'
          description='As categorias aparecem quando houver entradas ou saídas no mês.'
        />
      )}

      <AmountDialog
        isOpen={!!editing}
        title={editing ? `Limite de ${categoryLabel('expense', editing)}` : 'Limite'}
        description='Vale para todos os meses. A barra avisa quando estiver perto.'
        label='Limite mensal (R$)'
        initial={editingBudget}
        removeLabel='Remover limite'
        onSave={async (amount) => {
          if (!editing) return;
          await saveBudget(editing, amount);
          finish('Limite salvo.');
        }}
        onRemove={editingBudget != null ? async () => {
          if (!editing) return;
          await deleteBudget(editing);
          finish('Limite removido.');
        } : undefined}
        onClose={() => setEditing(null)}
      />
    </div>
  );
}
