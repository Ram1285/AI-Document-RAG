import type { CSSProperties } from 'react'
import sourceStack from '../assets/source-stack.webp'
import { ArrowRight, Check } from './Icons'

const FEATURES = [
  {
    title: 'Grounded, not guessed',
    copy: 'Answers are drawn from retrieved passages — not improvised from thin air.',
  },
  {
    title: 'Citations you can follow',
    copy: 'Page numbers and source excerpts travel with every response, one click away.',
  },
  {
    title: 'Private by default',
    copy: 'Local Ollama generation, local storage, and no third-party calls unless you opt in.',
  },
  {
    title: 'Built for the real world',
    copy: 'PDF and DOCX, hybrid dense and keyword retrieval, with a 10 MB ceiling per file.',
  },
]

const revealDelay = (index: number): CSSProperties =>
  ({ '--reveal-delay': `${index * 80}ms` }) as CSSProperties

export function Difference() {
  return (
    <section className="section difference" id="difference" aria-labelledby="difference-title">
      <div className="shell difference__inner">
        <div className="difference__media" data-reveal>
          <figure className="difference__photo">
            <img
              src={sourceStack}
              alt="A hand holding a stack of well-read books"
              width="1200"
              height="800"
              loading="lazy"
            />
          </figure>

          <figure className="difference__note">
            <span className="difference__note-kicker">From the margin</span>
            <blockquote>“The answer is only as good as the page it came from.”</blockquote>
          </figure>

          <p className="difference__caption">Fig. 02 — A stack of sources</p>
        </div>

        <div className="difference__copy">
          <p className="eyebrow" data-reveal>
            The difference
          </p>
          <h2 id="difference-title" data-reveal style={revealDelay(1)}>
            Answers with a <em>paper trail.</em>
          </h2>
          <p className="lead" data-reveal style={revealDelay(2)}>
            Most AI tools ask you to trust the summary. DocuChat shows its work — every response
            is tied back to the passages and page numbers it came from.
          </p>

          <ul className="feature-list">
            {FEATURES.map((feature, index) => (
              <li className="feature-list__item" key={feature.title} data-reveal style={revealDelay(index + 2)}>
                <span className="feature-list__icon">
                  <Check size={14} />
                </span>
                <span>
                  <strong>{feature.title}</strong>
                  <span>{feature.copy}</span>
                </span>
              </li>
            ))}
          </ul>

          <a className="text-link" href="#studio" data-reveal style={revealDelay(6)}>
            Try it with your own document
            <ArrowRight size={16} />
          </a>
        </div>
      </div>
    </section>
  )
}
