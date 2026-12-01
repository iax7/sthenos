<script setup>
import BaseButton from './BaseButton.vue'
import { useToasts } from '@/composables/useToasts.js'
const { toasts, removeToast } = useToasts()
</script>

<template>
  <div
    class="fixed top-4 right-4 flex flex-col gap-2 z-50 pointer-events-none"
    aria-live="polite"
    aria-atomic="true"
  >
    <TransitionGroup
      enter-active-class="transition duration-200 ease-out motion-reduce:transition-none"
      enter-from-class="opacity-0 translate-x-4"
      enter-to-class="opacity-100 translate-x-0"
      leave-active-class="transition duration-150 ease-in motion-reduce:transition-none"
      leave-from-class="opacity-100 translate-x-0"
      leave-to-class="opacity-0 translate-x-4"
    >
      <div
        v-for="t in toasts"
        :key="t.id"
        :class="[
          'pointer-events-auto px-4 py-3 rounded-md shadow-md border text-sm font-medium bg-white text-gray-800 flex items-center gap-3',
          t.variant === 'success' ? 'border-green-300 bg-green-50 text-green-800' : '',
          t.variant === 'error' ? 'border-red-300 bg-red-50 text-red-800' : '',
        ]"
      >
        <span class="grow">{{ t.message }}</span>
        <BaseButton variant="icon" aria-label="Close" @click="removeToast(t.id)">✕</BaseButton>
      </div>
    </TransitionGroup>
  </div>
</template>
