<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import AppCard from '@/components/ui/AppCard.vue'
import AnimatedNumber from '@/components/ui/AnimatedNumber.vue'
import { ArrowUpIcon, ArrowDownIcon, MinusIcon } from '@heroicons/vue/24/outline'

const props = defineProps({
  summary: { type: Object, default: () => null },
})

const { t } = useI18n()

const nf = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 })

const hasTests = computed(() => props.summary && props.summary.testCount > 0)

const improvement = computed(() => props.summary?.improvement ?? null)

const best = computed(() => props.summary?.best ?? null)

const cooperLevel = computed(() => props.summary?.cooperLevel ?? null)

const cooperLabel = computed(() => {
  const keys = {
    1: 'cooper.very_bad',
    2: 'cooper.bad',
    3: 'cooper.normal',
    4: 'cooper.good',
    5: 'cooper.very_good',
  }
  return cooperLevel.value && keys[cooperLevel.value] ? t(keys[cooperLevel.value]) : null
})

const improvementTheme = computed(() => {
  const v = improvement.value
  if (v == null) return { tileClass: 'border-line-strong', valueClass: '', sign: null }
  if (v > 0)
    return {
      tileClass: 'border-success-line-strong bg-success-soft',
      valueClass: 'text-success',
      sign: ArrowUpIcon,
    }
  if (v < 0)
    return {
      tileClass: 'border-danger-line-strong bg-danger-soft',
      valueClass: 'text-danger',
      sign: ArrowDownIcon,
    }
  return { tileClass: 'border-line-strong', valueClass: 'text-ink-soft', sign: MinusIcon }
})

const cooperTheme = computed(() => {
  const l = cooperLevel.value
  if (!l) return { tileClass: 'border-line-strong', valueClass: 'text-ink-soft' }
  if (l <= 2) return { tileClass: 'border-danger-line bg-danger-soft', valueClass: 'text-danger' }
  if (l === 3) return { tileClass: 'border-line-strong', valueClass: 'text-ink-soft' }
  return { tileClass: 'border-success-line-strong bg-success-soft', valueClass: 'text-success' }
})
</script>

<template>
  <AppCard data-testid="dashboard-summary">
    <div class="mb-3 flex flex-wrap items-baseline justify-between gap-2">
      <h2>{{ t('dashboard.summary.title') }}</h2>
      <p v-if="hasTests" class="text-sm text-ink-subtle">
        <AnimatedNumber :value="summary.testCount" /> {{ t('dashboard.summary.tests')
        }}<template v-if="summary.firstYear">
          · {{ t('dashboard.summary.since') }} {{ summary.firstYear }}</template
        >
      </p>
    </div>

    <div v-if="!hasTests" class="py-6 text-center text-sm text-ink-subtle">
      {{ t('dashboard.summary.addFirst') }}
    </div>

    <TransitionGroup v-else tag="div" name="layout" class="flex flex-wrap items-stretch gap-2">
      <div
        key="improvement"
        class="flex min-w-[130px] flex-1 flex-col rounded-lg border px-3 py-2.5 text-center transition-colors duration-200"
        :class="improvementTheme.tileClass"
      >
        <div class="text-xs tracking-wide text-ink-subtle uppercase">
          {{ t('dashboard.summary.improvement') }}
        </div>
        <div v-if="improvement === null" class="mt-1 text-sm font-medium text-ink-faint">
          {{ t('dashboard.summary.needOneMore') }}
        </div>
        <template v-else>
          <div
            class="text-2xl font-bold tabular-nums sm:text-3xl"
            :class="improvementTheme.valueClass"
          >
            <component :is="improvementTheme.sign" class="mr-0.5 inline size-5 align-baseline" />{{
              ' '
            }}<AnimatedNumber
              :value="improvement"
              :format="(v) => (v > 0 ? '+' : '') + nf.format(v)"
            />
          </div>
          <div class="mt-0.5 text-[10px] tracking-wider text-ink-faint uppercase">
            {{ t('dashboard.summary.points') }}
          </div>
        </template>
      </div>

      <div
        v-if="best !== null"
        key="best"
        class="flex min-w-[130px] flex-1 flex-col rounded-lg border border-line-strong px-3 py-2.5 text-center"
      >
        <div class="text-xs tracking-wide text-ink-subtle uppercase">
          {{ t('dashboard.summary.best') }}
        </div>
        <div class="text-2xl font-bold text-ink tabular-nums sm:text-3xl">
          <AnimatedNumber :value="best" :format="(v) => nf.format(v)" />
        </div>
        <div class="mt-0.5 text-[10px] tracking-wider text-ink-faint uppercase">
          {{ t('dashboard.summary.points') }}
        </div>
      </div>

      <div
        v-if="cooperLabel"
        key="cooper"
        class="flex min-w-[130px] flex-1 flex-col rounded-lg border px-3 py-2.5 text-center transition-colors duration-200"
        :class="cooperTheme.tileClass"
      >
        <div class="text-xs tracking-wide text-ink-subtle uppercase">
          {{ t('dashboard.summary.fitnessLevel') }}
        </div>
        <div class="text-2xl font-bold sm:text-3xl" :class="cooperTheme.valueClass">
          {{ cooperLabel }}
        </div>
      </div>
    </TransitionGroup>
  </AppCard>
</template>
