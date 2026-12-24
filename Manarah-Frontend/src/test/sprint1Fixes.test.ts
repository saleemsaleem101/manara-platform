import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, it, expect, beforeEach } from 'vitest'
import {
  isUnverifiedAccountError,
  validateFullName,
  validateBioWordCount,
  MAX_BIO_WORDS,
} from '../utils/validators'
import {
  YEMEN_UNIVERSITIES,
  YEMEN_CITIES,
  isCustomOptionValue,
} from '../utils/universities'
import { mergeBackendProfileToGraduate, ProfileProvider } from '../context/ProfileContext'
import { ThemeProvider } from '../context/ThemeContext'
import { ProfileBioResumeSection } from '../components/profile/ProfileBioResumeSection'
import { ProfileQualificationsSection } from '../components/profile/ProfileQualificationsSection'
import { ProfileExperiencesSection } from '../components/profile/ProfileExperiencesSection'
import { LoginPage } from '../pages/LoginPage'
import { RegisterPage } from '../pages/RegisterPage'
import { ProfileViewPage } from '../pages/ProfileViewPage'
import type { GraduateProfile } from '../types'

class MemoryStorage {
  private store = new Map<string, string>()
  getItem(key: string) {
    return this.store.get(key) ?? null
  }
  setItem(key: string, value: string) {
    this.store.set(key, String(value))
  }
  removeItem(key: string) {
    this.store.delete(key)
  }
  clear() {
    this.store.clear()
  }
}

const mockLocalStorage = new MemoryStorage()
const mockSessionStorage = new MemoryStorage()
Object.assign(globalThis, { localStorage: mockLocalStorage, sessionStorage: mockSessionStorage })

const noop = () => {}

