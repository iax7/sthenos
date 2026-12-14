<script setup>
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import BaseButton from '@/components/ui/BaseButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import ViewContainer from '@/components/ui/ViewContainer.vue'
import CooperLevelDot from '@/components/CooperLevelDot.vue'
import { ArrowLeftIcon } from '@heroicons/vue/24/outline'
import {
  PULL_UP_VERSIONS,
  PUSH_UP_VERSIONS,
  SQUAT_VERSIONS,
  VUP_VERSIONS,
  BURPEE_VERSIONS,
  COOPER_MULTIPLIERS,
  COOPER_MAX_SCORE,
} from '@/services/exerciseVersions.js'

const router = useRouter()
const { t } = useI18n()

const exerciseVersions = [
  { title: 'dashboard.table.headers.pullUps', versions: PULL_UP_VERSIONS },
  { title: 'dashboard.table.headers.pushUps', versions: PUSH_UP_VERSIONS },
  { title: 'dashboard.table.headers.squats', versions: SQUAT_VERSIONS },
  { title: 'dashboard.table.headers.vUps', versions: VUP_VERSIONS },
  { title: 'dashboard.table.headers.burpees', versions: BURPEE_VERSIONS },
]

const cooperLevels = [
  { level: 5, labelKey: 'cooper.very_good', multiplier: COOPER_MULTIPLIERS[5] },
  { level: 4, labelKey: 'cooper.good', multiplier: COOPER_MULTIPLIERS[4] },
  { level: 3, labelKey: 'cooper.normal', multiplier: COOPER_MULTIPLIERS[3] },
  { level: 2, labelKey: 'cooper.bad', multiplier: COOPER_MULTIPLIERS[2] },
  { level: 1, labelKey: 'cooper.very_bad', multiplier: COOPER_MULTIPLIERS[1] },
]

function goBack() {
  router.back()
}
</script>

<template>
  <ViewContainer>
    <div class="flex items-center justify-between">
      <h2>
        {{ t('settings.exerciseVersions') }}
      </h2>
      <BaseButton variant="secondary" type="button" @click="goBack">
        <ArrowLeftIcon class="mr-1 size-5" />
        {{ t('app.back') }}
      </BaseButton>
    </div>

    <AppCard>
      <p class="mb-6 text-sm text-ink-muted">{{ t('settings.exerciseVersionsDescription') }}</p>

      <!-- Grid responsivo: 1 columna en móvil, 2 en tablet, 3 en desktop -->
      <div class="stagger-in grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 lg:gap-5">
        <!-- Exercise Versions -->
        <div
          v-for="exercise in exerciseVersions"
          :key="exercise.title"
          class="rounded-lg border border-line bg-surface p-4 shadow-sm transition-[transform,box-shadow,border-color] duration-200 ease-out hover:-translate-y-0.5 hover:border-line-strong hover:shadow-md"
        >
          <h4 class="mb-3 border-b border-line-strong pb-2 text-sm font-semibold text-ink">
            {{ t(exercise.title) }}
          </h4>
          <div class="space-y-0">
            <div
              v-for="version in exercise.versions"
              :key="version.value"
              class="flex items-center justify-between border-b border-line px-2 py-2 transition-colors duration-150 last:border-b-0 hover:bg-info-soft"
            >
              <span class="text-xs font-medium text-ink">{{ t(version.labelKey) }}</span>
              <span class="text-xs font-bold text-info tabular-nums">
                {{ Math.round(version.multiplier * 100) }}%
              </span>
            </div>
          </div>
        </div>

        <!-- Cooper Test -->
        <div
          class="rounded-lg border border-line bg-surface p-4 shadow-sm transition-[transform,box-shadow,border-color] duration-200 ease-out hover:-translate-y-0.5 hover:border-line-strong hover:shadow-md"
        >
          <h4 class="mb-2.5 border-b border-line-strong pb-2 text-sm font-semibold text-ink">
            {{ t('exercise.editor.cooperTest') }}
          </h4>
          <p
            class="mb-3 rounded-md border border-info-line bg-info-soft px-3 py-1.5 text-xs text-info-ink"
          >
            {{ t('settings.cooperMaxScore') }}:
            <span class="font-bold">{{ COOPER_MAX_SCORE }} pts</span>
          </p>
          <div class="space-y-0">
            <div
              v-for="level in cooperLevels"
              :key="level.level"
              class="flex items-center justify-between border-b border-line px-2 py-2 transition-colors duration-150 last:border-b-0 hover:bg-info-soft"
            >
              <div class="flex items-center gap-2">
                <CooperLevelDot :level="level.level" :size="16" />
                <span class="text-xs font-medium text-ink">{{ t(level.labelKey) }}</span>
              </div>
              <div class="flex items-center gap-2">
                <span class="text-xs font-bold text-info tabular-nums">
                  {{ Math.round(level.multiplier * 100) }}%
                </span>
                <span
                  class="rounded bg-surface-strong px-2 py-0.5 font-mono text-xs font-semibold text-ink-muted tabular-nums"
                >
                  {{ Math.round(COOPER_MAX_SCORE * level.multiplier) }} pts
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppCard>
  </ViewContainer>
</template>
