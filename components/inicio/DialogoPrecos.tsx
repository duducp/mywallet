'use client';

import { AltArrowLeftLinear, AltArrowRightLinear } from 'solar-icon-set';
import { DURACOES_SILENCIO } from '@/lib/alertas-precos';
import type { MudancaPreco } from '@/lib/historico-precos';
import { useValores } from '@/lib/privacidade';
import { cx } from '@/utils/cx';
import IconeCripto from '@/components/ui/IconeCripto';
import { Button } from '@/components/base/buttons/button';
import { Dialog } from '@/components/ui/dialog';
import { ComTooltip } from '@/components/ui/icone-botao';
import { DeltaPill, Money } from '@/components/ui/money';
import { Valor } from '@/components/ui/valor';
import type { AlertasPrecos } from '@/components/inicio/use-alertas-precos';

function LinhaMudanca({ m }: { m: MudancaPreco }) {
  const v = useValores();
  return (
    <div className='flex items-center justify-between gap-3 rounded-xl border border-border-button-default bg-background-primary-default px-3 py-2'>
      <div className='flex min-w-0 items-center gap-2.5'>
        <IconeCripto simbolo={m.simbolo} tamanho={28} />
        <div className='min-w-0'>
          <p className='truncate text-body-2-medium text-text-primary'>{m.nome}</p>
          <p className='truncate text-caption-1-regular text-text-tertiary'>{m.simbolo} · <Valor tipo='qtd' valor={m.saldo} /></p>
        </div>
      </div>
      <div className='shrink-0 text-right'>
        <p className='text-caption-1-regular text-text-tertiary line-through'>{v.brlMercado(m.anterior)}</p>
        <p className='text-body-2-semibold tabular-nums text-text-primary'>{v.brlMercado(m.novo)}</p>
        <p className={`text-caption-1-semibold tabular-nums ${m.variacao > 0 ? 'text-state-success-text' : m.variacao < 0 ? 'text-text-error-primary' : 'text-text-tertiary'}`}>
          {v.pctMercado(m.variacao)}
        </p>
      </div>
    </div>
  );
}

export function DialogoPrecos({ alertas }: { alertas: AlertasPrecos }) {
  return (
    <Dialog aberto={alertas.modalAberto && !!alertas.resumoAtual} onFechar={alertas.fecharResumo} titulo='Preços atualizados' className='max-w-lg'>
      {alertas.resumoAtual ? (
        <div className='mt-3'>
          {alertas.atualizacoes.length > 1 ? (
            <div className='mb-4 flex items-center justify-between gap-2 rounded-xl border border-border-button-default bg-background-tertiary-default p-1.5'>
              <ComTooltip rotulo='Atualização anterior'>
                <Button
                  variant='secondary'
                  size='small'
                  iconOnly
                  leadingIcon={AltArrowLeftLinear}
                  aria-label='Atualização anterior'
                  disabled={alertas.indiceAtualizacao === 0}
                  onClick={() => alertas.irPara(alertas.indiceAtualizacao - 1)}
                />
              </ComTooltip>
              <div className='min-w-0 text-center'>
                <p className='text-caption-1-semibold text-text-secondary'>
                  Atualização {alertas.indiceAtualizacao + 1} de {alertas.atualizacoes.length}
                </p>
                <p className='text-caption-1-regular tabular-nums text-text-tertiary'>
                  {new Date(alertas.resumoAtual.quando).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                </p>
              </div>
              <ComTooltip rotulo='Próxima atualização'>
                <Button
                  variant='secondary'
                  size='small'
                  iconOnly
                  leadingIcon={AltArrowRightLinear}
                  aria-label='Próxima atualização'
                  disabled={alertas.indiceAtualizacao >= alertas.atualizacoes.length - 1}
                  onClick={() => alertas.irPara(alertas.indiceAtualizacao + 1)}
                />
              </ComTooltip>
            </div>
          ) : null}

          <p className='text-body-2-regular text-text-tertiary'>
            {alertas.resumoAtual.mudancas.length === 1
              ? '1 ativo teve o preço atualizado.'
              : `${alertas.resumoAtual.mudancas.length} ativos tiveram o preço atualizado.`}
          </p>

          <div className='mt-3 rounded-2xl bg-background-primary-default p-3'>
            <div className='flex items-start justify-between gap-3'>
              <div className='min-w-0'>
                <p className='text-caption-1-regular text-text-tertiary'>Valor da carteira</p>
                <p className='text-caption-1-regular text-text-tertiary line-through'><Valor tipo='brl' valor={alertas.resumoAtual.antes.atual} /></p>
                <p className='text-title-3-semibold tabular-nums text-text-primary'><Valor tipo='brl' valor={alertas.resumoAtual.depois.atual} /></p>
              </div>
              <div className='shrink-0 text-right'>
                <DeltaPill valor={alertas.pctAtualizacao} />
                <Money valor={alertas.deltaAtualizacao} className='mt-1 block text-body-2-medium' />
              </div>
            </div>
          </div>

          <div className='mt-3'>
            <div
              className={cx(
                'flex flex-col gap-1.5',
                alertas.mostrarTodosAtivos && alertas.temMaisAtivos && 'max-h-[42dvh] overflow-y-auto pe-1',
              )}
              style={alertas.mostrarTodosAtivos && alertas.temMaisAtivos ? {
                maskImage: 'linear-gradient(to bottom, transparent 0, black 14px, black calc(100% - 14px), transparent 100%)',
                WebkitMaskImage: 'linear-gradient(to bottom, transparent 0, black 14px, black calc(100% - 14px), transparent 100%)',
              } : undefined}
            >
              {alertas.mudancasVisiveis.map((m) => <LinhaMudanca key={m.simbolo} m={m} />)}
            </div>

            {alertas.temMaisAtivos ? (
              <Button
                variant='ghost'
                size='small'
                className='mt-2 -ms-1'
                onClick={alertas.alternarTodos}
              >
                {alertas.mostrarTodosAtivos ? 'Mostrar menos' : `Ver todos os ${alertas.resumoAtual.mudancas.length} ativos`}
              </Button>
            ) : null}
          </div>

          <div className='mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-separator-border pt-3 text-caption-1-regular text-text-tertiary'>
            <div className='flex flex-wrap items-center gap-x-3 gap-y-1'>
              <span className='font-medium'>Silenciar:</span>
              {DURACOES_SILENCIO.map((d) => (
                <button
                  key={d.rotulo}
                  type='button'
                  onClick={() => alertas.silenciar(d.ms, d.rotulo)}
                  className='text-accent-600 transition hover:underline dark:text-accent-400'
                >
                  {d.rotulo}
                </button>
              ))}
            </div>
          </div>

          <Button className='mt-3 w-full' onClick={alertas.fecharResumo}>Entendi</Button>
        </div>
      ) : null}
    </Dialog>
  );
}
