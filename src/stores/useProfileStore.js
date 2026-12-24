import { ref, computed } from 'vue'
import { defineStore } from 'pinia'
import { backend } from '@/utils/backend.js'
import {
  deleteRemoteTest,
  fetchRemoteProfile,
  fetchRemoteTests,
  insertRemoteTest,
  updateRemoteTest,
  upsertRemoteProfile,
  upsertRemoteTestByDate,
} from '@/services/backendProfileService.js'

const PROFILE_STORAGE_KEY = 'user_profile_v1'
const TESTS_STORAGE_KEY = 'user_tests_v1'
const URL_STORAGE_KEY = 'profile_import_url'
const PENDING_IMPORT_STORAGE_KEY = 'profile_import_pending_v1'
const CACHE_STORAGE_KEY = 'profile_import_cache_v1'
const MIGRATION_STORAGE_KEY = 'supabase_migrated_v1'
const VALID_SEXES = ['M', 'F']

// Matches the backend's default emailAndPassword.minPasswordLength.
export const MIN_PASSWORD_LENGTH = 8

export function createTestMetric(reps, version) {
  const repetitions = Number(reps) || 0
  const ver = (version || '').trim()
  return { reps: repetitions, version: ver }
}

function pickTestFields(partial) {
  return {
    pullup: partial.pullup,
    pushup: partial.pushup,
    squats: partial.squats,
    vups: partial.vups,
    burpees: partial.burpees,
    cooper: Number(partial.cooper) || 0,
  }
}

function readJSON(key) {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return null
    return JSON.parse(raw)
  } catch {
    return null
  }
}

function clearLocalData() {
  localStorage.removeItem(PROFILE_STORAGE_KEY)
  localStorage.removeItem(TESTS_STORAGE_KEY)
}

export function migrateProfile(data) {
  const migrated = { ...data }
  if ((!migrated.dob || typeof migrated.dob !== 'string') && migrated.age) {
    const rawAge = Number(migrated.age)
    if (!isNaN(rawAge) && rawAge > 0) {
      migrated.dob = `${new Date().getFullYear() - rawAge}-01-01`
    }
  }
  delete migrated.age
  delete migrated.tests
  return migrated
}

export function normalizeProfile(data) {
  return {
    name: (typeof data.name === 'string' ? data.name : '').trim(),
    sex: (typeof data.sex === 'string'
      ? data.sex
      : typeof data.gender === 'string'
        ? data.gender
        : ''
    )
      .toUpperCase()
      .trim(),
    email: (typeof data.email === 'string' ? data.email : '').trim(),
    dob: (typeof data.dob === 'string' ? data.dob : '').trim(),
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : null,
  }
}

function normalizeTests(input) {
  if (!Array.isArray(input)) return []
  return input.map((t, index) => ({
    id: t?.id ? String(t.id) : `legacy-${index}-${t?.date || ''}`,
    date: typeof t?.date === 'string' ? t.date : new Date().toISOString().slice(0, 10),
    pullup: t?.pullup || createTestMetric(0, 'c'),
    pushup: t?.pushup || createTestMetric(0, 'c'),
    squats: t?.squats || createTestMetric(0, 'c'),
    vups: t?.vups || createTestMetric(0, 'c'),
    burpees: t?.burpees || createTestMetric(0, 'c'),
    cooper: Number(t?.cooper) || 0,
  }))
}

export function normalizeLegacyProfile(data) {
  return normalizeProfile(migrateProfile(data || {}))
}

function readLegacyLocalData() {
  const profileData = readJSON(PROFILE_STORAGE_KEY)
  const testsData = readJSON(TESTS_STORAGE_KEY)

  const legacyProfile = profileData ? normalizeLegacyProfile(profileData) : null
  const fromSeparated = normalizeTests(testsData)
  const fromEmbedded = normalizeTests(profileData?.tests)
  const tests = fromSeparated.length > 0 ? fromSeparated : fromEmbedded

  return { profile: legacyProfile, tests }
}

function isValidProfileShape(data) {
  if (!data || typeof data !== 'object') return false
  if (typeof data.name !== 'string') return false
  if (!VALID_SEXES.includes(String(data.sex || data.gender).toUpperCase())) return false
  if (data.tests && !Array.isArray(data.tests)) return false
  return true
}

