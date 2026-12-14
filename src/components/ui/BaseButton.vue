<script setup>
const props = defineProps({
  variant: { type: String, default: 'primary' },
  type: { type: String, default: 'button' },
  disabled: { type: Boolean, default: false },
  class: { type: String, default: '' },
})

const base =
  'inline-flex items-center justify-center font-medium transition-[transform,background-color,border-color,color,box-shadow] duration-150 ease-out hover:-translate-y-px focus-visible:ring-2 focus-visible:ring-accent-focus focus-visible:outline-none active:translate-y-0 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50'
const sizes = {
  default: 'px-4 py-2 shadow-md rounded-md',
  icon: 'size-9 border border-line rounded-lg text-sm text-ink-subtle',
}
</script>

<template>
  <button
    :type="props.type"
    :disabled="props.disabled"
    :class="[
      base,
      sizes[props.variant === 'icon' ? 'icon' : 'default'],
      {
        'bg-accent text-accent-ink hover:bg-accent-strong': props.variant === 'primary',
        'bg-surface-strong text-ink-soft hover:bg-surface-hover': props.variant === 'secondary',
        'bg-red-600 text-white hover:bg-red-700': props.variant === 'danger',
        'text-ink-subtle hover:text-ink-soft focus:ring-2 focus:ring-accent-focus':
          props.variant === 'icon',
      },
      props.class,
    ]"
  >
    <slot />
  </button>
</template>
