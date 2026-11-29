'use client';

import { useMemo } from 'react';
import type { FinancialEntry } from '@/lib/finance';
import { hoje } from '@/lib/util';
import { Money } from '@/components/ui/money';
import { Valor } from '@/components/ui/valor';

const LARGURA = 320;
const ALTURA = 88;
const MARGEM = 8;

/**
 * Linha do saldo acumulado do mês, dia a dia. Começa no saldo que já existia
 * antes do mês e ignora transferências (que não mudam o saldo total).
 */
export function BalanceLineChart({ entries, month }: { entries: FinancialEntry[]; month: string }) {
  const dados = useMemo(() => {
    const [ano, mes] = month.split('-').map(Number);
    const totalDias = new Date(ano, mes ?? 1, 0).getDate();
    const hojeIso = hoje();
    const limite = hojeIso.slice(0, 7) === month
      ? Math.max(1, Math.min(totalDias, Number(hojeIso.slice(8, 10))))
      : totalDias;

    const inicio = `${month}-01`;
    let saldo = 0;
    for (const entry of entries) {
      if (entry.type === 'transfer' || entry.occurred_on >= inicio) continue;
      saldo += entry.type === 'income' ? entry.amount : -entry.amount;
    }

    let entradas = 0;
    let saidas = 0;
    const pontos: { dia: number; saldo: number }[] = [];
    for (let dia = 1; dia <= limite; dia++) {
      const chave = `${month}-${String(dia).padStart(2, '0')}`;
      for (const entry of entries) {
        if (entry.type === 'transfer' || entry.occurred_on !== chave) continue;
        if (entry.type === 'income') {
          saldo += entry.amount;
          entradas += entry.amount;
        } else {
          saldo -= entry.amount;
          saidas += entry.amount;
        }
      }
      pontos.push({ dia, saldo });
    }
    return { pontos, entradas, saidas };
  }, [entries, month]);

  const { pontos, entradas, saidas } = dados;
  if (pontos.length < 2) return null;

  const valores = pontos.map((ponto) => ponto.saldo);
  const minimo = Math.min(...valores);
  const maximo = Math.max(...valores);
  const faixa = maximo - minimo || Math.abs(maximo) || 1;
  const x = (indice: number) => MARGEM + (indice / (pontos.length - 1)) * (LARGURA - MARGEM * 2);
  const y = (valor: number) => ALTURA - MARGEM - ((valor - minimo) / faixa) * (ALTURA - MARGEM * 2);

  const linha = pontos
    .map((ponto, indice) => `${indice === 0 ? 'M' : 'L'}${x(indice).toFixed(1)},${y(ponto.saldo).toFixed(1)}`)
    .join(' ');
  const area = `${linha} L${x(pontos.length - 1).toFixed(1)},${ALTURA - MARGEM} L${x(0).toFixed(1)},${ALTURA - MARGEM} Z`;

  const ultimo = pontos[pontos.length - 1];
  const variacao = ultimo.saldo - pontos[0].saldo;

  return (
    <div>
      <div className='flex items-baseline justify-between gap-2'>
        <p className='text-caption-1-regular text-text-tertiary'>Saldo no mês</p>
        <p className='text-body-2-semibold tabular-nums text-text-primary'><Money valor={ultimo.saldo} /></p>
      </div>

      <svg
        viewBox={`0 0 ${LARGURA} ${ALTURA}`}
        className='mt-1 w-full text-accent-500'
        role='img'
        aria-label='Saldo acumulado por dia no mês'
      >
        <defs>
          <linearGradient id='saldo-mes' x1='0' y1='0' x2='0' y2='1'>
            <stop offset='0%' stopColor='currentColor' stopOpacity='0.28' />
            <stop offset='100%' stopColor='currentColor' stopOpacity='0' />
          </linearGradient>
        </defs>
        <path d={area} fill='url(#saldo-mes)' />
        <path
          d={linha}
          fill='none'
          stroke='currentColor'
          strokeWidth='2'
          strokeLinejoin='round'
          strokeLinecap='round'
        />
        <circle cx={x(pontos.length - 1)} cy={y(ultimo.saldo)} r='2.5' fill='currentColor' />
      </svg>

      <div className='flex items-center justify-between text-caption-1-regular text-text-tertiary'>
        <span>dia 1</span>
        <span>dia {ultimo.dia}</span>
      </div>

      <div className='mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-caption-1-regular text-text-tertiary'>
        <span>Entradas <Valor tipo='brl' valor={entradas} /></span>
        <span>Saídas <Valor tipo='brl' valor={saidas} /></span>
        <span>Variação <Valor tipo='brl' valor={variacao} /></span>
      </div>
    </div>
  );
}
