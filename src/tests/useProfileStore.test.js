import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { migrateProfile, normalizeProfile, useProfileStore } from '@/stores/useProfileStore.js'

const authMocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  signIn: vi.fn(),
  signUp: vi.fn(),
  signOut: vi.fn(),
  requestPasswordReset: vi.fn(),
  resetPassword: vi.fn(),
  token: vi.fn(),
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

vi.mock('@/utils/backend.js', () => ({
  backend: {
    auth: {
      getSession: authMocks.getSession,
      signIn: { email: authMocks.signIn },
      signUp: { email: authMocks.signUp },
      signOut: authMocks.signOut,
      requestPasswordReset: authMocks.requestPasswordReset,
      resetPassword: authMocks.resetPassword,
      token: authMocks.token,
    },
  },
}))

vi.mock('@/services/backendProfileService.js', () => ({
  fetchRemoteProfile: serviceMocks.fetchRemoteProfile,
  fetchRemoteTests: serviceMocks.fetchRemoteTests,
  upsertRemoteProfile: serviceMocks.upsertRemoteProfile,
  insertRemoteTest: serviceMocks.insertRemoteTest,
  updateRemoteTest: serviceMocks.updateRemoteTest,
  deleteRemoteTest: serviceMocks.deleteRemoteTest,
  upsertRemoteTestByDate: serviceMocks.upsertRemoteTestByDate,
}))

