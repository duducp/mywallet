'use client';

import { ActionBarPrimitive, ErrorPrimitive, MessagePrimitive } from '@assistant-ui/react';
import { RefreshCircleLinear } from 'solar-icon-set';

export function ErrorNotice() {
  return (
    <MessagePrimitive.Error>
      <div className='mt-2 flex flex-wrap items-center gap-2 rounded-xl border border-border-error-default bg-background-tertiary-error p-3 text-body-2-regular text-text-error-primary'>
        <ErrorPrimitive.Message className='min-w-0 flex-1' />
        <ActionBarPrimitive.RefreshRun asChild>
          <button
            type='button'
            className='inline-flex items-center gap-1 text-caption-1-regular text-text-error-primary transition hover:opacity-80'
          >
            <RefreshCircleLinear size={14} aria-hidden /> Tentar de novo
          </button>
        </ActionBarPrimitive.RefreshRun>
      </div>
    </MessagePrimitive.Error>
  );
}
