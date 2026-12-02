import ReactMarkdown from 'react-markdown'
import type { Source } from '../lib/api'
import { Check, Copy, LeafMark } from './Icons'
import { SourcesPanel } from './SourcesPanel'

export interface StudioMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  sources?: Source[]
  pending?: boolean
  error?: boolean
  retryQuestion?: string
}

interface ChatMessageProps {
  message: StudioMessage
  copied: boolean
  onCopy: () => void
  onRetry: () => void
}

export function ChatMessage({ message, copied, onCopy, onRetry }: ChatMessageProps) {
  const isAssistant = message.role === 'assistant'

  return (
    <article className={`msg msg--${message.role} ${message.error ? 'has-error' : ''}`.trim()}>
      <div className="msg__meta">
        {isAssistant ? (
          <span className="msg__identity">
            <span className="msg__avatar">
              <LeafMark size={22} />
            </span>
            <span>DocuChat</span>
          </span>
        ) : (
          <span>You</span>
        )}

        {isAssistant && !message.pending && !message.error ? (
          <button type="button" className="msg__copy" onClick={onCopy} aria-label="Copy answer">
            {copied ? (
              <>
                <Check size={13} />
                Copied
              </>
            ) : (
              <>
                <Copy size={13} />
                Copy
              </>
            )}
          </button>
        ) : null}
      </div>

      <div className={`msg__bubble ${message.pending ? 'msg__bubble--pending' : ''}`.trim()}>
        {message.pending ? (
          <div className="msg__pending">
            <span className="typing" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
            <span>{message.content || 'Reading between the lines…'}</span>
          </div>
        ) : isAssistant ? (
          message.error ? (
            <p className="msg__error-text">{message.content}</p>
          ) : (
            <div className="answer">
              <ReactMarkdown>{message.content}</ReactMarkdown>
            </div>
          )
        ) : (
          <p className="msg__question">{message.content}</p>
        )}
      </div>

      {message.error && message.retryQuestion ? (
        <button type="button" className="msg__retry" onClick={onRetry}>
          Try again
        </button>
      ) : null}

      {!message.pending && message.sources?.length ? <SourcesPanel sources={message.sources} /> : null}
    </article>
  )
}
