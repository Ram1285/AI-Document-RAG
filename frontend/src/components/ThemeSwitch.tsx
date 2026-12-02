// From Uiverse.io by OnCloud125252 - https://uiverse.io/OnCloud125252/angry-dragonfly-77
// MIT License, Copyright (c) OnCloud125252 (OnCloud)
import { useEffect, useState } from 'react'

type Theme = 'light' | 'dark'

const STORAGE_KEY = 'docuchat.theme'
const THEME_COLORS: Record<Theme, string> = {
  light: '#f3eee2',
  dark: '#0b1711',
}

function readTheme(): Theme {
  if (typeof document === 'undefined') return 'light'
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}

function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme
  document.documentElement.style.colorScheme = theme
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', THEME_COLORS[theme])
}

export function ThemeSwitch() {
  const [theme, setTheme] = useState<Theme>(readTheme)
  const dark = theme === 'dark'

  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  const toggleTheme = () => {
    const nextTheme: Theme = dark ? 'light' : 'dark'
    const root = document.documentElement
    root.classList.add('theme-transitioning')
    window.setTimeout(() => root.classList.remove('theme-transitioning'), 500)
    setTheme(nextTheme)
    try {
      window.localStorage.setItem(STORAGE_KEY, nextTheme)
    } catch {}
  }

  return (
    <button
      type="button"
      className="theme-plus"
      role="switch"
      aria-checked={dark}
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      onClick={toggleTheme}
    >
      <svg
        className="theme-plus__icon"
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 30 30"
        aria-hidden="true"
        focusable="false"
      >
        <path d="M13.75 23.75V16.25H6.25V13.75H13.75V6.25H16.25V13.75H23.75V16.25H16.25V23.75H13.75Z" />
      </svg>
    </button>
  )
}
