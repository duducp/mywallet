'use client';

import { cx } from '@/utils/cx';
import { ESTILO_RISCO, ESTILO_SAUDE, ROTULO_RISCO, ROTULO_SAUDE, type AnaliseMercado } from '@/lib/analise';
import { Surface } from '@/components/ui/surface';
import { Valor } from '@/components/ui/valor';
import { Delta, Money } from '@/components/ui/money';
import { Badge } from '@/components/ui/badge';

const ROTULO = 'text-caption-1-medium uppercase tracking-[0.06em] text-text-tertiary';

/** Faixa de números do topo: cripto hoje, não realizado, risco e dinheiro do mês. */
export function NumerosAnalise({ analise }: { analise: AnaliseMercado }) {
  const resumo = analise.ativos.reduce(
    (soma, ativo) => {
      soma.valor += ativo.valorAtual ?? 0;
      soma.lucro += ativo.lucro ?? 0;
      soma.custo += ativo.precoMedio * ativo.saldo;
      return soma;
    },
    { valor: 0, lucro: 0, custo: 0 },
  );
  const lucroPct = resumo.custo > 0 ? (resumo.lucro / resumo.custo) * 100 : null;

  return (
    <Surface className='grid grid-cols-2 gap-4 p-4 lg:grid-cols-4'>
      <div>
        <p className={ROTULO}>Cripto hoje</p>
        <p className='mt-1 text-title-3-semibold tabular-nums text-text-primary'>
          <Valor tipo='brl' valor={resumo.valor} />
        </p>
      </div>
      <div>
        <p className={ROTULO}>Não realizado</p>
        <p className='mt-1 flex flex-wrap items-baseline gap-x-2 text-title-3-semibold tabular-nums text-text-primary'>
          <Money valor={resumo.lucro} />
          <Delta valor={lucroPct} className='text-caption-1-semibold' />
        </p>
      </div>
      <div>
        <p className={ROTULO}>Risco</p>
        <p className='mt-1'>
          <Badge className={cx('py-1', ESTILO_RISCO[analise.risco])}>{ROTULO_RISCO[analise.risco]}</Badge>
        </p>
      </div>
      <div>
        <p className={ROTULO}>Dinheiro no mês</p>
        {analise.dinheiro ? (
          <p className='mt-1 flex flex-wrap items-baseline gap-x-2 text-title-3-semibold tabular-nums text-text-primary'>
            <Money valor={analise.dinheiro.mes.saldo} />
            <Badge compacto className={ESTILO_SAUDE[analise.dinheiro.saude]}>
              {ROTULO_SAUDE[analise.dinheiro.saude]}
            </Badge>
          </p>
        ) : (
          <p className='mt-1 text-body-2-regular text-text-tertiary'>Sem dados</p>
        )}
      </div>
    </Surface>
  );
}
