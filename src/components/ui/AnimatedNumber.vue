<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = defineProps({
  value: { type: Number, default: 0 },
  format: { type: Function, default: (v) => Math.round(v) },
  duration: { type: Number, default: 600 },
})

function reducedMotion() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

const display = ref(reducedMotion() ? props.value : 0)
let frame = null

function stop() {
  if (frame != null) cancelAnimationFrame(frame)
  frame = null
}

function animate(to) {
  stop()
  const from = display.value
  if (reducedMotion() || props.duration <= 0 || from === to) {
    display.value = to
    return
  }
  const start = performance.now()
  const tick = (now) => {
    const progress = Math.min((now - start) / props.duration, 1)
    const eased = 1 - Math.pow(1 - progress, 3)
    display.value = from + (to - from) * eased
    frame = progress < 1 ? requestAnimationFrame(tick) : null
  }
  frame = requestAnimationFrame(tick)
}

onMounted(() => animate(props.value))
watch(
  () => props.value,
  (to) => animate(to),
)
onBeforeUnmount(stop)
</script>

<template>
  <span class="tabular-nums">{{ props.format(display) }}</span>
</template>
