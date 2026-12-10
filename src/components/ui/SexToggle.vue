<script setup>
import { useI18n } from 'vue-i18n'

const model = defineModel({ type: String, default: '' })
const { t } = useI18n()
</script>

<template>
  <div class="inline-flex w-full rounded-lg bg-surface-subtle p-1">
    <label class="flex-1 cursor-pointer">
      <input type="radio" class="peer sr-only" value="M" v-model="model" required />
      <span
        class="block rounded-md px-4 py-2.5 text-center text-sm font-medium text-ink-subtle transition-all peer-checked:bg-accent-soft peer-checked:text-accent-text peer-checked:shadow-sm peer-checked:ring-2 peer-checked:ring-accent-line hover:text-accent-text"
      >
        {{ t('profile.male') }}
      </span>
    </label>
    <label class="flex-1 cursor-pointer">
      <input type="radio" class="peer sr-only" value="F" v-model="model" required />
      <span
        class="block rounded-md px-4 py-2.5 text-center text-sm font-medium text-ink-subtle transition-all peer-checked:bg-pink-50 peer-checked:text-pink-600 peer-checked:shadow-sm peer-checked:ring-2 peer-checked:ring-pink-200 hover:text-pink-600 dark:peer-checked:bg-pink-500/20 dark:peer-checked:text-pink-300 dark:peer-checked:ring-pink-500/40"
      >
        {{ t('profile.female') }}
      </span>
    </label>
  </div>
</template>
