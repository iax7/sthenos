<script setup>
import { computed, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useProfileStore, ageAtDate } from '@/stores/useProfileStore.js'
import { useToasts } from '@/composables/useToasts.js'
import { toKilometers, toMeters, evaluateCooper } from '@/services/cooper'
import {
  calculatePoints,
  calculateCooperPoints,
  getTestScore,
  getExerciseKeys,
  getVersion,
  getReps,
} from '@/services/exercises'
import BaseButton from '@/components/ui/BaseButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import ViewContainer from '@/components/ui/ViewContainer.vue'
import AnimatedNumber from '@/components/ui/AnimatedNumber.vue'
import ConfirmModal from '@/components/ui/ConfirmModal.vue'
import {
  PencilIcon,
  TrashIcon,
  ArrowLeftIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from '@heroicons/vue/24/outline'

const props = defineProps({
  id: { type: [String, Number], required: true },
})

const { t } = useI18n()
const router = useRouter()
const store = useProfileStore()
const { profile, tests } = storeToRefs(store)
const { deleteTest } = store
const { pushToast } = useToasts()
const deleteModalOpen = ref(false)

const testIndex = computed(() => tests.value.findIndex((entry) => entry.id === String(props.id)))
const test = computed(() => (testIndex.value >= 0 ? tests.value[testIndex.value] : null))
const testCount = computed(() => tests.value.length)
const sexKey = profile.value?.sex?.toLowerCase() || 'm'

const exerciseData = computed(() => {
  if (!test.value) return null

  const age = ageAtDate(profile.value?.dob, test.value.date)
  const meters = toMeters(test.value.cooper || 0)
  const level = evaluateCooper(meters, age, sexKey)

  const exercises = {}
  getExerciseKeys().forEach((key) => {
    // Skip cooper as it's displayed separately
    if (key === 'cooper') return

    const version = getVersion(test.value, key)
    const reps = getReps(test.value, key)
    const points = calculatePoints(reps, version)

    exercises[key] = {
      reps,
      versionLabel: version?.labelKey || null,
      // Only round points if there's a version (multiplier applied)
      points: version ? Math.round(points) : points,
    }
  })

  return {
    date: test.value.date,
    cooper: {
      laps: test.value.cooper || 0,
      meters,
      km: toKilometers(meters),
      level,
    },
    exercises,
  }
})

function formatPrettyDate(dateStr) {
  if (!dateStr) return ''
  const [y, m, d] = dateStr.split('-')
  // Use numeric constructor to avoid UTC-to-local timezone shift
  const date = new Date(Number(y), Number(m) - 1, Number(d || 1))
  if (isNaN(date.getTime())) return dateStr
  const locale = navigator?.language || 'en'
  const options = { year: 'numeric', month: 'long', day: 'numeric' }
  return date.toLocaleDateString(locale, options)
}

function goBack() {
  router.back()
}

function editTest() {
  if (!test.value?.id) return
  router.replace({ name: 'exercise-edit', params: { id: test.value.id }, query: { from: 'view' } })
}

async function confirmDelete() {
  if (!test.value?.id) return
  try {
    const ok = await deleteTest(test.value.id)
    if (!ok) {
      pushToast(t('dashboard.deleteFailure'), 'error')
      return
    }
    pushToast(t('dashboard.deleteSuccess'), 'success')
    router.replace({ name: 'tests' })
  } catch {
    pushToast(t('dashboard.deleteFailure'), 'error')
  }
}

const isFirstTest = computed(() => testIndex.value === 0)
const isLastTest = computed(() => testIndex.value === tests.value.length - 1)

function goToPreviousTest() {
  if (!isFirstTest.value) {
    const previous = tests.value[testIndex.value - 1]
    router.replace({ name: 'exercise-view', params: { id: previous.id } })
  }
}

function goToNextTest() {
  if (!isLastTest.value) {
    const next = tests.value[testIndex.value + 1]
    router.replace({ name: 'exercise-view', params: { id: next.id } })
  }
}

const exerciseLabels = {
  pullup: 'dashboard.table.headers.pullUps',
  pushup: 'dashboard.table.headers.pushUps',
  squats: 'dashboard.table.headers.squats',
  vups: 'dashboard.table.headers.vUps',
  burpees: 'dashboard.table.headers.burpees',
}

const cooperLevelConfig = {
  1: { bg: '#dc2626', text: '#fff', labelKey: 'cooper.very_bad' },
  2: { bg: '#f97316', text: '#fff', labelKey: 'cooper.bad' },
  3: { bg: '#facc15', text: '#000', labelKey: 'cooper.normal' },
  4: { bg: '#22c55e', text: '#fff', labelKey: 'cooper.good' },
  5: { bg: '#0ea5e9', text: '#fff', labelKey: 'cooper.very_good' },
}

const cooperLevelStyle = computed(() => {
  const level = exerciseData.value?.cooper?.level
  const config = cooperLevelConfig[level] || { bg: '#6b7280', text: '#fff', labelKey: 'cooper.na' }
  return {
    backgroundColor: config.bg,
    color: config.text,
    labelKey: config.labelKey,
  }
})

const totalScore = computed(() => {
  if (!test.value || !exerciseData.value) return 0
  return getTestScore(test.value, profile.value)
})

const exercisesScore = computed(() => {
  if (!exerciseData.value) return 0
  return Object.values(exerciseData.value.exercises).reduce(
    (sum, exercise) => sum + exercise.points,
    0,
  )
})
</script>

<template>
  <ViewContainer>
    <div class="mb-4 flex items-center justify-between">
      <span class="flex gap-2">
        <h2>
          {{ t('exercise.editor.test') }}
        </h2>
        <span class="rounded-full bg-surface-strong px-2 py-1 font-semibold text-ink-faint"
          >{{ testIndex + 1 }}/{{ testCount }}</span
        >
      </span>
      <BaseButton variant="secondary" type="button" @click="goBack" aria-label="Back to dashboard">
        <ArrowLeftIcon class="mr-1 size-5" />
        {{ t('app.back') }}
      </BaseButton>
    </div>

    <div v-if="exerciseData" class="mb-4 flex items-center justify-end gap-2">
      <BaseButton variant="primary" type="button" @click="editTest" aria-label="Edit exercise">
        <PencilIcon class="mr-1 size-5" />
        {{ t('dashboard.table.actions.edit') }}
      </BaseButton>
      <BaseButton
        variant="danger"
        type="button"
        :aria-label="t('dashboard.table.actions.delete')"
        @click="deleteModalOpen = true"
      >
        <TrashIcon class="mr-1 size-5" />
        {{ t('dashboard.table.actions.delete') }}
      </BaseButton>
    </div>

    <AppCard v-if="!exerciseData" class="p-6 text-center">
      <p class="text-ink-subtle">{{ t('exercise.editor.invalidTest') }}</p>
    </AppCard>

    <div v-else class="stagger-in">
      <AppCard>
        <div class="flex items-center justify-between">
          <p class="text-lg font-semibold text-ink-soft">
            {{ formatPrettyDate(exerciseData.date) }}
          </p>
          <div class="flex items-center gap-2">
            <BaseButton
              variant="secondary"
              type="button"
              size="sm"
              :disabled="isFirstTest"
              @click="goToPreviousTest"
              aria-label="Previous test"
            >
              <ChevronLeftIcon class="size-5" />
            </BaseButton>
            <BaseButton
              variant="secondary"
              type="button"
              size="sm"
              :disabled="isLastTest"
              @click="goToNextTest"
              aria-label="Next test"
            >
              <ChevronRightIcon class="size-5" />
            </BaseButton>
          </div>
        </div>
        <hr class="border-line" />
        <div class="flex items-center justify-between">
          <h2 class="text-xl font-semibold text-ink-soft">Score</h2>
          <div class="relative">
            <!-- Star watermark behind number -->
            <svg
              class="pointer-events-none absolute top-1/2 left-1/2 h-[200%] w-auto -translate-x-1/2 -translate-y-1/2 opacity-30"
              viewBox="0 0 100 100"
              xmlns="http://www.w3.org/2000/svg"
            >
              <polygon
                points="50,15 61,40 88,40 67,57 74,82 50,67 26,82 33,57 12,40 39,40"
                fill="url(#scoreStarGradient)"
              />
              <defs>
                <linearGradient id="scoreStarGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" style="stop-color: #ffd700; stop-opacity: 1" />
                  <stop offset="50%" style="stop-color: #ffed4e; stop-opacity: 1" />
                  <stop offset="100%" style="stop-color: #ffa500; stop-opacity: 1" />
                </linearGradient>
              </defs>
            </svg>
            <p
              class="relative bg-linear-to-br from-indigo-600 to-purple-600 bg-clip-text text-6xl font-black text-transparent tabular-nums dark:from-indigo-400 dark:to-purple-400"
            >
              <AnimatedNumber :value="totalScore" />
            </p>
          </div>
        </div>
      </AppCard>

      <AppCard>
        <div class="mb-4 flex items-center justify-between">
          <h2 class="text-xl font-semibold text-ink-soft">
            {{ t('exercise.editor.cooperTest') }}
          </h2>
          <div class="text-right">
            <p class="font-mono text-lg font-semibold text-accent-text">
              <AnimatedNumber
                :value="calculateCooperPoints(exerciseData.cooper.laps, exerciseData.cooper.level)"
              /><span class="ml-0.5 text-sm font-medium text-accent-muted">pts</span>
            </p>
          </div>
        </div>
        <div class="flex items-center gap-4">
          <div class="flex-1">
            <div class="flex items-center gap-4">
              <div class="flex items-baseline gap-2">
                <p class="text-3xl font-bold text-ink-faint">
                  {{ exerciseData.cooper.laps }} <span class="text-lg">{{ t('cooper.laps') }}</span>
                </p>
                <div class="h-6 w-px self-center bg-line-strong"></div>
                <p class="text-3xl font-bold text-accent-text">{{ exerciseData.cooper.km }} km</p>
              </div>
              <div :hidden="exerciseData.cooper.laps <= 0">
                <span
                  class="rounded-lg px-4 py-2 text-sm font-bold tracking-wide whitespace-nowrap uppercase shadow transition-colors duration-200"
                  :style="{
                    backgroundColor: cooperLevelStyle.backgroundColor,
                    color: cooperLevelStyle.color,
                  }"
                >
                  {{ t(cooperLevelStyle.labelKey) }}
                </span>
              </div>
            </div>
          </div>
        </div>
      </AppCard>

      <AppCard>
        <div class="mb-3 flex items-center justify-between">
          <h2 class="text-xl font-semibold text-ink-soft">
            {{ t('dashboard.table.title') }}
          </h2>
          <p class="font-mono text-lg font-semibold text-accent-text">
            <AnimatedNumber :value="exercisesScore" /><span
              class="ml-0.5 text-sm font-medium text-accent-muted"
              >pts</span
            >
          </p>
        </div>
        <div class="divide-y divide-line-faint overflow-hidden rounded-lg border border-line-faint">
          <div
            v-for="(key, idx) in Object.keys(exerciseData.exercises)"
            :key="idx"
            class="flex items-center gap-3 px-4 py-3 transition-colors duration-150 hover:bg-surface-muted"
          >
            <div class="flex min-w-0 flex-1 items-center gap-2">
              <span class="text-sm font-semibold text-ink-soft">{{ t(exerciseLabels[key]) }}</span>
            </div>
            <span class="w-10 text-right font-mono text-base text-ink tabular-nums">{{
              exerciseData.exercises[key].reps
            }}</span>
            <div class="flex w-24 shrink-0 justify-start">
              <span
                v-if="exerciseData.exercises[key].versionLabel"
                :class="
                  exerciseData.exercises[key].reps === 0
                    ? 'bg-surface-subtle text-ink-faint'
                    : exerciseData.exercises[key].versionLabel.endsWith('.complete')
                      ? 'bg-linear-to-r from-green-500 to-emerald-500 text-white'
                      : 'bg-linear-to-r from-orange-500 to-amber-500 text-white'
                "
                class="rounded-md px-2 py-0.5 text-xs font-bold whitespace-nowrap"
              >
                {{
                  exerciseData.exercises[key].reps === 0
                    ? 'N/A'
                    : t(exerciseData.exercises[key].versionLabel)
                }}
              </span>
            </div>
            <div class="h-4 w-px shrink-0 bg-surface-strong"></div>
            <span
              class="w-14 shrink-0 text-right font-mono text-sm font-bold text-accent-text tabular-nums"
              ><AnimatedNumber :value="exerciseData.exercises[key].points" /><span
                class="ml-0.5 text-xs font-medium text-accent-muted"
                >pts</span
              ></span
            >
          </div>
        </div>
      </AppCard>
    </div>

    <ConfirmModal
      v-model:open="deleteModalOpen"
      :title="t('dashboard.deleteConfirm')"
      :message="exerciseData ? `${formatPrettyDate(exerciseData.date)} · ${totalScore} pts` : ''"
      :confirm-label="t('app.delete')"
      @confirm="confirmDelete"
    >
      <template #cancel-label>{{ t('app.cancel') }}</template>
    </ConfirmModal>
  </ViewContainer>
</template>
