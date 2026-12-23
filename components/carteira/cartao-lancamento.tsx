'use client';

import { cx } from '@/utils/cx';
import { AltArrowRightLinear } from 'solar-icon-set';
import { totalLancamento } from '@/lib/carteira';
import type { Lancamento } from '@/lib/carteira';
import { badgeTipo, rotuloTipo } from '@/lib/lancamento';
import { fmtData } from '@/lib/formato';
import { useValores } from '@/lib/privacidade';
import { CampoDado } from '@/components/ui/campo-dado';
import { Money } from '@/components/ui/money';
import { Valor } from '@/components/ui/valor';
import { BrandAvatar } from '@/components/ui/brand-avatar';
import IconeCripto from '@/components/ui/IconeCripto';
import { Badge } from '@/components/ui/badge';
import { classeSurface } from '@/components/ui/surface';

/** Card de um lançamento na lista do mobile. */
export function CartaoLancamento({ lancamento, resultado }: {
  lancamento: Lancamento;
  resultado: number | null;
}) {
  const v = useValores();
  const total = totalLancamento(lancamento);

  return (
    <article className={cx(classeSurface, 'p-4')}>
      <div className='flex items-center justify-between gap-3'>
        <div className='flex min-w-0 items-center gap-2.5'>
          <IconeCripto simbolo={lancamento.simbolo} />
          <div className='min-w-0'>
            <p className='truncate text-body-medium text-text-primary'>{lancamento.nome}</p>
            <p className='flex min-w-0 items-center gap-1 truncate text-caption-1-regular text-text-tertiary'>
              <span className='truncate'>#{lancamento.numero ?? '-'} · {lancamento.simbolo}</span>
              <span aria-hidden>·</span>
              <BrandAvatar name={lancamento.plataforma} size={14} />
              <span className='truncate'>{lancamento.plataforma}</span>
            </p>
          </div>
        </div>
        <span className='flex shrink-0 items-center gap-2'>
          <Badge className={badgeTipo(lancamento.tipo)}>
            {rotuloTipo(lancamento.tipo)}
          </Badge>
          <AltArrowRightLinear size={16} className='text-text-tertiary' aria-hidden />
        </span>
      </div>

      <div className='mt-4 flex items-end justify-between gap-3'>
        <div className='min-w-0'>
          <p className='text-caption-1-medium text-text-tertiary'>
            {lancamento.tipo === 'compra' ? 'Total pago' : lancamento.tipo === 'venda' ? 'Total recebido' : 'Valor de aquisição'}
          </p>
          <p className='text-title-2-semibold tabular-nums text-text-primary'><Valor tipo='brl' valor={total} /></p>
        </div>
        {lancamento.tipo === 'venda' && resultado != null ? (
          <div className='shrink-0 text-right'>
            <p className='text-caption-1-medium text-text-tertiary'>Resultado</p>
            <Money valor={resultado} className='text-body-medium' />
          </div>
        ) : null}
      </div>

      <dl className='mt-3 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-separator-border pt-3'>
        <CampoDado rotulo='Data'>{fmtData(lancamento.data)}</CampoDado>
        <CampoDado rotulo='Quantidade'><Valor tipo='qtd' valor={lancamento.quantidade} /></CampoDado>
        <CampoDado rotulo='Cotação'>{v.brlMercado(lancamento.cotacao)}</CampoDado>
        {lancamento.taxa > 0 ? <CampoDado rotulo='Taxa'><Valor tipo='brl' valor={lancamento.taxa} /></CampoDado> : null}
      </dl>
    </article>
  );
}
