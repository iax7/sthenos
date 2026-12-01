import { computed, ref, watch } from 'vue'

/**
 * Theme preference: 'light', 'dark' or 'system'.
 *
 * Kept outside the profile store on purpose — a theme is a per-device display
 * preference, so it must never travel inside a Backup.
 */
export const THEME_STORAGE_KEY = 'user_theme_v1'
export const THEMES = ['light', 'dark', 'system']

const DARK_CHROME = '#0b1120'
const LIGHT_CHROME = '#f3f4f6'

function readStored() {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY)
    return THEMES.includes(stored) ? stored : 'system'
  } catch {
    return 'system'
  }
}

const media =
  typeof window !== 'undefined' && window.matchMedia
    ? window.matchMedia('(prefers-color-scheme: dark)')
    : null

const theme = ref(readStored())
const systemDark = ref(media?.matches ?? false)

const resolvedTheme = computed(() =>
  theme.value === 'system' ? (systemDark.value ? 'dark' : 'light') : theme.value,
)

function applyTheme(value) {
  const dark = value === 'dark'
  document.documentElement.classList.toggle('dark', dark)
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', dark ? DARK_CHROME : LIGHT_CHROME)
}

// Sync so the DOM is already themed when components react to the change.
watch(resolvedTheme, applyTheme, { immediate: true, flush: 'sync' })

media?.addEventListener('change', (event) => {
  systemDark.value = event.matches
})

export function useTheme() {
  /**
   * @param {'light'|'dark'|'system'} next
   */
  function setTheme(next) {
    if (!THEMES.includes(next)) return
    theme.value = next
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next)
    } catch {
      // Storage unavailable: the choice still applies for this session.
    }
  }

  return { theme, resolvedTheme, setTheme }
}
