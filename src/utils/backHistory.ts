import { useEffect, useRef } from 'react';

interface ModalEntry {
  id: string;
  close: () => void;
}

const modalStack: ModalEntry[] = [];
let appPopHandler: (() => void) | null = null;
let ignorePopCount = 0;
let listenerInstalled = false;
let modalSeq = 0;

function onWindowPopState() {
  if (ignorePopCount > 0) {
    ignorePopCount -= 1;
    return;
  }

  // First close any open local modal / lightbox / reader (LIFO)
  if (modalStack.length > 0) {
    const top = modalStack.pop();
    if (top) {
      top.close();
    }
    return;
  }

  // Otherwise delegate to App-level navigation (in-app reader -> overlay stack -> tab history)
  if (appPopHandler) {
    appPopHandler();
  }
}

export function popTopModal(): boolean {
  if (modalStack.length > 0) {
    const top = modalStack.pop();
    if (top) {
      top.close();
      return true;
    }
  }
  return false;
}

export function ensureBackHistoryListener(): void {
  if (typeof window === 'undefined' || listenerInstalled) return;
  listenerInstalled = true;
  window.addEventListener('popstate', onWindowPopState);
}

export function registerAppPopHandler(handler: () => void): () => void {
  ensureBackHistoryListener();
  appPopHandler = handler;
  return () => {
    if (appPopHandler === handler) {
      appPopHandler = null;
    }
  };
}

export function pushAppHistoryEntry(tag: string): void {
  if (typeof window === 'undefined') return;
  ensureBackHistoryListener();
  try {
    window.history.pushState(
      { doraNav: true, tag, ts: Date.now() },
      '',
      window.location.href
    );
  } catch {
    // Ignore history restrictions in constrained contexts
  }
}

export function syncAppHistoryBack(): void {
  if (typeof window === 'undefined') return;
  try {
    const st = window.history.state as { doraNav?: boolean } | null;
    if (st && st.doraNav) {
      ignorePopCount += 1;
      window.history.back();
    }
  } catch {
    // Ignore history restrictions
  }
}

/**
 * Integrates any local modal / lightbox / article reader with Android's hardware/gesture Back button.
 * - Opening the modal pushes a `window.history` entry.
 * - Pressing hardware Back pops only this modal instead of exiting the app.
 * - Closing via in-app UI button (`← Voltar` / `✕`) cleanly pops the pushed entry without double-closing.
 */
export function useModalBackHandler(isOpen: boolean, onClose: () => void): void {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;
    ensureBackHistoryListener();

    const modalId = `dora-modal-${++modalSeq}`;
    let closedByPop = false;

    const entry: ModalEntry = {
      id: modalId,
      close: () => {
        closedByPop = true;
        onCloseRef.current();
      },
    };

    modalStack.push(entry);
    try {
      window.history.pushState(
        { doraNav: true, modalId, ts: Date.now() },
        '',
        window.location.href
      );
    } catch {
      // Ignore history restrictions
    }

    return () => {
      const idx = modalStack.findIndex((m) => m.id === modalId);
      if (idx !== -1) {
        modalStack.splice(idx, 1);
      }
      if (!closedByPop) {
        try {
          const st = window.history.state as { modalId?: string } | null;
          if (st?.modalId === modalId) {
            ignorePopCount += 1;
            window.history.back();
          }
        } catch {
          // Ignore
        }
      }
    };
  }, [isOpen]);
}
