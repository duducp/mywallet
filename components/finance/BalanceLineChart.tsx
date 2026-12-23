'use client';

import { useMemo } from 'react';
import type { FinancialEntry } from '@/lib/finance';
import { hoje } from '@/lib/formato';
import { GraficoPatrimonio } from '@/components/carteira/GraficoPatrimonio';
import { Valor } from '@/components/ui/valor';

/**
 * Saldo acumulado do mês no mesmo desenho do gráfico da Home (linha/área com
 * eixo e toque). Começa no saldo anterior ao mês e ignora transferências.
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
      if (entry.type === 'transfer' || entry.category === 'savings' || entry.occurred_on >= inicio) continue;
      saldo += entry.type === 'income' ? entry.amount : -entry.amount;
    }

    let entradas = 0;
    let saidas = 0;
    const pontos: { dia: number; saldo: number }[] = [];
    for (let dia = 1; dia <= limite; dia++) {
      const chave = `${month}-${String(dia).padStart(2, '0')}`;
      for (const entry of entries) {
        if (entry.type === 'transfer' || entry.category === 'savings' || entry.occurred_on !== chave) continue;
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

  const primeiro = pontos[0].saldo;
  const ultimo = pontos[pontos.length - 1].saldo;
  const variacao = ultimo - primeiro;
  const serie = pontos.map((ponto) => ({
    t: Date.parse(`${month}-${String(ponto.dia).padStart(2, '0')}T12:00:00`),
    valor: ponto.saldo,
  }));

  return (
    <div>
      <GraficoPatrimonio
        pontos={serie}
        carregando={false}
        falhou={false}
        cobertura={1}
        onRecarregar={() => {}}
        variacao={{ absoluta: variacao, percentual: primeiro !== 0 ? (variacao / Math.abs(primeiro)) * 100 : null }}
        altura={80}
      />
      <div className='mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-caption-1-regular text-text-tertiary'>
        <span>Entradas <Valor tipo='brl' valor={entradas} /></span>
        <span>Saídas <Valor tipo='brl' valor={saidas} /></span>
        <span>Variação <Valor tipo='brl' valor={variacao} /></span>
      </div>
    </div>
  );
}
