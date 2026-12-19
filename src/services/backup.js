// Backup transport: encode a Backup for a remote paste and fetch one back.
// Base64 in transit is light obfuscation against indexing, not security.

const NEW_APP_IMPORT_PATH = '/#/import/'

/**
 * Extract the dpaste code from a paste URL.
 * @param {string} rawUrl
 * @returns {string|null}
 */
export function dpasteCode(rawUrl) {
  try {
    const url = new URL(rawUrl)
    if (!/dpaste\.com$/i.test(url.hostname)) return null
    const parts = url.pathname.split('/').filter(Boolean)
    if (parts.length !== 1) return null
    const code = parts[0].replace(/\.txt$/i, '')
    return /^[A-Za-z0-9]{1,64}$/.test(code) ? code : null
  } catch {
    return null
  }
}

/**
 * Build the new app import link for an existing dpaste export.
 * @param {string} baseUrl
 * @param {string} pasteUrl
 * @returns {string|null}
 */
export function newAppImportUrl(baseUrl, pasteUrl) {
  const base = (baseUrl || '').trim().replace(/\/+$/, '')
  const code = dpasteCode(pasteUrl)
  if (!base || !code) return null
  return `${base}${NEW_APP_IMPORT_PATH}${code}`
}

/**
 * Stable payload form for upload cache lookups (updatedAt changes on every save).
 * @param {string} json
 * @returns {string}
 */
export function backupHashSource(json) {
  const data = JSON.parse(json)
  delete data.updatedAt
  return JSON.stringify(data)
}

/**
 * Upload a Backup to the online paste service.
 * @param {string} json
 * @returns {Promise<{ok: true, url: string} | {ok: false, error: string, status?: number, statusText?: string}>}
 */
export async function uploadBackup(json) {
  try {
    const resp = await fetch('https://dpaste.com/api/v2/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': 'Sthenos-App/1.0',
      },
      body: new URLSearchParams({
        content: encodeBackup(json),
        syntax: 'text',
        expiry_days: '365',
      }),
    })
    if (!resp.ok) {
      return {
        ok: false,
        error: `HTTP ${resp.status} ${resp.statusText}`,
        status: resp.status,
        statusText: resp.statusText,
      }
    }
    const url = (await resp.text()).trim()
    if (!url) return { ok: false, error: 'Empty response' }
    return { ok: true, url }
  } catch (err) {
    return { ok: false, error: err.message || 'Upload failed' }
  }
}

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
    response = await fetch(toRawUrl((rawUrl || '').trim()))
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
