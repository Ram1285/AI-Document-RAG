// From Uiverse.io by cuzpq - https://uiverse.io/cuzpq/gentle-goat-72
// MIT License, Copyright (c) cuzpq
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
    setTheme(nextTheme)
    try {
      window.localStorage.setItem(STORAGE_KEY, nextTheme)
    } catch {}
  }

  return (
    <input
      type="checkbox"
      className="theme-switch"
      role="switch"
      checked={dark}
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      onChange={toggleTheme}
    />
  )
}
