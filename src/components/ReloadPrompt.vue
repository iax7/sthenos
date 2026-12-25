<script setup>
import { onMounted, onUnmounted } from 'vue'
import { useRegisterSW } from 'virtual:pwa-register/vue'

const UPDATE_CHECK_INTERVAL = 15 * 60 * 1000

// Register SW with autoUpdate — new versions activate automatically.
// Listen for controllerchange to reload the page so stale JS is replaced
// and links/routes keep working. Guard prevents infinite reload loops.
let refreshing = false
let registration
let timer
let hasController = false

function reloadOnce() {
  if (refreshing) return
  refreshing = true
  window.location.reload()
}

function checkForUpdate() {
  registration?.update().catch(() => {})
}

function onVisibilityChange() {
  if (document.visibilityState === 'visible') checkForUpdate()
}

if ('serviceWorker' in navigator) {
  hasController = Boolean(navigator.serviceWorker.controller)
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // The first claim installs a controller on a fresh visit; only reload for updates.
    if (!hasController) {
      hasController = true
      return
    }
    reloadOnce()
  })
}

onMounted(() => {
  document.addEventListener('visibilitychange', onVisibilityChange)
  window.addEventListener('focus', checkForUpdate)
  timer = window.setInterval(() => {
    if (document.visibilityState === 'visible') checkForUpdate()
  }, UPDATE_CHECK_INTERVAL)
  checkForUpdate()
})

onUnmounted(() => {
  document.removeEventListener('visibilitychange', onVisibilityChange)
  window.removeEventListener('focus', checkForUpdate)
  window.clearInterval(timer)
})

useRegisterSW({
  onRegisteredSW(_swUrl, reg) {
    registration = reg
    checkForUpdate()
  },
  onNeedReload: reloadOnce,
})
</script>

<template>
  <span aria-hidden="true" style="display: none" />
</template>
