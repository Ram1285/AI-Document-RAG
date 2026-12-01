import meadowPages from '../assets/meadow-pages.webp'
import { ArrowUpRight, Sparkle } from './Icons'

export function CallToAction() {
  return (
    <section className="section cta-section" aria-labelledby="cta-title">
      <div className="shell">
        <div className="cta" data-reveal>
          <img className="cta__bg" src={meadowPages} alt="" aria-hidden="true" loading="lazy" />

          <div className="cta__content">
            <p className="eyebrow eyebrow--light">
              <Sparkle size={14} />
              Begin with a page
            </p>
            <h2 id="cta-title">
              Bring a document.
              <br />
              <em>Leave with clarity.</em>
            </h2>
            <p>
              No templates to fight, no dashboards to learn. Just your file, a good question, and an
              answer you can trace back to the source.
            </p>
            <a className="btn btn--ivory" href="#studio">
              Open the studio
              <ArrowUpRight size={17} className="btn__arrow" />
            </a>
          </div>

          <div className="cta__stamp" aria-hidden="true">
            <Sparkle size={28} />
          </div>

          <div className="cta__foot" aria-hidden="true">
            <span>PDF + DOCX</span>
            <span>Citations included</span>
            <span>Local-first</span>
          </div>
        </div>
      </div>
    </section>
  )
}
