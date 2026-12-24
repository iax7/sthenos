<script setup>
import { computed, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useToasts } from '@/composables/useToasts.js'
import { fetchBackup } from '@/services/backup.js'
import {
  useProfileStore,
  ageAtDate,
  todayISO,
  migrateProfile,
  normalizeProfile,
  MIN_PASSWORD_LENGTH,
} from '@/stores/useProfileStore.js'
import AppCard from '@/components/ui/AppCard.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import ViewContainer from '@/components/ui/ViewContainer.vue'
import SexToggle from '@/components/ui/SexToggle.vue'
import { ArrowPathIcon, EyeIcon, EyeSlashIcon } from '@heroicons/vue/24/outline'

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const { pushToast } = useToasts()
const store = useProfileStore()
const { pendingImportUrl } = storeToRefs(store)

const email = ref('')
const password = ref('')
const name = ref('')
const sex = ref('')
const dob = ref('')
const loading = ref(false)
const showPasswordChecks = ref(false)
const showPassword = ref(false)

// Pre-fill from the store's migrated local profile, if any.
const legacyProfile = store.getLegacyProfile()
if (legacyProfile?.name) {
  name.value = legacyProfile.name
  sex.value = legacyProfile.sex
  dob.value = legacyProfile.dob
}

const isSignUp = computed(() => route.name === 'auth-signup')
const isForgot = computed(() => route.name === 'auth-forgot')

watch(
  [isSignUp, pendingImportUrl],
  async ([signUp, url]) => {
    if (!signUp || !url) return
    const result = await fetchBackup(url)
    if (!result.ok) return
    const imported = normalizeProfile(migrateProfile(result.data))
    if (!name.value && imported.name) name.value = imported.name
    if (!sex.value && imported.sex) sex.value = imported.sex
    if (!dob.value && imported.dob) dob.value = imported.dob
    if (!email.value && imported.email) email.value = imported.email
  },
  { immediate: true },
)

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
  if (!email.value.trim()) return false
  if (isForgot.value) return true
  if (password.value.length < MIN_PASSWORD_LENGTH) return false
  if (isSignUp.value) {
    return (
      name.value.trim() && (sex.value === 'M' || sex.value === 'F') && dob.value && !dobError.value
    )
  }
  return true
})