describe('useProfileStore (Amplify)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
    vi.clearAllMocks()

    authMocks.getSession.mockResolvedValue({ data: { session: null }, error: null })
    authMocks.signIn.mockResolvedValue({ error: null })
    authMocks.signUp.mockResolvedValue({ error: null })
    authMocks.signOut.mockResolvedValue({ error: null })
    authMocks.requestPasswordReset.mockResolvedValue({ error: null })
    authMocks.resetPassword.mockResolvedValue({ error: null })
    authMocks.token.mockResolvedValue({ data: { token: 'user-jwt' }, error: null })

    serviceMocks.fetchRemoteProfile.mockResolvedValue(null)
    serviceMocks.fetchRemoteTests.mockResolvedValue([])
    serviceMocks.upsertRemoteProfile.mockImplementation(async (_userId, profile) => profile)
    serviceMocks.insertRemoteTest.mockImplementation(async (_userId, test) => ({
      id: '1',
      ...test,
    }))
    serviceMocks.updateRemoteTest.mockImplementation(async (_userId, testId, test) => ({
      id: testId,
      ...test,
    }))
    serviceMocks.deleteRemoteTest.mockResolvedValue(undefined)
    serviceMocks.upsertRemoteTestByDate.mockImplementation(async (_userId, test) => ({
      id: 'sync',
      ...test,
    }))
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('initializes without user session', async () => {
    const store = useProfileStore()
    await store.initialize()
    expect(store.isAuthenticated).toBe(false)
    expect(store.profile).toBeNull()
    expect(store.tests).toEqual([])
  })

  it('loads remote profile and tests with active session', async () => {
    authMocks.getSession.mockResolvedValue({
      data: { session: { user: { id: 'u1' } } },
      error: null,
    })
    serviceMocks.fetchRemoteProfile.mockResolvedValue({
      name: 'Ana',
      sex: 'F',
      dob: '1995-01-01',
      email: '',
    })
    serviceMocks.fetchRemoteTests.mockResolvedValue([{ id: '2', date: '2025-02-01', cooper: 1 }])

    const store = useProfileStore()
    await store.initialize()

    expect(store.isAuthenticated).toBe(true)
    expect(store.profile.name).toBe('Ana')
    expect(store.tests).toHaveLength(1)
  })

  it('saves profile remotely', async () => {
    authMocks.getSession.mockResolvedValue({
      data: { session: { user: { id: 'u1' } } },
      error: null,
    })
    const store = useProfileStore()
    await store.initialize()

    await store.saveProfile({
      name: 'Taylor',
      sex: 'm',
      dob: '1990-01-01',
      email: ' test@mail.com ',
    })
    expect(serviceMocks.upsertRemoteProfile).toHaveBeenCalledTimes(1)
    expect(store.profile.sex).toBe('M')
  })

  it('creates, updates and deletes tests by id', async () => {
    authMocks.getSession.mockResolvedValue({
      data: { session: { user: { id: 'u1' } } },
      error: null,
    })
    const store = useProfileStore()
    await store.initialize()

    const created = await store.appendTest({
      date: '2025-01-01',
      pullup: { reps: 2, version: 'c' },
      pushup: { reps: 3, version: 'c' },
      squats: { reps: 4, version: 'c' },
      vups: { reps: 5, version: 'c' },
      burpees: { reps: 6, version: 'c' },
      cooper: 7,
    })
    expect(created.id).toBe('1')
    expect(store.tests).toHaveLength(1)

    await store.updateTest('1', {
      ...created,
      cooper: 10,
    })
    expect(serviceMocks.updateRemoteTest).toHaveBeenCalledWith(
      'u1',
      '1',
      expect.objectContaining({ cooper: 10 }),
    )

    const deleted = await store.deleteTest('1')
    expect(deleted).toBe(true)
    expect(store.tests).toEqual([])
  })

  it('deletes the account through the function and clears the session', async () => {
    vi.stubEnv('VITE_DELETE_ACCOUNT_URL', 'https://fn.example/delete-account')
    authMocks.getSession.mockResolvedValue({
      data: { session: { user: { id: 'u1' } } },
      error: null,
    })
    serviceMocks.fetchRemoteProfile.mockResolvedValue({
      name: 'Ana',
      sex: 'F',
      dob: '1995-01-01',
      email: '',
    })
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue({ ok: true, json: async () => ({ success: true }) })
    localStorage.setItem('user_profile_v1', JSON.stringify({ name: 'Local' }))

    const store = useProfileStore()
    await store.initialize()
    await store.deleteAccount()

    expect(fetchSpy).toHaveBeenCalledWith('https://fn.example/delete-account', {
      method: 'POST',
      headers: { Authorization: 'Bearer user-jwt' },
    })
    expect(authMocks.signOut).toHaveBeenCalled()
    expect(store.isAuthenticated).toBe(false)
    expect(store.profile).toBeNull()
    expect(store.tests).toEqual([])
    expect(localStorage.getItem('user_profile_v1')).toBeNull()
    fetchSpy.mockRestore()
  })

  it('rejects invalid profile import structure', async () => {
    authMocks.getSession.mockResolvedValue({
      data: { session: { user: { id: 'u1' } } },
      error: null,
    })
    const store = useProfileStore()
    await store.initialize()
    const result = await store.importProfile({ name: 'X', sex: 'Z', dob: '1990-01-01' })
    expect(result.ok).toBe(false)
  })

  it('persists import URL helper', () => {
    const store = useProfileStore()
    store.saveLastImportUrl('  https://example.com/profile.json ')
    expect(store.getLastImportUrl()).toBe('https://example.com/profile.json')
    store.clearLastImportUrl()
    expect(store.getLastImportUrl()).toBeNull()
  })

  it('stores a pending import URL and consumes it once', () => {
    const store = useProfileStore()
    store.savePendingImportUrl('  https://dpaste.com/ABC123 ')

    expect(store.getLastImportUrl()).toBe('https://dpaste.com/ABC123')
    expect(store.consumePendingImportUrl()).toBe('https://dpaste.com/ABC123')
    expect(store.consumePendingImportUrl()).toBeNull()
    expect(store.getLastImportUrl()).toBe('https://dpaste.com/ABC123')
  })

  it('clears a pending import when the saved URL is cleared', () => {
    const store = useProfileStore()
    store.savePendingImportUrl('https://dpaste.com/ABC123')

    store.clearLastImportUrl()

    expect(store.consumePendingImportUrl()).toBeNull()
    expect(store.getLastImportUrl()).toBeNull()
  })

  it('caches the upload URL with its payload hash', () => {
    const store = useProfileStore()
    store.saveImportCache('https://dpaste.com/ABC123', 'sha-of-payload')
    expect(store.getImportCache()).toMatchObject({
      url: 'https://dpaste.com/ABC123',
      hash: 'sha-of-payload',
    })

    store.clearLastImportUrl()
    expect(store.getImportCache()).toBeNull()
  })

  it('seeds the Account profile and tests from local legacy data on first login', async () => {
    localStorage.setItem('user_profile_v1', JSON.stringify({ name: 'Ana', gender: 'M', age: 30 }))
    localStorage.setItem(
      'user_tests_v1',
      JSON.stringify([{ date: '2025-01-15', pullup: 10, cooper: 7 }]),
    )

    authMocks.getSession.mockResolvedValue({
      data: { session: { user: { id: 'u1' } } },
      error: null,
    })

    const store = useProfileStore()
    await store.initialize()

    expect(serviceMocks.upsertRemoteProfile).toHaveBeenCalledWith(
      'u1',
      expect.objectContaining({
        name: 'Ana',
        sex: 'M',
        dob: `${new Date().getFullYear() - 30}-01-01`,
      }),
    )
    expect(serviceMocks.upsertRemoteTestByDate).toHaveBeenCalled()
    expect(localStorage.getItem('user_profile_v1')).toBeNull()
    expect(localStorage.getItem('user_tests_v1')).toBeNull()
  })

  it('marks the store offline when auth is unavailable, and recovers on retry', async () => {
    authMocks.getSession.mockRejectedValue(new Error('Network Error'))

    const store = useProfileStore()
    await expect(store.initialize()).rejects.toThrow('Network Error')
    expect(store.offline).toBe(true)

    authMocks.getSession.mockResolvedValue({ data: { session: null }, error: null })
    await store.retry()
    expect(store.offline).toBe(false)
    expect(store.initialized).toBe(true)
  })

  it('keeps the store offline when retry fails', async () => {
    authMocks.getSession.mockRejectedValue(new Error('Network Error'))

    const store = useProfileStore()
    await expect(store.initialize()).rejects.toThrow('Network Error')
    await expect(store.retry()).rejects.toThrow('Network Error')
    expect(store.offline).toBe(true)
  })

  it('marks the store offline when a session refresh fails to load remote data', async () => {
    const store = useProfileStore()
    await store.initialize()

    authMocks.getSession.mockResolvedValue({
      data: { session: { user: { id: 'u1' } } },
      error: null,
    })
    serviceMocks.fetchRemoteProfile.mockRejectedValue(new Error('Network Error'))
    await store.refreshSession()
    expect(store.offline).toBe(true)
  })

  it('returns { ok: false, error } when a remote import fails', async () => {
    authMocks.getSession.mockResolvedValue({
      data: { session: { user: { id: 'u1' } } },
      error: null,
    })
    const store = useProfileStore()
    await store.initialize()

    serviceMocks.upsertRemoteProfile.mockRejectedValue(new Error('Boom'))
    const result = await store.importProfile({ name: 'Ana', sex: 'M', dob: '1990-01-01' })
    expect(result.ok).toBe(false)
    expect(result.error).toBe('Boom')
  })

  it('imports a legacy profile that only carries gender', async () => {
    authMocks.getSession.mockResolvedValue({
      data: { session: { user: { id: 'u1' } } },
      error: null,
    })
    const store = useProfileStore()
    await store.initialize()

    const result = await store.importProfile({ name: 'Ana', gender: 'M', dob: '1990-01-01' })
    expect(result.ok).toBe(true)
    expect(serviceMocks.upsertRemoteProfile).toHaveBeenCalledWith(
      'u1',
      expect.objectContaining({ sex: 'M' }),
    )
  })

  it('seeds the Account from the sign-up form once the email is confirmed', async () => {
    authMocks.signUp.mockResolvedValue({ data: { session: null }, error: null })
    const store = useProfileStore()
    await store.initialize()

    await store.signUp('ana@test.com', 'secret123', { name: 'Ana', sex: 'F', dob: '1990-01-01' })
    expect(serviceMocks.upsertRemoteProfile).not.toHaveBeenCalled()

    authMocks.getSession.mockResolvedValue({
      data: { session: { user: { id: 'u1' } } },
      error: null,
    })
    await store.refreshSession()
    expect(serviceMocks.upsertRemoteProfile).toHaveBeenCalledWith(
      'u1',
      expect.objectContaining({ name: 'Ana', sex: 'F', dob: '1990-01-01' }),
    )
  })

  it('requests a password reset email with the reset route as redirect', async () => {
    const store = useProfileStore()

    await store.requestPasswordReset('ana@test.com')

    expect(authMocks.requestPasswordReset).toHaveBeenCalledWith({
      email: 'ana@test.com',
      redirectTo: expect.stringMatching(/#\/reset-password$/),
    })
  })

  it('uses the published URL for reset requests made from a local origin', async () => {
    vi.stubEnv('VITE_ABSOLUTE_URL', 'https://iax7.github.io/sthenos')
    const store = useProfileStore()

    await store.requestPasswordReset('ana@test.com')

    expect(authMocks.requestPasswordReset).toHaveBeenCalledWith({
      email: 'ana@test.com',
      redirectTo: 'https://iax7.github.io/sthenos/#/reset-password',
    })
  })

  it('resets the password and clears the local session', async () => {
    authMocks.getSession.mockResolvedValue({
      data: { session: { user: { id: 'u1' } } },
      error: null,
    })
    const store = useProfileStore()
    await store.initialize()
    expect(store.isAuthenticated).toBe(true)

    await store.resetPassword('reset-token', 'new-secret')

    expect(authMocks.resetPassword).toHaveBeenCalledWith({
      token: 'reset-token',
      newPassword: 'new-secret',
    })
    expect(store.session).toBeNull()
    expect(store.profile).toBeNull()
    expect(store.tests).toEqual([])
  })

  it('throws DUPLICATE_DATE when appending a Test on an existing date', async () => {
    authMocks.getSession.mockResolvedValue({
      data: { session: { user: { id: 'u1' } } },
      error: null,
    })
    serviceMocks.fetchRemoteTests.mockResolvedValue([{ id: '1', date: '2025-01-15' }])

    const store = useProfileStore()
    await store.initialize()

    await expect(
      store.appendTest({ date: '2025-01-15', pullup: { reps: 5, version: 'c' }, cooper: 0 }),
    ).rejects.toMatchObject({ code: 'DUPLICATE_DATE' })
  })
})

describe('profile normalization helpers', () => {
  it('normalizes profile fields', () => {
    const normalized = normalizeProfile({
      name: '  Ana ',
      sex: ' f ',
      dob: ' 1990-01-01 ',
      email: '  ana@test.com ',
    })
    expect(normalized).toMatchObject({
      name: 'Ana',
      sex: 'F',
      dob: '1990-01-01',
      email: 'ana@test.com',
    })
  })

  it('migrates legacy age to dob', () => {
    const migrated = migrateProfile({ name: 'Ana', sex: 'F', age: 30, tests: [] })
    expect(migrated).not.toHaveProperty('age')
    expect(migrated).not.toHaveProperty('tests')
    expect(migrated.dob).toBe(`${new Date().getFullYear() - 30}-01-01`)
  })

  it('maps a legacy gender field to the canonical sex field', () => {
    const normalized = normalizeProfile({ name: 'Ana', gender: 'M', dob: '1990-01-01' })
    expect(normalized.sex).toBe('M')
    expect(normalized).not.toHaveProperty('gender')
  })
})
