'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { SHORTCUTS, SHORTCUT_GROUPS, isTextField } from '@/lib/shortcuts';
import { withReturn, currentReturn } from '@/lib/return-to';
import { saveTheme } from '@/lib/theme';
import { usePrivacy } from '@/lib/privacy';
import { Dialog } from '@/components/ui/dialog';
import { cx } from '@/utils/cx';

const SEQUENCE_WAIT_MS = 1500;

// Atalhos globais do app. A sequência começa com `g`; as ações de uma tecla só
// disparam fora de campos de texto e sem modificadores.
export function ShortcutsProvider({ onAssistant, blocked = false }: {
  onAssistant: () => void;
  blocked?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { toggle } = usePrivacy();
  const [helpOpen, setAjudaAberta] = useState(false);
  const sequenceRef = useRef<'g' | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    function clearSequence() {
      sequenceRef.current = null;
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    }

    function toggleTheme() {
      const dark = document.documentElement.classList.contains('dark');
      saveTheme(dark ? 'light' : 'dark');
    }

    function onKey(e: KeyboardEvent) {
      if (e.defaultPrevented || e.repeat) return;
      if (blocked) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (isTextField(e.target)) { clearSequence(); return; }
      // Diálogos abertos (filtros, exclusão, atalhos) têm prioridade no teclado.
      if (document.querySelector('[role="dialog"]')) { clearSequence(); return; }

      if (e.key === '?') {
        e.preventDefault();
        clearSequence();
        setAjudaAberta(true);
        return;
      }

      const keyName = e.key.toLowerCase();

      if (sequenceRef.current === 'g') {
        clearSequence();
        if (keyName === 'i') router.push('/');
        else if (keyName === 'c') router.push('/wallet');
        else if (keyName === 'f') router.push('/wallet?tab=money');
        else if (keyName === 'a') router.push('/analysis');
        else if (keyName === 'p') router.push('/account');
        else return;
        e.preventDefault();
        return;
      }

      if (keyName === 'g') {
        sequenceRef.current = 'g';
        timerRef.current = window.setTimeout(() => {
          sequenceRef.current = null;
          timerRef.current = null;
        }, SEQUENCE_WAIT_MS);
        e.preventDefault();
        return;
      }

      if (keyName === 'n') {
        e.preventDefault();
        router.push(withReturn('/new', currentReturn(pathname, searchParams.get('tab'), searchParams.get('from'))));
      } else if (keyName === 'a') {
        e.preventDefault();
        onAssistant();
      } else if (keyName === 't') {
        e.preventDefault();
        toggleTheme();
      } else if (keyName === 'v') {
        e.preventDefault();
        toggle();
      }
    }

    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      clearSequence();
    };
  }, [router, onAssistant, toggle, blocked]);

  return (
    <Dialog
      isOpen={helpOpen}
      onClose={() => setAjudaAberta(false)}
      title='Atalhos de teclado'
    >
      <p className='mt-2 text-body-2-regular text-text-tertiary'>
        Funcionam fora de campos de texto. As setas de navegação usam a sequência <kbd className='rounded-md border border-border-button-default bg-background-tertiary-default px-1.5 py-0.5 text-caption-1-semibold text-text-secondary'>g</kbd> + tecla.
      </p>

      <div className='mt-5 flex flex-col gap-5'>
        {SHORTCUT_GROUPS.map((group) => {
          const items = SHORTCUTS.filter((a) => a.group === group);
          if (!items.length) return null;
          return (
            <section key={group}>
              <h3 className='text-caption-1-semibold uppercase tracking-[0.12em] text-text-tertiary'>{group}</h3>
              <ul className='mt-2 flex flex-col gap-1.5'>
                {items.map((shortcut) => (
                  <li key={shortcut.id} className='flex items-center justify-between gap-3 rounded-xl border border-separator-border px-3 py-2'>
                    <span className='text-body-2-regular text-text-secondary'>{shortcut.description}</span>
                    <span className='flex shrink-0 items-center gap-1'>
                      {shortcut.keys.map((keyName, position) => (
                        <kbd
                          key={`${shortcut.id}-${keyName}-${position}`}
                          className={cx(
                            'min-w-7 rounded-md border border-border-button-default bg-background-tertiary-default px-1.5 py-0.5 text-center text-caption-1-semibold text-text-secondary',
                            keyName === '?' && 'px-2',
                          )}
                        >
                          {keyName}
                        </kbd>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </Dialog>
  );
}
