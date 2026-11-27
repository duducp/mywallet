'use client';

import { MagicStickLinear } from 'solar-icon-set';
import type { AnaliseMercado, AtivoAnalise, Sugestao } from '@/lib/analise';
import type { Posicao } from '@/lib/carteira';
import { EPS } from '@/lib/carteira';
import { useValores } from '@/lib/privacidade';
import { Surface } from '@/components/ui/surface';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/base/buttons/button';
import { Valor } from '@/components/ui/valor';

const ORDEM: Record<Sugestao, number> = {
  vender_parcial: 0,
  comprar_aos_poucos: 1,
  aguardar: 2,
  manter: 3,
};

const ROTULO: Record<Sugestao, string> = {
  manter: 'Manter',
  comprar_aos_poucos: 'Comprar aos poucos',
  vender_parcial: 'Vender parcial',
  aguardar: 'Aguardar',
};

const TOM: Record<Sugestao, string> = {
  manter: 'bg-background-tertiary-default text-text-secondary',
  comprar_aos_poucos: 'bg-state-success-base text-state-success-text',
  vender_parcial: 'bg-background-tertiary-error text-text-error-primary',
  aguardar: 'bg-accent-50 text-accent-700 dark:bg-accent-950/60 dark:text-accent-300',
};

function textoDica(a: AtivoAnalise, saldo: number) {
  const motivo = a.motivo ? ` ${a.motivo}` : '';
  if (a.sugestao === 'vender_parcial') {
    return {
      titulo: `Bom momento para vender parte de ${a.simbolo}`,
      detalhe: (
        <>Sugestão de até 25% da posição (~<Valor tipo='qtd' valor={saldo * 0.25} /> {a.simbolo}), se fizer sentido para seu plano.{motivo}</>
      ),
    };
  }
  if (a.sugestao === 'comprar_aos_poucos') {
    return {
      titulo: `Bom momento para comprar ${a.simbolo} aos poucos`,
      detalhe: `Entrada gradual, se estiver no seu plano.${motivo}`,
    };
  }
  if (a.sugestao === 'aguardar') {
    return {
      titulo: `Aguardar ${a.simbolo}`,
      detalhe: `Sem gatilho claro para comprar ou vender agora.${motivo}`,
    };
  }
  return {
    titulo: `Manter ${a.simbolo}`,
    detalhe: `Sem sinal forte de mudança.${motivo}`,
  };
}

export function DicasAnalise({ analise, carregando, posicoes, onAbrir }: {
  analise: AnaliseMercado | null;
  carregando: boolean;
  posicoes: Posicao[];
  onAbrir: () => void;
}) {
  const v = useValores();
  const saldo = new Map<string, number>();
  for (const p of posicoes) {
    if (p.saldo <= EPS) continue;
    const s = p.simbolo.toUpperCase();
    saldo.set(s, (saldo.get(s) ?? 0) + p.saldo);
  }

  const vistos = new Set<string>();
  const dicas = (analise?.ativos ?? [])
    .filter((a) => (saldo.get(a.simbolo.toUpperCase()) ?? 0) > EPS)
    .sort((a, b) => ORDEM[a.sugestao] - ORDEM[b.sugestao] || b.confianca - a.confianca)
    .filter((a) => {
      const s = a.simbolo.toUpperCase();
      if (vistos.has(s)) return false;
      vistos.add(s);
      return true;
    })
    .slice(0, 3);

  const desatualizada = analise ? Date.now() - new Date(analise.geradoEm).getTime() > 6 * 3600000 : false;
  const principal = dicas[0]?.sugestao;
  const titulo = principal === 'vender_parcial'
    ? 'Há oportunidade de realizar parte do lucro'
    : principal === 'comprar_aos_poucos'
      ? 'Há oportunidade de compra gradual'
      : 'Momento de cautela: sem gatilho claro';

  if (carregando) {
    return (
      <Surface className='mb-4 p-4'>
        <div className='flex items-center gap-2.5'>
          <Skeleton className='size-9 rounded-xl' />
          <div className='space-y-1.5'>
            <Skeleton className='h-4 w-36' />
            <Skeleton className='h-3 w-24' />
          </div>
        </div>
        <Skeleton className='mt-3 h-4 w-2/3' />
        <Skeleton className='mt-2 h-12 w-full' />
      </Surface>
    );
  }

  if (!analise) {
    return (
      <Surface className='mb-4 p-4'>
        <div className='flex items-start gap-2.5'>
          <span className='grid size-9 shrink-0 place-items-center rounded-xl bg-accent-50 text-accent-700 dark:bg-accent-950/60 dark:text-accent-300'>
            <MagicStickLinear size={18} />
          </span>
          <div className='min-w-0 flex-1'>
            <p className='text-body-medium text-text-primary'>Dicas do assistente</p>
            <p className='mt-0.5 text-caption-1-regular text-text-tertiary'>
              Gere uma análise para receber sugestões de compra, venda ou espera para os seus ativos.
            </p>
          </div>
        </div>
        <Button variant='secondary' size='small' className='mt-3' onClick={onAbrir}>Gerar análise</Button>
      </Surface>
    );
  }

  return (
    <Surface className='mb-4 p-4'>
      <div className='flex items-start justify-between gap-3'>
        <div className='flex min-w-0 items-center gap-2.5'>
          <span className='grid size-9 shrink-0 place-items-center rounded-xl bg-accent-50 text-accent-700 dark:bg-accent-950/60 dark:text-accent-300'>
            <MagicStickLinear size={18} />
          </span>
          <div className='min-w-0'>
            <p className='text-body-medium text-text-primary'>Dicas do assistente</p>
            <p className='text-caption-1-regular text-text-tertiary'>
              Análise de {new Date(analise.geradoEm).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
              {desatualizada ? ' · pode estar desatualizada' : ''}
            </p>
          </div>
        </div>
        <Button variant='ghost' size='small' onClick={onAbrir} className='shrink-0'>
          {desatualizada ? 'Atualizar análise' : 'Ver análise'}
        </Button>
      </div>

      {dicas.length ? (
        <>
          <p className='mt-3 text-body-2-medium text-text-primary'>{titulo}</p>
          <div className='mt-2 space-y-2.5'>
            {dicas.map((a) => {
              const dica = textoDica(a, saldo.get(a.simbolo.toUpperCase()) ?? 0);
              return (
                <div key={a.simbolo} className='flex items-start gap-2.5'>
                  <span className={`mt-0.5 shrink-0 rounded-full px-2 py-0.5 text-caption-1-semibold ${TOM[a.sugestao]}`}>
                    {ROTULO[a.sugestao]}
                  </span>
                  <div className='min-w-0'>
                    <p className='text-body-2-medium text-text-primary'>{dica.titulo}</p>
                    <p className='mt-0.5 line-clamp-2 text-caption-1-regular text-text-tertiary'>{dica.detalhe}</p>
                    {a.precoAtual != null ? (
                      <p className='mt-0.5 text-caption-1-regular text-text-tertiary'>
                        Preço atual: {v.brlMercado(a.precoAtual)}
                      </p>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <p className='mt-3 text-caption-1-regular text-text-tertiary'>
          A análise salva não tem sugestões para as suas posições atuais. Gere uma nova análise.
        </p>
      )}

      <p className='mt-3 text-caption-1-regular text-text-tertiary'>
        Sugestões geradas por IA. Não é recomendação de investimento.
      </p>
    </Surface>
  );
}
