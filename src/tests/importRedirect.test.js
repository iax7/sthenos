import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const authMocks = vi.hoisted(() => ({ getSession: vi.fn() }))
const serviceMocks = vi.hoisted(() => ({
  fetchRemoteProfile: vi.fn(async () => null),
  fetchRemoteTests: vi.fn(async () => []),
  upsertRemoteProfile: vi.fn(async () => null),
  upsertRemoteTestByDate: vi.fn(async () => null),
}))

vi.mock('@/utils/backend.js', () => ({ backend: { auth: authMocks } }))
vi.mock('@/services/backendProfileService.js', () => serviceMocks)
vi.mock('@/views/HomeView.vue', () => ({ default: { render: () => null } }))

import router from '@/router/index.js'
import { useProfileStore } from '@/stores/useProfileStore.js'

describe('legacy import redirect', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('sends unauthenticated import links to signup and keeps the pending import', async () => {
    authMocks.getSession.mockResolvedValue({ data: { session: null }, error: null })

    await router.push('/import/ABC123')

    expect(router.currentRoute.value.name).toBe('auth-signup')
    expect(useProfileStore().pendingImportUrl).toBe('https://dpaste.com/ABC123')
  })

  it('sends authenticated import links home', async () => {
    authMocks.getSession.mockResolvedValue({
      data: { session: { user: { id: 'u1', email: 'u1@example.com' } } },
      error: null,
    })
    serviceMocks.fetchRemoteProfile.mockResolvedValueOnce({
      name: 'Athlete',
      sex: 'M',
      dob: '1990-01-01',
      email: '',
    })

    await router.push('/import/DEF456')

    expect(router.currentRoute.value.path).toBe('/')
  })
})
