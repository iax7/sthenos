import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  decodeBackup,
  dpasteCode,
  encodeBackup,
  fetchBackup,
  hashBackup,
  newAppImportUrl,
  uploadBackup,
} from '@/services/backup'

const backup = { name: 'Taylor', gender: 'F', dob: '1994-03-15', tests: [] }

function mockFetch(body, { ok = true, status = 200 } = {}) {
  const fetchMock = vi.fn().mockResolvedValue({
    ok,
    status,
    statusText: 'OK',
    text: async () => body,
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('backup encoding', () => {
  it('round-trips non-latin1 text through base64', () => {
    const text = JSON.stringify({ name: 'Ñandú', note: 'fuerza' })
    expect(decodeBackup(encodeBackup(text))).toBe(text)
  })
})

describe('new app import links', () => {
  it('extracts the code from dpaste URLs and builds the import link', () => {
    expect(dpasteCode('https://dpaste.com/ABC123')).toBe('ABC123')
    expect(dpasteCode('https://dpaste.com/ABC123.txt')).toBe('ABC123')
    expect(dpasteCode('https://example.com/ABC123')).toBeNull()
    expect(newAppImportUrl('https://new.example/', 'https://dpaste.com/ABC123')).toBe(
      'https://new.example/#/import/ABC123',
    )
    expect(newAppImportUrl('', 'https://dpaste.com/ABC123')).toBeNull()
  })
})

describe('uploadBackup', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('uploads the base64 payload and returns the paste URL', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        statusText: 'OK',
        text: async () => 'https://dpaste.com/XYZ123\n',
      }),
    )
    const result = await uploadBackup(JSON.stringify(backup))
    expect(result).toEqual({ ok: true, url: 'https://dpaste.com/XYZ123' })
    const options = fetch.mock.calls[0][1]
    const content = new URLSearchParams(options.body).get('content')
    expect(JSON.parse(decodeBackup(content))).toEqual(backup)
  })

  it('reports HTTP failures', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, status: 500, statusText: 'Server Error' }),
    )
    const result = await uploadBackup(JSON.stringify(backup))
    expect(result).toMatchObject({ ok: false, status: 500 })
  })
})

describe('hashBackup', () => {
  it('is stable for the same payload and follows data changes', async () => {
    const first = await hashBackup(JSON.stringify(backup))
    expect(first).toMatch(/^[0-9a-f]{64}$/)
    expect(await hashBackup(JSON.stringify(backup))).toBe(first)
    expect(await hashBackup(JSON.stringify({ ...backup, name: 'Other' }))).not.toBe(first)
  })
})

describe('fetchBackup', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('reads a base64 backup from a paste', async () => {
    mockFetch(encodeBackup(JSON.stringify(backup)))
    const result = await fetchBackup('https://dpaste.com/ABC123')
    expect(result).toEqual({ ok: true, data: backup })
  })

  it('reads a plain JSON backup', async () => {
    mockFetch(JSON.stringify(backup))
    const result = await fetchBackup('https://example.com/backup.json')
    expect(result).toEqual({ ok: true, data: backup })
  })

  it('requests the raw text form of a dpaste page', async () => {
    const fetchMock = mockFetch(JSON.stringify(backup))
    await fetchBackup('https://dpaste.com/ABC123')
    expect(fetchMock).toHaveBeenCalledWith('https://dpaste.com/ABC123.txt')
  })

  it('fails on HTTP errors', async () => {
    mockFetch('', { ok: false, status: 404 })
    const result = await fetchBackup('https://dpaste.com/missing')
    expect(result.ok).toBe(false)
  })

  it('fails on a payload without a profile', async () => {
    mockFetch(JSON.stringify({ tests: [] }))
    const result = await fetchBackup('https://dpaste.com/ABC123')
    expect(result.ok).toBe(false)
  })

  it('fails on invalid JSON', async () => {
    mockFetch('not json')
    const result = await fetchBackup('https://dpaste.com/ABC123')
    expect(result.ok).toBe(false)
  })

  it('fails on network errors', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    const result = await fetchBackup('https://example.com/backup.json')
    expect(result.ok).toBe(false)
  })
})
