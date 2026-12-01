import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react'
import {
  ApiError,
  checkHealth,
  deleteDocument,
  listDocuments,
  queryDocuments,
  summarizeDocument,
  uploadDocument,
  type DocumentRecord,
} from '../lib/api'
import { AccessKeyDialog } from './AccessKeyDialog'
import { ChatMessage, type StudioMessage } from './ChatMessage'
import { ConfirmDialog } from './ConfirmDialog'
import {
  ArrowUp,
  BookOpen,
  Close,
  FileText,
  Key,
  LeafMark,
  Plus,
  Refresh,
  Search,
  Sparkle,
  Trash,
  Upload,
} from './Icons'

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024

const SUGGESTED_PROMPTS = [
  'Summarize the key points',
  'What are the main findings?',
  'List any action items',
  'Explain the conclusion simply',
]

type DocsStatus = 'loading' | 'ready' | 'error'
type UploadPhase = 'idle' | 'uploading' | 'processing'
type HealthStatus = 'checking' | 'online' | 'offline'
type ToastTone = 'success' | 'error'

interface ToastState {
  message: string
  tone: ToastTone
}

let messageCounter = 0

function nextMessageId(): string {
  messageCounter += 1
  return `message-${Date.now()}-${messageCounter}`
}

function friendlyError(error: unknown, fallback: string): string {
  if (error instanceof ApiError) return error.message
  if (error instanceof Error && error.message) return error.message
  return fallback
}

function fileFormat(filename: string): string {
  return filename.toLowerCase().endsWith('.docx') ? 'DOCX' : 'PDF'
}

function pluralize(value: number, singular: string, plural = `${singular}s`): string {
  return `${value} ${value === 1 ? singular : plural}`
}

