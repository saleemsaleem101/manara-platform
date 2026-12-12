import { describe, it, expect, vi, beforeEach } from 'vitest'
import { validatePassword } from '../utils/validators'
import { api, request } from '../services/api'

class MemoryStorage {
  private store = new Map<string, string>()
  getItem(key: string) { return this.store.get(key) ?? null }
  setItem(key: string, value: string) { this.store.set(key, String(value)) }
  removeItem(key: string) { this.store.delete(key) }
  clear() { this.store.clear() }
}

const mockLocalStorage = new MemoryStorage()
const mockSessionStorage = new MemoryStorage()
Object.assign(globalThis, { localStorage: mockLocalStorage, sessionStorage: mockSessionStorage })
// @ts-ignore
global.localStorage = mockLocalStorage
// @ts-ignore
global.sessionStorage = mockSessionStorage

describe('Auth Services & Validation', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    mockLocalStorage.clear()
    mockSessionStorage.clear()
  })

  describe('validatePassword', () => {
    it('rejects passwords shorter than 8 characters', () => {
      const res = validatePassword('Pass1')
      expect(res.isValid).toBe(false)
      expect(res.hasMinLength).toBe(false)
      expect(res.errorMessage).toContain('8 خانات')
    })

    it('rejects passwords without numbers', () => {
      const res = validatePassword('PasswordOnly')
      expect(res.isValid).toBe(false)
      expect(res.hasNumber).toBe(false)
      expect(res.errorMessage).toContain('أحرف وأرقام معاً')
    })

    it('rejects passwords without letters', () => {
      const res = validatePassword('123456789')
      expect(res.isValid).toBe(false)
      expect(res.hasLetter).toBe(false)
    })

    it('accepts compliant passwords with letters and numbers', () => {
      const res = validatePassword('SecurePass2026')
      expect(res.isValid).toBe(true)
      expect(res.hasMinLength).toBe(true)
      expect(res.hasNumber).toBe(true)
      expect(res.hasLetter).toBe(true)
      expect(res.errorMessage).toBeUndefined()
    })
  })

  describe('API login & verifyEmail flow', () => {
    it('stores token upon successful email verification', async () => {
      const mockResponse = {
        token: 'test-token-xyz',
        user: { id: 1, name: 'أحمد', email: 'ahmed@example.com', role: 'GRADUATE', email_verified: true },
        message: 'تم تفعيل الحساب بنجاح',
      }

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => mockResponse,
      } as Response)

      const result = await api.verifyEmail('123456', 'ahmed@example.com')
      expect(result.success).toBe(true)
      expect(result.token).toBe('test-token-xyz')
      expect(mockLocalStorage.getItem('manarah_token')).toBe('test-token-xyz')
    })

    it('does not store any token when email is already verified without token', async () => {
      const mockResponse = {
        email_verified: true,
        message: 'البريد الإلكتروني مؤكد بالفعل. يرجى تسجيل الدخول.',
      }

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => mockResponse,
      } as Response)

      const result = await api.verifyEmail('123456', 'verified@example.com')
      expect(result.success).toBe(true)
      expect(result.token).toBeUndefined()
      expect(result.user).toBeUndefined()
      expect(result.message).toContain('مؤكد بالفعل')
      expect(mockLocalStorage.getItem('manarah_token')).toBeNull()
      expect(mockSessionStorage.getItem('manarah_token')).toBeNull()
    })

    it('clears storage and redirects on 401 unauthenticated response', async () => {
      mockLocalStorage.setItem('manarah_token', 'expired-token')
      mockLocalStorage.setItem('manarah_user_role', 'GRADUATE')

      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({ detail: 'التوكن غير صالح أو منتهي الصلاحية' }),
      } as Response)

      await expect(request('/profiles/graduate/me/')).rejects.toThrow()
      expect(mockLocalStorage.getItem('manarah_token')).toBeNull()
      expect(mockLocalStorage.getItem('manarah_user_role')).toBeNull()
    })

    it('forwards university, major, and specialization in graduate registration payload', async () => {
      const fetchSpy = vi.fn().mockResolvedValue({
        ok: true,
        status: 201,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({
          message: 'تم التسجيل',
          email_verified: false,
          user: { id: 10, name: 'سالم', email: 'salem@manara.edu.ye', role: 'GRADUATE' },
        }),
      } as Response)
      global.fetch = fetchSpy

      const res = await api.register({
        name: 'سالم محمد',
        email: 'salem@manara.edu.ye',
        password: 'SecurePassword2026',
        university: 'جامعة صنعاء',
        major: 'علوم الحاسوب',
        specialization: 'علوم الحاسوب',
      })

      expect(res.message).toBe('تم التسجيل')
      expect(res.user?.email).toBe('salem@manara.edu.ye')
      const [, init] = fetchSpy.mock.calls[0]
      const body = JSON.parse(String((init as RequestInit).body))
      expect(body.university).toBe('جامعة صنعاء')
      expect(body.major).toBe('علوم الحاسوب')
      expect(body.specialization).toBe('علوم الحاسوب')
    })

    it('uploads company CR FormData with overrideToken', async () => {
      const fetchSpy = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({ message: 'ok', cr_document_url: '/media/cr_docs/test.pdf' }),
      } as Response)
      global.fetch = fetchSpy

      const formData = new FormData()
      formData.append('cr_document', new Blob(['%PDF-1.4'], { type: 'application/pdf' }), 'cr.pdf')

      const res = await api.uploadCRDocument(formData, 'company-reg-token-123')
      expect(res.cr_document_url).toBe('/media/cr_docs/test.pdf')

      const [url, init] = fetchSpy.mock.calls[0]
      expect(String(url)).toContain('/profiles/company/upload-cr/')
      const headers = new Headers((init as RequestInit).headers)
      expect(headers.get('Authorization')).toBe('Token company-reg-token-123')
      expect(headers.get('Content-Type')).toBeNull()
    })

    it('rotates stored token upon changePassword and wires admin dictionary CRUD endpoints', async () => {
      mockLocalStorage.setItem('manarah_token', 'old-tok-1')
      const fetchSpy = vi
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          headers: new Headers({ 'content-type': 'application/json' }),
          json: async () => ({ message: 'تم تغيير كلمة المرور بنجاح', token: 'new-tok-2' }),
        } as Response)
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          headers: new Headers({ 'content-type': 'application/json' }),
          json: async () => [{ id: 1, name: 'Python', category: 'TECHNICAL' }],
        } as Response)
        .mockResolvedValueOnce({
          ok: true,
          status: 201,
          headers: new Headers({ 'content-type': 'application/json' }),
          json: async () => ({ id: 5, skill: 1, skill_name: 'Python', alias_name: 'Py3' }),
        } as Response)
      global.fetch = fetchSpy

      const chg = await api.changePassword('Old12345', 'New12345', 'New12345')
      expect(chg.token).toBe('new-tok-2')
      expect(String(fetchSpy.mock.calls[0][0])).toContain('/auth/change-password/')

      const skills = await api.getAdminSkills()
      expect(skills).toHaveLength(1)
      expect(String(fetchSpy.mock.calls[1][0])).toContain('/admin-panel/skills/')

      const alias = await api.createAdminSkillAlias({ skill: 1, alias_name: 'Py3' })
      expect(alias.alias_name).toBe('Py3')
      expect(String(fetchSpy.mock.calls[2][0])).toContain('/admin-panel/skill-aliases/')
    })

    it('forwards privacy_accepted on registration and falls back cleanly for image/CV/CR uploads', async () => {
      mockLocalStorage.setItem('manarah_token', 'grad-tok-1')
      const fetchSpy = vi
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          status: 201,
          headers: new Headers({ 'content-type': 'application/json' }),
          json: async () => ({
            message: 'ok',
            user: { id: 1, name: 'خريج', email: 'p@manara.edu.ye', role: 'GRADUATE', email_verified: false },
          }),
        } as Response)
        .mockResolvedValueOnce({
          ok: true,
          status: 201,
          headers: new Headers({ 'content-type': 'application/json' }),
          json: async () => ({ message: 'saved', image_url: 'https://cdn.example.com/a.png', file_size: 0 }),
        } as Response)
        .mockResolvedValueOnce({
          ok: true,
          status: 201,
          headers: new Headers({ 'content-type': 'application/json' }),
          json: async () => ({ message: 'local', image_url: '/media/profiles/a.png', file_size: 12 }),
        } as Response)
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          headers: new Headers({ 'content-type': 'application/json' }),
          json: async () => ({ message: 'cr', cr_document_url: '/media/cr_docs/c.pdf' }),
        } as Response)
      global.fetch = fetchSpy

      await api.register({
        name: 'خريج علي محمد حسن',
        email: 'p@manara.edu.ye',
        password: 'StrongPassword2026',
        privacy_accepted: true,
      })
      const regBody = JSON.parse(String((fetchSpy.mock.calls[0][1] as RequestInit).body))
      expect(regBody.privacy_accepted).toBe(true)

      const savedUrl = await api.saveImageUrl('https://cdn.example.com/a.png', 'profile')
      expect(savedUrl.image_url).toBe('https://cdn.example.com/a.png')

      const imgFile = new File([new Uint8Array([1, 2, 3])], 'avatar.png', { type: 'image/png' })
      const upImg = await api.uploadImageWithCloudFallback(imgFile, 'profile')
      expect(upImg.image_url).toBe('/media/profiles/a.png')

      const crFile = new File([new Uint8Array([1, 2, 3])], 'cr.pdf', { type: 'application/pdf' })
      const upCr = await api.uploadCRDocumentWithCloudFallback(crFile, 'comp-tok')
      expect(upCr.cr_document_url).toBe('/media/cr_docs/c.pdf')
    })

    it('submits company registration with cr_document FormData without pre-OTP token', async () => {
      const fetchSpy = vi.fn().mockResolvedValue({
        ok: true,
        status: 201,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({
          message: 'تم إنشاء حساب الشركة بنجاح',
          requires_verification: true,
          user: { id: 22, name: 'شركة الرائد', email: 'co@manara.edu.ye', role: 'COMPANY', email_verified: false },
        }),
      } as Response)
      global.fetch = fetchSpy

      const crFile = new File([new Uint8Array([37, 80, 68, 70])], 'cr.pdf', { type: 'application/pdf' })
      const res = await api.registerCompany(
        {
          name: 'مسؤول الشركة',
          email: 'co@manara.edu.ye',
          phone: '777123456',
          password: 'CompanyPass2026',
          role: 'COMPANY',
          company_name: 'شركة الرائد',
          commercial_reg: 'CR-7788',
          industry: 'تقنية',
          location: 'صنعاء',
          privacy_accepted: true,
        },
        crFile
      )

      expect(res.user?.role).toBe('COMPANY')
      expect(mockLocalStorage.getItem('manarah_token')).toBeNull()
      const [url, init] = fetchSpy.mock.calls[0]
      expect(String(url)).toContain('/auth/register/')
      expect((init as RequestInit).body instanceof FormData).toBe(true)
      const formBody = (init as RequestInit).body as FormData
      expect(formBody.get('privacy_accepted')).toBe('true')
      expect(formBody.get('cr_document')).toBe(crFile)
    })

    it('calls DELETE video and PATCH qualification/experience endpoints accurately', async () => {
      mockLocalStorage.setItem('manarah_token', 'grad-tok-patch')
      const fetchSpy = vi
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          headers: new Headers({ 'content-type': 'application/json' }),
          json: async () => ({
            video_cv_url: '',
            video_duration_seconds: 0,
            video_visibility: 'COMPANIES_ONLY',
            video_verified: false,
          }),
        } as Response)
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          headers: new Headers({ 'content-type': 'application/json' }),
          json: async () => ({ id: 5, job_title: 'مطور React', company_name: 'منارة', experience_type: 'WORK', duration_months: 8 }),
        } as Response)
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          headers: new Headers({ 'content-type': 'application/json' }),
          json: async () => ({ id: 7, degree: 'MASTER', university: 'جامعة صنعاء', graduation_year: 2026 }),
        } as Response)
      global.fetch = fetchSpy

      const delRes = await api.deleteGraduateVideo()
      expect(delRes.video_cv_url).toBe('')
      expect(String(fetchSpy.mock.calls[0][0])).toContain('/profiles/graduate/video/')
      expect((fetchSpy.mock.calls[0][1] as RequestInit).method).toBe('DELETE')

      const expRes = await api.updateGraduateExperience(5, { job_title: 'مطور React', duration_months: 8 })
      expect(expRes.duration_months).toBe(8)
      expect(String(fetchSpy.mock.calls[1][0])).toContain('/profiles/graduate/experiences/5/')
      expect((fetchSpy.mock.calls[1][1] as RequestInit).method).toBe('PATCH')

      const qualRes = await api.updateGraduateQualification(7, { degree: 'MASTER', graduation_year: 2026 })
      expect(qualRes.degree).toBe('MASTER')
      expect(String(fetchSpy.mock.calls[2][0])).toContain('/profiles/graduate/qualifications/7/')
      expect((fetchSpy.mock.calls[2][1] as RequestInit).method).toBe('PATCH')
    })
  })
})
