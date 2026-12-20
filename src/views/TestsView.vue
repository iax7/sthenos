<script setup>
import { storeToRefs } from 'pinia'
import { useProfileStore } from '@/stores/useProfileStore.js'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import TestTable from '@/components/TestTable.vue'
import ViewContainer from '@/components/ui/ViewContainer.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import { ArrowLeftIcon } from '@heroicons/vue/24/outline'

const store = useProfileStore()
const { tests } = storeToRefs(store)
const router = useRouter()
const { t } = useI18n()

function newEntry() {
  router.push('/exercise/new')
}
function onViewTest(id) {
  router.push(`/exercise/${id}`)
}
function onEditTest(id) {
  router.push({ name: 'exercise-edit', params: { id }, query: { from: 'tests' } })
}
</script>

<template>
  <ViewContainer>
    <div class="mb-4 flex justify-end">
      <BaseButton variant="secondary" @click="router.back()">
        <ArrowLeftIcon class="mr-1 size-5" />
        {{ t('app.back') }}
      </BaseButton>
    </div>
    <TestTable :tests="tests" @view="onViewTest" @edit="onEditTest" @new="newEntry" />
  </ViewContainer>
</template>
