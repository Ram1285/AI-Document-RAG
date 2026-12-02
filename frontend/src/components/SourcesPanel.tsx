import { useState } from 'react'
import type { Source } from '../lib/api'
import { Bookmark, ChevronDown } from './Icons'

export function SourcesPanel({ sources }: { sources: Source[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(null)

  if (!sources.length) return null

  return (
    <div className="sources">
      <div className="sources__head">
        <Bookmark size={14} />
        <span>Sources</span>
        <span className="sources__count">{sources.length}</span>
      </div>

      <ul className="sources__list">
        {sources.map((source, index) => {
          const isOpen = openIndex === index
          const panelId = `source-panel-${source.chunk_id}`

          return (
            <li className={`source ${isOpen ? 'is-open' : ''}`.trim()} key={source.chunk_id}>
              <button
                type="button"
                className="source__button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpenIndex(isOpen ? null : index)}
              >
                <span className="source__index">{String(index + 1).padStart(2, '0')}</span>
                <span className="source__title">{source.filename}</span>
                {source.page_number != null ? (
                  <span className="source__page">p. {source.page_number}</span>
                ) : null}
                <ChevronDown size={15} className="source__chevron" />
              </button>

              {isOpen ? (
                <div className="source__excerpt" id={panelId}>
                  <p>{source.text}</p>
                  <span className="source__score">Rank score {source.score.toFixed(2)}</span>
                </div>
              ) : null}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
