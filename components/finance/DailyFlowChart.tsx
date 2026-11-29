'use client';

import { useMemo } from 'react';
import { monthKey, type FinancialEntry } from '@/lib/finance';

const ALTURA_METADE = 36;

/**
 * Mini gráfico do mês: barras verdes (entradas) para cima e vermelhas (saídas)
 * para baixo, uma por dia. Transferências ficam de fora (não são fluxo).
 */
export function DailyFlowChart({ entries, month }: { entries: FinancialEntry[]; month: string }) {
  const dias = useMemo(() => {
    const [ano, mes] = month.split('-').map(Number);
    const total = new Date(ano, mes ?? 1, 0).getDate();
    const linhas = Array.from({ length: total }, (_, indice) => ({
      dia: indice + 1,
      entrada: 0,
      saida: 0,
    }));

    for (const entry of entries) {
      if (entry.type === 'transfer' || monthKey(entry.occurred_on) !== month) continue;
      const dia = Number(entry.occurred_on.slice(8, 10));
      const linha = linhas[dia - 1];
      if (!linha) continue;
      if (entry.type === 'income') linha.entrada += entry.amount;
      else linha.saida += entry.amount;
    }
    return linhas;
  }, [entries, month]);

  const maior = Math.max(1, ...dias.map((dia) => Math.max(dia.entrada, dia.saida)));
  const altura = (valor: number) => (valor > 0 ? Math.max(2, Math.round((valor / maior) * ALTURA_METADE)) : 0);
  const vazio = dias.every((dia) => dia.entrada === 0 && dia.saida === 0);
  if (vazio) return null;

  return (
    <div>
      <div
        role='img'
        aria-label='Gráfico de entradas e saídas por dia do mês'
        className='flex items-stretch gap-px'
        style={{ height: ALTURA_METADE * 2 }}
      >
        {dias.map((dia) => (
          <div key={dia.dia} className='flex flex-1 flex-col justify-center' aria-hidden>
            <div className='flex flex-1 items-end'>
              <div
                className='w-full rounded-t-[2px] bg-state-success-text/80'
                style={{ height: altura(dia.entrada) }}
              />
            </div>
            <div className='h-px bg-separator-border' />
            <div className='flex flex-1 items-start'>
              <div
                className='w-full rounded-b-[2px] bg-text-error-primary/70'
                style={{ height: altura(dia.saida) }}
              />
            </div>
          </div>
        ))}
      </div>
      <div className='mt-2 flex items-center gap-3 text-caption-1-regular text-text-tertiary'>
        <span className='flex items-center gap-1'>
          <span className='size-2 rounded-full bg-state-success-text' aria-hidden />
          Entradas
        </span>
        <span className='flex items-center gap-1'>
          <span className='size-2 rounded-full bg-text-error-primary' aria-hidden />
          Saídas
        </span>
      </div>
    </div>
  );
}
