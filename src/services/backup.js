// Backup transport: encode a Backup for a remote paste and fetch one back.
// Base64 in transit is light obfuscation against indexing, not security.
import { ref } from 'vue'

// The paste/QR/file backup chain predates the backend DB, so its UI is hidden
// except for the URL import that brings legacy local backups in. A dev flag
// will switch the rest back on; delete both once the DB path has settled.
export const legacyBackupEnabled = ref(false)

/**
 * Encode a string to UTF-8 safe base64.
 * @param {string} str - Plain text to encode
 * @returns {string} Base64 encoded string
 */
export function encodeBackup(str) {
  try {
    const bytes = new TextEncoder().encode(str)
    const binString = Array.from(bytes, (byte) => String.fromCodePoint(byte)).join('')
    return btoa(binString)
  } catch {
    return btoa(str)
  }
}

/**
 * Decode a UTF-8 safe base64 string back to plain text.
 * Throws when the input is not base64, so callers can fall back to plain text.
 * @param {string} base64Str
 * @returns {string}
 */
export function decodeBackup(base64Str) {
  try {
    const binString = atob(base64Str)
    const bytes = Uint8Array.from(binString, (char) => char.charCodeAt(0))
    return new TextDecoder().decode(bytes)
  } catch {
    return atob(base64Str)
  }
}

/**
 * Build the dpaste URL for a paste code carried by an import link.
 * Returns null when the code is not a single alphanumeric path segment.
 * @param {string} code
 * @returns {string|null}
 */
export function dpasteUrlFromCode(code) {
  const raw = typeof code === 'string' ? code.trim() : ''
  if (!/^[A-Za-z0-9]{1,64}$/.test(raw)) return null
  return `https://dpaste.com/${raw}`
}

/**
 * Convert a paste page URL to its raw text form when the provider needs it.
 * @param {string} rawUrl
 * @returns {string}
 */
function toRawUrl(rawUrl) {
  try {
    const url = new URL(rawUrl)
    if (/dpaste\.com$/i.test(url.hostname) && !url.pathname.endsWith('.txt')) {
      const pasteId = url.pathname.split('/').filter(Boolean).pop()
      return `https://dpaste.com/${pasteId}.txt`
    }
  } catch {
    // not an absolute URL — let fetch fail on it
  }
  return rawUrl
}

/**
 * SHA-256 of a Backup payload, used to skip re-uploading unchanged data.
 * Returns null outside a secure context, where crypto.subtle is unavailable.
 * @param {string} json
 * @returns {Promise<string|null>}
 */
export async function hashBackup(json) {
  if (!globalThis.crypto?.subtle) return null
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(json))
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

/**
 * Fetch a Backup and parse it, accepting base64 or plain JSON.
 * @param {string} rawUrl
 * @returns {Promise<{ok: true, data: Object} | {ok: false, error: string}>}
 */
export async function fetchBackup(rawUrl) {
  let response
  try {
    response = await fetch(toRawUrl((rawUrl || '').trim()), { referrerPolicy: 'no-referrer' })
  } catch {
    return { ok: false, error: 'Network error' }
  }
  if (!response.ok) {
    return { ok: false, error: `HTTP ${response.status}: ${response.statusText}` }
  }

  const text = await response.text()
  let json = text
  try {
    json = decodeBackup(text.trim())
  } catch {
    // plain JSON, not base64
  }

  let data
  try {
    data = JSON.parse(json)
  } catch {
    return { ok: false, error: 'Invalid JSON' }
  }
  if (!data || typeof data !== 'object' || typeof data.name !== 'string') {
    return { ok: false, error: 'Invalid profile structure' }
  }
  return { ok: true, data }
}
