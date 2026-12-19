import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { createI18n } from 'vue-i18n'
import en from '@/locales/en.json'
import ResetPasswordView from '@/views/ResetPasswordView.vue'

const authMocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  resetPassword: vi.fn(),
}))

const serviceMocks = vi.hoisted(() => ({
  fetchRemoteProfile: vi.fn(),
  fetchRemoteTests: vi.fn(),
  upsertRemoteProfile: vi.fn(),
  insertRemoteTest: vi.fn(),
  updateRemoteTest: vi.fn(),
  deleteRemoteTest: vi.fn(),
  upsertRemoteTestByDate: vi.fn(),
  clearRemoteProfile: vi.fn(),
}))

vi.mock('@/utils/backend.js', () => ({ backend: { auth: authMocks } }))
vi.mock('@/services/backendProfileService.js', () => serviceMocks)

describe('ResetPasswordView', () => {
  let pinia

  beforeEach(() => {
    authMocks.getSession.mockResolvedValue({ data: { session: null }, error: null })
    authMocks.resetPassword.mockResolvedValue({ error: null })
    window.history.replaceState({}, '', '/')
    pinia = createPinia()
    setActivePinia(pinia)
  })

  async function mountView() {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/reset-password', name: 'reset-password', component: ResetPasswordView },
        { path: '/auth', name: 'auth', component: { template: '<div />' } },
      ],
    })
    await router.push('/reset-password')
    await router.isReady()
    const i18n = createI18n({ legacy: false, locale: 'en', messages: { en } })
    return {
      wrapper: mount(ResetPasswordView, { global: { plugins: [pinia, router, i18n] } }),
      router,
    }
  }

  it('completes the reset with the token appended before the hash', async () => {
    window.history.replaceState({}, '', '/?token=abc123#/reset-password')
    const { wrapper, router } = await mountView()

    await wrapper.find('input[type="password"]').setValue('new-secret')
    await wrapper.find('form').trigger('submit.prevent')
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('auth'))

    expect(authMocks.resetPassword).toHaveBeenCalledWith({
      token: 'abc123',
      newPassword: 'new-secret',
    })
    expect(window.location.search).toBe('')
  })

  it('shows an invalid link message when the token is missing', async () => {
    const { wrapper } = await mountView()

    expect(wrapper.text()).toContain(en.auth.resetLinkInvalid)
    expect(wrapper.find('form').exists()).toBe(false)
  })
})
