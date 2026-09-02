<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useI18n } from 'vue-i18n'
import { useToasts } from '@/composables/useToasts.js'
import { useProfileStore, normalizeLegacyProfile, ageAtDate, todayISO } from '@/stores/useProfileStore.js'
import AppCard from '@/components/ui/AppCard.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import ViewContainer from '@/components/ui/ViewContainer.vue'
import SexToggle from '@/components/ui/SexToggle.vue'

const router = useRouter()
const { t } = useI18n()
const { pushToast } = useToasts()
const store = useProfileStore()
const { offline } = storeToRefs(store)

const email = ref('')
const password = ref('')
const name = ref('')
const sex = ref('')
const dob = ref('')
const loading = ref(false)
const mode = ref('signin') // signin | signup

// Pre-fill from local profile if available, applying the same migration rules as the store.
try {
  const local = JSON.parse(localStorage.getItem('user_profile_v1') || 'null')
  if (local) {
    const migrated = normalizeLegacyProfile(local)
    if (migrated.name) {
      name.value = migrated.name
      sex.value = migrated.sex
      dob.value = migrated.dob
    }
  }
} catch { /* ignore corrupt data */ }

const isSignUp = computed(() => mode.value === 'signup')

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

const canSubmit = computed(() => {
  if (loading.value) return false
  if (!email.value.trim() || password.value.length < 6) return false
  if (isSignUp.value) {
    return name.value.trim() && (sex.value === 'M' || sex.value === 'F') && dob.value && !dobError.value
  }
  return true
})

const passwordStrength = computed(() => {
  const pw = password.value
  if (!pw) return { score: 0, label: '', color: '' }
  let score = 1
  if (pw.length >= 6) score++
  if (pw.length >= 10) score++
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++
  if (/\d/.test(pw)) score++
  if (/[^a-zA-Z0-9]/.test(pw)) score++

  const levels = [
    { label: t('auth.strengthWeak'), color: 'bg-red-400' },
    { label: t('auth.strengthWeak'), color: 'bg-red-400' },
    { label: t('auth.strengthFair'), color: 'bg-yellow-400' },
    { label: t('auth.strengthGood'), color: 'bg-blue-400' },
    { label: t('auth.strengthStrong'), color: 'bg-green-500' },
    { label: t('auth.strengthStrong'), color: 'bg-green-500' },
  ]
  const idx = Math.min(score, levels.length) - 1
  const lvl = levels[Math.max(0, idx)]
  return { score, label: lvl.label, color: lvl.color }
})

const passwordChecks = computed(() => {
  const pw = password.value
  return [
    { met: pw.length >= 6, label: t('auth.checkMinLength') },
    { met: pw.length >= 10, label: t('auth.checkLongLength') },
    { met: /[a-z]/.test(pw) && /[A-Z]/.test(pw), label: t('auth.checkMixedCase') },
    { met: /\d/.test(pw), label: t('auth.checkNumber') },
    { met: /[^a-zA-Z0-9]/.test(pw), label: t('auth.checkSpecial') },
  ]
})

function resolveAuthErrorMessage(error) {
  const message = String(error?.message || '')
  if (message.toLowerCase().includes('failed to fetch')) {
    return t('auth.networkFailure')
  }
  return message || t('auth.failure')
}

async function submit() {
  if (!canSubmit.value) return
  loading.value = true
  try {
    if (!isSignUp.value) {
      await store.signIn(email.value.trim(), password.value)
      await store.loadProfile()
      router.replace(store.hasProfile ? '/' : '/profile')
      return
    }

    await store.signUp(email.value.trim(), password.value, {
      name: name.value,
      sex: sex.value,
      dob: dob.value,
    })
    pushToast(t('auth.signupSuccess'), 'success')
    router.replace('/')
  } catch (error) {
    pushToast(resolveAuthErrorMessage(error), 'error')
  } finally {
    loading.value = false
  }
}
async function retryConnection() {
  await store.retry()
  router.replace('/')
}
</script>

<template>
  <ViewContainer class="max-w-md">
    <div v-if="offline"
      class="mb-4 flex items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm">
      <span class="text-amber-800">{{ t('auth.offline') }}</span>
      <BaseButton variant="secondary" type="button" @click="retryConnection">
        {{ t('auth.retry') }}
      </BaseButton>
    </div>

    <AppCard>
      <h1 class="text-2xl font-bold text-gray-900 mb-4">
        {{ isSignUp ? t('auth.signUpTitle') : t('auth.signInTitle') }}
      </h1>

      <form class="space-y-4" @submit.prevent="submit">
        <!-- Profile fields (signup only) -->
        <template v-if="isSignUp">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">{{ t('profile.name') }}</label>
            <BaseInput v-model="name" :placeholder="t('profile.namePlaceholder')" required class="w-full" />
          </div>

          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">{{ t('profile.sex') }}</label>
            <SexToggle v-model="sex" />
          </div>

          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">{{ t('profile.dob') }}</label>
            <BaseInput v-model="dob" type="date" class="w-full" />
            <p v-if="dobError" class="mt-1 text-sm text-red-600">{{ dobError }}</p>
          </div>

          <hr class="border-gray-200" />
        </template>

        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">{{ t('auth.email') }}</label>
          <BaseInput v-model="email" type="email" autocomplete="email" :placeholder="t('profile.emailPlaceholder')" />
        </div>

        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">{{ t('auth.password') }}</label>
          <BaseInput v-model="password" type="password" autocomplete="current-password"
            :placeholder="t('auth.passwordHint')" />
          <div v-if="isSignUp && password" class="mt-1.5 space-y-1.5">
            <div class="flex items-center gap-2">
              <div class="flex-1 h-1.5 rounded-full bg-gray-200 overflow-hidden">
                <div class="h-full rounded-full transition-all duration-300" :class="passwordStrength.color"
                  :style="{ width: `${(passwordStrength.score / 6) * 100}%` }" />
              </div>
              <span class="text-xs font-medium text-gray-500 shrink-0">{{ passwordStrength.label }}</span>
            </div>
            <ul class="grid grid-cols-2 gap-x-2 gap-y-0.5">
              <li v-for="check in passwordChecks" :key="check.label" class="flex items-center gap-1 text-xs"
                :class="check.met ? 'text-green-600' : 'text-gray-400'">
                <svg class="size-3.5 shrink-0" viewBox="0 0 20 20" fill="currentColor">
                  <path v-if="check.met" fill-rule="evenodd"
                    d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm3.857-9.809a.75.75 0 0 0-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 1 0-1.06 1.061l2.5 2.5a.75.75 0 0 0 1.137-.089l4-5.5Z"
                    clip-rule="evenodd" />
                  <circle v-else cx="10" cy="10" r="5.5" fill="none" stroke="currentColor" stroke-width="2" />
                </svg>
                {{ check.label }}
              </li>
            </ul>
          </div>
        </div>

        <BaseButton type="submit" class="w-full" :disabled="!canSubmit">
          {{ loading ? t('auth.loading') : isSignUp ? t('auth.signUpAction') : t('auth.signInAction') }}
        </BaseButton>
      </form>

      <div class="mt-4 text-sm text-center text-gray-600">
        <span>{{ isSignUp ? t('auth.haveAccount') : t('auth.noAccount') }}</span>
        <button type="button" class="ml-1 font-semibold text-blue-600 hover:text-blue-700"
          @click="mode = isSignUp ? 'signin' : 'signup'">
          {{ isSignUp ? t('auth.signInAction') : t('auth.signUpAction') }}
        </button>
      </div>
    </AppCard>
  </ViewContainer>
</template>
