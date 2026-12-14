<script setup>
defineProps({
  open: { type: Boolean, default: false },
  title: { type: String, required: true },
  message: { type: String, default: '' },
  confirmLabel: { type: String, default: 'Confirm' },
  confirmVariant: { type: String, default: 'danger' },
})

const emit = defineEmits(['update:open', 'confirm', 'cancel'])

function onCancel() {
  emit('update:open', false)
  emit('cancel')
}

function onConfirm() {
  emit('update:open', false)
  emit('confirm')
}
</script>

<template>
  <Teleport to="body">
    <Transition name="modal">
      <div
        v-if="open"
        class="fixed inset-0 z-50 flex items-center justify-center p-4"
        role="dialog"
        aria-modal="true"
        :aria-labelledby="title"
        @click.self="onCancel"
      >
        <!-- Backdrop -->
        <div class="absolute inset-0 bg-black/40" @click="onCancel" />

        <!-- Panel -->
        <div
          class="modal-panel relative z-10 w-full max-w-sm rounded-xl bg-surface p-6 shadow-xl ring-1 ring-ink-strong/10"
        >
          <div class="flex items-start gap-4">
            <!-- Danger icon -->
            <div
              v-if="confirmVariant === 'danger'"
              class="flex size-10 shrink-0 items-center justify-center rounded-full bg-danger-soft-strong"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                class="size-6 text-danger"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                stroke-width="2"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z"
                />
              </svg>
            </div>
            <!-- Question icon (primary / default) -->
            <div
              v-else
              class="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-soft-strong"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                class="size-6 text-accent-text"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                stroke-width="2"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  d="M9.879 7.519c1.171-1.025 3.071-1.025 4.242 0 1.172 1.025 1.172 2.687 0 3.712-.203.179-.43.326-.67.442-.745.361-1.45.999-1.45 1.827v.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 5.25h.008v.008H12v-.008Z"
                />
              </svg>
            </div>
            <div>
              <h3 class="text-base font-semibold text-ink-strong">{{ title }}</h3>
              <p v-if="!$slots.default && message" class="mt-1 text-sm text-ink-muted">
                {{ message }}
              </p>
              <div v-if="$slots.default" class="mt-1 text-sm text-ink-muted">
                <slot />
              </div>
            </div>
          </div>
          <div class="mt-6 flex justify-end gap-3">
            <button
              type="button"
              class="inline-flex items-center justify-center rounded-md bg-surface-strong px-4 py-2 text-sm font-medium text-ink-soft shadow-md transition-all duration-150 ease-out hover:-translate-y-px hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent-focus focus-visible:outline-none active:translate-y-0 active:scale-[0.97]"
              @click="onCancel"
            >
              <slot name="cancel-label">Cancel</slot>
            </button>
            <button
              type="button"
              class="inline-flex items-center justify-center rounded-md px-4 py-2 text-sm font-medium shadow-md transition-all duration-150 ease-out hover:-translate-y-px focus-visible:ring-2 focus-visible:ring-accent-focus focus-visible:outline-none active:translate-y-0 active:scale-[0.97]"
              :class="{
                'bg-red-600 text-white hover:bg-red-700': confirmVariant === 'danger',
                'bg-accent text-accent-ink hover:bg-accent-strong': confirmVariant === 'primary',
              }"
              @click="onConfirm"
            >
              {{ confirmLabel }}
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