const passwordStrength = computed(() => {
  const pw = password.value
  if (!pw) return { score: 0, label: '', color: '' }
  let score = 1
  if (pw.length >= MIN_PASSWORD_LENGTH) score++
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
    { met: pw.length >= MIN_PASSWORD_LENGTH, label: t('auth.checkMinLength') },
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
  if (error?.code === 'user_already_exists' || message.toLowerCase().includes('already exists')) {
    return t('auth.emailTaken')
  }
  return message || t('auth.failure')
}

async function submit() {
  if (!canSubmit.value) return
  loading.value = true
  try {
    if (isForgot.value) {
      await store.requestPasswordReset(email.value.trim())
      pushToast(t('auth.resetEmailSent'), 'success')
      await router.replace({ name: 'auth' })
      return
    }

    if (!isSignUp.value) {
      await store.signIn(email.value.trim(), password.value)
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
</script>

<template>
  <ViewContainer class="max-w-md">
    <AppCard>
      <h1 class="mb-4 text-2xl font-bold text-ink-strong">
        {{
          isForgot
            ? t('auth.forgotTitle')
            : isSignUp
              ? t('auth.signUpTitle')
              : t('auth.signInTitle')
        }}
      </h1>

      <form class="space-y-4" @submit.prevent="submit">
        <p v-if="isForgot" class="text-sm text-ink-muted">{{ t('auth.forgotHint') }}</p>

        <div>
          <label class="mb-1 block text-sm font-medium text-ink-soft">{{ t('auth.email') }}</label>
          <BaseInput
            v-model="email"
            type="email"
            autocomplete="email"
            :placeholder="t('profile.emailPlaceholder')"
          />
        </div>

        <!-- Profile fields (signup only) -->
        <template v-if="isSignUp">
          <div>
            <label class="mb-1 block text-sm font-medium text-ink-soft">{{
              t('profile.name')
            }}</label>
            <BaseInput
              v-model="name"
              :placeholder="t('profile.namePlaceholder')"
              required
              class="w-full"
            />
          </div>

          <div>
            <label class="mb-1 block text-sm font-medium text-ink-soft">{{
              t('profile.sex')
            }}</label>
            <SexToggle v-model="sex" />
          </div>

          <div>
            <label class="mb-1 block text-sm font-medium text-ink-soft">{{
              t('profile.dob')
            }}</label>
            <BaseInput v-model="dob" type="date" class="w-full" />
            <p v-if="dobError" class="mt-1 text-sm text-danger">{{ dobError }}</p>
          </div>

          <hr class="border-line" />
        </template>

        <div v-if="!isForgot">
          <label class="mb-1 block text-sm font-medium text-ink-soft">{{
            t('auth.password')
          }}</label>
          <div class="relative">
            <BaseInput
              v-model="password"
              :type="showPassword ? 'text' : 'password'"
              autocomplete="current-password"
              :placeholder="t('auth.passwordHint')"
              class="pr-10"
            />
            <button
              type="button"
              class="absolute inset-y-0 right-0 flex items-center px-3 text-ink-muted transition-colors hover:text-ink-strong focus:text-accent-focus focus:outline-none"
              :aria-label="showPassword ? t('auth.hidePassword') : t('auth.showPassword')"
              :title="showPassword ? t('auth.hidePassword') : t('auth.showPassword')"
              @click="showPassword = !showPassword"
            >
              <EyeSlashIcon v-if="showPassword" class="size-5" aria-hidden="true" />
              <EyeIcon v-else class="size-5" aria-hidden="true" />
            </button>
          </div>
          <button
            v-if="!isSignUp"
            type="button"
            class="mt-1 text-xs font-medium text-accent-text hover:text-accent-strong"
            @click="router.push({ name: 'auth-forgot' })"
          >
            {{ t('auth.forgotAction') }}
          </button>
          <div v-if="isSignUp && password" class="mt-1.5">
            <div class="flex items-center gap-2">
              <div class="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-strong">
                <div
                  class="h-full rounded-full transition-all duration-300"
                  :class="passwordStrength.color"
                  :style="{ width: `${(passwordStrength.score / 6) * 100}%` }"
                />
              </div>
              <span class="shrink-0 text-xs font-medium text-ink-subtle">{{
                passwordStrength.label
              }}</span>
              <button
                type="button"
                class="flex size-4 shrink-0 items-center justify-center rounded-full border border-line text-[10px] font-semibold text-ink-muted hover:text-ink-strong"
                :aria-expanded="showPasswordChecks"
                :aria-label="t('auth.passwordRequirements')"
                :title="t('auth.passwordRequirements')"
                @click="showPasswordChecks = !showPasswordChecks"
              >
                ?
              </button>
            </div>
            <div
              class="grid transition-[grid-template-rows] duration-200 ease-out"
              :class="showPasswordChecks ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'"
              :aria-hidden="!showPasswordChecks"
            >
              <div class="min-h-0 overflow-hidden">
                <ul class="grid grid-cols-2 gap-x-2 gap-y-0.5 pt-1.5">
                  <li
                    v-for="check in passwordChecks"
                    :key="check.label"
                    class="flex items-center gap-1 text-xs"
                    :class="check.met ? 'text-success-bright' : 'text-ink-faint'"
                  >
                    <svg class="size-3.5 shrink-0" viewBox="0 0 20 20" fill="currentColor">
                      <path
                        v-if="check.met"
                        fill-rule="evenodd"
                        d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm3.857-9.809a.75.75 0 0 0-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 1 0-1.06 1.061l2.5 2.5a.75.75 0 0 0 1.137-.089l4-5.5Z"
                        clip-rule="evenodd"
                      />
                      <circle
                        v-else
                        cx="10"
                        cy="10"
                        r="5.5"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="2"
                      />
                    </svg>
                    {{ check.label }}
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        <BaseButton type="submit" class="w-full" :disabled="!canSubmit">
          <ArrowPathIcon v-if="loading" class="mr-2 size-5 animate-spin" aria-hidden="true" />
          {{
            loading
              ? t('auth.loading')
              : isForgot
                ? t('auth.forgotSubmit')
                : isSignUp
                  ? t('auth.signUpAction')
                  : t('auth.signInAction')
          }}
        </BaseButton>
      </form>

      <div class="mt-4 text-center text-sm text-ink-muted">
        <template v-if="isForgot">
          <button
            type="button"
            class="font-semibold text-accent-text hover:text-accent-strong"
            @click="router.push({ name: 'auth' })"
          >
            {{ t('auth.backToSignIn') }}
          </button>
        </template>
        <template v-else>
          <span>{{ isSignUp ? t('auth.haveAccount') : t('auth.noAccount') }}</span>
          <button
            type="button"
            class="ml-1 font-semibold text-accent-text hover:text-accent-strong"
            @click="router.push({ name: isSignUp ? 'auth' : 'auth-signup' })"
          >
            {{ isSignUp ? t('auth.signInAction') : t('auth.signUpAction') }}
          </button>
        </template>
      </div>
    </AppCard>
  </ViewContainer>
</template>
