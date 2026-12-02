import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/fraunces/full.css'
import '@fontsource-variable/fraunces/full-italic.css'
import '@fontsource-variable/instrument-sans'
import './styles/base.css'
import './styles/header.css'
import './styles/hero.css'
import './styles/method.css'
import './styles/studio.css'
import './styles/chat.css'
import './styles/sections.css'
import './styles/animations.css'
import './styles/responsive.css'
import './styles/theme.css'
import './styles/evaluation.css'
import App from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
