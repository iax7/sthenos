<script setup>
/**
 * Full-screen camera overlay that reads a transfer QR code.
 * Emits the raw text; interpreting it belongs to the caller.
 */
import { onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { XMarkIcon } from '@heroicons/vue/24/outline'

const props = defineProps({
  open: { type: Boolean, default: false },
})

const emit = defineEmits(['update:open', 'detected', 'error'])

const { t } = useI18n()
const video = ref(null)
let scanner = null

function stop() {
  const current = scanner
  scanner = null
  if (current) {
    try {
      current.stop()
      current.destroy()
    } catch {
      // camera already released
    }
  }
}

function fail(message) {
  stop()
  emit('update:open', false)
  emit('error', message)
}

async function start() {
  let QrScanner
  try {
    ;({ default: QrScanner } = await import('qr-scanner'))
  } catch {
    fail(t('transfer.scannerLoadError'))
    return
  }

  try {
    scanner = new QrScanner(
      video.value,
      (result) => {
        const text = typeof result === 'string' ? result : result?.data
        if (!text) return
        stop()
        emit('update:open', false)
        emit('detected', text)
      },
      { highlightScanRegion: true, highlightCodeOutline: true, maxScansPerSecond: 4 },
    )
    await scanner.start()
  } catch {
    fail(t('transfer.cameraError'))
  }
}

watch(
  () => props.open,
  (open) => {
    if (open) start()
    else stop()
  },
)

onBeforeUnmount(stop)

function close() {
  emit('update:open', false)
}
</script>

<template>
  <Teleport to="body">
    <Transition name="fade">
      <div
        v-if="open"
        class="fixed inset-0 z-50 flex flex-col bg-black text-white"
        role="dialog"
        aria-modal="true"
      >
        <div class="flex items-center justify-between p-4">
          <div>
            <h2 class="text-lg font-semibold">{{ t('transfer.scannerTitle') }}</h2>
            <p class="text-sm text-gray-300">{{ t('transfer.scannerHint') }}</p>
          </div>
          <button
            type="button"
            class="rounded-lg p-2 text-gray-300 transition-colors duration-150 hover:text-white active:scale-95"
            :aria-label="t('app.cancel')"
            @click="close"
          >
            <XMarkIcon class="size-6" />
          </button>
        </div>

        <div class="relative flex-1 overflow-hidden">
          <video ref="video" class="size-full object-cover" muted playsinline />
          <div class="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div class="size-64 max-w-[80vw] rounded-xl ring-2 ring-white/70" />
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
