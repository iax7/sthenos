<script setup>
import { ref } from 'vue'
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
  InformationCircleIcon,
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

function toggleMenu() {
  menuOpen.value = !menuOpen.value
}

function closeMenu() {
  menuOpen.value = false
}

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
  <nav class="sticky top-0 z-40 w-full border-b border-line bg-surface/90 backdrop-blur">
    <div class="mx-auto flex h-14 max-w-4xl items-center justify-between px-4">
      <h1 class="text-2xl font-bold tracking-wide">{{ t('nav.title') }}</h1>

      <!-- Desktop dropdown (sm+): positioned relative to button -->
      <div v-if="isAuthenticated" class="relative hidden sm:block">
        <BaseButton
          variant="icon"
          @click="toggleMenu"
          aria-haspopup="true"
          :aria-expanded="menuOpen"
          title="Menu"
        >
          <span class="sr-only">Open menu</span>
          <Bars3Icon class="size-7" />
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
            class="absolute top-full right-0 mt-2 w-48 origin-top-right rounded-md border border-line bg-surface py-1 shadow-lg"
          >
            <RouterLink
              :to="{ name: 'home' }"
              class="flex items-center gap-2 px-3 py-2 text-sm transition-colors duration-150 hover:bg-surface-subtle [&.router-link-exact-active]:bg-surface-strong"
              @click="closeMenu"
            >
              <HomeIcon class="h-5 w-5 shrink-0" /><span>{{ t('nav.home') }}</span>
            </RouterLink>
            <RouterLink
              :to="{ name: 'tests' }"
              class="flex items-center gap-2 px-3 py-2 text-sm transition-colors duration-150 hover:bg-surface-subtle [&.router-link-exact-active]:bg-surface-strong"
              @click="closeMenu"
            >
              <RectangleStackIcon class="h-5 w-5 shrink-0" /><span>{{ t('nav.tests') }}</span>
            </RouterLink>
            <RouterLink
              :to="{ name: 'info' }"
              class="flex items-center gap-2 px-3 py-2 text-sm transition-colors duration-150 hover:bg-surface-subtle [&.router-link-exact-active]:bg-surface-strong"
              @click="closeMenu"
            >
              <InformationCircleIcon class="h-5 w-5 shrink-0" /><span>{{ t('nav.info') }}</span>
            </RouterLink>
            <hr class="my-1 border-line" />
            <RouterLink
              :to="{ name: 'profile' }"
              class="flex items-center gap-2 px-3 py-2 text-sm hover:bg-surface-subtle [&.router-link-exact-active]:bg-surface-strong"
              @click="closeMenu"
            >
              <UserCircleIcon class="h-5 w-5 shrink-0" /><span>{{ t('profile.title') }}</span>
            </RouterLink>
            <RouterLink
              :to="{ name: 'settings' }"
              class="flex items-center gap-2 px-3 py-2 text-sm transition-colors duration-150 hover:bg-surface-subtle [&.router-link-exact-active]:bg-surface-strong"
              @click="closeMenu"
            >
              <CogIcon class="h-5 w-5 shrink-0" /><span>{{ t('nav.settings') }}</span>
            </RouterLink>
            <button
              v-if="isAuthenticated"
              type="button"
              class="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-surface-subtle"
              @click="onSignOut"
            >
              <ArrowRightStartOnRectangleIcon class="h-5 w-5 shrink-0" /><span>{{
                t('auth.signOutAction')
              }}</span>
            </button>
          </div>
        </Transition>
      </div>

      <!-- Mobile toggle button -->
      <BaseButton
        v-if="isAuthenticated"
        variant="icon"
        class="sm:hidden"
        @click="toggleMenu"
        aria-haspopup="true"
        :aria-expanded="menuOpen"
        title="Menu"
      >
        <span class="sr-only">Open menu</span>
        <XMarkIcon v-if="menuOpen" class="size-7" />
        <Bars3Icon v-else class="size-7" />
      </BaseButton>
    </div>

    <!-- Mobile full-width menu -->
    <Transition
      enter-active-class="transition duration-150 ease-out"
      enter-from-class="opacity-0 -translate-y-2"
      enter-to-class="opacity-100 translate-y-0"
      leave-active-class="transition duration-100 ease-in"
      leave-from-class="opacity-100 translate-y-0"
      leave-to-class="opacity-0 -translate-y-2"
    >
      <div
        v-if="menuOpen && isAuthenticated"
        class="origin-top border-t border-line bg-surface shadow-md sm:hidden"
      >
        <ul class="divide-y divide-line-faint">
          <li>
            <RouterLink
              :to="{ name: 'home' }"
              class="flex w-full items-center gap-3 px-5 py-4 text-base font-medium transition-colors duration-150 hover:bg-surface-muted active:bg-surface-subtle [&.router-link-exact-active]:bg-surface-strong"
              @click="closeMenu"
            >
              <HomeIcon class="h-6 w-6 shrink-0" /><span>{{ t('nav.home') }}</span>
            </RouterLink>
          </li>
          <li>
            <RouterLink
              :to="{ name: 'tests' }"
              class="flex w-full items-center gap-3 px-5 py-4 text-base font-medium transition-colors duration-150 hover:bg-surface-muted active:bg-surface-subtle [&.router-link-exact-active]:bg-surface-strong"
              @click="closeMenu"
            >
              <RectangleStackIcon class="h-6 w-6 shrink-0" /><span>{{ t('nav.tests') }}</span>
            </RouterLink>
          </li>
          <li>
            <RouterLink
              :to="{ name: 'info' }"
              class="flex w-full items-center gap-3 px-5 py-4 text-base font-medium transition-colors duration-150 hover:bg-surface-muted active:bg-surface-subtle [&.router-link-exact-active]:bg-surface-strong"
              @click="closeMenu"
            >
              <InformationCircleIcon class="h-6 w-6 shrink-0" /><span>{{ t('nav.info') }}</span>
            </RouterLink>
          </li>
          <li>
            <RouterLink
              :to="{ name: 'profile' }"
              class="flex w-full items-center gap-3 px-5 py-4 text-base font-medium hover:bg-surface-muted active:bg-surface-subtle [&.router-link-exact-active]:bg-surface-strong"
              @click="closeMenu"
            >
              <UserCircleIcon class="h-6 w-6 shrink-0" /><span>{{ t('profile.title') }}</span>
            </RouterLink>
          </li>
          <li>
            <RouterLink
              :to="{ name: 'settings' }"
              class="flex w-full items-center gap-3 px-5 py-4 text-base font-medium transition-colors duration-150 hover:bg-surface-muted active:bg-surface-subtle [&.router-link-exact-active]:bg-surface-strong"
              @click="closeMenu"
            >
              <CogIcon class="h-6 w-6 shrink-0" /><span>{{ t('nav.settings') }}</span>
            </RouterLink>
          </li>
          <li v-if="isAuthenticated">
            <button
              type="button"
              class="flex w-full items-center gap-3 px-5 py-4 text-left text-base font-medium hover:bg-surface-muted active:bg-surface-subtle"
              @click="onSignOut"
            >
              <ArrowRightStartOnRectangleIcon class="h-6 w-6 shrink-0" /><span>{{
                t('auth.signOutAction')
              }}</span>
            </button>
          </li>
        </ul>
      </div>
    </Transition>
  </nav>

  <!-- Backdrop for desktop dropdown -->
  <Transition name="fade">
    <div
      v-if="menuOpen && isAuthenticated"
      class="fixed inset-0 z-30 hidden sm:block"
      @click="closeMenu"
      aria-hidden="true"
    />
  </Transition>
</template>
