'use client';

import { useMemo } from 'react';
import { ChartSquareLinear } from 'solar-icon-set';
import { totalLancamento } from '@/lib/carteira';
import { currentMonth, monthLabel } from '@/lib/finance';
import type { Lancamento } from '@/lib/carteira';
import { Surface } from '@/components/ui/surface';
import { Stat } from '@/components/ui/stat';
import { Money } from '@/components/ui/money';
import { Valor } from '@/components/ui/valor';
import { CabecalhoCartao } from '@/components/ui/cabecalho-cartao';

/** Panorama do mês atual na Cripto: compras, vendas e resultado realizado. */
export function CryptoMonthSummary({ lancs, resultado }: {
  lancs: Lancamento[];
  resultado: Map<string, number>;
}) {
  const mes = currentMonth();

  const resumo = useMemo(() => {
    let compras = 0;
    let vendas = 0;
    let realizado = 0;
    let total = 0;
    for (const l of lancs) {
      if (!l.data.startsWith(mes)) continue;
      total++;
      if (l.tipo === 'compra') compras += totalLancamento(l);
      else if (l.tipo === 'venda') {
        vendas += totalLancamento(l);
        realizado += resultado.get(l.id) ?? 0;
      }
    }
    return { compras, vendas, realizado, total };
  }, [lancs, resultado, mes]);

  if (resumo.total === 0) return null;

  return (
    <Surface className='mb-4 p-4 max-md:mb-6 max-md:p-5 lg:p-5'>
      <CabecalhoCartao icone={ChartSquareLinear} titulo='Resumo do mês' subtitulo={monthLabel(mes)} subtituloCapitalizado />

      <div className='mt-4 grid grid-cols-2 gap-4 border-t border-separator-border pt-4 sm:grid-cols-3'>
        <Stat rotulo='Compras' valor={<Valor tipo='brl' valor={resumo.compras} />} />
        <Stat rotulo='Vendas' valor={<Valor tipo='brl' valor={resumo.vendas} />} />
        <Stat
          rotulo='Resultado realizado'
          valor={<Money valor={resumo.realizado} />}
          className='col-span-2 sm:col-span-1'
        />
      </div>
    </Surface>
  );
}
