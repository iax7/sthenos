// Transfer helpers: a transfer code carries only the address of a stored Backup.

/**
 * Extract the Backup URL from the text read out of a QR code.
 * Only http(s) addresses are accepted.
 * @param {string} text
 * @returns {string|null} absolute URL, or null when the text is not one
 */
export function transferUrlFromQr(text) {
  const raw = typeof text === 'string' ? text.trim() : ''
  if (!raw) return null
  let url
  try {
    url = new URL(raw)
  } catch {
    return null
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
  return url.toString()
}

/**
 * Whether this browser can open a camera from a secure page.
 * @returns {boolean}
 */
export function canScanQr() {
  return (
    typeof window !== 'undefined' &&
    window.isSecureContext === true &&
    typeof navigator !== 'undefined' &&
    typeof navigator.mediaDevices?.getUserMedia === 'function'
  )
}
