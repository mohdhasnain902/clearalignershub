// ConfirmDialog — replaces window.confirm with a styled, testable modal.
// API: useConfirm() returns async confirm(message): Promise<boolean>.
// Renders a fixed overlay with Yes/No buttons (data-testid confirm-yes /
// confirm-no). Messages stay byte-identical to the original window.confirm
// strings (FRONTEND-PROMPT §8A/§8B). No portal re-uses Toast's createPortal
// pattern (same stack, same mount).

import { createContext, useCallback, useContext, useMemo, useState, ReactNode } from 'react'
import { createPortal } from 'react-dom'

interface ConfirmApi {
  confirm: (message: string) => Promise<boolean>
}

const ConfirmContext = createContext<ConfirmApi | null>(null)

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<{ msg: string; cb: (v: boolean) => void } | null>(null)

  const confirm = useCallback((msg: string) => {
    return new Promise<boolean>((res) => {
      setPending({ msg, cb: res })
    })
  }, [])

  const settle = useCallback(
    (v: boolean) => {
      pending?.cb(v)
      setPending(null)
    },
    [pending],
  )

  const api = useMemo<ConfirmApi>(() => ({ confirm }), [confirm])

  return (
    <ConfirmContext.Provider value={api}>
      {children}
      {pending &&
        createPortal(
          <div
            className="fixed inset-0 z-[200] d-flex align-items-center justify-content-center"
            style={{ background: 'rgba(0,0,0,0.45)' }}
            data-testid="confirm-overlay"
          >
            <div className="bg-white rounded-lg shadow-lg p-4" style={{ minWidth: 320, maxWidth: 480 }}>
              <div className="mb-3" style={{ fontSize: '0.95rem' }} data-testid="confirm-message">
                {pending.msg}
              </div>
              <div className="d-flex justify-content-end gap-2">
                <button type="button" className="btn btn-secondary" data-testid="confirm-no" onClick={() => settle(false)}>
                  No
                </button>
                <button type="button" className="btn btn-danger" data-testid="confirm-yes" onClick={() => settle(true)}>
                  Yes
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </ConfirmContext.Provider>
  )
}

export function useConfirm(): ConfirmApi {
  const ctx = useContext(ConfirmContext)
  if (!ctx) throw new Error('useConfirm must be used within ConfirmProvider')
  return ctx
}
