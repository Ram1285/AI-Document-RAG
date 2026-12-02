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

export default function App() {
  useScrollReveal()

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