export function Studio() {
  const [documents, setDocuments] = useState<DocumentRecord[]>([])
  const [docsStatus, setDocsStatus] = useState<DocsStatus>('loading')
  const [docsError, setDocsError] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [locked, setLocked] = useState(false)

  const [messages, setMessages] = useState<StudioMessage[]>([])
  const [asking, setAsking] = useState(false)
  const [summarizing, setSummarizing] = useState(false)
  const [composer, setComposer] = useState('')
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const [uploadPhase, setUploadPhase] = useState<UploadPhase>('idle')
  const [uploadProgress, setUploadProgress] = useState(0)
  const [uploadError, setUploadError] = useState('')
  const [dragActive, setDragActive] = useState(false)

  const [documentFilter, setDocumentFilter] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<DocumentRecord | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [keyDialog, setKeyDialog] = useState<{ open: boolean; message?: string }>({ open: false })
  const [toast, setToast] = useState<ToastState | null>(null)
  const [health, setHealth] = useState<HealthStatus>('checking')

  const fileInputRef = useRef<HTMLInputElement>(null)
  const composerRef = useRef<HTMLTextAreaElement>(null)
  const chatScrollRef = useRef<HTMLDivElement>(null)
  const dragDepth = useRef(0)
  const toastTimer = useRef<number | null>(null)
  const copyTimer = useRef<number | null>(null)

  const busy = asking || summarizing || deletingId !== null
  const uploadBusy = uploadPhase !== 'idle'
  const selected = useMemo(
    () => documents.find((document) => document.id === selectedId) ?? null,
    [documents, selectedId],
  )
  const canChat = Boolean(selected && selected.status === 'processed' && selected.chunk_count > 0)
  const filteredDocuments = useMemo(() => {
    const needle = documentFilter.trim().toLowerCase()
    if (!needle) return documents
    return documents.filter((document) => document.original_filename.toLowerCase().includes(needle))
  }, [documentFilter, documents])

  const pushToast = useCallback((message: string, tone: ToastTone = 'success') => {
    setToast({ message, tone })
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 4400)
  }, [])

  const loadDocuments = useCallback(async (preferredId?: string) => {
    setDocsStatus('loading')
    setDocsError('')

    try {
      const nextDocuments = await listDocuments()
      setDocuments(nextDocuments)
      setDocsStatus('ready')
      setLocked(false)
      setSelectedId((current) => {
        if (preferredId && nextDocuments.some((document) => document.id === preferredId)) {
          return preferredId
        }
        if (current && nextDocuments.some((document) => document.id === current)) return current
        const ready = nextDocuments.find(
          (document) => document.status === 'processed' && document.chunk_count > 0,
        )
        return ready?.id ?? nextDocuments[0]?.id ?? null
      })
    } catch (error) {
      setDocsStatus('error')
      if (error instanceof ApiError && error.status === 401) {
        setLocked(true)
        setDocsError('This shelf is protected. Add the access key for this deployment to open it.')
        setKeyDialog({
          open: true,
          message: 'This studio is protected. Enter the access key configured for this deployment.',
        })
      } else {
        setDocsError(friendlyError(error, 'The shelf could not be loaded. Please try again.'))
      }
    }
  }, [])

  const refreshHealth = useCallback(async () => {
    const online = await checkHealth()
    setHealth(online ? 'online' : 'offline')
  }, [])

  useEffect(() => {
    void loadDocuments()
  }, [loadDocuments])

  useEffect(() => {
    void refreshHealth()
    const interval = window.setInterval(() => void refreshHealth(), 60_000)
    const onFocus = () => void refreshHealth()
    window.addEventListener('focus', onFocus)

    return () => {
      window.clearInterval(interval)
      window.removeEventListener('focus', onFocus)
    }
  }, [refreshHealth])

  useEffect(
    () => () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current)
      if (copyTimer.current) window.clearTimeout(copyTimer.current)
    },
    [],
  )

  const resizeComposer = useCallback(() => {
    const element = composerRef.current
    if (!element) return
    element.style.height = '0px'
    element.style.height = `${Math.min(Math.max(element.scrollHeight, 46), 164)}px`
  }, [])

  useEffect(() => {
    resizeComposer()
  }, [composer, resizeComposer])

  useEffect(() => {
    const element = chatScrollRef.current
    if (!element) return
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const frame = window.requestAnimationFrame(() => {
      element.scrollTo({
        top: element.scrollHeight,
        behavior: reducedMotion ? 'auto' : 'smooth',
      })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [messages, selectedId])

  const openKeyDialog = useCallback((message?: string) => {
    setKeyDialog({ open: true, message })
  }, [])

  const closeKeyDialog = useCallback(() => {
    setKeyDialog({ open: false })
  }, [])

  const handleApiError = useCallback((error: unknown, fallback: string) => {
    if (error instanceof ApiError && error.status === 401) {
      setLocked(true)
      setKeyDialog({
        open: true,
        message: 'That access key was not accepted. Enter the current key for this deployment.',
      })
      return 'This studio is locked. Add a valid access key to continue.'
    }
    return friendlyError(error, fallback)
  }, [])

  const handleKeySaved = useCallback(() => {
    setLocked(false)
    pushToast('Access key saved for this tab.', 'success')
    void loadDocuments(selectedId ?? undefined)
  }, [loadDocuments, pushToast, selectedId])

  const processFiles = useCallback(
    async (files: FileList | null) => {
      const file = files?.[0]
      if (!file) return

      if (asking || summarizing || uploadPhase !== 'idle') return

      setUploadError('')

      if (!/\.(pdf|docx)$/i.test(file.name)) {
        setUploadError('That file isn’t a PDF or DOCX. Choose one of those formats to add it to the shelf.')
        return
      }

      if (file.size > MAX_UPLOAD_BYTES) {
        setUploadError('That file is over the 10 MB limit. Try a smaller PDF or DOCX.')
        return
      }

      setUploadPhase('uploading')
      setUploadProgress(0)

      try {
        const document = await uploadDocument(file, (percent) => {
          setUploadProgress(percent)
          if (percent >= 100) setUploadPhase('processing')
        })

        setDocuments((current) => [
          document,
          ...current.filter((item) => item.id !== document.id),
        ])
        setSelectedId(document.id)
        setMessages([])
        setComposer('')
        setDocumentFilter('')
        setUploadPhase('idle')
        setUploadProgress(0)
        pushToast(`“${document.original_filename}” is ready to ask.`, 'success')
      } catch (error) {
        setUploadError(handleApiError(error, 'We couldn’t process that document. Please try again.'))
        setUploadPhase('idle')
        setUploadProgress(0)
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = ''
      }
    },
    [asking, handleApiError, pushToast, summarizing, uploadPhase],
  )

  const openFilePicker = () => {
    if (busy || uploadBusy) return
    fileInputRef.current?.click()
  }

  const handleDragEnter = (event: DragEvent<HTMLButtonElement>) => {
    event.preventDefault()
    if (busy || uploadBusy) return
    dragDepth.current += 1
    setDragActive(true)
  }

  const handleDragOver = (event: DragEvent<HTMLButtonElement>) => {
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
  }

  const handleDragLeave = (event: DragEvent<HTMLButtonElement>) => {
    event.preventDefault()
    dragDepth.current = Math.max(0, dragDepth.current - 1)
    if (dragDepth.current === 0) setDragActive(false)
  }

  const handleDrop = (event: DragEvent<HTMLButtonElement>) => {
    event.preventDefault()
    dragDepth.current = 0
    setDragActive(false)
    if (busy) return
    void processFiles(event.dataTransfer.files)
  }

  const selectDocument = (document: DocumentRecord) => {
    if (document.id === selectedId || busy || uploadBusy) return
    setSelectedId(document.id)
    setMessages([])
    setComposer('')
    setUploadError('')
  }

  const requestDelete = (document: DocumentRecord) => {
    if (busy || uploadBusy) return
    setDeleteTarget(document)
  }

  const closeDeleteDialog = useCallback(() => {
    setDeleteTarget(null)
  }, [])

  const confirmDelete = async () => {
    if (!deleteTarget || deletingId) return

    const target = deleteTarget
    setDeletingId(target.id)

    try {
      await deleteDocument(target.id)
      const remaining = documents.filter((document) => document.id !== target.id)
      setDocuments(remaining)
      if (selectedId === target.id) {
        const next =
          remaining.find(
            (document) => document.status === 'processed' && document.chunk_count > 0,
          ) ?? remaining[0]
        setSelectedId(next?.id ?? null)
        setMessages([])
        setComposer('')
      }
      setDeleteTarget(null)
      pushToast(`“${target.original_filename}” removed from your shelf.`, 'success')
    } catch (error) {
      setDeleteTarget(null)
      pushToast(
        handleApiError(error, 'That document could not be removed. Please try again.'),
        'error',
      )
    } finally {
      setDeletingId(null)
    }
  }

  const send = useCallback(
    async (rawQuestion: string, mode: 'ask' | 'retry' | 'summary' = 'ask') => {
      if (!selected || !canChat) {
        pushToast('Choose a ready document from the shelf first.', 'error')
        return
      }
      if (asking || summarizing) return

      const question = rawQuestion.trim()
      if (mode !== 'summary' && question.length < 3) {
        pushToast('Ask a slightly longer question.', 'error')
        return
      }

      const displayQuestion =
        mode === 'summary' ? `Summarize “${selected.original_filename}”.` : question

      const history =
        mode === 'summary'
          ? []
          : messages
              .filter((message) => !message.pending && !message.error && message.content.trim())
              .map(({ role, content }) => ({ role, content }))
              .slice(-8)

      const pendingId = nextMessageId()

      setMessages((current) => {
        const base =
          mode === 'retry'
            ? current.filter(
                (message) =>
                  !(
                    message.role === 'assistant' &&
                    message.error &&
                    message.retryQuestion === question
                  ),
              )
            : [
                ...current,
                { id: nextMessageId(), role: 'user' as const, content: displayQuestion },
              ]

        return [
          ...base,
          {
            id: pendingId,
            role: 'assistant' as const,
            content:
              mode === 'summary' ? 'Composing a summary…' : 'Reading between the lines…',
            pending: true,
          },
        ]
      })

      if (mode === 'ask') setComposer('')
      if (mode === 'summary') setSummarizing(true)
      else setAsking(true)

      try {
        const result =
          mode === 'summary'
            ? await summarizeDocument(selected.id)
            : await queryDocuments(question, selected.id, history)

        setMessages((current) =>
          current.map((message) =>
            message.id === pendingId
              ? {
                  ...message,
                  pending: false,
                  content: result.answer,
                  sources: result.sources,
                }
              : message,
          ),
        )
      } catch (error) {
        const errorMessage = handleApiError(
          error,
          mode === 'summary'
            ? 'The summary could not be composed. Please try again.'
            : 'That question couldn’t be answered. Please try again.',
        )

        setMessages((current) =>
          current.map((message) =>
            message.id === pendingId
              ? {
                  ...message,
                  pending: false,
                  error: true,
                  content: errorMessage,
                  retryQuestion: mode === 'summary' ? undefined : question,
                }
              : message,
          ),
        )
      } finally {
        if (mode === 'summary') setSummarizing(false)
        else setAsking(false)
      }
    },
    [asking, canChat, handleApiError, messages, pushToast, selected, summarizing],
  )

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy) return
    void send(composer, 'ask')
  }

  const handleComposerKeyDown = (event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
    event.preventDefault()
    if (!busy && canChat && composer.trim().length >= 3) void send(composer, 'ask')
  }

  const resetConversation = () => {
    if (busy) return
    setMessages([])
    setComposer('')
    setCopiedId(null)
    window.setTimeout(() => composerRef.current?.focus(), 40)
  }

  const copyMessage = async (message: StudioMessage) => {
    try {
      await navigator.clipboard.writeText(message.content)
      setCopiedId(message.id)
      pushToast('Answer copied to the clipboard.', 'success')
      if (copyTimer.current) window.clearTimeout(copyTimer.current)
      copyTimer.current = window.setTimeout(() => setCopiedId(null), 1800)
    } catch {
      pushToast('Copying isn’t available in this browser.', 'error')
    }
  }

  const healthLabel =
    health === 'online' ? 'API online' : health === 'offline' ? 'API offline' : 'Checking API'

  const renderEmptyChat = () => {
    if (locked) {
      return (
        <div className="chat-empty">
          <span className="chat-empty__glyph">
            <Key size={26} />
          </span>
          <p className="eyebrow">Private access</p>
          <h4>This reading room is locked.</h4>
          <p className="chat-empty__copy">
            Add the access key configured for this deployment to open the shelf and ask your first
            question.
          </p>
          <button type="button" className="btn btn--primary btn--sm" onClick={() => openKeyDialog()}>
            <Key size={15} />
            Add access key
          </button>
        </div>
      )
    }

    if (!selected) {
      return (
        <div className="chat-empty">
          <span className="chat-empty__glyph">
            <BookOpen size={28} />
          </span>
          <p className="eyebrow">An empty reading room</p>
          <h4>Begin with a document.</h4>
          <p className="chat-empty__copy">
            Add a PDF or DOCX to your shelf. DocuChat will extract the text, index its passages,
            and be ready for your questions.
          </p>
          <button
            type="button"
            className="btn btn--primary btn--sm"
            onClick={openFilePicker}
            disabled={uploadBusy}
          >
            <Upload size={15} />
            Choose a file
          </button>
        </div>
      )
    }

    if (!canChat) {
      return (
        <div className="chat-empty">
          <span className="chat-empty__glyph">
            <LeafMark size={30} />
          </span>
          <p className="eyebrow">A moment</p>
          <h4>Still setting the table.</h4>
          <p className="chat-empty__copy">
            “{selected.original_filename}” is still being prepared. Once indexing finishes, this
            conversation will be ready.
          </p>
          <button
            type="button"
            className="btn btn--quiet btn--sm"
            onClick={() => void loadDocuments(selected.id)}
          >
            <Refresh size={15} />
            Refresh shelf
          </button>
        </div>
      )
    }

    return (
      <div className="chat-empty">
        <span className="chat-empty__glyph">
          <LeafMark size={30} />
        </span>
        <p className="eyebrow">Ready when you are</p>
        <h4>What would you like to know?</h4>
        <p className="chat-empty__copy">
          Ask anything about <em>{selected.original_filename}</em>. Every answer will show the
          passages it came from.
        </p>
        <div className="chat-empty__prompts">
          {SUGGESTED_PROMPTS.map((prompt) => (
            <button
              type="button"
              className="prompt-chip"
              key={prompt}
              disabled={busy}
              onClick={() => void send(prompt, 'ask')}
            >
              {prompt}
            </button>
          ))}
        </div>
      </div>
    )
  }

  return (
    <section className="section studio-section" id="studio" aria-labelledby="studio-title">
      <div className="shell">
        <div className="section-head">
          <div data-reveal>
            <p className="eyebrow">The studio</p>
            <h2 id="studio-title">
              Ask the document. <em>Keep the evidence.</em>
            </h2>
          </div>
          <p className="section-head__intro" data-reveal style={{ '--reveal-delay': '90ms' } as CSSProperties}>
            Your documents live on the left, the conversation on the right. Ask in plain language
            and open any source to read the page for yourself.
          </p>
        </div>

        <div className="studio" data-reveal>
          <aside className="library" aria-label="Document library">
            <div className="library__head">
              <div>
                <p className="library__kicker">Your shelf</p>
                <p className="library__count">
                  {documents.length} {documents.length === 1 ? 'document' : 'documents'}
                </p>
              </div>
              <button
                type="button"
                className="icon-button icon-button--cream"
                aria-label="Refresh shelf"
                title="Refresh shelf"
                disabled={docsStatus === 'loading' || busy}
                onClick={() => void loadDocuments(selectedId ?? undefined)}
              >
                <Refresh size={16} />
              </button>
            </div>

            <input
              ref={fileInputRef}
              className="sr-only"
              type="file"
              accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              tabIndex={-1}
              aria-hidden="true"
              onChange={(event) => void processFiles(event.target.files)}
            />

            <button
              type="button"
              className={`dropzone ${dragActive ? 'is-dragging' : ''}`.trim()}
              onClick={openFilePicker}
              onDragEnter={handleDragEnter}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              disabled={uploadBusy || busy}
              aria-label={uploadBusy ? 'Uploading document' : 'Upload a PDF or DOCX'}
            >
              {uploadPhase === 'idle' ? (
                <>
                  <span className="dropzone__icon">
                    <Upload size={19} />
                  </span>
                  <span className="dropzone__title">Drop a document</span>
                  <span className="dropzone__sub">
                    or <span className="dropzone__link">browse files</span>
                  </span>
                  <span className="dropzone__hint">PDF or DOCX · 10 MB max</span>
                </>
              ) : (
                <span className="dropzone__progress" aria-live="polite">
                  <span className="dropzone__phase">
                    {uploadPhase === 'processing' ? 'Reading & indexing…' : 'Uploading document…'}
                  </span>
                  <span className="progress" aria-hidden="true">
                    <span
                      className={`progress__bar ${
                        uploadPhase === 'processing' ? 'progress__bar--processing' : ''
                      }`.trim()}
                      style={{
                        width:
                          uploadPhase === 'processing'
                            ? '100%'
                            : `${Math.max(uploadProgress, 4)}%`,
                      }}
                    />
                  </span>
                  <span className="dropzone__pct">
                    {uploadPhase === 'processing' ? 'Nearly ready' : `${uploadProgress}%`}
                  </span>
                </span>
              )}
            </button>

            {uploadError ? (
              <div className="library__alert" role="alert">
                <span>{uploadError}</span>
                <button
                  type="button"
                  className="library__alert-close"
                  aria-label="Dismiss upload message"
                  onClick={() => setUploadError('')}
                >
                  <Close size={13} />
                </button>
              </div>
            ) : null}

            <div className="library__search">
              <Search size={16} className="library__search-icon" />
              <input
                type="search"
                value={documentFilter}
                onChange={(event) => setDocumentFilter(event.target.value)}
                placeholder="Find a document"
                aria-label="Filter documents"
              />
              {documentFilter ? (
                <button
                  type="button"
                  className="library__search-clear"
                  aria-label="Clear document filter"
                  onClick={() => setDocumentFilter('')}
                >
                  <Close size={13} />
                </button>
              ) : null}
            </div>

            <div className="library__list" aria-busy={docsStatus === 'loading'}>
              {docsStatus === 'error' ? (
                <div className="library__error" role="alert">
                  <p>{docsError}</p>
                  {locked ? (
                    <button
                      type="button"
                      className="btn btn--ivory btn--sm"
                      onClick={() => openKeyDialog()}
                    >
                      <Key size={14} />
                      Add access key
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn--ivory btn--sm"
                      onClick={() => void loadDocuments(selectedId ?? undefined)}
                    >
                      <Refresh size={14} />
                      Try again
                    </button>
                  )}
                </div>
              ) : docsStatus === 'loading' && documents.length === 0 ? (
                <div className="doc-skeletons" aria-hidden="true">
                  <span className="doc-skeleton" />
                  <span className="doc-skeleton" />
                  <span className="doc-skeleton" />
                </div>
              ) : documents.length === 0 ? (
                <div className="library__empty">
                  <span className="library__empty-icon">
                    <FileText size={22} />
                  </span>
                  <p className="library__empty-title">Your shelf is waiting.</p>
                  <p className="library__empty-copy">
                    Upload your first document and it will appear here, ready to question.
                  </p>
                </div>
              ) : filteredDocuments.length === 0 ? (
                <div className="library__empty">
                  <p className="library__empty-title">No matches.</p>
                  <p className="library__empty-copy">
                    Nothing on the shelf matches “{documentFilter}”.
                  </p>
                  <button
                    type="button"
                    className="library__empty-link"
                    onClick={() => setDocumentFilter('')}
                  >
                    Clear search
                  </button>
                </div>
              ) : (
                <ul className="doc-list">
                  {filteredDocuments.map((document) => {
                    const isSelected = document.id === selectedId
                    const ready = document.status === 'processed' && document.chunk_count > 0

                    return (
                      <li
                        key={document.id}
                        className={`doc-row ${isSelected ? 'is-selected' : ''}`.trim()}
                      >
                        <button
                          type="button"
                          className="doc"
                          aria-pressed={isSelected}
                          title={document.original_filename}
                          disabled={busy || uploadBusy}
                          onClick={() => selectDocument(document)}
                        >
                          <span className="doc__badge">{fileFormat(document.original_filename)}</span>
                          <span className="doc__main">
                            <span className="doc__name">{document.original_filename}</span>
                            <span className="doc__meta">
                              {pluralize(document.page_count, 'page')} ·{' '}
                              {pluralize(document.chunk_count, 'passage')}
                            </span>
                          </span>
                          <span
                            className={`doc__state ${ready ? 'is-ready' : ''}`.trim()}
                            title={ready ? 'Ready to question' : 'Preparing'}
                          >
                            {ready ? 'Ready' : 'New'}
                          </span>
                        </button>
                        <button
                          type="button"
                          className="doc__delete"
                          aria-label={`Delete ${document.original_filename}`}
                          title={`Delete ${document.original_filename}`}
                          disabled={busy || uploadBusy}
                          onClick={() => requestDelete(document)}
                        >
                          <Trash size={15} />
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>

            <p className="library__foot">
              Files stay in this deployment’s configured storage.
              <span>Hybrid search · E5 + BM25</span>
            </p>
          </aside>

          <div className="reader">
            <header className="reader__head">
              <div className="reader__doc">
                <span className={`reader__badge ${selected ? '' : 'is-empty'}`.trim()}>
                  {selected ? fileFormat(selected.original_filename) : '—'}
                </span>
                <div className="reader__ident">
                  <p className="reader__label">Reading</p>
                  <h3>{selected?.original_filename ?? 'No document selected'}</h3>
                  <p className="reader__meta">
                    {selected
                      ? `${pluralize(selected.page_count, 'page')} · ${pluralize(
                          selected.chunk_count,
                          'passage',
                        )}`
                      : 'Choose a document from your shelf'}
                  </p>
                </div>
              </div>

              <div className="reader__actions">
                <span className={`status status--${health}`} title={healthLabel}>
                  <span className="status__dot" />
                  {healthLabel}
                </span>

                <button
                  type="button"
                  className="btn btn--quiet btn--sm"
                  disabled={!canChat || busy}
                  onClick={() => void send('Summarize the document.', 'summary')}
                >
                  {summarizing ? <span className="button-spinner" aria-hidden="true" /> : <Sparkle size={15} />}
                  {summarizing ? 'Summarizing' : 'Summarize'}
                </button>

                <button
                  type="button"
                  className="btn btn--quiet btn--sm"
                  disabled={messages.length === 0 || busy}
                  onClick={resetConversation}
                >
                  <Plus size={15} />
                  New chat
                </button>

                <button
                  type="button"
                  className="icon-button icon-button--key"
                  aria-label="Configure access key"
                  title="Access key"
                  onClick={() => openKeyDialog()}
                >
                  <Key size={16} />
                </button>
              </div>
            </header>

            {locked ? (
              <div className="reader-lock" role="status">
                <span className="reader-lock__icon">
                  <Key size={16} />
                </span>
                <p>
                  This shelf is protected. Add the deployment’s access key to list documents and ask
                  questions.
                </p>
                <button type="button" className="btn btn--quiet btn--sm" onClick={() => openKeyDialog()}>
                  Add access key
                </button>
              </div>
            ) : null}

            <div
              ref={chatScrollRef}
              className={`chat ${messages.length === 0 ? 'chat--empty' : ''}`.trim()}
              role="log"
              aria-live="polite"
              aria-label="Document conversation"
            >
              {messages.length === 0 ? (
                renderEmptyChat()
              ) : (
                messages.map((message) => (
                  <ChatMessage
                    key={message.id}
                    message={message}
                    copied={copiedId === message.id}
                    onCopy={() => void copyMessage(message)}
                    onRetry={() => {
                      if (message.retryQuestion) void send(message.retryQuestion, 'retry')
                    }}
                  />
                ))
              )}
            </div>

            <form className="composer" onSubmit={handleSubmit}>
              <div className="composer__field">
                <textarea
                  ref={composerRef}
                  id="studio-question"
                  value={composer}
                  rows={1}
                  aria-label="Ask a question about this document"
                  placeholder={
                    canChat
                      ? 'Ask anything about this document…'
                      : selected
                        ? 'This document is still being prepared…'
                        : 'Select a document to begin…'
                  }
                  disabled={!canChat}
                  onChange={(event) => setComposer(event.target.value)}
                  onKeyDown={handleComposerKeyDown}
                />
                <button
                  type="submit"
                  className="composer__send"
                  aria-label="Send question"
                  disabled={!canChat || busy || composer.trim().length < 3}
                >
                  <ArrowUp size={18} />
                </button>
              </div>
              <div className="composer__foot">
                <span>
                  Enter to send <span className="composer__sep">·</span> Shift + Enter for a new line
                </span>
                <span>
                  {selected
                    ? `${pluralize(selected.chunk_count, 'passage')} indexed`
                    : 'Waiting for a document'}
                </span>
              </div>
            </form>
          </div>
        </div>
      </div>

      <AccessKeyDialog
        open={keyDialog.open}
        message={keyDialog.message}
        onClose={closeKeyDialog}
        onSaved={handleKeySaved}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove this document?"
        description={
          deleteTarget
            ? `“${deleteTarget.original_filename}” will be removed from your shelf.`
            : ''
        }
        detail="Its uploaded file and indexed passages will be deleted. This can’t be undone."
        confirmLabel="Delete document"
        busy={Boolean(deleteTarget && deletingId === deleteTarget.id)}
        onConfirm={() => void confirmDelete()}
        onClose={closeDeleteDialog}
      />

      {toast ? (
        <div className={`toast toast--${toast.tone}`} role="status">
          <span className="toast__dot" aria-hidden="true" />
          {toast.message}
        </div>
      ) : null}
    </section>
  )
}
