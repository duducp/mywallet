'use client';

import { ESTILO_RISCO, ROTULO_RISCO, type AnaliseMercado } from '@/lib/analise';
import { Button } from '@/components/base/buttons/button';
import { Dialog } from '@/components/ui/dialog';

export function DialogoAnalise({ aberto, analise, onFechar, onVerAnalise }: {
  aberto: boolean;
  analise: AnaliseMercado | null;
  onFechar: () => void;
  onVerAnalise: () => void;
}) {
  return (
    <Dialog aberto={aberto && !!analise} onFechar={onFechar} titulo='Análise atualizada' className='max-w-lg'>
      {analise ? (
        <div className='mt-3'>
          <p className='text-caption-1-regular text-text-tertiary'>
            Gerada em {new Date(analise.geradoEm).toLocaleString('pt-BR', {
              day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
            })}
          </p>

          <div className='mt-3 flex flex-wrap items-center gap-2'>
            <span className={`rounded-full px-2.5 py-1 text-caption-1-semibold ${ESTILO_RISCO[analise.risco]}`}>
              {ROTULO_RISCO[analise.risco]}
            </span>
            <span className='text-caption-1-regular text-text-tertiary'>
              {analise.ativos.length} ativo(s) analisado(s)
            </span>
          </div>

          <p className='mt-3 text-body-2-regular text-text-secondary'>{analise.resumo}</p>

          {analise.alertas.length ? (
            <ul className='mt-3 space-y-1.5'>
              {analise.alertas.slice(0, 3).map((alerta, i) => (
                <li key={i} className='flex gap-2 text-caption-1-regular text-text-tertiary'>
                  <span className='mt-1.5 size-1.5 shrink-0 rounded-full bg-accent-500' />
                  <span>{alerta}</span>
                </li>
              ))}
            </ul>
          ) : null}

          <p className='mt-3 text-caption-1-regular text-text-tertiary'>{analise.aviso}</p>

          <div className='mt-4 flex gap-2'>
            <Button variant='secondary' className='flex-1' onClick={onFechar}>Entendi</Button>
            <Button className='flex-1' onClick={onVerAnalise}>Ver análise</Button>
          </div>
        </div>
      ) : null}
    </Dialog>
  );
}
