import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { createI18n } from 'vue-i18n'
import en from '@/locales/en.json'
import { useProfileStore } from '@/stores/useProfileStore'
import { backupHashSource, hashBackup } from '@/services/backup'
import { useToasts } from '@/composables/useToasts'
import HomeView from '@/views/HomeView.vue'

const NEW_APP_URL = 'https://new.example'

describe('HomeView migration card', () => {
  let pinia
  let store
  let uploads
  let clicked
  let fetchMock

  beforeEach(() => {
    vi.stubEnv('VITE_NEW_APP_URL', NEW_APP_URL)
    localStorage.removeItem('show_migration_card')
    window.history.replaceState(null, '', '/')
    pinia = createPinia()
    setActivePinia(pinia)
    store = useProfileStore()
    store.saveProfile({ name: 'Athlete', gender: 'M', dob: '1990-01-01', email: '' })
    uploads = []
    clicked = []
    useToasts().toasts.value = []
    fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, options) => {
      const content = new URLSearchParams(options.body).get('content')
      uploads.push(JSON.parse(Buffer.from(content, 'base64').toString('utf8')))
      return {
        ok: true,
        status: 200,
        statusText: 'OK',
        text: async () => `https://dpaste.com/ABC${uploads.length}`,
      }
    })
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function () {
      clicked.push(this.href)
    })
  })

  async function mountView() {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/', component: HomeView }],
    })
    router.push('/')
    await router.isReady()
    const i18n = createI18n({ legacy: false, locale: 'en', messages: { en } })
    return mount(HomeView, { global: { plugins: [pinia, router, i18n] } })
  }

  it('hides the card by default even when the env URL is set', async () => {
    const wrapper = await mountView()
    expect(wrapper.find('[data-testid="migration-card"]').exists()).toBe(false)
  })

  it('shows the card and callout with the localStorage flag', async () => {
    localStorage.setItem('show_migration_card', '1')
    const wrapper = await mountView()
    const card = wrapper.find('[data-testid="migration-card"]')
    expect(card.exists()).toBe(true)
    expect(card.text()).toContain(en.dashboard.migration.cta)
  })

  it('shows the card with the migration query flag even when the env URL is empty', async () => {
    vi.stubEnv('VITE_NEW_APP_URL', '')
    window.history.replaceState(null, '', '/?migration=1')
    const wrapper = await mountView()
    expect(wrapper.find('[data-testid="migration-card"]').exists()).toBe(true)
  })

  it('creates an export when missing and opens the new app import link', async () => {
    localStorage.setItem('show_migration_card', '1')
    const wrapper = await mountView()
    await wrapper.find('[data-testid="migration-card"] button').trigger('click')
    await vi.waitFor(() => expect(wrapper.vm.migrating).toBe(false))

    expect(uploads).toHaveLength(1)
    expect(uploads[0]).toMatchObject({ name: 'Athlete' })
    expect(clicked).toEqual([`${NEW_APP_URL}/#/import/ABC1`])
    expect(store.getImportCache().url).toBe('https://dpaste.com/ABC1')
  })

  it('reuses a cached export for unchanged data', async () => {
    localStorage.setItem('show_migration_card', '1')
    const json = store.exportProfile()
    store.saveImportCache('https://dpaste.com/CACHED', await hashBackup(backupHashSource(json)))
    const wrapper = await mountView()
    await wrapper.find('[data-testid="migration-card"] button').trigger('click')
    await vi.waitFor(() => expect(wrapper.vm.migrating).toBe(false))

    expect(fetchMock).not.toHaveBeenCalled()
    expect(clicked).toEqual([`${NEW_APP_URL}/#/import/CACHED`])
  })
})
