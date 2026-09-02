import { ref, computed } from 'vue'
import { defineStore } from 'pinia'
import { supabase } from '@/utils/supabase.js'
import {
  clearRemoteProfile,
  deleteRemoteTest,
  fetchRemoteProfile,
  fetchRemoteTests,
  insertRemoteTest,
  updateRemoteTest,
  upsertRemoteProfile,
  upsertRemoteTestByDate,
} from '@/services/supabaseProfileService.js'

const PROFILE_STORAGE_KEY = 'user_profile_v1'
const TESTS_STORAGE_KEY = 'user_tests_v1'
const URL_STORAGE_KEY = 'profile_import_url'
const CACHE_STORAGE_KEY = 'profile_import_cache_v1'
const MIGRATION_STORAGE_KEY = 'supabase_migrated_v1'
const VALID_SEXES = ['M', 'F']

export function createTestMetric(reps, version) {
  const repetitions = Number(reps) || 0
  const ver = (version || '').trim()
  return { reps: repetitions, version: ver }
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
    sex: (typeof data.sex === 'string' ? data.sex : typeof data.gender === 'string' ? data.gender : '')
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

  const hasProfile = computed(() => profile.value !== null && !!profile.value.name)
  const isAuthenticated = computed(() => !!session.value?.user)
  const offline = ref(false)

  let authSubscription = null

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

  async function initialize() {
    if (initialized.value) return
    try {
      const {
        data: { session: currentSession },
        error,
      } = await supabase.auth.getSession()
      if (error) throw error
      session.value = currentSession

      if (session.value?.user) {
        await migrateLocalDataIfNeeded()
        await loadRemoteData()
      }

      const { data } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
        session.value = nextSession
        try {
          if (nextSession?.user) {
            await migrateLocalDataIfNeeded()
            await loadRemoteData()
          } else {
            profile.value = null
            tests.value = []
          }
          offline.value = false
        } catch {
          offline.value = true
        }
      })

      authSubscription = data.subscription
      offline.value = false
      initialized.value = true
    } catch (err) {
      // Fail-soft: record that the backend is unreachable so the UI can show an
      // offline state and offer a retry, instead of a hard crash or blank screen.
      offline.value = true
      throw err
    }
  }

  async function retry() {
    dispose()
    offline.value = false
    initialized.value = false
    await initialize()
  }

  function dispose() {
    authSubscription?.unsubscribe()
    authSubscription = null
  }

  async function signIn(email, password) {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
  }

  async function signUp(email, password, profileData) {
    const { data: authData, error } = await supabase.auth.signUp({ email, password })
    if (error) throw error

    // Persist the sign-up profile so it seeds the Account once a session is
    // available — immediately on autoconfirm, or when email confirmation fires.
    if (profileData?.name) {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profileData))
    }

    if (authData.session) {
      session.value = authData.session
      // Reset migration flag so the local profile + tests are picked up for this new account
      localStorage.removeItem(MIGRATION_STORAGE_KEY)
      await migrateLocalDataIfNeeded()
      await loadRemoteData()
      // Seed the form profile only when migration brought nothing in
      if (profileData && !profile.value?.name) {
        await saveProfile({ ...profileData, email })
      }
    }
  }

  async function signOut() {
    const { error } = await supabase.auth.signOut()
    if (error) throw error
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

  async function clearProfile() {
    const userId = requireUserId()
    for (const test of tests.value) {
      await deleteRemoteTest(userId, test.id)
    }
    await clearRemoteProfile(userId)
    profile.value = null
    tests.value = []
    clearLocalData()
  }

  function resolveTest(identifier) {
    const id = String(identifier)
    return tests.value.find((t) => t.id === id) || null
  }

  async function appendTest(partial) {
    const entry = {
      date: typeof partial.date === 'string' ? partial.date : new Date().toISOString().slice(0, 10),
      pullup: partial.pullup,
      pushup: partial.pushup,
      squats: partial.squats,
      vups: partial.vups,
      burpees: partial.burpees,
      cooper: partial.cooper,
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
      pullup: partial.pullup,
      pushup: partial.pushup,
      squats: partial.squats,
      vups: partial.vups,
      burpees: partial.burpees,
      cooper: partial.cooper,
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
        pullup: t.pullup,
        pushup: t.pushup,
        squats: t.squats,
        vups: t.vups,
        burpees: t.burpees,
        cooper: Number(t.cooper) || 0,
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
    hasProfile,
    isAuthenticated,
    initialize,
    retry,
    dispose,
    signIn,
    signUp,
    signOut,
    loadProfile,
    saveProfile,
    clearProfile,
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
