<script setup>
import { onMounted, onUnmounted, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import AppNavbar from '@/components/AppNavbar.vue'
import AppFooter from '@/components/ui/AppFooter.vue'
import ToastContainer from '@/components/ui/ToastContainer.vue'
import ReloadPrompt from '@/components/ReloadPrompt.vue'
import OfflineBanner from '@/components/ui/OfflineBanner.vue'
import { useProfileStore } from '@/stores/useProfileStore.js'

const { locale } = useI18n()
const store = useProfileStore()

// The backend SDK emits no auth-state event, so re-check the session on return.
function onVisibilityChange() {
  if (document.visibilityState === 'visible') store.refreshSession()
}

onMounted(() => document.addEventListener('visibilitychange', onVisibilityChange))
onUnmounted(() => document.removeEventListener('visibilitychange', onVisibilityChange))

// Sync HTML lang attribute with current locale
watch(
  locale,
  (newLocale) => {
    document.documentElement.setAttribute('lang', newLocale)
  },
  { immediate: true },
)
</script>

<template>
  <div class="flex min-h-screen w-full flex-col">
    <AppNavbar />
    <main class="flex flex-1 flex-col gap-4 px-4 pt-4 pb-6 md:items-center">
      <OfflineBanner />
      <router-view v-slot="{ Component, route }">
        <Transition name="page-sweep" mode="out-in">
          <component :is="Component" :key="route.path" />
        </Transition>
      </router-view>
    </main>
    <AppFooter />
    <ToastContainer />
    <ReloadPrompt />
  </div>
</template>
