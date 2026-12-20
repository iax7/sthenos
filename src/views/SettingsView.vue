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
  CodeBracketIcon,
  DocumentIcon,
  HeartIcon,
  LinkIcon,
  CloudArrowUpIcon,
  ClipboardDocumentIcon,
  QrCodeIcon,
  TrashIcon,
  SparklesIcon,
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
      <h3 class="mb-2 flex items-center gap-2 text-xl font-semibold">
        <MoonIcon class="size-5 text-ink-muted" />
        {{ t('settings.themeTitle') }}
      </h3>
      <p class="text-sm text-ink-muted">{{ t('settings.themeDescription') }}</p>
      <div
        ref="themeTrack"
        role="group"
        :aria-label="t('settings.themeTitle')"
        class="relative mt-3 inline-flex rounded-lg bg-surface-subtle p-1"
      >
        <span
          ref="themePill"
          aria-hidden="true"
          class="pointer-events-none absolute inset-y-1 left-0 rounded-md bg-surface shadow-sm dark:bg-surface-strong"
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

    <AppCard>
      <h3 class="mb-2 flex items-center gap-2 text-xl font-semibold">
        <ArrowDownTrayIcon class="size-5 text-ink-muted" />
        {{ t('pwa.installTitle') }}
      </h3>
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

    <AppCard v-if="legacyBackupEnabled">
      <h3 class="mb-2 flex items-center gap-2 text-xl font-semibold">
        <QrCodeIcon class="size-5 text-ink-muted" />
        {{ t('transfer.title') }}
      </h3>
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
      <h3 class="mb-2 flex items-center gap-2 text-xl font-semibold">
        <CloudArrowUpIcon class="size-6 text-ink-muted" />
        {{ t('settings.backupTitle') }}
      </h3>

      <h3 class="flex items-center gap-2 text-xl font-semibold">
        <LinkIcon class="size-5 text-ink-muted" />
        {{ t('settings.pasteUrl') }}
      </h3>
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
      <h3 class="mb-2 flex items-center gap-2 text-xl font-semibold">
        <DocumentIcon class="size-5 text-ink-muted" />
        {{ t('settings.fileActionsTitle') }}
      </h3>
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
      <h3 class="mb-2 flex items-center gap-2 text-xl font-semibold">
        <SparklesIcon class="size-6 text-ink-muted" />
        {{ t('settings.llmPromptTitle') }}
      </h3>
      <p class="text-sm text-ink-muted">{{ t('settings.llmPromptDescription') }}</p>
      <div class="mt-3 flex items-center">
        <BaseButton :disabled="!hasProfile || !hasTests" @click.prevent="copyLLMPrompt">
          <ClipboardDocumentIcon class="mr-1 size-5" />
          {{ t('settings.llmPromptButton') }}
        </BaseButton>
      </div>
    </AppCard>

    <AppCard class="border-danger-line-strong">
      <h3 class="mb-2 text-xl font-semibold text-danger">
        {{ t('settings.dangerZoneTitle') }}
      </h3>
      <p class="text-sm text-ink-muted">{{ t('settings.clearDataDescription') }}</p>
      <div class="mt-3 flex justify-center">
        <BaseButton variant="danger" :disabled="!hasProfile" @click.prevent="confirmClear">
          <TrashIcon class="mr-1 size-5" />
          {{ t('settings.clearDataButton') }}
        </BaseButton>
      </div>
    </AppCard>

    <AppCard>
      <div class="divide-y divide-line">
        <a
          href="https://github.com/iax7"
          target="_blank"
          rel="noopener noreferrer"
          class="group flex items-center gap-3 py-3 first:pt-0 last:pb-0"
        >
          <HeartIcon class="size-5 shrink-0 text-accent-text" />
          <span class="flex min-w-0 flex-col">
            <span class="text-xs tracking-wide text-ink-subtle uppercase">
              {{ t('settings.madeWithLove') }}
            </span>
            <span class="font-semibold text-ink">IAX7</span>
          </span>
          <ArrowUpRightIcon
            class="ml-auto size-4 shrink-0 text-ink-faint transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
          />
        </a>
        <a
          href="https://github.com/iax7/sthenos"
          target="_blank"
          rel="noopener noreferrer"
          class="group flex items-center gap-3 py-3 first:pt-0 last:pb-0"
        >
          <CodeBracketIcon class="size-5 shrink-0 text-accent-text" />
          <span class="flex min-w-0 flex-col">
            <span class="text-xs tracking-wide text-ink-subtle uppercase">
              {{ t('settings.sourceCode') }}
            </span>
            <span class="font-semibold text-ink">IAX7/sthenos</span>
          </span>
          <ArrowUpRightIcon
            class="ml-auto size-4 shrink-0 text-ink-faint transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
          />
        </a>
      </div>
    </AppCard>

    <AppVersion />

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
