import { useEffect, useRef, useState, type FormEvent } from 'react'
import { getAccessKey, setAccessKey } from '../lib/api'
import { Close, LeafMark } from './Icons'

interface AccessKeyDialogProps {
  open: boolean
  message?: string
  onClose: () => void
  onSaved: () => void
}

export function AccessKeyDialog({ open, message, onClose, onSaved }: AccessKeyDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const [keyValue, setKeyValue] = useState('')
  const [revealed, setRevealed] = useState(false)
  const [error, setError] = useState('')
  const [hasStoredKey, setHasStoredKey] = useState(false)

  useEffect(() => {
    if (!open) return
    setKeyValue(getAccessKey())
    setHasStoredKey(Boolean(getAccessKey()))
    setRevealed(false)
    setError('')
  }, [open])

  useEffect(() => {
    if (!open) return

    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus()
      inputRef.current?.select()
    }, 40)

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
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
  }, [open, onClose])

  if (!open) return null

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmed = keyValue.trim()
    if (!trimmed) {
      setError('Paste the access key configured for this deployment.')
      return
    }
    setAccessKey(trimmed)
    onSaved()
    onClose()
  }

  const handleClear = () => {
    setAccessKey('')
    setHasStoredKey(false)
    setKeyValue('')
    onSaved()
    onClose()
  }

  return (
    <div
      className="key-modal"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        ref={dialogRef}
        className="key-modal__panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="access-key-title"
        aria-describedby="access-key-description"
      >
        <button type="button" className="icon-button key-modal__close" aria-label="Close" onClick={onClose}>
          <Close size={18} />
        </button>

        <span className="key-modal__mark">
          <LeafMark size={42} />
        </span>

        <p className="eyebrow">Private access</p>
        <h2 id="access-key-title">Open the reading room.</h2>
        <p className="key-modal__copy" id="access-key-description">
          This deployment can be protected by an app API key. It stays in this browser tab for
          the session and travels with each request as a bearer token.
        </p>

        {message ? (
          <p className="key-modal__notice" role="status">
            {message}
          </p>
        ) : null}

        <form onSubmit={handleSubmit}>
          <label className="key-modal__label" htmlFor="access-key-input">
            Access key
          </label>
          <div className="key-modal__field">
            <input
              ref={inputRef}
              id="access-key-input"
              className="key-modal__input"
              type={revealed ? 'text' : 'password'}
              value={keyValue}
              onChange={(event) => {
                setKeyValue(event.target.value)
                setError('')
              }}
              placeholder="Paste the app API key"
              autoComplete="off"
              spellCheck={false}
            />
            <button
              type="button"
              className="key-modal__reveal"
              onClick={() => setRevealed((value) => !value)}
            >
              {revealed ? 'Hide' : 'Show'}
            </button>
          </div>
          {error ? (
            <p className="key-modal__error" role="alert">
              {error}
            </p>
          ) : null}

          <div className="key-modal__actions">
            <button type="submit" className="btn btn--primary">
              Save key
            </button>
            {hasStoredKey ? (
              <button type="button" className="btn btn--quiet" onClick={handleClear}>
                Remove key
              </button>
            ) : null}
          </div>
        </form>

        <p className="key-modal__hint">
          The key is stored only for this browser tab. If this deployment isn’t protected, close
          this dialog.
        </p>
      </div>
    </div>
  )
}
