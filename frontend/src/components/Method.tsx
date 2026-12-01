import type { CSSProperties, ComponentType } from 'react'
import { MessageQuote, Sparkle, Upload } from './Icons'

interface MethodCard {
  number: string
  title: string
  copy: string
  note: string
  icon: ComponentType<{ size?: number }>
  dark?: boolean
}

const CARDS: MethodCard[] = [
  {
    number: '01',
    title: 'Bring the page',
    copy: 'Upload a PDF or DOCX and DocuChat extracts the text, preserves the page references, and breaks it into readable passages.',
    note: 'PDF or DOCX · 10 MB max',
    icon: Upload,
  },
  {
    number: '02',
    title: 'Ask like a person',
    copy: 'Skip the keyword gymnastics. Plain-language questions are matched against both meaning and vocabulary to find the passages that matter.',
    note: 'E5 dense + BM25 sparse retrieval',
    icon: MessageQuote,
    dark: true,
  },
  {
    number: '03',
    title: 'Follow the thread',
    copy: 'Every answer arrives with its source passages and page numbers, so you can read the evidence for yourself rather than taking it on faith.',
    note: 'Sources on every response',
    icon: Sparkle,
  },
]

const revealDelay = (index: number): CSSProperties =>
  ({ '--reveal-delay': `${index * 90}ms` }) as CSSProperties

export function Method() {
  return (
    <section className="section method" id="method" aria-labelledby="method-title">
      <div className="shell">
        <div className="section-head">
          <div data-reveal>
            <p className="eyebrow">The method</p>
            <h2 id="method-title">
              A quieter way to <em>read the room.</em>
            </h2>
          </div>
          <p className="section-head__intro" data-reveal style={revealDelay(1)}>
            No dashboards to learn. No prompt engineering required. Just your file, a good
            question, and an answer you can trace back to the page.
          </p>
        </div>

        <div className="method__grid">
          {CARDS.map((card, index) => {
            const Icon = card.icon
            return (
              <article
                className={`method-card ${card.dark ? 'method-card--dark' : ''}`.trim()}
                key={card.number}
                data-reveal
                style={revealDelay(index)}
              >
                <div className="method-card__top">
                  <span className="method-card__num">N° {card.number}</span>
                  <span className="method-card__icon">
                    <Icon size={21} />
                  </span>
                </div>
                <div className="method-card__body">
                  <h3>{card.title}</h3>
                  <p>{card.copy}</p>
                </div>
                <p className="method-card__note">{card.note}</p>
                <span className="method-card__ghost" aria-hidden="true">
                  {card.number}
                </span>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}
