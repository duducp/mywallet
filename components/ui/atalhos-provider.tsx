'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { ATALHOS, GRUPOS_ATALHOS, ehCampoDeTexto } from '@/lib/atalhos';
import { comRetorno, retornoAtual } from '@/lib/retorno';
import { salvarTema } from '@/lib/tema';
import { usePrivacidade } from '@/lib/privacidade';
import { Dialog } from '@/components/ui/dialog';
import { cx } from '@/utils/cx';

const ESPERA_SEQUENCIA_MS = 1500;

// Atalhos globais do app. A sequência começa com `g`; as ações de uma tecla só
// disparam fora de campos de texto e sem modificadores.
export function AtalhosProvider({ onAssistente, bloqueado = false }: {
  onAssistente: () => void;
  bloqueado?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { alternar } = usePrivacidade();
  const [ajudaAberta, setAjudaAberta] = useState(false);
  const sequenciaRef = useRef<'g' | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    function limparSequencia() {
      sequenciaRef.current = null;
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    }

    function alternarTema() {
      const escuro = document.documentElement.classList.contains('dark');
      salvarTema(escuro ? 'light' : 'dark');
    }

    function aoTeclar(e: KeyboardEvent) {
      if (e.defaultPrevented || e.repeat) return;
      if (bloqueado) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (ehCampoDeTexto(e.target)) { limparSequencia(); return; }
      // Diálogos abertos (filtros, exclusão, atalhos) têm prioridade no teclado.
      if (document.querySelector('[role="dialog"]')) { limparSequencia(); return; }

      if (e.key === '?') {
        e.preventDefault();
        limparSequencia();
        setAjudaAberta(true);
        return;
      }

      const tecla = e.key.toLowerCase();

      if (sequenciaRef.current === 'g') {
        limparSequencia();
        if (tecla === 'i') router.push('/');
        else if (tecla === 'c') router.push('/carteira');
        else if (tecla === 'l') router.push('/carteira?aba=lancamentos');
        else if (tecla === 'f') router.push('/carteira?aba=dinheiro');
        else if (tecla === 'a') router.push('/analise');
        else if (tecla === 'p') router.push('/conta');
        else return;
        e.preventDefault();
        return;
      }

      if (tecla === 'g') {
        sequenciaRef.current = 'g';
        timerRef.current = window.setTimeout(() => {
          sequenciaRef.current = null;
          timerRef.current = null;
        }, ESPERA_SEQUENCIA_MS);
        e.preventDefault();
        return;
      }

      if (tecla === 'n') {
        e.preventDefault();
        router.push(comRetorno('/nova', retornoAtual(pathname, searchParams.get('aba'), searchParams.get('de'))));
      } else if (tecla === 'a') {
        e.preventDefault();
        onAssistente();
      } else if (tecla === 't') {
        e.preventDefault();
        alternarTema();
      } else if (tecla === 'v') {
        e.preventDefault();
        alternar();
      }
    }

    window.addEventListener('keydown', aoTeclar);
    return () => {
      window.removeEventListener('keydown', aoTeclar);
      limparSequencia();
    };
  }, [router, onAssistente, alternar, bloqueado]);

  return (
    <Dialog
      aberto={ajudaAberta}
      onFechar={() => setAjudaAberta(false)}
      titulo='Atalhos de teclado'
    >
      <p className='mt-2 text-body-2-regular text-text-tertiary'>
        Funcionam fora de campos de texto. As setas de navegação usam a sequência <kbd className='rounded-md border border-border-button-default bg-background-tertiary-default px-1.5 py-0.5 text-caption-1-semibold text-text-secondary'>g</kbd> + tecla.
      </p>

      <div className='mt-5 flex flex-col gap-5'>
        {GRUPOS_ATALHOS.map((grupo) => {
          const itens = ATALHOS.filter((a) => a.grupo === grupo);
          if (!itens.length) return null;
          return (
            <section key={grupo}>
              <h3 className='text-caption-1-semibold uppercase tracking-[0.12em] text-text-tertiary'>{grupo}</h3>
              <ul className='mt-2 flex flex-col gap-1.5'>
                {itens.map((atalho) => (
                  <li key={atalho.id} className='flex items-center justify-between gap-3 rounded-xl border border-separator-border px-3 py-2'>
                    <span className='text-body-2-regular text-text-secondary'>{atalho.descricao}</span>
                    <span className='flex shrink-0 items-center gap-1'>
                      {atalho.teclas.map((tecla, indice) => (
                        <kbd
                          key={`${atalho.id}-${tecla}-${indice}`}
                          className={cx(
                            'min-w-7 rounded-md border border-border-button-default bg-background-tertiary-default px-1.5 py-0.5 text-center text-caption-1-semibold text-text-secondary',
                            tecla === '?' && 'px-2',
                          )}
                        >
                          {tecla}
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
