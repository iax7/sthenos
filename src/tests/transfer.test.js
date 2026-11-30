import { describe, expect, it } from 'vitest'
import { canScanQr, transferUrlFromQr } from '@/services/transfer'

describe('transferUrlFromQr', () => {
  it('accepts http(s) addresses and trims the code text', () => {
    expect(transferUrlFromQr(' https://dpaste.com/ABC123\n')).toBe('https://dpaste.com/ABC123')
    expect(transferUrlFromQr('http://example.com/backup')).toBe('http://example.com/backup')
  })

  it('rejects other schemes', () => {
    expect(transferUrlFromQr('javascript:alert(1)')).toBeNull()
    expect(transferUrlFromQr('data:text/html,hi')).toBeNull()
    expect(transferUrlFromQr('ftp://example.com/backup')).toBeNull()
  })

  it('rejects empty and non-URL text', () => {
    expect(transferUrlFromQr('')).toBeNull()
    expect(transferUrlFromQr('   ')).toBeNull()
    expect(transferUrlFromQr(null)).toBeNull()
    expect(transferUrlFromQr('not a url')).toBeNull()
  })
})

describe('canScanQr', () => {
  it('requires a secure context and a camera API', () => {
    const secureDescriptor = Object.getOwnPropertyDescriptor(window, 'isSecureContext')
    const mediaDesc = Object.getOwnPropertyDescriptor(navigator, 'mediaDevices')
    Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true })

    Object.defineProperty(navigator, 'mediaDevices', { value: {}, configurable: true })
    expect(canScanQr()).toBe(false)

    Object.defineProperty(navigator, 'mediaDevices', {
      value: { getUserMedia: () => {} },
      configurable: true,
    })
    expect(canScanQr()).toBe(true)

    Object.defineProperty(window, 'isSecureContext', { value: false, configurable: true })
    expect(canScanQr()).toBe(false)

    if (secureDescriptor) Object.defineProperty(window, 'isSecureContext', secureDescriptor)
    else delete window.isSecureContext
    if (mediaDesc) Object.defineProperty(navigator, 'mediaDevices', mediaDesc)
    else delete navigator.mediaDevices
  })
})