export const useProfileStore = defineStore('userStore', () => {
  const profile = ref(null)
  const tests = ref([])
  const session = ref(null)
  const initialized = ref(false)
  const pendingImportUrl = ref(
    typeof window !== 'undefined' ? localStorage.getItem(PENDING_IMPORT_STORAGE_KEY) : null,
  )

  const hasProfile = computed(() => profile.value !== null && !!profile.value.name)
  const isAuthenticated = computed(() => !!session.value?.user)
  const offline = ref(false)

  async function readSession() {
    const { data, error } = await backend.auth.getSession()
    if (error) throw error
    return data?.session || null
  }

  function requireUserId() {
    const userId = session.value?.user?.id
    if (!userId) throw new Error('Authentication required.')
    return userId
  }

  function sortTests() {
    tests.value.sort((a, b) => String(a.date).localeCompare(String(b.date)))
  }

  async function loadRemoteData() {
    const userId = requireUserId()
    const remoteProfile = await fetchRemoteProfile(userId)
    profile.value = remoteProfile
      ? { ...remoteProfile, email: session.value?.user?.email || '' }
      : remoteProfile
    tests.value = await fetchRemoteTests(userId)
    sortTests()
  }

  async function migrateLocalDataIfNeeded() {
    if (localStorage.getItem(MIGRATION_STORAGE_KEY)) return
    const { profile: localProfile, tests: localTests } = readLegacyLocalData()
    if (localTests.length === 0 && !localProfile?.name) {
      localStorage.setItem(MIGRATION_STORAGE_KEY, 'done')
      return
    }

    const userId = requireUserId()
    if (localProfile?.name) {
      await upsertRemoteProfile(userId, localProfile)
    }
    for (const test of localTests) {
      await upsertRemoteTestByDate(userId, test)
    }

    clearLocalData()
    localStorage.setItem(MIGRATION_STORAGE_KEY, 'done')
  }

  async function syncOnline() {
    await migrateLocalDataIfNeeded()
    await loadRemoteData()
  }

  async function initialize() {
    if (initialized.value) return
    try {
      session.value = await readSession()

      if (session.value?.user) {
        await syncOnline()
      }

      offline.value = false
      initialized.value = true
    } catch (err) {
      // Fail-soft: record that the backend is unreachable so the UI can show an
      // offline state and offer a retry, instead of a hard crash or blank screen.
      offline.value = true
      throw err
    }
  }

  /**
   * Re-read the session when the tab becomes visible again. The backend SDK has
   * no auth-state subscription, so this is how an expired session, or one
   * signed out in another tab, reaches the store.
   */
  async function refreshSession() {
    if (!initialized.value) return
    try {
      const nextSession = await readSession()
      const previousId = session.value?.user?.id || null
      const nextId = nextSession?.user?.id || null
      if (previousId === nextId && previousId) return

      session.value = nextSession
      if (nextId) {
        await syncOnline()
      } else {
        profile.value = null
        tests.value = []
      }
      offline.value = false
    } catch {
      offline.value = true
    }
  }

  async function retry() {
    initialized.value = false
    await initialize()
  }

  async function signIn(email, password) {
    const { error } = await backend.auth.signIn.email({ email, password })
    if (error) throw error

    session.value = await readSession()
    try {
      await syncOnline()
    } catch {
      offline.value = true
    }
  }

  async function signUp(email, password, profileData) {
    const { data, error } = await backend.auth.signUp.email({
      email,
      password,
      name: profileData?.name || email,
    })
    if (error) throw error

    // Persist the sign-up profile so it seeds the Account once a session is
    // available — immediately on autoconfirm, or when email confirmation fires.
    if (profileData?.name) {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profileData))
    }

    if (data?.session) {
      session.value = await readSession()
      // Reset migration flag so the local profile + tests are picked up for this new account
      localStorage.removeItem(MIGRATION_STORAGE_KEY)
      try {
        await syncOnline()
      } catch {
        offline.value = true
      }
      // Seed the form profile only when migration brought nothing in
      if (profileData && !profile.value?.name) {
        await saveProfile({ ...profileData, email })
      }
    }
  }

  async function signOut() {
    const { error } = await backend.auth.signOut()
    if (error) throw error
    session.value = null
    profile.value = null
    tests.value = []
  }

  async function requestPasswordReset(email) {
    const origin = window.location.origin
    const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(:\d+)?$/.test(origin)
    // The deployed backend firewall rejects request bodies containing loopback URLs,
    // so local dev requests point the emailed link at the published site.
    const base =
      isLocal && import.meta.env.VITE_ABSOLUTE_URL
        ? import.meta.env.VITE_ABSOLUTE_URL
        : `${origin}${import.meta.env.BASE_URL}`
    const redirectTo = `${base.replace(/\/$/, '')}/#/reset-password`
    const { error } = await backend.auth.requestPasswordReset({ email, redirectTo })
    if (error) throw error
  }

  async function resetPassword(token, newPassword) {
    const { error } = await backend.auth.resetPassword({ token, newPassword })
    if (error) throw error
    session.value = null
    profile.value = null
    tests.value = []
  }

  async function loadProfile() {
    if (!isAuthenticated.value) return null
    await loadRemoteData()
    return profile.value
  }

  async function saveProfile(data) {
    const userId = requireUserId()
    const normalized = normalizeProfile(data)
    normalized.updatedAt = new Date().toISOString()
    const saved = await upsertRemoteProfile(userId, normalized)
    profile.value = { ...saved, email: session.value?.user?.email || '' }
    return saved
  }

  async function deleteAccount() {
    const url = import.meta.env.VITE_DELETE_ACCOUNT_URL
    if (!url) throw new Error('Account deletion is not configured.')
    const { data, error } = await backend.auth.token()
    if (error) throw error
    const token = data?.token
    if (!token) throw new Error('Authentication required.')

    const response = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    })
    if (!response.ok) {
      const body = await response.json().catch(() => null)
      throw new Error(body?.error || 'Could not delete account.')
    }

    profile.value = null
    tests.value = []
    clearLocalData()
    try {
      await backend.auth.signOut()
    } catch {
      // The Account is already gone; clear the local session even if sign-out fails.
    }
    session.value = null
  }

  function resolveTest(identifier) {
    const id = String(identifier)
    return tests.value.find((t) => t.id === id) || null
  }

  async function appendTest(partial) {
    const entry = {
      date: typeof partial.date === 'string' ? partial.date : new Date().toISOString().slice(0, 10),
      ...pickTestFields(partial),
    }
    if (tests.value.some((t) => t.date === entry.date)) {
      const err = new Error('A Test already exists for this date.')
      err.code = 'DUPLICATE_DATE'
      throw err
    }
    const inserted = await insertRemoteTest(requireUserId(), entry)
    tests.value.push(inserted)
    sortTests()
    if (profile.value) await saveProfile(profile.value)
    return inserted
  }

  async function updateTest(identifier, partial) {
    const target = resolveTest(identifier)
    if (!target) return null
    const updatedPayload = {
      date: typeof partial.date === 'string' ? partial.date : target.date,
      ...pickTestFields(partial),
    }
    const updated = await updateRemoteTest(requireUserId(), target.id, updatedPayload)
    const index = tests.value.findIndex((t) => t.id === target.id)
    if (index >= 0) tests.value.splice(index, 1, updated)
    sortTests()
    if (profile.value) await saveProfile(profile.value)
    return updated
  }

  async function deleteTest(identifier) {
    const target = resolveTest(identifier)
    if (!target) return false
    await deleteRemoteTest(requireUserId(), target.id)
    tests.value = tests.value.filter((t) => t.id !== target.id)
    if (profile.value) await saveProfile(profile.value)
    return true
  }

  function exportProfile() {
    const data = profile.value
      ? { ...profile.value, tests: tests.value }
      : { name: '', sex: '', dob: '', email: '', tests: [] }
    return JSON.stringify(data, null, 2)
  }

  async function importProfile(data) {
    if (!isValidProfileShape(data)) {
      return { ok: false, error: 'Invalid profile structure' }
    }
    const currentUpdatedAt = profile.value?.updatedAt || null
    const incomingUpdatedAt = data.updatedAt || null
    const isOlder = currentUpdatedAt && incomingUpdatedAt && incomingUpdatedAt < currentUpdatedAt

    const importedTests = Array.isArray(data.tests)
      ? data.tests.map((t) => ({
          date: typeof t.date === 'string' ? t.date : new Date().toISOString().slice(0, 10),
          ...pickTestFields(t),
        }))
      : []

    const migrated = migrateProfile(data)
    const normalized = normalizeProfile(migrated)
    normalized.updatedAt = new Date().toISOString()

    try {
      const savedProfile = await upsertRemoteProfile(requireUserId(), normalized)
      for (const test of importedTests) {
        await upsertRemoteTestByDate(requireUserId(), test)
      }
      await loadRemoteData()
      return { ok: true, profile: savedProfile, isOlder: !!isOlder }
    } catch (error) {
      return { ok: false, error: error?.message || 'Failed to import profile' }
    }
  }

  async function importProfileFromUrl(url) {
    try {
      const response = await fetch(url)
      if (!response.ok) {
        return { ok: false, error: `HTTP ${response.status}: ${response.statusText}` }
      }
      const data = await response.json()
      const result = await importProfile(data)
      if (result.ok) saveLastImportUrl(url)
      return result
    } catch (err) {
      return { ok: false, error: err.message || 'Failed to fetch profile' }
    }
  }

  function getLegacyProfile() {
    return readLegacyLocalData().profile
  }

  function saveLastImportUrl(url) {
    if (typeof window !== 'undefined' && url && url.trim()) {
      localStorage.setItem(URL_STORAGE_KEY, url.trim())
    }
  }

  function getLastImportUrl() {
    if (typeof window === 'undefined') return null
    return localStorage.getItem(URL_STORAGE_KEY)
  }

  function clearLastImportUrl() {
    if (typeof window !== 'undefined') {
      localStorage.removeItem(URL_STORAGE_KEY)
      localStorage.removeItem(CACHE_STORAGE_KEY)
    }
    clearPendingImportUrl()
  }

  /**
   * Store a URL captured from an import link so Home can offer the import
   * once an Account is signed in.
   * @param {string} url
   */
  function savePendingImportUrl(url) {
    const trimmed = (url || '').trim()
    if (!trimmed) return
    saveLastImportUrl(trimmed)
    if (typeof window !== 'undefined') localStorage.setItem(PENDING_IMPORT_STORAGE_KEY, trimmed)
    pendingImportUrl.value = trimmed
  }

  function clearPendingImportUrl() {
    if (typeof window !== 'undefined') localStorage.removeItem(PENDING_IMPORT_STORAGE_KEY)
    pendingImportUrl.value = null
  }

  /**
   * Read and clear the pending import so it is handled only once.
   * @returns {string|null}
   */
  function consumePendingImportUrl() {
    const url = pendingImportUrl.value
    clearPendingImportUrl()
    return url
  }

  /**
   * Remember which Backup URL belongs to which payload, so an unchanged
   * profile can be shared again without uploading it twice.
   * @param {string} url
   * @param {string|null} hash
   */
  function saveImportCache(url, hash) {
    if (typeof window === 'undefined' || !url) return
    localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify({ url, hash, at: Date.now() }))
  }

  /**
   * @returns {{url: string, hash: string|null, at: number}|null}
   */
  function getImportCache() {
    const cache = readJSON(CACHE_STORAGE_KEY)
    return cache && typeof cache === 'object' && typeof cache.url === 'string' ? cache : null
  }

  return {
    profile,
    tests,
    session,
    initialized,
    offline,
    pendingImportUrl,
    hasProfile,
    isAuthenticated,
    initialize,
    retry,
    refreshSession,
    signIn,
    signUp,
    signOut,
    requestPasswordReset,
    resetPassword,
    loadProfile,
    saveProfile,
    deleteAccount,
    appendTest,
    updateTest,
    deleteTest,
    exportProfile,
    importProfile,
    importProfileFromUrl,
    getLegacyProfile,
    saveLastImportUrl,
    getLastImportUrl,
    clearLastImportUrl,
    savePendingImportUrl,
    clearPendingImportUrl,
    consumePendingImportUrl,
    saveImportCache,
    getImportCache,
  }
})

export function todayISO() {
  return new Date().toISOString().slice(0, 10)
}

export function ageAtDate(dob, testDate) {
  if (!dob || !testDate) return 0
  const birth = new Date(dob)
  const test = new Date(testDate)
  if (isNaN(birth.getTime()) || isNaN(test.getTime())) return 0
  let age = test.getUTCFullYear() - birth.getUTCFullYear()
  const m = test.getUTCMonth() - birth.getUTCMonth()
  if (m < 0 || (m === 0 && test.getUTCDate() < birth.getUTCDate())) age--
  return age < 0 ? 0 : age
}
