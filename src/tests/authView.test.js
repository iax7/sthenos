import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { createI18n } from 'vue-i18n'
import en from '@/locales/en.json'
import AuthView from '@/views/AuthView.vue'
import { useProfileStore } from '@/stores/useProfileStore.js'
import { useToasts } from '@/composables/useToasts.js'

const authMocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  signIn: { email: vi.fn() },
  signUp: { email: vi.fn() },
  requestPasswordReset: vi.fn(),
}))

const serviceMocks = vi.hoisted(() => ({
  fetchRemoteProfile: vi.fn(),
  fetchRemoteTests: vi.fn(),
  upsertRemoteProfile: vi.fn(),
  insertRemoteTest: vi.fn(),
  updateRemoteTest: vi.fn(),
  deleteRemoteTest: vi.fn(),
  upsertRemoteTestByDate: vi.fn(),
}))

const backupMocks = vi.hoisted(() => ({ fetchBackup: vi.fn() }))

vi.mock('@/utils/backend.js', () => ({ backend: { auth: authMocks } }))
vi.mock('@/services/backendProfileService.js', () => serviceMocks)
vi.mock('@/services/backup.js', () => backupMocks)

describe('AuthView', () => {
  let pinia

  beforeEach(() => {
    authMocks.getSession.mockResolvedValue({ data: { session: null }, error: null })
    authMocks.signIn.email.mockReset()
    backupMocks.fetchBackup.mockReset()
    useToasts().toasts.value = []
    pinia = createPinia()
    setActivePinia(pinia)
  })

  async function mountView(path = '/auth') {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/auth', name: 'auth', component: AuthView },
        { path: '/auth/new', name: 'auth-signup', component: AuthView },
        { path: '/auth/forgot', name: 'auth-forgot', component: AuthView },
      ],
    })
    await router.push(path)
    await router.isReady()
    const i18n = createI18n({ legacy: false, locale: 'en', messages: { en } })
    return mount(AuthView, { global: { plugins: [pinia, router, i18n] } })
  }

  it('shows password requirements only when the ? button is pressed', async () => {
    const wrapper = await mountView()

    const signUpToggle = wrapper.findAll('button').find((b) => b.text() === en.auth.signUpAction)
    await signUpToggle.trigger('click')
    await vi.waitFor(() => expect(wrapper.vm.$route.name).toBe('auth-signup'))
    await wrapper.find('input[type="password"]').setValue('secret')

    const checks = wrapper
      .findAll('[aria-hidden="true"]')
      .find((el) => el.text().includes(en.auth.checkNumber))
    expect(checks.text()).toContain(en.auth.checkNumber)
    expect(checks.classes()).toContain('grid-rows-[0fr]')

    const toggle = wrapper.find(`button[aria-label="${en.auth.passwordRequirements}"]`)
    expect(toggle.attributes('aria-expanded')).toBe('false')

    await toggle.trigger('click')

    expect(toggle.attributes('aria-expanded')).toBe('true')
    expect(wrapper.find('.grid-rows-\\[1fr\\]').text()).toContain(en.auth.checkNumber)
  })

  it('toggles password visibility', async () => {
    const wrapper = await mountView()
    const input = () => wrapper.find('input[autocomplete="current-password"]')

    expect(input().attributes('type')).toBe('password')
    await wrapper.find(`button[aria-label="${en.auth.showPassword}"]`).trigger('click')
    expect(input().attributes('type')).toBe('text')
    await wrapper.find(`button[aria-label="${en.auth.hidePassword}"]`).trigger('click')
    expect(input().attributes('type')).toBe('password')
  })

  it('requires the backend minimum password length', async () => {
    const wrapper = await mountView()
    await wrapper.find('input[type="email"]').setValue('user@example.com')

    const submit = wrapper.find('button[type="submit"]')
    await wrapper.find('input[type="password"]').setValue('1234567')
    expect(submit.attributes('disabled')).toBeDefined()

    await wrapper.find('input[type="password"]').setValue('12345678')
    expect(submit.attributes('disabled')).toBeUndefined()
  })

  it('prefills sign-up fields from a pending import backup', async () => {
    backupMocks.fetchBackup.mockResolvedValue({
      ok: true,
      data: {
        name: 'Legacy Athlete',
        gender: 'F',
        dob: '1990-01-01',
        email: 'legacy@example.com',
        tests: [],
      },
    })
    const store = useProfileStore()
    store.savePendingImportUrl('https://dpaste.com/ABC123')

    const wrapper = await mountView('/auth/new')
    await vi.waitFor(() =>
      expect(wrapper.find(`input[placeholder="${en.profile.namePlaceholder}"]`).element.value).toBe(
        'Legacy Athlete',
      ),
    )

    expect(backupMocks.fetchBackup).toHaveBeenCalledWith('https://dpaste.com/ABC123')
    expect(wrapper.find('input[type="radio"][value="F"]').element.checked).toBe(true)
    expect(wrapper.find('input[type="date"]').element.value).toBe('1990-01-01')
    expect(wrapper.find('input[type="email"]').element.value).toBe('legacy@example.com')
    expect(store.pendingImportUrl).toBe('https://dpaste.com/ABC123')
  })

  it('explains that an existing email should use the reset flow', async () => {
    authMocks.signIn.email.mockResolvedValue({
      error: { code: 'user_already_exists', message: 'User already exists. Use another email.' },
    })
    const wrapper = await mountView()
    await wrapper.find('input[type="email"]').setValue('user@example.com')
    await wrapper.find('input[type="password"]').setValue('12345678')
    await wrapper.find('form').trigger('submit.prevent')

    await vi.waitFor(() =>
      expect(useToasts().toasts.value.map((toast) => toast.message)).toContain(en.auth.emailTaken),
    )
  })
})
