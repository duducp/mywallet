'use client';

import { AltArrowLeftLinear, AltArrowRightLinear } from 'solar-icon-set';
import { MUTE_DURATIONS } from '@/lib/price-alerts';
import type { PriceChange } from '@/lib/price-history';
import { useValues } from '@/lib/privacy';
import { cx } from '@/utils/cx';
import CryptoIcon from '@/components/ui/CryptoIcon';
import { Button } from '@/components/base/buttons/button';
import { Dialog } from '@/components/ui/dialog';
import { WithTooltip } from '@/components/ui/icon-button';
import { DeltaPill, Money, changeTone } from '@/components/ui/money';
import { MaskedValue } from '@/components/ui/masked-value';
import type { PriceAlerts } from '@/components/home/use-price-alerts';

function ChangeRow({ m }: { m: PriceChange }) {
  const v = useValues();
  return (
    <div className='flex items-center justify-between gap-3 rounded-xl border border-border-button-default bg-background-primary-default px-3 py-2'>
      <div className='flex min-w-0 items-center gap-2.5'>
        <CryptoIcon symbol={m.simbolo} dimension={28} />
        <div className='min-w-0'>
          <p className='truncate text-body-2-medium text-text-primary'>{m.nome}</p>
          <p className='truncate text-caption-1-regular text-text-tertiary'>{m.simbolo} · <MaskedValue kind='qtd' value={m.saldo} /></p>
        </div>
      </div>
      <div className='shrink-0 text-right'>
        <p className='text-caption-1-regular text-text-tertiary line-through'>{v.marketBrl(m.anterior)}</p>
        <p className='text-body-2-semibold tabular-nums text-text-primary'>{v.marketBrl(m.novo)}</p>
        <p className={cx('text-caption-1-semibold tabular-nums', changeTone(m.variacao, 'text-text-tertiary'))}>
          {v.marketPct(m.variacao)}
        </p>
      </div>
    </div>
  );
}

export function PricesDialog({ alerts }: { alerts: PriceAlerts }) {
  return (
    <Dialog isOpen={alerts.modalAberto && !!alerts.resumoAtual} onClose={alerts.fecharResumo} title='Preços atualizados' className='max-w-lg'>
      {alerts.resumoAtual ? (
        <div className='mt-3'>
          {alerts.atualizacoes.length > 1 ? (
            <div className='mb-4 flex items-center justify-between gap-2 rounded-xl border border-border-button-default bg-background-tertiary-default p-1.5'>
              <WithTooltip label='Atualização anterior'>
                <Button
                  variant='secondary'
                  size='small'
                  iconOnly
                  leadingIcon={AltArrowLeftLinear}
                  aria-label='Atualização anterior'
                  disabled={alerts.indiceAtualizacao === 0}
                  onClick={() => alerts.irPara(alerts.indiceAtualizacao - 1)}
                />
              </WithTooltip>
              <div className='min-w-0 text-center'>
                <p className='text-caption-1-semibold text-text-secondary'>
                  Atualização {alerts.indiceAtualizacao + 1} de {alerts.atualizacoes.length}
                </p>
                <p className='text-caption-1-regular tabular-nums text-text-tertiary'>
                  {new Date(alerts.resumoAtual.quando).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                </p>
              </div>
              <WithTooltip label='Próxima atualização'>
                <Button
                  variant='secondary'
                  size='small'
                  iconOnly
                  leadingIcon={AltArrowRightLinear}
                  aria-label='Próxima atualização'
                  disabled={alerts.indiceAtualizacao >= alerts.atualizacoes.length - 1}
                  onClick={() => alerts.irPara(alerts.indiceAtualizacao + 1)}
                />
              </WithTooltip>
            </div>
          ) : null}

          <p className='text-body-2-regular text-text-tertiary'>
            {alerts.resumoAtual.mudancas.length === 1
              ? '1 ativo teve o preço atualizado.'
              : `${alerts.resumoAtual.mudancas.length} ativos tiveram o preço atualizado.`}
          </p>

          <div className='mt-3 rounded-2xl bg-background-primary-default p-3'>
            <div className='flex items-start justify-between gap-3'>
              <div className='min-w-0'>
                <p className='text-caption-1-regular text-text-tertiary'>Valor da carteira</p>
                <p className='text-caption-1-regular text-text-tertiary line-through'><MaskedValue kind='brl' value={alerts.resumoAtual.antes.atual} /></p>
                <p className='text-title-3-semibold tabular-nums text-text-primary'><MaskedValue kind='brl' value={alerts.resumoAtual.depois.atual} /></p>
              </div>
              <div className='shrink-0 text-right'>
                <DeltaPill value={alerts.pctAtualizacao} />
                <Money value={alerts.deltaAtualizacao} className='mt-1 block text-body-2-medium' />
              </div>
            </div>
          </div>

          <div className='mt-3'>
            <div
              className={cx(
                'flex flex-col gap-1.5',
                alerts.mostrarTodosAtivos && alerts.temMaisAtivos && 'max-h-[42dvh] overflow-y-auto pe-1',
              )}
              style={alerts.mostrarTodosAtivos && alerts.temMaisAtivos ? {
                maskImage: 'linear-gradient(to bottom, transparent 0, black 14px, black calc(100% - 14px), transparent 100%)',
                WebkitMaskImage: 'linear-gradient(to bottom, transparent 0, black 14px, black calc(100% - 14px), transparent 100%)',
              } : undefined}
            >
              {alerts.mudancasVisiveis.map((m) => <ChangeRow key={m.simbolo} m={m} />)}
            </div>

            {alerts.temMaisAtivos ? (
              <Button
                variant='ghost'
                size='small'
                className='mt-2 -ms-1'
                onClick={alerts.alternarTodos}
              >
                {alerts.mostrarTodosAtivos ? 'Mostrar menos' : `Ver todos os ${alerts.resumoAtual.mudancas.length} ativos`}
              </Button>
            ) : null}
          </div>

          <div className='mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-separator-border pt-3 text-caption-1-regular text-text-tertiary'>
            <div className='flex flex-wrap items-center gap-x-3 gap-y-1'>
              <span className='font-medium'>Silenciar:</span>
              {MUTE_DURATIONS.map((d) => (
                <button
                  key={d.rotulo}
                  type='button'
                  onClick={() => alerts.silenciar(d.ms, d.rotulo)}
                  className='text-accent-600 transition hover:underline dark:text-accent-400'
                >
                  {d.rotulo}
                </button>
              ))}
            </div>
          </div>

          <Button className='mt-3 w-full' onClick={alerts.fecharResumo}>Entendi</Button>
        </div>
      ) : null}
    </Dialog>
  );
}
