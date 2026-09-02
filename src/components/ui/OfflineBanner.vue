<script setup>
import { storeToRefs } from 'pinia'
import { useI18n } from 'vue-i18n'
import { useProfileStore } from '@/stores/useProfileStore.js'
import BaseButton from '@/components/ui/BaseButton.vue'

const { t } = useI18n()
const store = useProfileStore()
const { offline } = storeToRefs(store)

async function retryConnection() {
  await store.retry()
}
</script>

<template>
  <div
    v-if="offline"
    class="sticky top-16 z-40 mx-auto flex w-full max-w-2xl items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm shadow-sm"
  >
    <span class="text-amber-800">{{ t('auth.offline') }}</span>
    <BaseButton variant="secondary" type="button" @click="retryConnection">
      {{ t('auth.retry') }}
    </BaseButton>
  </div>
</template>
