'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/base/buttons/button';
import { Surface } from '@/components/ui/surface';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { useToast } from '@/components/ui/toast';
import {
  MUTE_DURATIONS,
  readAlertMode,
  saveAlertMode,
  mutePrices,
  unmutePrices,
  mutedUntil,
  type PriceAlertMode,
} from '@/lib/price-alerts';
import { fmtTime } from '@/lib/format';

export function AlertsSection() {
  const { show } = useToast();
  const [alertMode, setModoAlerta] = useState<PriceAlertMode>('toast');
  const [muteValue, setSilencio] = useState(0);

  // Limpa o silêncio quando o prazo vence, sem depender de um novo clique.
  useEffect(() => {
    if (!muteValue) return;
    const remaining = muteValue - Date.now();
    if (remaining <= 0) { setSilencio(0); return; }
    const timer = window.setTimeout(() => setSilencio(0), remaining);
    return () => window.clearTimeout(timer);
  }, [muteValue]);

  useEffect(() => {
    setModoAlerta(readAlertMode());
    setSilencio(mutedUntil());
  }, []);

  function changeMode(value: PriceAlertMode) {
    setModoAlerta(value);
    saveAlertMode(value);
    if (value === 'off') {
      // Desativado substitui o silêncio temporário; ao voltar, não fica um
      // prazo antigo escondido.
      unmutePrices();
      setSilencio(0);
    }
  }

  function mute(ms: number, label: string) {
    mutePrices(ms);
    setSilencio(Date.now() + ms);
    show(`Alertas de preço silenciados por ${label}.`, 'sucesso');
  }

  function reactivate() {
    unmutePrices();
    setSilencio(0);
    show('Alertas de preço reativados.', 'info');
  }

  return (
    <Surface className='p-6'>
      <p className='text-body-medium text-text-primary'>Alertas de preço</p>
      <p className='mt-0.5 text-caption-1-regular text-text-tertiary'>Escolha como avisar quando os preços mudarem, ou desligue só os avisos.</p>

      <SegmentedControl
        className='mt-3'
        expand
        label='Formato do alerta de preço'
        value={alertMode}
        onChange={changeMode}
        options={[
          { value: 'modal', label: 'Modal' },
          { value: 'toast', label: 'Toast' },
          { value: 'off', label: 'Desativado' },
        ]}
      />
      <p className='mt-2 text-caption-1-regular text-text-tertiary'>
        {alertMode === 'modal'
          ? 'O resumo abre sozinho a cada mudança.'
          : alertMode === 'toast'
            ? 'Um aviso aparece; toque nele para abrir o resumo.'
            : 'Nenhum aviso aparece. As cotações continuam atualizando em segundo plano.'}
      </p>

      {alertMode !== 'off' ? (
        <div className='mt-4 border-t border-separator-border pt-3'>
          <div className='flex items-center justify-between gap-2'>
            <p className='text-caption-1-semibold text-text-secondary'>Silenciar por</p>
            {muteValue > Date.now() ? (
              <span className='rounded-full bg-background-tertiary-default px-2 py-0.5 text-caption-1-regular text-text-tertiary'>
                Até {fmtTime(muteValue)}
              </span>
            ) : null}
          </div>

          <div className='mt-2 flex flex-wrap gap-2'>
            {MUTE_DURATIONS.map((d) => (
              <Button key={d.rotulo} variant='secondary' size='small' onClick={() => mute(d.ms, d.rotulo)}>
                {d.rotulo}
              </Button>
            ))}
            {muteValue > Date.now() ? (
              <Button variant='ghost' size='small' onClick={reactivate}>Reativar</Button>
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
