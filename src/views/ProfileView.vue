<script setup>
import { ref, computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useI18n } from 'vue-i18n'
import { useToasts } from '@/composables/useToasts.js'
import { useProfileStore, ageAtDate, todayISO } from '@/stores/useProfileStore.js'
import { useRouter } from 'vue-router'
import AppCard from '@/components/ui/AppCard.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import ViewContainer from '@/components/ui/ViewContainer.vue'
import SexToggle from '@/components/ui/SexToggle.vue'
import { UserCircleIcon } from '@heroicons/vue/24/outline'

const { t } = useI18n()
const { pushToast } = useToasts()
const router = useRouter()
const store = useProfileStore()
const { profile } = storeToRefs(store)
const { saveProfile } = store

// Reactive state
const name = ref('')
const sex = ref('')
const email = ref('')
const dob = ref('')

// Initialize from store
if (profile.value) {
  name.value = profile.value.name
  sex.value = profile.value.sex
  email.value = profile.value.email || ''
  dob.value = profile.value.dob || ''
}

const MIN_AGE = 11
const MAX_AGE = 120

const dobError = computed(() => {
  if (!dob.value) return null
  if (isNaN(new Date(dob.value).getTime())) return null
  const age = ageAtDate(dob.value, todayISO())
  if (age < MIN_AGE) return t('profile.dobTooYoung')
  if (age > MAX_AGE) return t('profile.dobTooOld')
  return null
})

const canSave = computed(
  () =>
    name.value.trim() && (sex.value === 'M' || sex.value === 'F') && dob.value && !dobError.value,
)

async function save() {
  if (!canSave.value) return
  try {
    await saveProfile({ name: name.value, sex: sex.value, email: email.value, dob: dob.value })
    pushToast(t('profile.updateSuccess'), 'success')
    router.push('/')
  } catch (error) {
    pushToast(error?.message || t('nav.importFailed'), 'error')
  }
}

function cancel() {
  router.back()
}
</script>

<template>
  <ViewContainer class="max-w-md">
    <div class="mb-6">
      <div class="flex items-center gap-3">
        <UserCircleIcon class="size-8 text-accent-text" />
        <h1 class="text-3xl font-bold text-ink-strong">{{ t('profile.title') }}</h1>
      </div>
    </div>

    <AppCard>
      <form @submit.prevent="save" class="space-y-6">
        <!-- Email (owned by the Account, shown read-only) -->
        <div v-if="email">
          <label class="mb-2 block text-sm font-medium text-ink-soft">
            {{ t('profile.email') }}
          </label>
          <BaseInput :model-value="email" type="email" disabled />
        </div>

        <!-- Name -->
        <div>
          <label class="mb-2 block text-sm font-medium text-ink-soft">
            {{ t('profile.name') }}
          </label>
          <BaseInput
            v-model="name"
            :placeholder="t('profile.namePlaceholder')"
            required
            class="w-full"
          />
        </div>

        <!-- Sex -->
        <div>
          <label class="mb-2 block text-sm font-medium text-ink-soft">
            {{ t('profile.sex') }}
          </label>
          <SexToggle v-model="sex" />
        </div>

        <!-- Date of Birth -->
        <div>
          <label class="mb-2 block text-sm font-medium text-ink-soft">
            {{ t('profile.dob') }}
          </label>
          <BaseInput v-model="dob" type="date" class="w-full" />
          <p v-if="dobError" class="mt-1 text-sm text-danger">{{ dobError }}</p>
        </div>

        <!-- Actions -->
        <div class="flex justify-end gap-3 pt-2">
          <BaseButton type="button" variant="secondary" @click="cancel">
            {{ t('app.cancel') }}
          </BaseButton>
          <BaseButton type="submit" :disabled="!canSave">
            {{ t('app.update') }}
          </BaseButton>
        </div>
      </form>
    </AppCard>
  </ViewContainer>
</template>
