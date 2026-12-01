import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CHART_TOKENS, chartPalette } from '@/services/chartColors.js'

describe('chartPalette', () => {
  it('reads every chart token through the reader', () => {
    const read = vi.fn(() => '#123456')
    const palette = chartPalette(read)

    expect(Object.keys(palette)).toEqual(Object.keys(CHART_TOKENS))
    expect(palette.axis).toBe('#123456')
    expect(read).toHaveBeenCalledWith(CHART_TOKENS.axis)
  })
})

describe('useTheme', () => {
  beforeEach(() => {
    vi.resetModules()
    document.documentElement.className = ''
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: false, addEventListener: () => {} })),
    )
  })

  it('applies and persists an explicit theme', async () => {
    const { useTheme } = await import('@/composables/useTheme.js')
    const { setTheme, resolvedTheme } = useTheme()

    setTheme('dark')

    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(resolvedTheme.value).toBe('dark')
    expect(localStorage.getItem('user_theme_v1')).toBe('dark')
  })

  it('follows the system preference when the choice is system', async () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: true, addEventListener: () => {} })),
    )

    const { useTheme } = await import('@/composables/useTheme.js')
    const { resolvedTheme } = useTheme()

    expect(resolvedTheme.value).toBe('dark')
    expect(document.documentElement.classList.contains('dark')).toBe(true)
  })
})
