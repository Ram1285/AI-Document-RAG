import type { CSSProperties } from 'react'
import readingRoom from '../assets/reading-room.webp'
import { ArrowRight, ArrowUpRight, Check, Sparkle } from './Icons'

const delay = (value: string): CSSProperties => ({ '--delay': value }) as CSSProperties

export function Hero() {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="shell hero__inner">
        <div className="hero__copy">
          <p className="eyebrow hero__eyebrow" data-enter style={delay('0ms')}>
            <Sparkle size={14} />
            Document intelligence, composed
          </p>

          <h1 id="hero-title" data-enter style={delay('90ms')}>
            Read less.
            <br />
            <em>Know</em> more.
          </h1>

          <p className="hero__lead" data-enter style={delay('170ms')}>
            DocuChat turns dense PDFs and DOCX files into a conversation — grounded answers,
            page-level citations, and none of the noise.
          </p>

          <div className="hero__actions" data-enter style={delay('250ms')}>
            <a className="btn btn--primary" href="#studio">
              Open the studio
              <ArrowRight size={17} className="btn__arrow" />
            </a>
            <a className="btn btn--text" href="#method">
              See the method
              <ArrowUpRight size={16} />
            </a>
          </div>

          <ul className="hero__proof" data-enter style={delay('330ms')}>
            <li>
              <Check size={14} />
              PDF &amp; DOCX
            </li>
            <li>
              <Check size={14} />
              Page-level citations
            </li>
            <li>
              <Check size={14} />
              Local-first by default
            </li>
          </ul>
        </div>

        <div className="hero__art">
          <figure className="hero__photo">
            <img
              src={readingRoom}
              alt="Warmly lit library shelves lined with well-read books"
              width="1400"
              height="1583"
            />
            <figcaption className="hero__caption">
              <span>Nº 01</span>
              <span>The reading room</span>
            </figcaption>
          </figure>

          <div className="hero__seal" aria-hidden="true">
            <svg viewBox="0 0 120 120" className="hero__seal-ring">
              <defs>
                <path
                  id="seal-circle"
                  d="M 60,60 m -44,0 a 44,44 0 1,1 88,0 a 44,44 0 1,1 -88,0"
                />
              </defs>
              <text>
                <textPath href="#seal-circle" startOffset="0" textLength="276" lengthAdjust="spacing">
                  GROUNDED · SOURCE-CITED · PRIVATE ·
                </textPath>
              </text>
            </svg>
            <span className="hero__seal-center">
              <Sparkle size={24} />
            </span>
          </div>

          <div className="hero__answer" aria-hidden="true">
            <div className="hero__answer-head">
              <Sparkle size={13} />
              <span>Grounded answer</span>
              <span className="hero__answer-sources">4 sources</span>
            </div>
            <p className="hero__question">“What did the board decide about the expansion?”</p>
            <p className="hero__snippet">
              The board approved a phased expansion, contingent on a review of the first-year
              operating results and a revised budget.
            </p>
            <div className="hero__cites">
              <span>p. 12</span>
              <span>p. 18</span>
              <span>+2</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
