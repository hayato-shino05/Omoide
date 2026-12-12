'use client'

import { createContext, useContext, useMemo, ReactNode } from 'react'
import { useTheme } from '@/lib/hooks/useTheme'
import type { ThemeName } from '@/types'
import type { ThemeConfig } from '@/config/themes'

interface ThemeContextType {
  theme: ThemeName
  currentTheme: ThemeName
  themeConfig: ThemeConfig
  setTheme: (theme: ThemeName) => void
  isAutoDetect: boolean
  setAutoDetect: (auto: boolean) => void
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined)

export function ThemeProvider({ children }: { children: ReactNode }) {
  const themeState = useTheme()

  // themeState は毎レンダーで新しい object を返すため、値が変わった時だけ参照を作り直す
  const value = useMemo<ThemeContextType>(
    () => ({
      ...themeState,
      currentTheme: themeState.theme,
    }),
    [themeState],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

// テーマコンテキストを使用するフック
export function useThemeContext() {
  const context = useContext(ThemeContext)
  if (!context) {
    throw new Error('useThemeContext フックは ThemeProvider 内でのみ使用できます')
  }
  return context
}
