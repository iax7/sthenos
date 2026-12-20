<script setup>
import { useI18n } from 'vue-i18n'
import BaseButton from '@/components/ui/BaseButton.vue'
import { usePwaInstall } from '@/composables/usePwaInstall.js'
import { ArrowDownTrayIcon } from '@heroicons/vue/24/outline'

const { t } = useI18n()
const { showBanner, isIOS, install, dismiss } = usePwaInstall()
</script>

<template>
  <Transition
    enter-active-class="transition duration-200 ease-out motion-reduce:transition-none"
    enter-from-class="translate-y-4 opacity-0"
    enter-to-class="translate-y-0 opacity-100"
    leave-active-class="transition duration-150 ease-in motion-reduce:transition-none"
    leave-from-class="translate-y-0 opacity-100"
    leave-to-class="translate-y-4 opacity-0"
  >
    <div
      v-if="showBanner"
      class="fixed inset-x-4 bottom-4 z-40 mx-auto flex max-w-md items-center gap-3 rounded-lg border border-line bg-surface px-4 py-3 shadow-lg sm:right-4 sm:left-auto sm:mx-0"
    >
      <ArrowDownTrayIcon class="size-5 shrink-0 text-accent-text" />
      <div class="min-w-0 flex-1">
        <p class="text-sm font-semibold text-ink">{{ t('pwa.installTitle') }}</p>
        <p class="text-xs text-ink-subtle">
          {{ isIOS ? t('pwa.iosHint') : t('pwa.installHint') }}
        </p>
      </div>
      <BaseButton v-if="!isIOS" class="shrink-0" @click="install">
        {{ t('pwa.install') }}
      </BaseButton>
      <BaseButton variant="icon" class="shrink-0" :aria-label="t('pwa.dismiss')" @click="dismiss">
        ✕
      </BaseButton>
    </div>
  </Transition>
</template>
