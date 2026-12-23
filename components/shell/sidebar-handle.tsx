'use client';

import { useCallback, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { cx } from '@/utils/cx';
import { MAX_WIDTH, MIN_WIDTH, DEFAULT_WIDTH, useSidebar } from '@/lib/sidebar';

export function SidebarAlca() {
  const { width, setSidebarWidth, previewWidth, cancelPreview } = useSidebar();
  const pointer = useRef<number | null>(null);
  const initialWidth = useRef(0);
  const initialX = useRef(0);
  const [dragging, setArrastando] = useState(false);

  const end = useCallback(() => {
    pointer.current = null;
    setArrastando(false);
    delete document.documentElement.dataset.dragging;
  }, []);

  const cancel = useCallback(() => {
    if (pointer.current === null) return;
    cancelPreview();
    end();
  }, [cancelPreview, end]);

  useEffect(() => () => {
    delete document.documentElement.dataset.dragging;
  }, []);

  useEffect(() => {
    if (!dragging) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      cancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dragging, cancel]);

  const widthAtPointer = (clientX: number) => initialWidth.current + (clientX - initialX.current);

  const start = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !e.isPrimary || pointer.current !== null) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.focus();
    pointer.current = e.pointerId;
    initialWidth.current = width;
    initialX.current = e.clientX;
    document.documentElement.dataset.dragging = '';
    setArrastando(true);
  };

  const moveHandler = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointer.current !== e.pointerId) return;
    previewWidth(widthAtPointer(e.clientX));
  };

  const release = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointer.current !== e.pointerId) return;
    setSidebarWidth(widthAtPointer(e.clientX));
    end();
  };

  const keyboard = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const stride = e.shiftKey ? 48 : 16;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setSidebarWidth(width - stride);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setSidebarWidth(width + stride);
    } else if (e.key === 'Home') {
      e.preventDefault();
      setSidebarWidth(MIN_WIDTH);
    } else if (e.key === 'End') {
      e.preventDefault();
      setSidebarWidth(MAX_WIDTH);
    }
  };

  return (
    <div
      data-sidebar-handle
      role='separator'
      aria-orientation='vertical'
      aria-label='Redimensionar menu lateral'
      aria-valuemin={MIN_WIDTH}
      aria-valuemax={MAX_WIDTH}
      aria-valuenow={width}
      aria-valuetext={`${Math.round(width)} pixels`}
      aria-controls='menu-lateral'
      tabIndex={0}
      onPointerDown={start}
      onPointerMove={moveHandler}
      onPointerUp={release}
      onPointerCancel={cancel}
      onLostPointerCapture={cancel}
      onDoubleClick={() => setSidebarWidth(DEFAULT_WIDTH)}
      onKeyDown={keyboard}
      className='group fixed inset-y-0 left-[var(--sb-w)] z-40 hidden w-3 -translate-x-1/2 cursor-col-resize touch-none select-none items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring lg:flex'
    >
      <span
        aria-hidden
        className={cx(
          'h-12 w-1 rounded-full bg-transparent transition-colors duration-150 group-hover:bg-accent-500 group-focus-visible:bg-accent-500',
          dragging && 'bg-accent-500',
        )}
      />
    </div>
  );
}
