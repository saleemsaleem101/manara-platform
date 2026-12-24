import { describe, expect, it, vi, afterEach } from 'vitest'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { api, request } from '../services/api'
import { ProfilePersonalSection } from '../components/profile/ProfilePersonalSection'
import { compressImageIfNeeded } from '../utils/imageCompress'

describe('Image upload resilience, compression, and delete controls (graduate & company)', () => {
  const originalFetch = global.fetch

  afterEach(() => {
    global.fetch = originalFetch
    vi.restoreAllMocks()
  })

  it('translates browser TypeError Failed to fetch into a clear Arabic ApiError', async () => {
    global.fetch = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'))
    await expect(request('/profiles/upload/image/')).rejects.toMatchObject({
      status: 0,
      message: expect.stringContaining('تعذر الاتصال بالخادم'),
    })
  })

  it('calls DELETE /profiles/upload/image/?type=profile and ?type=logo', async () => {
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ message: 'ok', image_url: '' }),
    } as Response)
    global.fetch = fetchSpy

    const gradRes = await api.deleteImage('profile')
    expect(gradRes.image_url).toBe('')
    expect(String(fetchSpy.mock.calls[0][0])).toContain('/profiles/upload/image/?type=profile')
    expect((fetchSpy.mock.calls[0][1] as RequestInit).method).toBe('DELETE')

    const compRes = await api.deleteImage('logo')
    expect(compRes.image_url).toBe('')
    expect(String(fetchSpy.mock.calls[1][0])).toContain('/profiles/upload/image/?type=logo')
    expect((fetchSpy.mock.calls[1][1] as RequestInit).method).toBe('DELETE')
  })

  it('shows remove button only when profileImagePreview is set', () => {
    const noop = () => {}
    const withPhoto = renderToStaticMarkup(
      React.createElement(ProfilePersonalSection, {
        name: 'نداء أحمد محمد أحمد',
        email: 'ndaa@manara.ye',
        phone: '777000111',
        city: 'صنعاء',
        profileImagePreview: 'https://cdn.manarah.ye/profiles/avatar.png',
        photoUploading: false,
        onFieldChange: noop,
        onPhotoUpload: noop,
        onPhotoDelete: noop,
      })
    )
    expect(withPhoto).toContain('إزالة الصورة')
    expect(withPhoto).toContain('تغيير الصورة')

    const withoutPhoto = renderToStaticMarkup(
      React.createElement(ProfilePersonalSection, {
        name: 'نداء أحمد محمد أحمد',
        email: 'ndaa@manara.ye',
        phone: '777000111',
        city: 'صنعاء',
        profileImagePreview: '',
        photoUploading: false,
        onFieldChange: noop,
        onPhotoUpload: noop,
        onPhotoDelete: noop,
      })
    )
    expect(withoutPhoto).not.toContain('إزالة الصورة')
    expect(withoutPhoto).toContain('رفع الصورة')
  })

  it('keeps small images and animated GIFs untouched in compressImageIfNeeded', async () => {
    const smallPng = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], 'small.png', {
      type: 'image/png',
    })
    expect(await compressImageIfNeeded(smallPng)).toBe(smallPng)

    const largeGif = new File([new Uint8Array(2 * 1024 * 1024)], 'anim.gif', {
      type: 'image/gif',
    })
    expect(await compressImageIfNeeded(largeGif)).toBe(largeGif)
  })
})
