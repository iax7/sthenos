import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { createI18n } from 'vue-i18n'
import en from '@/locales/en.json'
import { useProfileStore } from '@/stores/useProfileStore'
import HomeView from '@/views/HomeView.vue'
import ImportConfirmModal from '@/components/ImportConfirmModal.vue'
import { fetchBackup } from '@/services/backup'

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
  upsertRemoteTestByDate: vi.fn(async (_userId, test) => {
    remote.tests = [...remote.tests.filter((t) => t.date !== test.date), { id: test.date, ...test }]
    return test
  }),
}))

vi.mock('@/utils/backend.js', () => ({ backend: { auth: authMocks } }))
vi.mock('@/services/backendProfileService.js', () => serviceMocks)
vi.mock('@/services/backup.js', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchBackup: vi.fn(),
}))

const importUrl = 'https://dpaste.com/ABC123'
const remoteBackup = {
  name: 'Legacy Athlete',
  gender: 'F',
  dob: '1990-01-01',
  tests: [{ date: '2025-01-02', cooper: 2000 }],
}

describe('HomeView pending import', () => {
  let pinia
  let store

  beforeEach(() => {
    localStorage.clear()
    remote.profile = { name: 'Existing', sex: 'M', dob: '1985-01-01', email: '' }
    remote.tests = []
    authMocks.getSession.mockResolvedValue({
      data: { session: { user: { id: 'u1', email: 'u1@test.com' } } },
      error: null,
    })
    pinia = createPinia()
    setActivePinia(pinia)
    store = useProfileStore()
    fetchBackup.mockResolvedValue({ ok: true, data: remoteBackup })
  })

  async function mountView() {
    await store.initialize()
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', component: HomeView },
        { path: '/tests', component: { template: '<div />' } },
        { path: '/profile', component: { template: '<div />' } },
        { path: '/exercise/:id/edit', component: { template: '<div />' } },
      ],
    })
    router.push('/')
    await router.isReady()
    const i18n = createI18n({ legacy: false, locale: 'en', messages: { en } })
    return mount(HomeView, {
      global: { plugins: [pinia, router, i18n], stubs: { HomeChart: true } },
    })
  }

  it('fetches a pending import once and imports after confirmation', async () => {
    store.savePendingImportUrl(importUrl)
    const wrapper = await mountView()
    await flushPromises()

    expect(fetchBackup).toHaveBeenCalledWith(importUrl)
    const modal = wrapper.findComponent(ImportConfirmModal)
    expect(modal.props('open')).toBe(true)
    expect(modal.props('data')).toEqual(remoteBackup)

    modal.vm.$emit('confirm')
    await flushPromises()

    expect(store.profile.name).toBe('Legacy Athlete')
    expect(store.tests).toHaveLength(1)
  })

  it('does not fetch anything without a pending import', async () => {
    store.saveLastImportUrl(importUrl)
    await mountView()
    await flushPromises()

    expect(fetchBackup).not.toHaveBeenCalled()
  })

  it('picks up a pending import saved while Home is already open', async () => {
    const wrapper = await mountView()
    await flushPromises()

    store.savePendingImportUrl(importUrl)
    await flushPromises()

    expect(fetchBackup).toHaveBeenCalledWith(importUrl)
    expect(wrapper.findComponent(ImportConfirmModal).props('open')).toBe(true)
  })
})
