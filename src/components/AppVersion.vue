<script setup>
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
const commitSha = __COMMIT_SHA__
const buildDate = new Date(__BUILD_TIME__)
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
  <dl class="space-y-3 border-t border-line pt-3 text-sm" data-testid="app-version">
    <div class="flex items-baseline justify-between gap-4">
      <dt class="text-ink-subtle">{{ t('settings.build') }}</dt>
      <dd class="font-mono text-ink">{{ buildDate }}</dd>
    </div>
    <div class="flex items-baseline justify-between gap-4">
      <dt class="text-ink-subtle">{{ t('settings.commit') }}</dt>
      <dd class="font-mono text-ink">{{ commitSha }}</dd>
    </div>
  </dl>
</template>
