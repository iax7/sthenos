<script setup>
defineProps({
  tone: { type: String, default: 'default' },
})
</script>

<template>
  <div
    class="mt-6 space-y-4 rounded-2xl border p-4 shadow-sm"
    :class="tone === 'danger' ? 'border-danger/30 bg-danger/10' : 'border-line bg-surface'"
  >
    <slot />
  </div>
</template>
