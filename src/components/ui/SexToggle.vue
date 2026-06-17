<script setup>
import { useI18n } from 'vue-i18n'

const model = defineModel({ type: String, default: '' })
const { t } = useI18n()
</script>

<template>
  <div class="inline-flex rounded-lg bg-gray-100 p-1 w-full">
    <label class="flex-1 cursor-pointer">
      <input type="radio" class="peer sr-only" value="M" v-model="model" required />
      <span
        class="block rounded-md px-4 py-2.5 text-center text-sm font-medium transition-all
               text-gray-500 hover:text-blue-600
               peer-checked:bg-blue-50 peer-checked:text-blue-600 peer-checked:shadow-sm peer-checked:ring-2 peer-checked:ring-blue-200">
        {{ t('profile.male') }}
      </span>
    </label>
    <label class="flex-1 cursor-pointer">
      <input type="radio" class="peer sr-only" value="F" v-model="model" required />
      <span
        class="block rounded-md px-4 py-2.5 text-center text-sm font-medium transition-all
               text-gray-500 hover:text-pink-600
               peer-checked:bg-pink-50 peer-checked:text-pink-600 peer-checked:shadow-sm peer-checked:ring-2 peer-checked:ring-pink-200">
        {{ t('profile.female') }}
      </span>
    </label>
  </div>
</template>
