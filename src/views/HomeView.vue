<script setup>
import { computed, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useProfileStore } from '@/stores/useProfileStore.js'
import { useI18n } from 'vue-i18n'
import { useToasts } from '@/composables/useToasts.js'
import HomeChart from '@/components/HomeChart.vue'
import HomeHeader from '@/components/HomeHeader.vue'
import DashboardSummary from '@/components/DashboardSummary.vue'
import ImportConfirmModal from '@/components/ImportConfirmModal.vue'
import ViewContainer from '@/components/ui/ViewContainer.vue'
import AnimatedNumber from '@/components/ui/AnimatedNumber.vue'
import { getTestScore } from '@/services/exercises.js'
import { calculateDashboardSummary } from '@/services/exerciseCollectionService.js'
import { fetchBackup } from '@/services/backup.js'
import { ChevronRightIcon, InformationCircleIcon, PencilIcon } from '@heroicons/vue/24/outline'
import { useRouter } from 'vue-router'

const router = useRouter()
const store = useProfileStore()
const { profile, tests, pendingImportUrl } = storeToRefs(store)
const { pushToast } = useToasts()
const { t, locale } = useI18n()

const importModalOpen = ref(false)
const pendingImportData = ref(null)

watch(
  pendingImportUrl,
  async (pending) => {
    if (!pending) return
    const url = store.consumePendingImportUrl()
    if (!url) return
    const result = await fetchBackup(url)
    if (!result.ok) {
      pushToast(t('nav.importFailed'), 'error')
      return
    }
    pendingImportData.value = result.data
    importModalOpen.value = true
  },
  { immediate: true },
)

async function onImportConfirmed() {
  const data = pendingImportData.value
  pendingImportData.value = null
  if (!data) return
  const result = await store.importProfile(data)
  if (!result.ok) {
    pushToast(result.error || t('nav.importFailed'), 'error')
    return
  }
  pushToast(t('nav.profileImported'), 'success')
}

const dashboardSummary = computed(() => calculateDashboardSummary(tests.value, profile.value))

const lastTestIndex = computed(() => tests.value.length - 1)
const lastTestId = computed(() => tests.value[lastTestIndex.value]?.id || null)

function editLastTest(e) {
  e.preventDefault()
  if (lastTestId.value) {
    router.push({
      name: 'exercise-edit',
      params: { id: lastTestId.value },
      query: { from: 'home' },
    })
  }
}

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
    <DashboardSummary :summary="dashboardSummary" />
    <router-link
      to="/info"
      class="mt-4 flex items-center gap-2 rounded-2xl border border-line bg-surface-muted px-3 py-2 text-sm text-ink-subtle transition-colors duration-150 hover:border-line-strong hover:text-ink"
    >
      <InformationCircleIcon class="size-4 shrink-0 text-accent-text" />
      <span>{{ t('dashboard.howPoints') }}</span>
      <ChevronRightIcon class="ml-auto size-4 shrink-0 text-ink-faint" />
    </router-link>
    <router-link
      to="/tests"
      class="group mt-2 flex flex-col rounded-2xl border border-line bg-surface px-4 py-4 shadow-sm transition-[transform,box-shadow,background-color,border-color] duration-200 ease-out hover:-translate-y-0.5 hover:border-line-strong hover:bg-surface-muted hover:shadow-md active:translate-y-0 active:scale-[0.995]"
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
    <ImportConfirmModal
      v-model:open="importModalOpen"
      :data="pendingImportData"
      @confirm="onImportConfirmed"
    />
  </ViewContainer>
</template>
