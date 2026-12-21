<script setup>
defineProps({
  tone: { type: String, default: 'default' },
})
</script>

<template>
  <div
    :class="[
      'mt-6 space-y-5 rounded-lg border p-5 shadow-lg transition-[box-shadow,border-color] duration-200 ease-out',
      tone === 'danger'
        ? 'border-danger/30 bg-danger/10'
        : 'border-line bg-surface hover:border-line-strong hover:shadow-xl',
    ]"
  >
    <slot />
  </div>
</template>
