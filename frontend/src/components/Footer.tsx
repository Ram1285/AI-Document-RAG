import { ArrowUp } from './Icons'
import { Wordmark } from './Wordmark'

const EXPLORE = [
  { label: 'The studio', href: '#studio' },
  { label: 'The method', href: '#method' },
  { label: 'The difference', href: '#difference' },
  { label: 'Questions', href: '#questions' },
]

export function Footer() {
  return (
    <footer className="footer">
      <div className="shell">
        <div className="footer__top">
          <div className="footer__brand">
            <a href="#top" aria-label="DocuChat — back to top">
              <Wordmark />
            </a>
            <p>A quieter intelligence for your documents.</p>
          </div>

          <nav className="footer__nav" aria-label="Footer">
            <div className="footer__col">
              <p className="footer__label">Explore</p>
              {EXPLORE.map((item) => (
                <a key={item.href} href={item.href}>
                  {item.label}
                </a>
              ))}
            </div>

            <div className="footer__col">
              <p className="footer__label">Resources</p>
              <a href="/docs">API documentation</a>
              <a href="/health">Service health</a>
              <a href="https://ollama.com" target="_blank" rel="noreferrer noopener">
                Ollama
              </a>
            </div>
          </nav>
        </div>

        <p className="footer__word" aria-hidden="true">
          DocuChat
        </p>

        <div className="footer__bottom">
          <p>© {new Date().getFullYear()} DocuChat. Crafted for close readers.</p>
          <p>
            Photography via{' '}
            <a href="https://unsplash.com" target="_blank" rel="noreferrer noopener">
              Unsplash
            </a>{' '}
            · Built with FastAPI, FAISS &amp; Ollama
          </p>
          <a href="#top" className="footer__back">
            Back to top
            <ArrowUp size={14} />
          </a>
        </div>
      </div>
    </footer>
  )
}
