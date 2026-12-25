import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { createI18n } from 'vue-i18n'
import en from '@/locales/en.json'
import { useProfileStore } from '@/stores/useProfileStore'
import { legacyBackupEnabled } from '@/services/backup'
import SettingsView from '@/views/SettingsView.vue'

const authMocks = vi.hoisted(() => ({
  getSession: vi.fn(),
}))

const remote = vi.hoisted(() => ({ profile: null, tests: [] }))

const serviceMocks = vi.hoisted(() => ({
  fetchRemoteProfile: vi.fn(async () => remote.profile),
  fetchRemoteTests: vi.fn(async () => remote.tests),
  upsertRemoteProfile: vi.fn(async (_userId, profile) => {
    remote.profile = { ...profile }
    return remote.profile
  }),
  insertRemoteTest: vi.fn(async (_userId, test) => ({
    id: `t${remote.tests.length + 1}`,
    ...test,
  })),
  updateRemoteTest: vi.fn(async (_userId, id, test) => ({ id, ...test })),
  deleteRemoteTest: vi.fn(async () => {}),
  upsertRemoteTestByDate: vi.fn(async (_userId, test) => test),
}))

vi.mock('@/utils/backend.js', () => ({ backend: { auth: authMocks } }))
vi.mock('@/services/backendProfileService.js', () => serviceMocks)

describe('SettingsView backup uploads', () => {
  let pinia
  let store
  let uploads

  beforeEach(async () => {
    vi.stubGlobal('__COMMIT_SHA__', 'test')
    vi.stubGlobal('__BUILD_TIME__', new Date().toISOString())
    // The legacy backup UI is hidden by default; these tests cover it with the flag on.
    legacyBackupEnabled.value = true
    remote.profile = null
    remote.tests = []
    authMocks.getSession.mockResolvedValue({
      data: { session: { user: { id: 'u1' } } },
      error: null,
    })
    pinia = createPinia()
    setActivePinia(pinia)
    store = useProfileStore()
    await store.initialize()
    await store.saveProfile({ name: 'Athlete', sex: 'M', dob: '1990-01-01', email: '' })
    await store.appendTest({ date: '2025-01-01', cooper: 10 })

    uploads = []
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, options) => {
      const content = new URLSearchParams(options.body).get('content')
      uploads.push(JSON.parse(Buffer.from(content, 'base64').toString('utf8')))
      return {
        ok: true,
        status: 200,
        statusText: 'OK',
        text: async () => `https://dpaste.com/U${uploads.length}`,
      }
    })
  })

  async function mountView() {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', component: { template: '<div />' } },
        { path: '/settings', component: SettingsView },
      ],
    })
    router.push('/settings')
    await router.isReady()
    const i18n = createI18n({ legacy: false, locale: 'en', messages: { en } })
    return mount(SettingsView, { global: { plugins: [pinia, router, i18n] } })
  }

  function findButton(wrapper, label) {
    return wrapper.findAll('button').find((button) => button.text().includes(label))
  }

  it('shows the URL import without the upload button', async () => {
    const wrapper = await mountView()

    expect(wrapper.text()).toContain(en.settings.backupTitle)
    expect(findButton(wrapper, en.settings.fetchUrl)).toBeTruthy()
    expect(findButton(wrapper, en.settings.backupButton)).toBeUndefined()
  })

  it('pastes the clipboard content into the URL field', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { readText: vi.fn().mockResolvedValue('  https://dpaste.com/ABC123  ') },
    })
    const wrapper = await mountView()

    await wrapper.find(`button[title="${en.settings.pasteUrl}"]`).trigger('click')

    await vi.waitFor(() =>
      expect(wrapper.find('input').element.value).toBe('https://dpaste.com/ABC123'),
    )
  })

  it('reuses the paste when only updatedAt changed', async () => {
    const wrapper = await mountView()
    const qrButton = findButton(wrapper, en.transfer.generateButton)

    await qrButton.trigger('click')
    await vi.waitFor(() => expect(wrapper.vm.generatingQr).toBe(false))
    store.profile.updatedAt = '2030-01-01T00:00:00.000Z'
    await qrButton.trigger('click')
    await vi.waitFor(() => expect(wrapper.vm.generatingQr).toBe(false))

    expect(uploads).toHaveLength(1)
  })

  it('uploads again when the profile data changed', async () => {
    const wrapper = await mountView()
    const qrButton = findButton(wrapper, en.transfer.generateButton)

    await qrButton.trigger('click')
    await vi.waitFor(() => expect(wrapper.vm.generatingQr).toBe(false))
    await store.appendTest({ date: '2025-02-01', cooper: 12 })
    await qrButton.trigger('click')
    await vi.waitFor(() => expect(wrapper.vm.generatingQr).toBe(false))

    expect(uploads).toHaveLength(2)
  })

  it('keeps the cloud URL import visible when the flag is off', async () => {
    legacyBackupEnabled.value = false
    const wrapper = await mountView()

    expect(wrapper.text()).not.toContain(en.transfer.title)
    expect(wrapper.text()).not.toContain(en.settings.fileActionsTitle)
    expect(wrapper.text()).toContain(en.settings.backupTitle)
    expect(findButton(wrapper, en.settings.fetchUrl)).toBeTruthy()
  })
})
