<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { storeToRefs } from 'pinia'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { useToasts } from '@/composables/useToasts.js'
import { useProfileStore } from '@/stores/useProfileStore.js'
import BaseButton from '@/components/ui/BaseButton.vue'
import {
  ArrowRightStartOnRectangleIcon,
  Bars3Icon,
  CogIcon,
  HomeIcon,
  RectangleStackIcon,
  UserCircleIcon,
  XMarkIcon,
} from '@heroicons/vue/24/outline'

const { t } = useI18n()
const router = useRouter()
const { pushToast } = useToasts()
const store = useProfileStore()
const { isAuthenticated } = storeToRefs(store)

const menuOpen = ref(false)
const root = ref(null)

function toggleMenu() {
  menuOpen.value = !menuOpen.value
}

function closeMenu() {
  menuOpen.value = false
}

function onDocumentClick(event) {
  if (menuOpen.value && root.value && !root.value.contains(event.target)) closeMenu()
}

function onKeydown(event) {
  if (event.key === 'Escape') closeMenu()
}

onMounted(() => {
  document.addEventListener('click', onDocumentClick)
  document.addEventListener('keydown', onKeydown)
})

onUnmounted(() => {
  document.removeEventListener('click', onDocumentClick)
  document.removeEventListener('keydown', onKeydown)
})

async function onSignOut() {
  try {
    await store.signOut()
    closeMenu()
    router.replace({ name: 'auth' })
  } catch (error) {
    pushToast(error?.message || t('auth.failure'), 'error')
  }
}
</script>

<template>
  <div v-if="isAuthenticated" ref="root" class="relative z-50 ml-auto shrink-0" @click.stop>
    <BaseButton
      variant="icon"
      class="size-11 sm:size-9"
      @click="toggleMenu"
      aria-haspopup="true"
      :aria-expanded="menuOpen"
      title="Menu"
    >
      <span class="sr-only">Open menu</span>
      <XMarkIcon v-if="menuOpen" class="size-7 sm:size-6" />
      <Bars3Icon v-else class="size-7 sm:size-6" />
    </BaseButton>
    <Transition
      enter-active-class="transition duration-150 ease-out"
      enter-from-class="opacity-0 scale-95"
      enter-to-class="opacity-100 scale-100"
      leave-active-class="transition duration-100 ease-in"
      leave-from-class="opacity-100 scale-100"
      leave-to-class="opacity-0 scale-95"
    >
      <div
        v-if="menuOpen"
        class="absolute top-full right-0 mt-2 w-60 origin-top-right rounded-xl border border-line bg-surface py-1.5 shadow-lg sm:w-52 sm:rounded-lg sm:py-1"
      >
        <RouterLink
          :to="{ name: 'home' }"
          class="flex items-center gap-3 px-4 py-3 text-base font-medium transition-colors duration-150 hover:bg-surface-subtle sm:gap-2 sm:px-3 sm:py-2 sm:text-sm sm:font-normal [&.router-link-exact-active]:bg-surface-strong"
          @click="closeMenu"
        >
          <HomeIcon class="size-6 shrink-0 sm:size-5" /><span>{{ t('nav.home') }}</span>
        </RouterLink>
        <RouterLink
          :to="{ name: 'profile' }"
          class="flex items-center gap-3 px-4 py-3 text-base font-medium hover:bg-surface-subtle sm:gap-2 sm:px-3 sm:py-2 sm:text-sm sm:font-normal [&.router-link-exact-active]:bg-surface-strong"
          @click="closeMenu"
        >
          <UserCircleIcon class="size-6 shrink-0 sm:size-5" /><span>{{ t('profile.title') }}</span>
        </RouterLink>
        <RouterLink
          :to="{ name: 'tests' }"
          class="flex items-center gap-3 px-4 py-3 text-base font-medium transition-colors duration-150 hover:bg-surface-subtle sm:gap-2 sm:px-3 sm:py-2 sm:text-sm sm:font-normal [&.router-link-exact-active]:bg-surface-strong"
          @click="closeMenu"
        >
          <RectangleStackIcon class="size-6 shrink-0 sm:size-5" /><span>{{ t('nav.tests') }}</span>
        </RouterLink>
        <RouterLink
          :to="{ name: 'settings' }"
          class="flex items-center gap-3 px-4 py-3 text-base font-medium transition-colors duration-150 hover:bg-surface-subtle sm:gap-2 sm:px-3 sm:py-2 sm:text-sm sm:font-normal [&.router-link-exact-active]:bg-surface-strong"
          @click="closeMenu"
        >
          <CogIcon class="size-6 shrink-0 sm:size-5" /><span>{{ t('nav.settings') }}</span>
        </RouterLink>
        <hr class="my-1 border-line" />
        <button
          type="button"
          class="flex w-full items-center gap-3 px-4 py-3 text-left text-base font-medium hover:bg-surface-subtle sm:gap-2 sm:px-3 sm:py-2 sm:text-sm sm:font-normal"
          @click="onSignOut"
        >
          <ArrowRightStartOnRectangleIcon class="size-6 shrink-0 sm:size-5" /><span>{{
            t('auth.signOutAction')
          }}</span>
        </button>
      </div>
    </Transition>
  </div>
</template>
