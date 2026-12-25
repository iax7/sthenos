<script setup>
import { useI18n } from 'vue-i18n'

const model = defineModel({ type: String, default: '' })
const { t } = useI18n()
</script>

<template>
  <div class="relative inline-flex w-full rounded-lg bg-surface-subtle p-1.5">
    <span
      v-if="model"
      aria-hidden="true"
      class="pointer-events-none absolute inset-y-1.5 left-1.5 w-[calc(50%_-_0.375rem)] rounded-md shadow-sm ring-2 transition duration-300 ease-out motion-reduce:transition-none"
      :class="
        model === 'F'
          ? '[transform:translateX(100%)] bg-pink-50 ring-pink-200 dark:bg-pink-500/20 dark:ring-pink-500/40'
          : '[transform:translateX(0)] bg-accent-soft ring-accent-line'
      "
    />
    <label class="relative z-10 flex-1 cursor-pointer">
      <input type="radio" class="peer sr-only" value="M" v-model="model" required />
      <span
        class="block rounded-md px-4 py-2.5 text-center text-sm font-medium text-ink-subtle transition-colors peer-checked:text-accent-text hover:text-accent-text"
      >
        {{ t('profile.male') }}
      </span>
    </label>
    <label class="relative z-10 flex-1 cursor-pointer">
      <input type="radio" class="peer sr-only" value="F" v-model="model" required />
      <span
        class="block rounded-md px-4 py-2.5 text-center text-sm font-medium text-ink-subtle transition-colors peer-checked:text-pink-600 hover:text-pink-600 dark:peer-checked:text-pink-300"
      >
        {{ t('profile.female') }}
      </span>
    </label>
  </div>
</template>
