import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { createI18n } from 'vue-i18n'
import en from '@/locales/en.json'
import { useProfileStore } from '@/stores/useProfileStore'
import ProfileView from '@/views/ProfileView.vue'
import ImportConfirmModal from '@/components/ImportConfirmModal.vue'
import QrScannerOverlay from '@/components/QrScannerOverlay.vue'
import { fetchBackup } from '@/services/backup'

vi.mock('@/services/backup.js', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchBackup: vi.fn(),
}))

const scannedUrl = 'https://dpaste.com/ABC123'
const remoteBackup = {
  name: 'Remote Athlete',
  gender: 'F',
  dob: '1990-01-01',
  tests: [{ date: '2025-01-02', cooper: 2000 }],
}

describe('ProfileView transfer', () => {
  let pinia
  let store

  beforeEach(() => {
    localStorage.clear()
    pinia = createPinia()
    setActivePinia(pinia)
    store = useProfileStore()
    fetchBackup.mockResolvedValue({ ok: true, data: remoteBackup })
  })

  async function mountView() {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', component: { template: '<div />' } },
        { path: '/profile', component: ProfileView },
      ],
    })
    router.push('/profile')
    await router.isReady()

    const i18n = createI18n({ legacy: false, locale: 'en', messages: { en } })
    return mount(ProfileView, { global: { plugins: [pinia, router, i18n] } })
  }

  it('remembers the URL of a Backup imported by scanning', async () => {
    const wrapper = await mountView()

    wrapper.findComponent(QrScannerOverlay).vm.$emit('detected', scannedUrl)
    await flushPromises()
    expect(fetchBackup).toHaveBeenCalledWith(scannedUrl)

    wrapper.findComponent(ImportConfirmModal).vm.$emit('confirm')
    await flushPromises()

    expect(store.profile.name).toBe('Remote Athlete')
    expect(store.getLastImportUrl()).toBe(scannedUrl)
  })

  it('rejects a code that is not a URL and keeps the data untouched', async () => {
    const wrapper = await mountView()

    wrapper.findComponent(QrScannerOverlay).vm.$emit('detected', 'just some text')
    await flushPromises()

    expect(fetchBackup).not.toHaveBeenCalled()
    expect(wrapper.findComponent(ImportConfirmModal).props('open')).toBe(false)
    expect(store.hasProfile).toBe(false)
  })
})