describe('Phase 2 Frontend Fixes (Auth, Dark Mode, Universities, Sync, Bio & Profile View)', () => {
  beforeEach(() => {
    mockLocalStorage.clear()
    mockSessionStorage.clear()
  })

  it('distinguishes disabled accounts (is_active=false) from unverified emails on 403 login errors', () => {
    expect(
      isUnverifiedAccountError({
        status: 403,
        message: 'تم تعطيل هذا الحساب من قِبل إدارة المنصة.',
        data: { is_active: false },
      })
    ).toBe(false)

    expect(
      isUnverifiedAccountError({
        status: 403,
        message: 'يرجى تأكيد بريدك الإلكتروني أولاً لتفعيل الحساب.',
        data: { email_verified: false, email: 'grad@manara.edu.ye' },
      })
    ).toBe(true)

    expect(
      isUnverifiedAccountError({
        status: 403,
        message: 'غير مصرح لك بالوصول إلى هذا المورد.',
      })
    ).toBe(false)
  })

  it('enforces four-part full name validation cleanly', () => {
    expect(validateFullName('سليم شايف').isValid).toBe(false)
    expect(validateFullName('سليم شايف سليمان').partsCount).toBe(3)
    expect(validateFullName('سليم شايف سليمان الحربي').isValid).toBe(true)
    expect(validateFullName('  سليم   شايف  سليمان   الحربي  ').partsCount).toBe(4)
  })

  it('validates optional bio word limit (150 words) and renders without required attribute', () => {
    expect(validateBioWordCount('').isValid).toBe(true)
    const exact150 = Array.from({ length: MAX_BIO_WORDS }, (_, i) => `word${i}`).join(' ')
    const over151 = `${exact150} extra`
    expect(validateBioWordCount(exact150).isValid).toBe(true)
    expect(validateBioWordCount(over151).isValid).toBe(false)
    expect(validateBioWordCount(over151).wordCount).toBe(151)

    const html = renderToStaticMarkup(
      React.createElement(ProfileBioResumeSection, {
        bio: over151,
        wordCount: 151,
        onBioChange: noop,
      })
    )
    expect(html).not.toContain('id="input-bio" required')
    expect(html).not.toContain('required=""')
    expect(html).toContain('تجاوزت النبذة التعريفية الحد الأقصى المسموح')
  })

  it('unifies universities and cities lists with custom fallback option support', () => {
    expect(YEMEN_UNIVERSITIES).toContain('جامعة الرازي')
    expect(YEMEN_UNIVERSITIES).toContain('جامعة تعز')
    expect(YEMEN_UNIVERSITIES).toContain('جامعة إب')
    expect(YEMEN_UNIVERSITIES).toContain('جامعة حضرموت')
    expect(YEMEN_CITIES).toContain('صنعاء')
    expect(isCustomOptionValue('جامعة مخصصة خارج القائمة', YEMEN_UNIVERSITIES)).toBe(true)
    expect(isCustomOptionValue('جامعة الرازي', YEMEN_UNIVERSITIES)).toBe(false)
    expect(isCustomOptionValue('أخرى', YEMEN_UNIVERSITIES)).toBe(false)

    const html = renderToStaticMarkup(
      React.createElement(ProfileQualificationsSection, {
        university: 'جامعة خارجية مخصصة',
        major: 'هندسة البرمجيات',
        qualificationLevel: 'BACHELOR',
        graduationYear: 2026,
        gpa: '92',
        experienceYears: '0',
        majorNames: ['هندسة البرمجيات'],
        majors: [],
        qualifications: [],
        qualAdding: false,
        qualUpdating: false,
        qualDeletingId: null,
        onFieldChange: noop,
        onAddQualification: async () => true,
        onUpdateQualification: async () => true,
        onDeleteQualification: async () => {},
      })
    )
    expect(html).toContain('جامعة الرازي')
    expect(html).toContain('جامعة خارجية مخصصة')
  })

  it('allows clearing optional profile fields via nullish coalescing in mergeBackendProfileToGraduate', () => {
    const prev: GraduateProfile = {
      name: 'سليم شايف سليمان الحربي',
      email: 'grad@manara.edu.ye',
      phone: '777111222',
      city: 'صنعاء',
      university: 'جامعة صنعاء',
      major: 'هندسة البرمجيات',
      qualification_level: 'BACHELOR',
      graduationYear: 2025,
      gpa: '94',
      experienceYears: '2 سنة',
      workExperienceMonths: 24,
      internshipMonths: 0,
      totalExperienceMonths: 24,
      bio: 'نبذة قديمة',
      profileImage: '/media/p.png',
      isVerified: true,
    }

    const cleared = mergeBackendProfileToGraduate(
      {
        phone: '',
        city: '',
        gpa: '',
        bio: '',
        profile_image: '',
      },
      prev
    )

    expect(cleared.phone).toBe('')
    expect(cleared.city).toBe('')
    expect(cleared.gpa).toBe('')
    expect(cleared.bio).toBe('')
    expect(cleared.profileImage).toBeNull()
    expect(cleared.name).toBe(prev.name)
    expect(cleared.isVerified).toBe(true)
  })

  it('renders dark-mode classes in LoginPage & RegisterPage and completion bar + privacy note in ProfileViewPage', () => {
    const loginHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(
          ThemeProvider,
          null,
          React.createElement(ProfileProvider, null, React.createElement(LoginPage))
        )
      )
    )
    expect(loginHtml).toContain('dark:text-slate-200')
    expect(loginHtml).toContain('dark:bg-slate-800')
    expect(loginHtml).toContain('dark:border-slate-700')

    const registerHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(
          ThemeProvider,
          null,
          React.createElement(ProfileProvider, null, React.createElement(RegisterPage))
        )
      )
    )
    expect(registerHtml).toContain('الاسم الكامل (رباعي) *')
    expect(registerHtml).toContain('جامعة الرازي')
    expect(registerHtml).toContain('جامعة تعز')
    expect(registerHtml).toContain('dark:bg-slate-800')

    const profileViewHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(
          ThemeProvider,
          null,
          React.createElement(ProfileProvider, null, React.createElement(ProfileViewPage))
        )
      )
    )
    expect(profileViewHtml).toContain('مؤشر اكتمال الملف المهني')
    expect(profileViewHtml).toContain('role="progressbar"')
    expect(profileViewHtml).toContain('قبول طلبك أو التعيين الرسمي')
  })

  it('renders clear add-qualification button and clean experience certificate label with auto-save hints', () => {
    const noop = () => {}
    const qualHtml = renderToStaticMarkup(
      React.createElement(ProfileQualificationsSection, {
        university: 'جامعة العلوم والتكنولوجيا',
        major: 'هندسة البرمجيات',
        qualificationLevel: 'BACHELOR',
        graduationYear: 2026,
        gpa: '85.01',
        experienceYears: '1',
        majorNames: ['هندسة البرمجيات'],
        majors: [],
        qualifications: [],
        qualAdding: false,
        qualUpdating: false,
        qualDeletingId: null,
        onFieldChange: noop,
        onAddQualification: async () => true,
        onUpdateQualification: async () => true,
        onDeleteQualification: async () => {},
      })
    )
    expect(qualHtml).toContain('+ إضافة مؤهل')
    expect(qualHtml).toContain('حفظ التعديلات بالكامل')

    const expHtml = renderToStaticMarkup(
      React.createElement(ProfileExperiencesSection, {
        experiences: [],
        expLoading: false,
        expAdding: false,
        expUpdating: false,
        onAddExperience: async () => true,
        onUpdateExperience: async () => true,
        onDeleteExperience: async () => {},
      })
    )
    expect(expHtml).toContain('+ إضافة')
    expect(expHtml).toContain('تُحفظ المسوّدة تلقائياً عند الحفظ')
    expect(expHtml).not.toContain('certificate_url')
  })
})
