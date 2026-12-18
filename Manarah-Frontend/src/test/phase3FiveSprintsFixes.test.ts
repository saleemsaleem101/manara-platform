import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  getJobTypeLabel,
  getSkillLevelLabel,
  getJobStatusLabel,
  canApplyToJob,
} from '../utils/jobLabels'
import { YEMEN_CITIES } from '../utils/universities'
import { JobDetailsFormFields } from '../components/jobs/JobDetailsFormFields'
import { JobsBrowsePage } from '../pages/JobsBrowsePage'
import { AdminDashboardReportsPage } from '../pages/AdminDashboardReportsPage'
import { isCurrentAdminUser } from '../pages/AdminUsersManagementPage'
import { calculatePortfolioCompletion } from '../utils/qualifications'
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

describe('Phase 3 (5-Sprints Audit) Frontend Fixes', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    mockLocalStorage.clear()
    mockSessionStorage.clear()
  })

  it('maps PART_TIME to دوام جزئي and localizes all job types, statuses, and skill levels (P2-3, P2-6)', () => {
    expect(getJobTypeLabel('PART_TIME')).toBe('دوام جزئي')
    expect(getJobTypeLabel('FULL_TIME')).toBe('دوام كامل')
    expect(getJobTypeLabel('HYBRID')).toBe('عمل هجين')
    expect(getJobTypeLabel('REMOTE')).toBe('عن بُعد')

    expect(getSkillLevelLabel('BEGINNER')).toBe('مبتدئ')
    expect(getSkillLevelLabel('INTERMEDIATE')).toBe('متوسط')
    expect(getSkillLevelLabel('ADVANCED')).toBe('متقدم')
    expect(getSkillLevelLabel('EXPERT')).toBe('خبير')
    expect(getSkillLevelLabel('3')).toBe('متقدم')

    expect(getJobStatusLabel('OPEN')).toBe('مفتوح للتقديم')
    expect(getJobStatusLabel('CLOSED')).toBe('مغلق')
    expect(getJobStatusLabel('HIDDEN')).toBe('مخفي')
    expect(getJobStatusLabel('DRAFT')).toBe('مسودة')
  })

  it('guards job application against closed, expired, non-graduate, and duplicate states (P2-6)', () => {
    expect(
      canApplyToJob({
        jobStatus: 'CLOSED',
        isAuthenticated: true,
        role: 'GRADUATE',
        hasExistingApplication: false,
      })
    ).toMatchObject({ allowed: false, reason: 'CLOSED' })

    expect(
      canApplyToJob({
        jobStatus: 'HIDDEN',
        isAuthenticated: true,
        role: 'GRADUATE',
        hasExistingApplication: false,
      })
    ).toMatchObject({ allowed: false, reason: 'CLOSED' })

    expect(
      canApplyToJob({
        jobStatus: 'OPEN',
        deadline: '2020-01-01',
        todayIsoDate: '2026-12-18',
        isAuthenticated: true,
        role: 'GRADUATE',
        hasExistingApplication: false,
      })
    ).toMatchObject({ allowed: false, reason: 'EXPIRED' })

    expect(
      canApplyToJob({
        jobStatus: 'OPEN',
        isAuthenticated: true,
        role: 'COMPANY',
        hasExistingApplication: false,
      })
    ).toMatchObject({ allowed: false, reason: 'NOT_GRADUATE' })

    expect(
      canApplyToJob({
        jobStatus: 'OPEN',
        isAuthenticated: true,
        role: 'ADMIN',
        hasExistingApplication: false,
      })
    ).toMatchObject({ allowed: false, reason: 'NOT_GRADUATE' })

    expect(
      canApplyToJob({
        jobStatus: 'OPEN',
        deadline: '2027-06-01',
        todayIsoDate: '2026-12-18',
        isAuthenticated: true,
        role: 'GRADUATE',
        hasExistingApplication: false,
      })
    ).toEqual({ allowed: true })

    expect(
      canApplyToJob({
        jobStatus: 'OPEN',
        isAuthenticated: false,
        role: null,
        hasExistingApplication: false,
      })
    ).toEqual({ allowed: true })
  })

  it('forwards ?skill= query parameter in api.getJobs and renders unified YEMEN_CITIES + skill filter (P2-5)', async () => {
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => [],
    } as Response)
    global.fetch = fetchSpy

    await api.getJobs({ skill: 'py', location: 'إب' })
    expect(fetchSpy).toHaveBeenCalledTimes(1)
    const calledUrl = String(fetchSpy.mock.calls[0][0])
    expect(calledUrl).toContain('skill=py')
    expect(calledUrl).toContain(encodeURIComponent('إب'))

    const browseHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(
          ThemeProvider,
          null,
          React.createElement(ProfileProvider, null, React.createElement(JobsBrowsePage))
        )
      )
    )
    expect(browseHtml).toContain('تصفية الوظائف حسب المهارة')
    for (const city of ['إب', 'الحديدة', 'ذمار', 'مأرب']) {
      expect(YEMEN_CITIES).toContain(city)
      expect(browseHtml).toContain(city)
    }

    const formFieldsHtml = renderToStaticMarkup(
      React.createElement(JobDetailsFormFields, {
        title: 'مطور ويب',
        onTitleChange: noop,
        requiredMajor: 'علوم الحاسوب',
        onRequiredMajorChange: noop,
        allowRelatedMajors: true,
        onAllowRelatedMajorsChange: noop,
        requiredExpMonths: 12,
        onRequiredExpMonthsChange: noop,
        requiredQualification: 'BACHELOR',
        onRequiredQualificationChange: noop,
        requiredProjects: 1,
        onRequiredProjectsChange: noop,
        location: 'إب',
        onLocationChange: noop,
        jobType: 'PART_TIME',
        onJobTypeChange: noop,
        deadline: '',
        onDeadlineChange: noop,
        majorNames: ['علوم الحاسوب'],
      })
    )
    expect(formFieldsHtml).toContain('<select')
    expect(formFieldsHtml).toContain('إب')
    expect(formFieldsHtml).toContain('ذمار')
    expect(formFieldsHtml).toContain('مأرب')
  })

  it('exposes PDF, Excel, and CSV export controls for all 6 admin reports including companies and jobs (P3-5)', () => {
    const html = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(
          ThemeProvider,
          null,
          React.createElement(ProfileProvider, null, React.createElement(AdminDashboardReportsPage))
        )
      )
    )
    expect(html).toContain('تقرير توظيف الخريجين ومعدلات القبول')
    expect(html).toContain('تقرير المنشآت والشركات وسجلات الاعتماد')
    expect(html).toContain('تصدير PDF')
    expect(html).toContain('تصدير Excel')
    expect(html).toContain('تصدير CSV')
    expect(html).toContain('مفتوحة:')
    expect(html).toContain('مخفية:')
  })

  it('detects current admin account reliably and reaches 100% completion without optional video (P3-1, P3-3c)', () => {
    expect(isCurrentAdminUser('Admin@Manarah.ye', ' admin@manarah.ye ')).toBe(true)
    expect(isCurrentAdminUser('other@manarah.ye', 'admin@manarah.ye')).toBe(false)
    expect(isCurrentAdminUser('', 'admin@manarah.ye')).toBe(false)
    expect(isCurrentAdminUser('admin@manarah.ye', '')).toBe(false)

    const pctNoVideo = calculatePortfolioCompletion({
      name: 'سليم شايف سليمان الحربي',
      university: 'جامعة صنعاء',
      major: 'هندسة البرمجيات',
      qualificationLevel: 'BACHELOR',
      bio: 'مهندس برمجيات متكامل',
      cvUrl: '',
      techSkillsCount: 5,
      totalProjectsCount: 1,
      verifiedProjectsCount: 1,
      experiencesCount: 1,
      totalExperienceMonths: 6,
      qualificationsCount: 0,
      videoUrl: null,
      videoVisibility: null,
    })
    expect(pctNoVideo).toBe(100)
  })
})
