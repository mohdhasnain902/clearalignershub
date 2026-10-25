// SelectDropdown — single-selection dropdown (no checkboxes).
// Roles field on UsersFormPage uses it: every user has exactly one role
// (DB check 2026-10-22: 0/15 users have >1 role; UI shows role_name singular).
// Contract: value = one number id (0 = cleared), onChange gives number[] of
// length 0|1 so the existing comma-string form state stays compatible.
// Click-outside + Escape close the panel; selecting an option closes it.
// CSS class names keep the historical `.multi-select*` prefix so existing
// components.css rules apply unchanged.

import { useEffect, useRef, useState } from 'react'

export interface SelectOption {
  id: number
  name: string
}

interface Props {
  id: string
  options: SelectOption[]
  selected: number[]
  onChange: (ids: number[]) => void
  placeholder?: string
  disabled?: boolean
  testId?: string
}

export default function SelectDropdown({
  id,
  options,
  selected,
  onChange,
  placeholder = 'Select…',
  disabled = false,
  testId,
}: Props) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  // Close when clicking anywhere outside the dropdown root.
  useEffect(() => {
    if (!open) return
    const onDocClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [open])

  // Escape closes the panel (keyboard parity with native selects).
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  // Single select: pick the option, close the panel. Selected = [optId].
  const pick = (optId: number) => {
    onChange([optId])
    setOpen(false)
  }

  // Trigger text: the selected option NAME; fallback when the id points at an
  // option that failed to load — show the raw id so nothing silently vanishes.
  const selectedOpt = selected.length > 0 ? options.find((o) => o.id === selected[0]) : undefined
  const triggerText = selectedOpt ? selectedOpt.name : selected.length > 0 ? String(selected[0]) : placeholder

  return (
    <div className="multi-select" ref={rootRef}>
      <button
        type="button"
        id={id}
        className="input multi-select-trigger"
        onClick={() => setOpen((v) => !v)}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        data-testid={testId}
      >
        <span className={selected.length > 0 ? '' : 'multi-select-placeholder'}>{triggerText}</span>
        <span className="multi-select-caret" aria-hidden="true">
          ▾
        </span>
      </button>

      {open && (
        <div className="multi-select-panel" role="listbox">
          {options.length === 0 && <div className="multi-select-empty">No options loaded</div>}
          {options.map((o) => (
            <div
              key={o.id}
              className="multi-select-item"
              role="option"
              aria-selected={selected.includes(o.id)}
              onClick={() => pick(o.id)}
              data-testid={`${testId ?? id}-opt-${o.id}`}
            >
              <span>{o.name}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
