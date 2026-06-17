import '@/assets/main.css'

import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { createI18n } from 'vue-i18n'
import App from '@/App.vue'
import router from '@/router'
import { useProfileStore } from '@/stores/useProfileStore.js'

import en from '@/locales/en.json'
import es from '@/locales/es.json'
const browserLang = navigator.language.split('-')[0] // 'es' or 'en'

const i18n = createI18n({
  legacy: false,
  locale: ['en', 'es'].includes(browserLang) ? browserLang : 'en',
  fallbackLocale: 'en',
  messages: { en, es },
})

const app = createApp(App)
const pinia = createPinia()

app.use(pinia)
app.use(router)
app.use(i18n)

const store = useProfileStore(pinia)

store
  .initialize()
  .catch((error) => {
    console.error('[main] Failed to initialize profile store:', error)
  })
  .finally(() => {
    app.mount('#app')
  })
