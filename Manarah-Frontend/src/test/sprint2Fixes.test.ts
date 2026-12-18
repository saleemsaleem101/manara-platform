import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { COMPANY_INDUSTRIES, YEMEN_CITIES } from '../utils/universities'
import {
  TAXONOMY_TRACKS,
  TOTAL_TAXONOMY_SKILLS,
  findExactSkillByName,
} from '../constants/skillsTaxonomy'
import { validateFileForSupabaseUpload, validateMagicBytes } from '../utils/supabaseStorage'
import { normalizeExperienceYearsForInput } from '../components/profile/ProfileQualificationsSection'
import { PortfolioSkillAddModal } from '../components/portfolio/PortfolioSkillModals'
import { PortfolioSkillsSection } from '../components/portfolio/PortfolioSkillsSection'
import { PortfolioVideoSidebarCard } from '../components/portfolio/PortfolioVideoSidebarCard'
import { CompanyRegisterPage } from '../pages/CompanyRegisterPage'
import { ThemeProvider } from '../context/ThemeContext'
import { ProfileProvider } from '../context/ProfileContext'
import { api } from '../services/api'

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

describe('Phase 3 Sprint 2 Frontend Fixes', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    mockLocalStorage.clear()
    mockSessionStorage.clear()
  })

  it('unifies company industries & cities and removes hardcoded fake defaults in CompanyRegisterPage', () => {
    expect(COMPANY_INDUSTRIES).toContain('تقنية المعلومات والبرمجيات')
    expect(YEMEN_CITIES).toContain('ذمار')

    const html = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(
          ThemeProvider,
          null,
          React.createElement(ProfileProvider, null, React.createElement(CompanyRegisterPage))
        )
      )
    )
    expect(html).not.toContain('https://www.yemen-tech.ye')
    expect(html).not.toContain('اليمن - صنعاء (حدة)')
    expect(html).toContain('تقنية المعلومات والبرمجيات')
    expect(html).toContain('ذمار')
  })

  it('matches skills strictly by exact name without partial-substring collisions (P1-7) and syncs 116 skills (P2-7)', () => {
    expect(TOTAL_TAXONOMY_SKILLS).toBe(116)
    const allNames = TAXONOMY_TRACKS.flatMap((t) => t.skills)
    expect(allNames).toContain('Mobile UI/UX Design & Figma')

    const catalog = [
      { id: 1, name: 'CSS3' },
      { id: 2, name: 'C++' },
      { id: 3, name: 'JavaScript' },
      { id: 4, name: 'PostgreSQL' },
      { id: 5, name: 'C' },
      { id: 6, name: 'Java' },
      { id: 7, name: 'SQL (Structured Query Language)' },
    ]
    expect(findExactSkillByName(catalog, 'C')?.id).toBe(5)
    expect(findExactSkillByName(catalog, 'Java')?.id).toBe(6)
    expect(findExactSkillByName(catalog, 'SQL')).toBeUndefined()
  })

  it('renders live alias search & dynamic skills inside PortfolioSkillAddModal and forwards search query in api.getSkills', async () => {
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => [{ id: 10, name: 'JavaScript', category: 'TECHNICAL' }],
    } as Response)
    global.fetch = fetchSpy

    const skills = await api.getSkills(undefined, 'JS')
    expect(skills[0].name).toBe('JavaScript')
    expect(String(fetchSpy.mock.calls[0][0])).toContain('/profiles/skills/?search=JS')

    const modalHtml = renderToStaticMarkup(
      React.createElement(PortfolioSkillAddModal, {
        isOpen: true,
        selectedSkillsBatch: [],
        graduateSkills: [],
        modalSelectedTrack: null,
        batchDefaultProficiency: 'ADVANCED',
        isSubmittingSkills: false,
        skillSearchQuery: 'JS',
        skillSearchResults: [
          { id: 10, name: 'JavaScript', category: 'TECHNICAL' },
          { id: 99, name: 'Admin Custom Skill', category: 'TECHNICAL' },
        ],
        isSearchingSkills: false,
        onSkillSearchChange: noop,
        onClose: noop,
        onSubmit: noop,
        onSelectTrack: noop,
        onToggleSkillInBatch: noop,
        onToggleAllTrackSkills: noop,
        onSetSkillProficiencyInBatch: noop,
        onRemoveSkillFromBatch: noop,
        onClearBatch: noop,
        onChangeDefaultProficiency: noop,
      })
    )
    expect(modalHtml).toContain('البحث في دليل المهارات والمترادفات')
    expect(modalHtml).toContain('JavaScript')
    expect(modalHtml).toContain('Admin Custom Skill')
  })

  it('renders dynamic skill/video badges and accurate 116-skill catalog count (P2-7 & P3-1)', () => {
    const skillsHtml = renderToStaticMarkup(
      React.createElement(PortfolioSkillsSection, {
        techSkills: [],
        softSkills: [],
        onOpenAddSkill: noop,
        onOpenEditSkill: noop,
        onUpdateSkillLevel: async () => {},
        onDeleteSkill: async () => {},
      })
    )
    expect(skillsHtml).not.toContain('بيانات المهارات مكتملة ✓')
    expect(skillsHtml).toContain('لم تُضف مهارات تقنية بعد')
    expect(skillsHtml).toContain('116 مهارة')
    expect(skillsHtml).not.toContain('149 مهارة')

    const videoEmptyHtml = renderToStaticMarkup(
      React.createElement(PortfolioVideoSidebarCard, {
        videoInfo: {
          video_cv_url: '',
          video_duration_seconds: 0,
          video_visibility: 'COMPANIES_ONLY',
          video_verified: false,
        },
        completionPercent: 40,
        techSkillsCount: 0,
        projectsCount: 0,
        verifiedProjectsCount: 0,
        hasUploadedVideo: false,
        isDeletingVideo: false,
        onOpenVideoModal: noop,
        onDeleteVideo: async () => {},
      })
    )
    expect(videoEmptyHtml).not.toContain('معتمد وموثق ✓')
    expect(videoEmptyHtml).toContain('اختياري — لم يُرفق بعد')
  })

  it('validates file extensions and Magic Bytes in supabaseStorage before cloud upload (P2-2)', async () => {
    const fakePdf = new File([new TextEncoder().encode('hello fake pdf')], 'fake.pdf', {
      type: 'application/pdf',
    })
    const fakeRes = await validateFileForSupabaseUpload(fakePdf, 'cr_document')
    expect(fakeRes.ok).toBe(false)

    const badExt = new File([new Uint8Array([0x25, 0x50, 0x44, 0x46])], 'malware.exe', {
      type: 'application/octet-stream',
    })
    const extRes = await validateFileForSupabaseUpload(badExt, 'cr_document')
    expect(extRes.ok).toBe(false)

    const realPdf = new File([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34])], 'cr.pdf', {
      type: 'application/pdf',
    })
    const okPdf = await validateFileForSupabaseUpload(realPdf, 'cr_document')
    expect(okPdf.ok).toBe(true)
    expect(okPdf.ext).toBe('pdf')

    const mp4Bytes = new Uint8Array([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x6d, 0x70, 0x34, 0x32])
    expect(validateMagicBytes(mp4Bytes, 'video_cv')).toBe(true)
    expect(validateMagicBytes(new Uint8Array([0x4d, 0x5a, 0x90, 0x00]), 'video_cv')).toBe(false)
  })

  it('normalizes month-formatted experience values safely for numeric input (P2-S1)', () => {
    expect(normalizeExperienceYearsForInput('18 أشهر')).toBe('1.5')
    expect(normalizeExperienceYearsForInput('6 أشهر')).toBe('0.5')
    expect(normalizeExperienceYearsForInput('2 سنة')).toBe('2')
    expect(normalizeExperienceYearsForInput('حديث التخرج (0 - 1 سنة)')).toBe('0')
    expect(normalizeExperienceYearsForInput('0')).toBe('0')
  })
})
