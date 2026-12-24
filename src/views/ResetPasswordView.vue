<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useToasts } from '@/composables/useToasts.js'
import { useProfileStore, MIN_PASSWORD_LENGTH } from '@/stores/useProfileStore.js'
import AppCard from '@/components/ui/AppCard.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import ViewContainer from '@/components/ui/ViewContainer.vue'
import { ArrowPathIcon, EyeIcon, EyeSlashIcon } from '@heroicons/vue/24/outline'

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const { pushToast } = useToasts()
const store = useProfileStore()

// The backend appends the token as a query parameter, which lands before the
// hash because routing is hash-based.
const search = new URLSearchParams(window.location.search)
const token = String(route.query.token || search.get('token') || '')
const linkError = String(route.query.error || search.get('error') || '')

const password = ref('')
const showPassword = ref(false)
const loading = ref(false)

const tokenValid = computed(() => !!token && !linkError)
const canSubmit = computed(() => !loading.value && password.value.length >= MIN_PASSWORD_LENGTH)

function clearResetQuery() {
  if (!window.location.search) return
  const url = new URL(window.location.href)
  url.search = ''
  window.history.replaceState(window.history.state, '', url)
}

function goToSignIn() {
  clearResetQuery()
  router.replace({ name: 'auth' })
}

async function submit() {
  if (!canSubmit.value) return
  loading.value = true
  try {
    await store.resetPassword(token, password.value)
    pushToast(t('auth.resetSuccess'), 'success')
    goToSignIn()
  } catch (error) {
    const message = String(error?.message || '')
    pushToast(
      message.toLowerCase().includes('failed to fetch')
        ? t('auth.networkFailure')
        : message || t('auth.failure'),
      'error',
    )
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <ViewContainer class="max-w-md">
    <AppCard>
      <h1 class="mb-4 text-2xl font-bold text-ink-strong">{{ t('auth.resetTitle') }}</h1>

      <form v-if="tokenValid" class="space-y-4" @submit.prevent="submit">
        <div>
          <label class="mb-1 block text-sm font-medium text-ink-soft">{{
            t('auth.newPassword')
          }}</label>
          <div class="relative">
            <BaseInput
              v-model="password"
              :type="showPassword ? 'text' : 'password'"
              autocomplete="new-password"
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
        </div>

        <BaseButton type="submit" class="w-full" :disabled="!canSubmit">
          <ArrowPathIcon v-if="loading" class="mr-2 size-5 animate-spin" aria-hidden="true" />
          {{ loading ? t('auth.loading') : t('auth.resetSubmit') }}
        </BaseButton>
      </form>

      <p v-else class="text-sm text-danger">{{ t('auth.resetLinkInvalid') }}</p>

      <div class="mt-4 text-center text-sm text-ink-muted">
        <button
          type="button"
          class="font-semibold text-accent-text hover:text-accent-strong"
          @click="goToSignIn"
        >
          {{ t('auth.backToSignIn') }}
        </button>
      </div>
    </AppCard>
  </ViewContainer>
</template>
