<script setup>
const commitSha = __COMMIT_SHA__
const buildTime = new Date(__BUILD_TIME__)
  .toLocaleString('sv-SE', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
  .replace(',', '')
</script>

<template>
  <div class="text-center py-4 border-t border-line" data-testid="app-version">
    <p class="text-xs text-ink-faint font-mono">v{{ buildTime }}</p>
    <p class="text-xs text-ink-faint font-mono">
      {{ commitSha }}
    </p>
  </div>
</template>
