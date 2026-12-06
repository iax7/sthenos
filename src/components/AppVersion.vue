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
  <div class="border-t border-line py-4 text-center" data-testid="app-version">
    <p class="font-mono text-xs text-ink-faint">v{{ buildTime }}</p>
    <p class="font-mono text-xs text-ink-faint">
      {{ commitSha }}
    </p>
  </div>
</template>
