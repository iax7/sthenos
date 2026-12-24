<script setup>
/**
 * Settings View - Profile backup/restore functionality
 *
 * DATA ENCODING STRATEGY:
 * - Online backups: Base64 encoded for light obfuscation
 *   → Prevents search engine indexing of sensitive data
 *   → See: encodeBackup() and fetchBackup() in services/backup.js
 *   → Current provider: dpaste.com (easy to migrate if needed)
 *
 * - Local file export/import: Plain JSON (human-readable)
 *   → Users can inspect and edit downloaded files
 *   → See: downloadProfile() and handleFileChange()
 *
 * DO NOT remove base64 encoding from online backups - it's intentional privacy protection.
 */
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useToasts } from '@/composables/useToasts.js'
import { useTheme } from '@/composables/useTheme.js'
import { usePwaInstall } from '@/composables/usePwaInstall.js'
import { storeToRefs } from 'pinia'
import { useProfileStore } from '@/stores/useProfileStore.js'
import { generateLLMPrompt } from '@/services/promptGenerator.js'
import { encodeBackup, fetchBackup, hashBackup, legacyBackupEnabled } from '@/services/backup.js'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import AppCard from '@/components/ui/AppCard.vue'
import AppVersion from '@/components/AppVersion.vue'
import ViewContainer from '@/components/ui/ViewContainer.vue'
import ConfirmModal from '@/components/ui/ConfirmModal.vue'
import ImportConfirmModal from '@/components/ImportConfirmModal.vue'
import {
  ArrowLeftIcon,
  ArrowUpRightIcon,
  ArrowDownTrayIcon,
  ArrowUpTrayIcon,
  DocumentIcon,
  InformationCircleIcon,
  CloudArrowUpIcon,
  ClipboardDocumentIcon,
  QrCodeIcon,
  TrashIcon,
  SparklesIcon,
  SwatchIcon,
  MoonIcon,
  ComputerDesktopIcon,
  SunIcon,
} from '@heroicons/vue/24/outline'

const router = useRouter()
const { t, locale } = useI18n()
const store = useProfileStore()
const { hasProfile } = storeToRefs(store)
const {
  exportProfile,
  saveLastImportUrl,
  getLastImportUrl,
  clearLastImportUrl,
  clearPendingImportUrl,
  saveImportCache,
  getImportCache,
  importProfile,
  loadProfile,
  deleteAccount,
} = store
const { profile, tests } = storeToRefs(store)
const { pushToast } = useToasts()
const { theme, setTheme } = useTheme()
const {
  isInstalled: pwaInstalled,
  isIOS: pwaIsIOS,
  canPrompt: pwaCanPrompt,
  install: installPwa,
} = usePwaInstall()

const themeOptions = [
  { value: 'system', labelKey: 'settings.themeSystem', icon: ComputerDesktopIcon },
  { value: 'light', labelKey: 'settings.themeLight', icon: SunIcon },
  { value: 'dark', labelKey: 'settings.themeDark', icon: MoonIcon },
]

const themeTrack = ref(null)
const themePill = ref(null)
const pillReady = ref(false)
const activeThemeIndex = computed(() =>
  themeOptions.findIndex((option) => option.value === theme.value),
)

function placeThemePill() {
  const button = themeTrack.value?.querySelectorAll('button')[activeThemeIndex.value]
  if (!themePill.value || !button) return
  themePill.value.style.width = `${button.offsetWidth}px`
  themePill.value.style.transform = `translateX(${button.offsetLeft}px)`
}

watch(activeThemeIndex, placeThemePill, { flush: 'post' })

onMounted(() => {
  placeThemePill()
  pillReady.value = true
  window.addEventListener('resize', placeThemePill)
})

onBeforeUnmount(() => window.removeEventListener('resize', placeThemePill))

// A pasted backup expires after 365 days; stop reusing it a month before.
const PASTE_TTL_MS = 300 * 24 * 60 * 60 * 1000

const hasTests = computed(() => tests.value && tests.value.length > 0)

const clearModalOpen = ref(false)
const importModalOpen = ref(false)
const pendingImportData = ref(null)
const pendingImportSource = ref(null) // 'url' or 'file'
const fileInput = ref(null)
const qrCode = ref('')
const generatingQr = ref(false)

const url = ref(getLastImportUrl() || '')
const uploading = ref(false)

// When the URL in the field is the paste of the current data, we know when it was exported.
const exportedAt = ref(null)

function refreshExportedAt() {
  const cache = getImportCache()
  const current = (url.value || '').trim()
  exportedAt.value = cache && cache.url === current ? cache.at : null
}

