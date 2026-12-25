<script setup>
const props = defineProps({
  modelValue: { type: [String, Number], default: '' },
  type: { type: String, default: 'text' },
  placeholder: { type: String, default: '' },
  disabled: { type: Boolean, default: false },
  min: { type: [String, Number], default: undefined },
  required: { type: Boolean, default: false },
})

const emit = defineEmits(['update:modelValue'])

function onInput(e) {
  emit('update:modelValue', e.target.value)
}
</script>
<template>
  <input
    :type="props.type"
    :value="props.modelValue"
    :placeholder="props.placeholder"
    :disabled="props.disabled"
    :min="props.min"
    :required="props.required"
    @input="onInput"
    class="w-full min-w-0 rounded-md border border-line-strong bg-surface px-3 py-2 transition-[border-color,box-shadow] duration-150 ease-out focus:border-accent-focus focus:ring-2 focus:ring-accent-focus focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
    :class="props.type === 'date' && 'appearance-none'"
  />
</template>
