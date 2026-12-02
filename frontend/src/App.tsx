import { useScrollReveal } from './hooks/useScrollReveal'
import { Header } from './components/Header'
import { Hero } from './components/Hero'
import { Ticker } from './components/Ticker'
import { Method } from './components/Method'
import { Studio } from './components/Studio'
import { Difference } from './components/Difference'
import { Faq } from './components/Faq'
import { CallToAction } from './components/CallToAction'
import { Footer } from './components/Footer'
import { EvaluationDashboard } from './components/EvaluationDashboard'
import { Wordmark } from './components/Wordmark'
import { ThemeSwitch } from './components/ThemeSwitch'

export default function App() {
  useScrollReveal()

  if (window.location.pathname.replace(/\/$/, '') === '/monitoring') {
    return (
      <div className="monitoring-page">
        <header className="site-header is-scrolled monitoring-page__header">
          <div className="shell site-header__inner">
            <a className="site-header__brand" href="/" aria-label="Back to DocuChat home"><Wordmark /></a>
            <div className="site-header__right">
              <ThemeSwitch />
              <a className="btn btn--quiet btn--sm" href="/">Back to DocuChat</a>
            </div>
          </div>
        </header>
        <main id="main"><EvaluationDashboard /></main>
      </div>
    )
  }

  return (
    <div id="top">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Header />
      <main id="main">
        <Hero />
        <Ticker />
        <Method />
        <Studio />
        <Difference />
        <Faq />
        <CallToAction />
      </main>
      <Footer />
    </div>
  )
}
