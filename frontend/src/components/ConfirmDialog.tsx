import { useEffect, useRef } from 'react'
import { Close, Trash } from './Icons'

interface ConfirmDialogProps {
  open: boolean
  title: string
  description: string
  detail?: string
  confirmLabel: string
  busy?: boolean
  onConfirm: () => void
  onClose: () => void
}

export function ConfirmDialog({
  open,
  title,
  description,
  detail,
  confirmLabel,
  busy = false,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const busyRef = useRef(busy)

  useEffect(() => {
    busyRef.current = busy
  }, [busy])

  useEffect(() => {
    if (!open) return

    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const focusTimer = window.setTimeout(() => cancelRef.current?.focus(), 40)

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busyRef.current) {
        event.preventDefault()
        onClose()
        return
      }

      if (event.key !== 'Tab') return

      const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )
      if (!focusable?.length) return

      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      window.clearTimeout(focusTimer)
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
      previousFocus?.focus()
    }
  }, [onClose, open])

  if (!open) return null

  return (
    <div
      className="key-modal confirm-dialog"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose()
      }}
    >
      <div
        ref={dialogRef}
        className="key-modal__panel confirm-dialog__panel"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-description"
      >
        <button
          type="button"
          className="icon-button key-modal__close"
          aria-label="Close"
          disabled={busy}
          onClick={onClose}
        >
          <Close size={18} />
        </button>

        <span className="confirm-dialog__mark">
          <Trash size={22} />
        </span>

        <p className="eyebrow">Remove from shelf</p>
        <h2 id="confirm-dialog-title">{title}</h2>
        <p className="key-modal__copy" id="confirm-dialog-description">
          {description}
        </p>
        {detail ? <p className="confirm-dialog__detail">{detail}</p> : null}

        <div className="key-modal__actions">
          <button
            ref={cancelRef}
            type="button"
            className="btn btn--quiet"
            disabled={busy}
            onClick={onClose}
          >
            Keep document
          </button>
          <button
            type="button"
            className="btn btn--danger"
            disabled={busy}
            onClick={onConfirm}
          >
            {busy ? <span className="button-spinner" aria-hidden="true" /> : <Trash size={15} />}
            {busy ? 'Removing…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
