'use client';

import { useState } from 'react';
import { CheckCircleLinear, LayersLinear } from 'solar-icon-set';
import { DENSIDADES, useDensidade, type Densidade } from '@/lib/densidade';
import { cx } from '@/utils/cx';
import { Button } from '@/components/base/buttons/button';
import { Dialog } from '@/components/ui/dialog';

export function SeletorDensidade() {
  const { densidade, definir } = useDensidade();
  const [aberto, setAberto] = useState(false);
  const atual = DENSIDADES.find((d) => d.valor === densidade) ?? DENSIDADES[0];

  function escolher(valor: Densidade) {
    definir(valor);
    setAberto(false);
  }

  return (
    <>
      <Button
        variant='secondary'
        size='small'
        leadingIcon={LayersLinear}
        onClick={() => setAberto(true)}
        aria-haspopup='dialog'
        aria-expanded={aberto}
        aria-label={`Densidade do conteúdo: ${atual.rotulo}`}
        className='ms-auto rounded-full'
      >
        {atual.rotulo}
      </Button>

      <Dialog aberto={aberto} onFechar={() => setAberto(false)} titulo='Densidade do conteúdo'>
        <p className='mt-2 text-body-2-regular text-text-secondary'>
          Escolha quanto espaço os cards e a lista de ativos devem ocupar. A preferência fica salva neste dispositivo.
        </p>

        <div role='group' aria-label='Densidade do conteúdo' className='mt-4 flex flex-col gap-2'>
          {DENSIDADES.map((d) => {
            const ativo = d.valor === densidade;
            return (
              <button
                key={d.valor}
                type='button'
                aria-pressed={ativo}
                onClick={() => escolher(d.valor)}
                className={cx(
                  'flex w-full items-start gap-3 rounded-2xl border p-3 text-start outline-none transition-colors focus-visible:ring-2 focus-visible:ring-border-focus-ring',
                  ativo
                    ? 'border-accent-200 bg-accent-50 dark:border-accent-900 dark:bg-accent-900/60'
                    : 'border-border-button-default hover:bg-background-tertiary-hover',
                )}
              >
                <span
                  className={cx(
                    'grid size-9 shrink-0 place-items-center rounded-xl',
                    ativo
                      ? 'bg-accent-600 text-text-white'
                      : 'bg-background-tertiary-default text-text-secondary',
                  )}
                  aria-hidden
                >
                  <LayersLinear size={17} />
                </span>
                <span className='min-w-0 flex-1'>
                  <span className='block text-body-2-semibold text-text-primary'>{d.rotulo}</span>
                  <span className='mt-0.5 block text-caption-1-regular text-text-tertiary'>{d.descricao}</span>
                </span>
                {ativo ? <CheckCircleLinear size={18} className='mt-0.5 shrink-0 text-accent-600 dark:text-accent-400' aria-hidden /> : null}
              </button>
            );
          })}
        </div>
      </Dialog>
    </>
  );
}