watch(url, refreshExportedAt)
refreshExportedAt()

// updatedAt moves on every save and import, even when the data is identical,
// so the cache fingerprint must ignore it or unchanged backups re-upload.
function hashSource(json) {
  const data = JSON.parse(json)
  delete data.updatedAt
  return JSON.stringify(data)
}

async function copyLLMPrompt() {
  if (!hasTests.value) {
    pushToast(t('settings.llmPromptNoData'), 'error')
    return
  }
  const prompt = generateLLMPrompt(profile.value, tests.value, locale.value)
  try {
    await navigator.clipboard.writeText(prompt)
    pushToast(t('settings.llmPromptCopied'), 'success')
  } catch {
    pushToast(t('settings.copyFailed'), 'error')
  }
}

function goBack() {
  router.back()
}

function confirmClear() {
  clearModalOpen.value = true
}

/**
 * Show import confirmation dialog with parsed data.
 */
function showImportConfirm(parsed, source) {
  pendingImportData.value = parsed
  pendingImportSource.value = source
  importModalOpen.value = true
}

/**
 * Execute the actual import after user confirms.
 */
async function onImportConfirmed() {
  const parsed = pendingImportData.value
  const source = pendingImportSource.value
  pendingImportData.value = null
  pendingImportSource.value = null
  if (!parsed) return

  try {
    const result = await importProfile(parsed)
    if (result.ok) {
      if (source === 'url') {
        const rawUrl = (url.value || '').trim()
        saveLastImportUrl(rawUrl)
        clearPendingImportUrl()
        try {
          await loadProfile()
        } catch (e) {
          void e
        }
      }
      pushToast(t('nav.profileImported'), 'success')
      if (router.currentRoute.value.path !== '/') {
        router.replace('/')
      }
    } else {
      pushToast(result.error || t('nav.importFailed'), 'error')
    }
  } catch (error) {
    pushToast(error?.message || t('nav.importFailed'), 'error')
  }
}

async function onClearConfirmed() {
  try {
    await deleteAccount()
    pushToast(t('settings.accountDeleted'), 'success')
    router.replace({ name: 'auth' })
  } catch (error) {
    pushToast(error?.message || t('nav.importFailed'), 'error')
  }
}

/**
 * Upload profile backup to online paste service.
 * @param {string} [json] backup payload, defaults to the current one
 * @returns {Promise<string|null>} paste URL, or null when the upload failed
 */
async function backupOnline(json = exportProfile()) {
  try {
    uploading.value = true

    const encodedContent = encodeBackup(json)

    // Online paste service API (currently: dpaste.com) - supports CORS natively
    const resp = await fetch('https://dpaste.com/api/v2/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': 'Sthenos-App/1.0',
      },
      body: new URLSearchParams({
        content: encodedContent,
        syntax: 'text', // Changed from 'json' since content is base64
        expiry_days: '365',
      }),
    })

    if (!resp.ok) {
      pushToast(t('settings.uploadFailed') + ` ${resp.status} ${resp.statusText}`, 'error')
      return null
    }

    const pasteUrl = (await resp.text()).trim()
    if (!pasteUrl) {
      pushToast(t('settings.uploadFailed'), 'error')
      return null
    }

    url.value = pasteUrl
    try {
      saveLastImportUrl(pasteUrl)
      saveImportCache(pasteUrl, await hashBackup(hashSource(json)))
    } catch {
      // ignore
    }
    refreshExportedAt()
    pushToast(t('settings.uploadSuccess'), 'success')
    return pasteUrl
  } catch (err) {
    pushToast(err.message || t('settings.uploadFailed'), 'error')
    return null
  } finally {
    uploading.value = false
  }
}

/**
 * Upload a fresh Backup and render its address as a QR code for a Transfer.
 * Reuses the last upload while the payload is unchanged and the paste is recent.
 */
