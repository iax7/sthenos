<script setup>
import { computed, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useProfileStore } from '@/stores/useProfileStore.js'
import { useI18n } from 'vue-i18n'
import HomeChart from '@/components/HomeChart.vue'
import HomeHeader from '@/components/HomeHeader.vue'
import DashboardSummary from '@/components/DashboardSummary.vue'
import ViewContainer from '@/components/ui/ViewContainer.vue'
import AnimatedNumber from '@/components/ui/AnimatedNumber.vue'
import { getTestScore } from '@/services/exercises.js'
import { calculateDashboardSummary } from '@/services/exerciseCollectionService.js'
import {
  backupHashSource,
  dpasteCode,
  hashBackup,
  newAppImportUrl,
  uploadBackup,
} from '@/services/backup.js'
import { useToasts } from '@/composables/useToasts.js'
import { ArrowRightIcon, ChevronRightIcon, PencilIcon } from '@heroicons/vue/24/outline'
import { useRouter } from 'vue-router'

const router = useRouter()
const store = useProfileStore()
const { profile, tests } = storeToRefs(store)
const { pushToast } = useToasts()
const { exportProfile, getImportCache, saveImportCache, saveLastImportUrl } = store

const MIGRATION_FLAG_KEY = 'show_migration_card'

function migrationCardEnabled() {
  try {
    if (localStorage.getItem(MIGRATION_FLAG_KEY) === '1') return true
  } catch {
    // ignore storage failures
  }
  const search = new URLSearchParams(window.location.search)
  const hashQuery = window.location.hash.split('?')[1] || ''
  return search.get('migration') === '1' || new URLSearchParams(hashQuery).get('migration') === '1'
}

const newAppBaseUrl = (import.meta.env.VITE_NEW_APP_URL || '').trim()
const showMigrationCard = migrationCardEnabled()
const migrating = ref(false)

async function migrateToNewApp() {
  if (!newAppBaseUrl) {
    pushToast(t('dashboard.migration.failed'), 'error')
    return
  }
  if (migrating.value) return
  migrating.value = true
  try {
    const json = exportProfile()
    const hash = await hashBackup(backupHashSource(json))
    const cache = getImportCache()
    let pasteUrl = hash && cache?.hash === hash && dpasteCode(cache.url) ? cache.url : null

    if (!pasteUrl) {
      const result = await uploadBackup(json)
      if (!result.ok) {
        pushToast(t('dashboard.migration.failed'), 'error')
        return
      }
      pasteUrl = result.url
      saveImportCache(pasteUrl, hash)
    }

    const importUrl = newAppImportUrl(newAppBaseUrl, pasteUrl)
    if (!importUrl) {
      pushToast(t('dashboard.migration.failed'), 'error')
      return
    }
    saveLastImportUrl(pasteUrl)

    const link = document.createElement('a')
    link.href = importUrl
    document.body.appendChild(link)
    link.click()
    link.remove()
  } catch {
    pushToast(t('dashboard.migration.failed'), 'error')
  } finally {
    migrating.value = false
  }
}

const dashboardSummary = computed(() => calculateDashboardSummary(tests.value, profile.value))

const lastTestIndex = computed(() => tests.value.length - 1)

function editLastTest(e) {
  e.preventDefault()
  router.push({
    name: 'exercise-edit',
    params: { index: lastTestIndex.value },
    query: { from: 'home' },
  })
}
const { t, locale } = useI18n()

const lastTest = computed(() => {
  if (!tests.value?.length) return null
  const test = tests.value[tests.value.length - 1]
  const score = getTestScore(test, profile.value)

  const [y, m, d] = (test.date || '').split('-')
  const date = new Date(Number(y), Number(m) - 1, Number(d || 1))
  const month = date.toLocaleDateString(locale.value, { month: 'long' })
  const day = d && d !== '01' ? String(parseInt(d, 10)) : ''

  let scoreDiff = null
  if (tests.value.length >= 2) {
    const prev = tests.value[tests.value.length - 2]
    const prevScore = getTestScore(prev, profile.value)
    scoreDiff = score - prevScore
  }

  return { year: y, month, day, score, scoreDiff }
})
</script>

