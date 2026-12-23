'use client';

import { CheckCircleLinear, Safe2Linear } from 'solar-icon-set';
import { caixinhaBalance, type FinancialEntry } from '@/lib/finance';
import { Surface } from '@/components/ui/surface';
import { Money } from '@/components/ui/money';
import { usePatrimonioOpcoes } from '@/lib/patrimonio-opcoes';
import { CabecalhoCartao } from '@/components/ui/cabecalho-cartao';

/**
 * Saldo guardado na caixinha. Fica fora do patrimônio de propósito: o valor
 * saiu do saldo disponível, mas não é despesa nem investimento do app.
 */
export function CaixinhaCard({ entries }: { entries: FinancialEntry[] }) {
  const { opcoes, alternar } = usePatrimonioOpcoes();
  const saldo = caixinhaBalance(entries);
  if (saldo <= 0) return null;

  return (
    <Surface className='mb-4 p-4 max-md:mb-6 max-md:p-5'>
      <CabecalhoCartao
        icone={Safe2Linear}
        titulo='Caixinha'
        subtitulo={opcoes.caixinha ? 'Incluída no patrimônio' : 'Fora do patrimônio'}
        lado={
          <p className='shrink-0 text-title-2-semibold tabular-nums text-text-primary'>
            <Money valor={saldo} tom='neutro' />
          </p>
        }
      />
      <p className='mt-3 text-caption-1-regular text-text-tertiary'>
        Use <strong className='font-semibold text-text-secondary'>Cofre → Guardar</strong> para colocar dinheiro na
        caixinha e <strong className='font-semibold text-text-secondary'>Cofre → Resgatar</strong> para trazer de
        volta. É um lançamento por movimento.
      </p>
      <button
        type='button'
        aria-pressed={opcoes.caixinha}
        onClick={() => alternar('caixinha')}
        className='mt-2 inline-flex items-center gap-1.5 rounded-full border border-border-button-default px-2.5 py-1 text-caption-1-medium text-text-secondary transition-colors outline-none hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring'
      >
        {opcoes.caixinha ? (
          <CheckCircleLinear size={14} aria-hidden />
        ) : (
          <span className='size-3.5 shrink-0 rounded-full border border-current' aria-hidden />
        )}
        {opcoes.caixinha ? 'Não incluir no patrimônio' : 'Incluir no patrimônio'}
      </button>
    </Surface>
  );
}
