import { createRouter, createWebHashHistory } from 'vue-router'
import { storeToRefs } from 'pinia'
import HomeView from '@/views/HomeView.vue'
import { useProfileStore } from '@/stores/useProfileStore.js'
import { dpasteUrlFromCode } from '@/services/backup.js'

const routes = [
  {
    path: '/import/:code',
    name: 'import',
    component: { render: () => null },
    meta: { public: true, noProfile: true },
    beforeEnter: (to) => {
      const store = useProfileStore()
      const url = dpasteUrlFromCode(to.params.code)
      if (url) store.savePendingImportUrl(url)
      return store.isAuthenticated ? { path: '/' } : { name: 'auth-signup' }
    },
  },
  {
    path: '/auth',
    name: 'auth',
    component: () => import('@/views/AuthView.vue'),
    meta: { public: true, noProfile: true },
  },
  {
    path: '/auth/new',
    name: 'auth-signup',
    component: () => import('@/views/AuthView.vue'),
    meta: { public: true, noProfile: true },
  },
  {
    path: '/auth/forgot',
    name: 'auth-forgot',
    component: () => import('@/views/AuthView.vue'),
    meta: { public: true, noProfile: true },
  },
  {
    path: '/reset-password',
    name: 'reset-password',
    component: () => import('@/views/ResetPasswordView.vue'),
    meta: { public: true, noProfile: true },
  },
  { path: '/', name: 'home', component: HomeView },
  { path: '/tests', name: 'tests', component: () => import('@/views/TestsView.vue') },
  {
    path: '/profile',
    name: 'profile',
    component: () => import('@/views/ProfileView.vue'),
    meta: { noProfile: true },
  },
  {
    path: '/settings',
    name: 'settings',
    component: () => import('@/views/SettingsView.vue'),
    meta: { noProfile: true },
  },
  {
    path: '/info',
    name: 'info',
    component: () => import('@/views/InfoView.vue'),
    meta: { noProfile: true },
  },
  {
    path: '/exercise/new',
    name: 'exercise-new',
    component: () => import('@/views/ExerciseEdit.vue'),
  },
  {
    path: '/exercise/new',
    name: 'exercise-new',
    component: () => import('@/views/ExerciseEdit.vue'),
  },
  {
    path: '/exercise/:id/edit',
    name: 'exercise-edit',
    component: () => import('@/views/ExerciseEdit.vue'),
    props: true,
  },
  {
    path: '/exercise/:id',
    name: 'exercise-view',
    component: () => import('@/views/ExerciseView.vue'),
    props: true,
  },
  { path: '/:pathMatch(.*)*', redirect: '/' },
]

const router = createRouter({
  history: createWebHashHistory(),
  routes,
})

router.beforeEach(async (to) => {
  try {
    const store = useProfileStore()
    await store.initialize()
    const { profile, isAuthenticated } = storeToRefs(store)
    const hasProfile = !!profile.value && !!profile.value.name

    if (!to.meta.public && !isAuthenticated.value) {
      return { name: 'auth' }
    }

    if (to.path.startsWith('/auth') && isAuthenticated.value) {
      return hasProfile ? { name: 'home' } : { name: 'profile' }
    }

    if (to.meta.noProfile || hasProfile) {
      return
    }

    return { name: 'profile' }
  } catch {
    return { name: 'auth' }
  }
})

export default router