<template>
  <ViewContainer>
    <HomeHeader :profile="profile" />
    <div
      v-if="showMigrationCard"
      data-testid="migration-card"
      class="mt-4 rounded-lg border border-warning/40 bg-warning/10 p-4 shadow-sm"
    >
      <h3 class="text-lg font-semibold text-ink">{{ t('dashboard.migration.title') }}</h3>
      <p class="mt-1 text-sm text-ink-muted">{{ t('dashboard.migration.description') }}</p>
      <button
        type="button"
        :disabled="migrating"
        class="mt-3 inline-flex items-center justify-center rounded-md bg-warning px-4 py-2 text-sm font-semibold text-warning-contrast shadow-sm transition-[transform,background-color,box-shadow] duration-150 ease-out hover:-translate-y-px hover:bg-warning/90 focus-visible:ring-2 focus-visible:ring-accent-focus focus-visible:outline-none active:translate-y-0 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-60"
        @click="migrateToNewApp"
      >
        {{ migrating ? t('dashboard.migration.preparing') : t('dashboard.migration.cta') }}
        <ArrowRightIcon v-if="!migrating" class="ml-1 size-4" />
      </button>
    </div>
    <DashboardSummary :summary="dashboardSummary" />
    <router-link
      to="/tests"
      class="group mt-4 flex flex-col rounded-lg border border-line bg-surface px-4 py-4 shadow-sm transition-[transform,box-shadow,background-color,border-color] duration-200 ease-out hover:-translate-y-0.5 hover:border-line-strong hover:bg-surface-muted hover:shadow-md active:translate-y-0 active:scale-[0.995]"
    >
      <div class="flex items-center justify-between">
        <span class="text-lg font-semibold text-ink">{{ t('dashboard.table.title') }}</span>
        <span class="flex items-center gap-1 text-sm text-ink-faint"
          >{{ tests.length }} {{ t('nav.entries') }}
          <ChevronRightIcon
            class="size-4 transition-transform duration-200 group-hover:translate-x-0.5"
          />
        </span>
      </div>
      <div
        v-if="lastTest"
        class="mt-3 flex items-start justify-between border-t border-line-faint pt-3"
      >
        <div class="flex flex-col">
          <span class="text-xs tracking-wide text-ink-faint uppercase">{{
            t('dashboard.lastTest')
          }}</span>
          <span class="flex items-center text-base font-semibold text-ink-soft">
            {{ lastTest.year }} <span class="ml-1 capitalize">{{ lastTest.month }}</span
            ><span v-if="lastTest.day" class="ml-1 text-sm font-normal text-ink-faint">{{
              lastTest.day
            }}</span>
          </span>
        </div>
        <div class="flex items-center gap-3">
          <div class="flex flex-col items-end">
            <span class="text-xs tracking-wide text-ink-faint uppercase">⭐️ Score</span>
            <span class="text-2xl font-bold text-accent-text"
              ><AnimatedNumber :value="lastTest.score" />{{ ' '
              }}<span class="text-sm font-medium text-accent-muted">pts</span></span
            >
            <span
              v-if="lastTest.scoreDiff !== null"
              class="text-xs font-medium"
              :class="lastTest.scoreDiff >= 0 ? 'text-success-bright' : 'text-danger-bright'"
            >
              {{ lastTest.scoreDiff >= 0 ? '+' : '' }}{{ lastTest.scoreDiff }} pts
            </span>
          </div>
          <button
            @click="editLastTest"
            class="rounded-lg border border-line p-2.5 text-accent-muted transition-[transform,color,background-color,border-color] duration-150 ease-out hover:border-accent-line hover:bg-accent-soft hover:text-accent-text active:scale-95"
            :aria-label="t('exercise.edit')"
          >
            <PencilIcon class="size-5" />
          </button>
        </div>
      </div>
    </router-link>
    <HomeChart v-if="tests.length > 0" />
  </ViewContainer>
</template>