async function generateTransferQr() {
  generatingQr.value = true
  try {
    const json = exportProfile()
    const hash = await hashBackup(hashSource(json))
    const cache = getImportCache()
    const cached = hash && cache?.hash === hash && Date.now() - (cache.at || 0) < PASTE_TTL_MS

    const pasteUrl = cached ? cache.url : await backupOnline(json)
    if (!pasteUrl) return

    url.value = pasteUrl
    const { renderSVG } = await import('uqr')
    qrCode.value = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(renderSVG(pasteUrl))}`
  } catch {
    pushToast(t('transfer.qrFailed'), 'error')
  } finally {
    generatingQr.value = false
  }
}

async function fetchFromUrl() {
  const rawUrl = (url.value || '').trim()
  if (!rawUrl) {
    pushToast(t('settings.noUrl'), 'error')
    return
  }

  const result = await fetchBackup(rawUrl)
  if (result.ok) {
    showImportConfirm(result.data, 'url')
  } else {
    pushToast(t('nav.importFailed'), 'error')
  }
}

function clearSaved() {
  clearLastImportUrl()
  url.value = ''
  pushToast(t('settings.urlCleared'), 'success')
}

async function copyUrl() {
  const urlText = (url.value || '').trim()
  if (!urlText) {
    pushToast(t('settings.noUrl'), 'error')
    return
  }
  try {
    await navigator.clipboard.writeText(urlText)
    pushToast(t('settings.urlCopied'), 'success')
  } catch {
    pushToast(t('settings.copyFailed'), 'error')
  }
}

/**
 * Download profile as plain JSON file (no encoding).
 * Local file exports use plain JSON for easy inspection/editing.
 * DO NOT apply base64 encoding here - users should see readable JSON.
 */
function downloadProfile() {
  const json = exportProfile()
  const blob = new Blob([json], { type: 'application/json' })
  const a = document.createElement('a')
  const date = new Date().toISOString().slice(0, 10)
  a.href = URL.createObjectURL(blob)
  a.download = `profile-${date}.json`
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(a.href)
  pushToast(t('nav.jsonDownloaded'), 'success')
}

function triggerUpload() {
  fileInput.value?.click()
}

/**
 * Handle local file upload (plain JSON).
 * Local file imports expect plain JSON (no base64 decoding).
 * DO NOT decode base64 here - local files are plain JSON.
 */
function handleFileChange(e) {
  const file = e.target.files && e.target.files[0]
  if (!file) return
  const reader = new FileReader()
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result)
      if (!parsed || typeof parsed !== 'object' || typeof parsed.name !== 'string') {
        pushToast(t('nav.importFailed'), 'error')
        return
      }
      showImportConfirm(parsed, 'file')
    } catch {
      pushToast(t('nav.invalidJson'), 'error')
    }
    e.target.value = ''
  }
  reader.readAsText(file)
}
</script>

<template>
  <ViewContainer>
    <div class="flex items-center justify-between">
      <h2>
        {{ t('settings.title') }}
      </h2>
      <BaseButton variant="secondary" type="button" @click="goBack">
        <ArrowLeftIcon class="mr-1 size-5" />
        {{ t('app.back') }}
      </BaseButton>
    </div>

    <AppCard>
      <h2 class="flex items-center gap-2 text-sm font-medium text-ink-soft">
        <ArrowDownTrayIcon class="size-5" />
        {{ t('pwa.installTitle') }}
      </h2>
      <p v-if="pwaInstalled" class="text-sm text-ink-muted">{{ t('pwa.installed') }}</p>
      <template v-else-if="pwaIsIOS">
        <p class="text-sm text-ink-muted">{{ t('pwa.iosHint') }}</p>
      </template>
      <template v-else-if="pwaCanPrompt">
        <p class="text-sm text-ink-muted">{{ t('pwa.cardDescription') }}</p>
        <div class="mt-3 flex items-center">
          <BaseButton @click="installPwa">
            <ArrowDownTrayIcon class="mr-1 size-5" />
            {{ t('pwa.install') }}
          </BaseButton>
        </div>
      </template>
      <p v-else class="text-sm text-ink-muted">{{ t('pwa.unavailable') }}</p>
    </AppCard>

    <AppCard>
      <h2 class="flex items-center gap-2 text-sm font-medium text-ink-soft">
        <SwatchIcon class="size-5" />
        {{ t('settings.themeTitle') }}
      </h2>
      <p class="text-sm text-ink-muted">{{ t('settings.themeDescription') }}</p>
      <div
        ref="themeTrack"
        role="group"
        :aria-label="t('settings.themeTitle')"
        class="relative inline-flex rounded-lg bg-surface-subtle p-1"
      >
        <span
          ref="themePill"
          aria-hidden="true"
          class="pointer-events-none absolute inset-y-1 left-0 rounded-md bg-surface shadow-sm dark:bg-surface-hover"
          :class="
            pillReady
              ? 'transition-[transform,width] duration-300 ease-out motion-reduce:transition-none'
              : ''
          "
        />
        <button
          v-for="option in themeOptions"
          :key="option.value"
          type="button"
          :aria-pressed="theme === option.value"
          class="relative z-10 flex items-center gap-1.5 rounded-md px-4 py-1.5 text-sm font-medium transition-colors duration-150 hover:text-ink active:scale-95"
          :class="theme === option.value ? 'text-ink-strong' : 'text-ink-muted hover:text-ink'"
          @click="setTheme(option.value)"
        >
          <component :is="option.icon" class="size-4" />
          {{ t(option.labelKey) }}
        </button>
      </div>
    </AppCard>

    <AppCard v-if="legacyBackupEnabled">
      <h2 class="flex items-center gap-2 text-sm font-medium text-ink-soft">
        <QrCodeIcon class="size-5" />
        {{ t('transfer.title') }}
      </h2>
      <p class="text-sm text-ink-muted">{{ t('transfer.description') }}</p>
      <div class="mt-3 flex items-center">
        <BaseButton :disabled="!hasProfile || generatingQr" @click.prevent="generateTransferQr">
          <QrCodeIcon class="mr-1 size-5" />
          {{ generatingQr ? t('transfer.generating') : t('transfer.generateButton') }}
        </BaseButton>
      </div>
      <div
        class="grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none"
        :class="qrCode ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'"
      >
        <div class="overflow-hidden">
          <Transition
            enter-active-class="transition duration-300 ease-out motion-reduce:transition-none"
            enter-from-class="opacity-0 scale-95"
          >
            <div v-if="qrCode" class="flex flex-col items-center gap-2 pt-4">
              <!-- QR codes must stay dark-on-white to remain scannable in the dark theme. -->
              <img
                :src="qrCode"
                :alt="t('transfer.title')"
                class="w-72 max-w-full rounded-md bg-white ring-1 ring-line"
              />
              <p class="w-full truncate text-center text-xs text-ink-subtle">{{ url }}</p>
              <p class="text-xs font-medium text-warning">{{ t('transfer.warning') }}</p>
            </div>
          </Transition>
        </div>
      </div>
    </AppCard>

    <AppCard>
      <h2 class="flex items-center gap-2 text-sm font-medium text-ink-soft">
        <CloudArrowUpIcon class="size-5" />
        {{ t('settings.backupTitle') }}
      </h2>

      <div class="relative">
        <BaseInput v-model="url" type="text" placeholder="https://dpaste.com/XXXXX" class="pr-20" />
        <div class="absolute top-1/2 right-1 flex -translate-y-1/2 items-center">
          <button
            v-if="url"
            type="button"
            class="p-1.5 text-ink-subtle transition-[color,transform] duration-150 hover:text-accent-strong active:scale-90"
            @click="copyUrl"
            :title="t('settings.copyUrl')"
          >
            <ClipboardDocumentIcon class="size-5" />
          </button>
          <span v-if="url" class="mx-0.5 h-5 w-px bg-line" aria-hidden="true" />
          <button
            type="button"
            class="p-1.5 text-ink-subtle transition-[color,transform] duration-150 hover:text-danger active:scale-90"
            @click="clearSaved"
            :title="t('settings.clearSaved')"
          >
            <TrashIcon class="size-5" />
          </button>
        </div>
      </div>
      <p v-if="exportedAt" class="-mt-2 text-xs text-ink-subtle">
        {{ t('settings.exportedAt', { date: new Date(exportedAt).toLocaleString(locale) }) }}
      </p>
      <div class="flex gap-2">
        <BaseButton @click.prevent="fetchFromUrl">
          <ArrowDownTrayIcon class="mr-1 size-5" />
          {{ t('settings.fetchUrl') }}
        </BaseButton>
      </div>
    </AppCard>

    <AppCard v-if="legacyBackupEnabled">
      <h2 class="flex items-center gap-2 text-sm font-medium text-ink-soft">
        <DocumentIcon class="size-5" />
        {{ t('settings.fileActionsTitle') }}
      </h2>
      <p class="text-sm text-ink-muted">{{ t('settings.fileActionsDescription') }}</p>
      <div class="flex items-center gap-2">
        <BaseButton :disabled="!hasProfile" @click.prevent="downloadProfile">
          <ArrowDownTrayIcon class="mr-1 size-5" />
          {{ t('settings.fileDownload') }}
        </BaseButton>
        <BaseButton variant="secondary" @click.prevent="triggerUpload">
          <ArrowUpTrayIcon class="mr-1 size-5" />
          {{ t('settings.fileLoad') }}
        </BaseButton>
      </div>
    </AppCard>

    <input
      v-if="legacyBackupEnabled"
      hidden
      ref="fileInput"
      type="file"
      accept="application/json"
      class="hidden"
      @change="handleFileChange"
    />

    <AppCard>
      <h2 class="flex items-center gap-2 text-sm font-medium text-ink-soft">
        <SparklesIcon class="size-5" />
        {{ t('settings.llmPromptTitle') }}
      </h2>
      <p class="text-sm text-ink-muted">{{ t('settings.llmPromptDescription') }}</p>
      <div class="mt-3 flex items-center">
        <BaseButton :disabled="!hasProfile || !hasTests" @click.prevent="copyLLMPrompt">
          <ClipboardDocumentIcon class="mr-1 size-5" />
          {{ t('settings.llmPromptButton') }}
        </BaseButton>
      </div>
    </AppCard>

    <AppCard>
      <h2 class="flex items-center gap-2 text-sm font-medium text-ink-soft">
        <InformationCircleIcon class="size-5" />
        {{ t('settings.about') }}
      </h2>
      <div class="border-t border-line pt-1">
        <a
          href="https://github.com/iax7"
          target="_blank"
          rel="noopener noreferrer"
          class="group flex items-center gap-3 py-2.5 text-ink-soft transition hover:text-accent-text"
        >
          <svg
            viewBox="0 0 24 24"
            fill="currentColor"
            class="size-4 shrink-0 text-orange-500 dark:text-orange-300"
            aria-hidden="true"
          >
            <path
              d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78z"
            />
          </svg>
          <span class="flex min-w-0 flex-1 flex-col">
            <span class="text-[11px] font-medium tracking-wider text-ink-subtle uppercase">
              {{ t('settings.madeWithLove') }}
            </span>
            <span class="font-semibold">iax7</span>
          </span>
          <ArrowUpRightIcon
            class="size-4 shrink-0 text-ink-faint transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
          />
        </a>
        <div class="h-px bg-line" aria-hidden="true"></div>
        <a
          href="https://github.com/iax7/sthenos"
          target="_blank"
          rel="noopener noreferrer"
          class="group flex items-center gap-3 py-2.5 text-ink-soft transition hover:text-accent-text"
        >
          <svg
            viewBox="0 0 24 24"
            fill="currentColor"
            class="size-4 shrink-0 text-ink-subtle"
            aria-hidden="true"
          >
            <path
              d="M12 .5a12 12 0 0 0-3.79 23.39c.6.11.82-.26.82-.58v-2.03c-3.34.73-4.04-1.61-4.04-1.61-.55-1.39-1.33-1.76-1.33-1.76-1.09-.75.08-.73.08-.73 1.2.08 1.84 1.24 1.84 1.24 1.07 1.84 2.81 1.31 3.49 1 .11-.78.42-1.31.76-1.61-2.66-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.13-.3-.54-1.52.11-3.18 0 0 1.01-.32 3.3 1.23a11.5 11.5 0 0 1 6.02 0c2.29-1.55 3.3-1.23 3.3-1.23.65 1.66.24 2.88.12 3.18.77.84 1.23 1.91 1.23 3.22 0 4.61-2.81 5.62-5.49 5.92.43.37.81 1.1.81 2.22v3.29c0 .32.22.7.83.58A12 12 0 0 0 12 .5z"
            />
          </svg>
          <span class="flex min-w-0 flex-1 flex-col">
            <span class="text-[11px] font-medium tracking-wider text-ink-subtle uppercase">
              {{ t('settings.sourceCode') }}
            </span>
            <span class="font-semibold">iax7/sthenos</span>
          </span>
          <ArrowUpRightIcon
            class="size-4 shrink-0 text-ink-faint transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
          />
        </a>
        <AppVersion />
      </div>
    </AppCard>

    <!-- Hidden until account deletion has a server-side endpoint again. -->
    <AppCard v-if="false" tone="danger">
      <h2 class="flex items-center gap-2 text-sm font-medium text-danger">
        <TrashIcon class="size-5" />
        {{ t('settings.dangerZoneTitle') }}
      </h2>
      <p class="text-sm text-ink-muted">{{ t('settings.clearDataDescription') }}</p>
      <div class="mt-3 flex justify-center">
        <BaseButton variant="danger" :disabled="!hasProfile" @click.prevent="confirmClear">
          <TrashIcon class="mr-1 size-5" />
          {{ t('settings.clearDataButton') }}
        </BaseButton>
      </div>
    </AppCard>

    <ConfirmModal
      v-model:open="clearModalOpen"
      :title="t('nav.clearConfirm')"
      :message="t('settings.clearDataDescription')"
      confirm-variant="danger"
      :confirm-label="t('settings.clearDataButton')"
      @confirm="onClearConfirmed"
    >
      <template #cancel-label>{{ t('app.cancel') }}</template>
    </ConfirmModal>

    <ImportConfirmModal
      v-model:open="importModalOpen"
      :data="pendingImportData"
      @confirm="onImportConfirmed"
    />
  </ViewContainer>
</template>
