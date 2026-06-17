<script setup>
import { useRoute, useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useI18n } from 'vue-i18n'
import ExerciseForm from '@/components/ExerciseForm.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import ViewContainer from '@/components/ui/ViewContainer.vue'
import { ArrowLeftIcon, EyeIcon } from '@heroicons/vue/24/outline'
import { useProfileStore } from '@/stores/useProfileStore.js'

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const store = useProfileStore()
const { tests } = storeToRefs(store)

const isEdit = route.name === 'exercise-edit'
const testId = isEdit ? String(route.params.id) : null
const test = isEdit ? tests.value.find((entry) => entry.id === testId) : null

function goBack() {
  router.back()
}

function goToSource() {
  const source = route.query.from
  if (source === 'view' && testId !== null) {
    router.replace({ name: 'exercise-view', params: { id: testId } })
  } else if (source === 'tests') {
    router.replace({ name: 'tests' })
  } else if (source === 'home') {
    router.replace({ name: 'home' })
  } else {
    router.back()
  }
}

function viewTest() {
  if (isEdit && testId) {
    router.replace({ name: 'exercise-view', params: { id: testId } })
  }
}
</script>

<template>
  <ViewContainer>
    <div class="mb-4 flex items-center justify-between">
      <h2>
        {{ isEdit ? t('exercise.editor.titleEdit') : t('exercise.editor.titleNew') }}
      </h2>
      <div class="flex items-center gap-2">
        <BaseButton variant="secondary" type="button" @click="goBack">
          <ArrowLeftIcon class="mr-1 size-5" />
          {{ t('app.back') }}
        </BaseButton>
        <BaseButton
          v-if="isEdit"
          variant="primary"
          type="button"
          @click="viewTest"
          aria-label="View exercise"
        >
          <EyeIcon class="mr-1 size-5" />
          {{ t('dashboard.table.actions.view') }}
        </BaseButton>
      </div>
    </div>
    <ExerciseForm
      v-if="isEdit && test"
      mode="edit"
      :test-id="testId"
      :test="test"
      @done="goToSource"
      @cancel="goBack"
    />
    <ExerciseForm v-else mode="create" @done="goBack" @cancel="goBack" />
  </ViewContainer>
</template>
