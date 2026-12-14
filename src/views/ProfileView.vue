<script setup>
import { ref, computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useI18n } from 'vue-i18n'
import { useToasts } from '@/composables/useToasts.js'
import { useProfileStore, ageAtDate, todayISO } from '@/stores/useProfileStore.js'
import { useRouter } from 'vue-router'
import { canScanQr, transferUrlFromQr } from '@/services/transfer.js'
import { fetchBackup } from '@/services/backup.js'
import AppCard from '@/components/ui/AppCard.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import ViewContainer from '@/components/ui/ViewContainer.vue'
import ImportConfirmModal from '@/components/ImportConfirmModal.vue'
import QrScannerOverlay from '@/components/QrScannerOverlay.vue'
import { UserCircleIcon, QrCodeIcon } from '@heroicons/vue/24/outline'

const { t } = useI18n()
const { pushToast } = useToasts()
const router = useRouter()
const store = useProfileStore()
const { profile } = storeToRefs(store)
const { saveProfile, importProfile, saveLastImportUrl } = store

// Reactive state
const name = ref('')
const gender = ref('')
const email = ref('')
const dob = ref('')
const isEditing = ref(false)
const canScan = canScanQr()
const scanning = ref(false)
const pendingImport = ref(null)
const pendingImportUrl = ref(null)
const importModalOpen = ref(false)

// Initialize from store
if (profile.value) {
  name.value = profile.value.name
  gender.value = profile.value.gender
  email.value = profile.value.email || ''
  dob.value = profile.value.dob || ''
  isEditing.value = true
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
    name.value.trim() &&
    (gender.value === 'M' || gender.value === 'F') &&
    dob.value &&
    !dobError.value,
)

function save() {
  if (!canSave.value) return
  saveProfile({ name: name.value, gender: gender.value, email: email.value, dob: dob.value })
  pushToast(t(isEditing.value ? 'profile.updateSuccess' : 'profile.saveSuccess'), 'success')
  router.push('/')
}

function cancel() {
  router.back()
}

/**
 * A transfer code only carries the address of a Backup, which is then fetched
 * and confirmed like any other import — nothing is replaced until the user says so.
 */
async function onScanned(text) {
  const url = transferUrlFromQr(text)
  if (!url) {
    pushToast(t('transfer.invalidCode'), 'error')
    return
  }
  const result = await fetchBackup(url)
  if (!result.ok) {
    pushToast(t('nav.importFailed'), 'error')
    return
  }
  pendingImport.value = result.data
  pendingImportUrl.value = url
  importModalOpen.value = true
}

function onImportConfirmed() {
  const data = pendingImport.value
  const source = pendingImportUrl.value
  pendingImport.value = null
  pendingImportUrl.value = null
  if (!data) return
  const result = importProfile(data)
  if (!result.ok) {
    pushToast(result.error || t('nav.importFailed'), 'error')
    return
  }
  if (source) saveLastImportUrl(source)
  pushToast(t('nav.profileImported'), 'success')
  router.push('/')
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

    <div v-if="!isEditing" class="mb-4">
      <BaseButton v-if="canScan" class="w-full" type="button" @click="scanning = true">
        <QrCodeIcon class="mr-1 size-5" />
        {{ t('transfer.scanButton') }}
      </BaseButton>
      <p class="mt-2 text-center text-xs text-ink-subtle">{{ t('transfer.scanHint') }}</p>
    </div>

    <AppCard>
      <form @submit.prevent="save" class="space-y-6">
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

        <!-- Gender -->
        <div>
          <label class="mb-2 block text-sm font-medium text-ink-soft">
            {{ t('profile.gender') }}
          </label>
          <div class="inline-flex w-full rounded-lg bg-surface-subtle p-1">
            <label class="flex-1 cursor-pointer">
              <input type="radio" class="peer sr-only" value="M" v-model="gender" required />
              <span
                class="block rounded-md px-4 py-2.5 text-center text-sm font-medium text-ink-muted transition-all duration-150 peer-checked:bg-surface peer-checked:text-ink-strong peer-checked:shadow-sm hover:text-ink-strong active:scale-[0.98] dark:peer-checked:bg-surface-strong"
              >
                {{ t('profile.male') }}
              </span>
            </label>
            <label class="flex-1 cursor-pointer">
              <input type="radio" class="peer sr-only" value="F" v-model="gender" required />
              <span
                class="block rounded-md px-4 py-2.5 text-center text-sm font-medium text-ink-muted transition-all duration-150 peer-checked:bg-surface peer-checked:text-ink-strong peer-checked:shadow-sm hover:text-ink-strong active:scale-[0.98] dark:peer-checked:bg-surface-strong"
              >
                {{ t('profile.female') }}
              </span>
            </label>
          </div>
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
          <BaseButton v-if="isEditing" type="button" variant="secondary" @click="cancel">
            {{ t('app.cancel') }}
          </BaseButton>
          <BaseButton type="submit" :disabled="!canSave">
            {{ isEditing ? t('app.update') : t('app.save') }}
          </BaseButton>
        </div>
      </form>
    </AppCard>

    <QrScannerOverlay
      v-model:open="scanning"
      @detected="onScanned"
      @error="(message) => pushToast(message, 'error')"
    />

    <ImportConfirmModal
      v-model:open="importModalOpen"
      :data="pendingImport"
      @confirm="onImportConfirmed"
    />
  </ViewContainer>
</template>
