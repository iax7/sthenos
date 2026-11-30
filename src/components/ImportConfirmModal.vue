<script setup>
/**
 * Confirmation dialog for restoring a Backup (file, URL or QR).
 * Shows who is being imported and how much data, before anything is replaced.
 */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import ConfirmModal from '@/components/ui/ConfirmModal.vue'

const props = defineProps({
  open: { type: Boolean, default: false },
  data: { type: Object, default: null },
})

const emit = defineEmits(['update:open', 'confirm', 'cancel'])

const { t } = useI18n()

const preview = computed(() => {
  const data = props.data || {}
  const tests = Array.isArray(data.tests) ? data.tests : []
  const dates = tests.map((test) => String(test.date || '')).sort()
  return {
    name: data.name || '—',
    testCount: tests.length,
    lastTestDate: dates.length > 0 ? dates[dates.length - 1] : null,
  }
})
</script>

<template>
  <ConfirmModal
    :open="props.open"
    :title="t('settings.importConfirmTitle')"
    confirm-variant="primary"
    :confirm-label="t('settings.importConfirmConfirm')"
    @update:open="emit('update:open', $event)"
    @confirm="emit('confirm')"
    @cancel="emit('cancel')"
  >
    <ul v-if="props.data" class="space-y-1">
      <li>
        <span class="font-medium">{{ t('settings.importConfirmName') }}:</span> {{ preview.name }}
      </li>
      <li>
        <span class="font-medium">{{ t('settings.importConfirmTests') }}:</span>
        {{ preview.testCount }}
      </li>
      <li>
        <span class="font-medium">{{ t('settings.importConfirmLastTest') }}:</span>
        {{ preview.lastTestDate || t('settings.importConfirmNoTests') }}
      </li>
    </ul>
    <template #cancel-label>{{ t('app.cancel') }}</template>
  </ConfirmModal>
</template>
