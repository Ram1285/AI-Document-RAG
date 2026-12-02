import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Close, Menu } from './Icons'
import { ThemeSwitch } from './ThemeSwitch'
import { Wordmark } from './Wordmark'

const NAV_ITEMS = [
  { label: 'The method', href: '#method' },
  { label: 'The studio', href: '#studio' },
  { label: 'RAG monitoring', href: '/monitoring' },
  { label: 'Why DocuChat', href: '#difference' },
  { label: 'Questions', href: '#questions' },
]

export function Header() {
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const closeButtonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (!menuOpen) return

    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeButtonRef.current?.focus()

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)

    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
      previousFocus?.focus()
    }
  }, [menuOpen])

  return (
    <header className={`site-header ${scrolled ? 'is-scrolled' : ''}`.trim()}>
      <div className="shell site-header__inner">
        <a className="site-header__brand" href="#top" aria-label="DocuChat — home">
          <Wordmark />
        </a>

        <div className="site-header__right">
          <ThemeSwitch />

          <nav className="site-nav" aria-label="Primary">
            {NAV_ITEMS.map((item) => (
              <a key={item.href} className="site-nav__link" href={item.href}>
                {item.label}
              </a>
            ))}
          </nav>

          <div className="site-header__actions">
            <a className="btn btn--primary btn--sm site-header__cta" href="#studio">
              Open the studio
              <ArrowUpRight size={15} />
            </a>
            <button
              type="button"
              className="site-header__toggle"
              aria-expanded={menuOpen}
              aria-controls="mobile-navigation"
              aria-label="Open navigation"
              onClick={() => setMenuOpen(true)}
            >
              <Menu />
            </button>
          </div>
        </div>
      </div>

      {menuOpen ? (
        <div className="mobile-nav" id="mobile-navigation">
          <button
            type="button"
            className="mobile-nav__scrim"
            aria-label="Close navigation"
            onClick={() => setMenuOpen(false)}
          />
          <div className="mobile-nav__panel" role="dialog" aria-modal="true" aria-label="Site navigation">
            <div className="mobile-nav__top">
              <Wordmark />
              <button
                ref={closeButtonRef}
                type="button"
                className="icon-button"
                aria-label="Close navigation"
                onClick={() => setMenuOpen(false)}
              >
                <Close />
              </button>
            </div>

            <nav className="mobile-nav__links" aria-label="Mobile">
              {NAV_ITEMS.map((item, index) => (
                <a
                  key={item.href}
                  href={item.href}
                  className="mobile-nav__link"
                  onClick={() => setMenuOpen(false)}
                >
                  <span className="mobile-nav__index">0{index + 1}</span>
                  {item.label}
                </a>
              ))}
            </nav>

            <a
              className="btn btn--primary mobile-nav__cta"
              href="#studio"
              onClick={() => setMenuOpen(false)}
            >
              Open the studio
              <ArrowUpRight size={16} />
            </a>

            <p className="mobile-nav__footer">Grounded answers. Page-level citations. A quieter way to read.</p>
          </div>
        </div>
      ) : null}
    </header>
  )
}
