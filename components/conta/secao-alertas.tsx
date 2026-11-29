'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/base/buttons/button';
import { Surface } from '@/components/ui/surface';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { useToast } from '@/components/ui/toast';
import {
  DURACOES_SILENCIO,
  lerModoAlerta,
  salvarModoAlerta,
  silenciarPrecos,
  reativarPrecos,
  silenciadoAte,
  type ModoAlertaPrecos,
} from '@/lib/alertas-precos';

export function SecaoAlertas() {
  const { mostrar } = useToast();
  const [modoAlerta, setModoAlerta] = useState<ModoAlertaPrecos>('toast');
  const [silencio, setSilencio] = useState(0);

  // Limpa o silêncio quando o prazo vence, sem depender de um novo clique.
  useEffect(() => {
    if (!silencio) return;
    const restante = silencio - Date.now();
    if (restante <= 0) { setSilencio(0); return; }
    const timer = window.setTimeout(() => setSilencio(0), restante);
    return () => window.clearTimeout(timer);
  }, [silencio]);

  useEffect(() => {
    setModoAlerta(lerModoAlerta());
    setSilencio(silenciadoAte());
  }, []);

  function mudarModo(valor: ModoAlertaPrecos) {
    setModoAlerta(valor);
    salvarModoAlerta(valor);
    if (valor === 'off') {
      // Desativado substitui o silêncio temporário; ao voltar, não fica um
      // prazo antigo escondido.
      reativarPrecos();
      setSilencio(0);
    }
  }

  function silenciar(ms: number, rotulo: string) {
    silenciarPrecos(ms);
    setSilencio(Date.now() + ms);
    mostrar(`Alertas de preço silenciados por ${rotulo}.`, 'sucesso');
  }

  function reativar() {
    reativarPrecos();
    setSilencio(0);
    mostrar('Alertas de preço reativados.', 'info');
  }

  return (
    <Surface className='p-6'>
      <p className='text-body-medium text-text-primary'>Alertas de preço</p>
      <p className='mt-0.5 text-caption-1-regular text-text-tertiary'>Escolha como avisar quando os preços mudarem, ou desligue só os avisos.</p>

      <SegmentedControl
        className='mt-3'
        expandir
        rotulo='Formato do alerta de preço'
        valor={modoAlerta}
        onChange={mudarModo}
        opcoes={[
          { valor: 'modal', rotulo: 'Modal' },
          { valor: 'toast', rotulo: 'Toast' },
          { valor: 'off', rotulo: 'Desativado' },
        ]}
      />
      <p className='mt-2 text-caption-1-regular text-text-tertiary'>
        {modoAlerta === 'modal'
          ? 'O resumo abre sozinho a cada mudança.'
          : modoAlerta === 'toast'
            ? 'Um aviso aparece; toque nele para abrir o resumo.'
            : 'Nenhum aviso aparece. As cotações continuam atualizando em segundo plano.'}
      </p>

      {modoAlerta !== 'off' ? (
        <div className='mt-4 border-t border-separator-border pt-3'>
          <div className='flex items-center justify-between gap-2'>
            <p className='text-caption-1-semibold text-text-secondary'>Silenciar por</p>
            {silencio > Date.now() ? (
              <span className='rounded-full bg-background-tertiary-default px-2 py-0.5 text-caption-1-regular text-text-tertiary'>
                Até {new Date(silencio).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
              </span>
            ) : null}
          </div>

          <div className='mt-2 flex flex-wrap gap-2'>
            {DURACOES_SILENCIO.map((d) => (
              <Button key={d.rotulo} variant='secondary' size='small' onClick={() => silenciar(d.ms, d.rotulo)}>
                {d.rotulo}
              </Button>
            ))}
            {silencio > Date.now() ? (
              <Button variant='ghost' size='small' onClick={reativar}>Reativar</Button>
            ) : null}
          </div>

          <p className='mt-2 text-caption-1-regular text-text-tertiary'>
            O silêncio vale só nesta sessão do navegador. A preferência de aviso fica neste aparelho.
          </p>
        </div>
      ) : null}
    </Surface>
  );
}
