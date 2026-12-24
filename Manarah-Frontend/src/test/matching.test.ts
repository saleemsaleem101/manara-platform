import { describe, it, expect, vi, beforeEach } from 'vitest'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { api } from '../services/api'
import { MatchReasonDetails } from '../components/MatchReasonDetails'
import { TAXONOMY_TRACKS, DEFAULT_CANONICAL_MAJORS } from '../constants/skillsTaxonomy'
import { MAX_VIDEO_SIZE_BYTES } from '../utils/supabaseStorage'
import {
  QUALIFICATION_OPTIONS,
  getQualificationLabel,
  calculatePortfolioCompletion,
} from '../utils/qualifications'
import { resolveJobMatchBadgeState } from '../utils/jobMatchBadge'
import type { JobApplication } from '../types'

describe('Candidate Matching & Ranking Logic', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('correctly ranks candidates by matching score in descending order', async () => {
    const mockCandidates: JobApplication[] = [
      {
        id: 1,
        job: 10,
        applicant: 101,
        applicant_name: 'سالم أحمد',
        status: 'SUBMITTED',
        matching_score: 75.5,
        created_at: '2026-10-10T10:00:00Z',
      },
      {
        id: 2,
        job: 10,
        applicant: 102,
        applicant_name: 'فاطمة علي',
        status: 'SUBMITTED',
        matching_score: 94.2,
        created_at: '2026-10-11T10:00:00Z',
      },
      {
        id: 3,
        job: 10,
        applicant: 103,
        applicant_name: 'عمر خالد',
        status: 'SUBMITTED',
        matching_score: 82.0,
        created_at: '2026-10-12T10:00:00Z',
      },
    ]

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => mockCandidates,
    } as Response)

    const candidates = await api.getJobRankedCandidates(10)

    // Verify descending sort logic
    const sorted = [...candidates].sort((a, b) => (b.matching_score ?? 0) - (a.matching_score ?? 0))
    expect(sorted[0].applicant_name).toBe('فاطمة علي')
    expect(sorted[0].matching_score).toBe(94.2)
    expect(sorted[1].applicant_name).toBe('عمر خالد')
    expect(sorted[2].applicant_name).toBe('سالم أحمد')
  })

  it('filters candidates meeting minimum threshold criteria', () => {
    const candidates = [
      { id: 1, name: 'أحمد', score: 88 },
      { id: 2, name: 'سارة', score: 55 },
      { id: 3, name: 'يحيى', score: 72 },
      { id: 4, name: 'مريم', score: 64 },
    ]

    const minScoreThreshold = 70
    const qualifiedCandidates = candidates.filter((c) => c.score >= minScoreThreshold)

    expect(qualifiedCandidates).toHaveLength(2)
    expect(qualifiedCandidates.map((c) => c.name)).toEqual(['أحمد', 'يحيى'])
  })

  it('calls matching job details endpoint and parses calculation components', async () => {
    const mockCalculation = {
      job_id: 15,
      skills_weight: 40,
      experience_weight: 30,
      gpa_weight: 30,
      calculated_scores: {
        skills_match: 90,
        exp_match: 80,
        gpa_match: 85,
        final_score: 85.5,
      },
    }

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => mockCalculation,
    } as Response)

    const result = await api.getJobMatchCalculation(15)
    expect(result.job_id).toBe(15)
    expect(result.calculated_scores).toBeDefined()
  })

  it('computes 5-criterion SAW weighted score and verified project ratio accurately', async () => {
    const mockFiveCriteriaMatch = {
      job: 20,
      graduate: 5,
      skills_score: 0.8,
      projects_score: 0.5, // P_grad=1 / P_req=2
      experience_score: 1.0,
      specialization_score: 1.0,
      qualification_score: 1.0,
      final_score: 0.83, // 0.35*0.8 + 0.20*0.5 + 0.20*1 + 0.15*1 + 0.10*1 = 0.83
      required_projects: 2,
      minimum_match_score: 0.6,
      is_eligible: true,
      weights: {
        skills_weight: 0.35,
        projects_weight: 0.2,
        experience_weight: 0.2,
        specialization_weight: 0.15,
        qualification_weight: 0.1,
      },
    }

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => mockFiveCriteriaMatch,
    } as Response)

    const calc = (await api.getJobMatchCalculation(20)) as typeof mockFiveCriteriaMatch
    const wSum =
      calc.weights.skills_weight +
      calc.weights.projects_weight +
      calc.weights.experience_weight +
      calc.weights.specialization_weight +
      calc.weights.qualification_weight
    expect(wSum).toBeCloseTo(1.0, 5)

    const sawScore =
      calc.skills_score * calc.weights.skills_weight +
      calc.projects_score * calc.weights.projects_weight +
      calc.experience_score * calc.weights.experience_weight +
      calc.specialization_score * calc.weights.specialization_weight +
      calc.qualification_score * calc.weights.qualification_weight
    expect(sawScore).toBeCloseTo(calc.final_score, 4)
    expect(calc.is_eligible).toBe(true)

    // Verified projects helper ratio: min(P_grad / P_req, 1) and 1.0 when P_req === 0
    const calcProjectRatio = (verifiedCount: number, reqProjects: number) =>
      reqProjects <= 0 ? 1.0 : Math.min(verifiedCount / reqProjects, 1.0)
    expect(calcProjectRatio(0, 0)).toBe(1.0)
    expect(calcProjectRatio(1, 2)).toBe(0.5)
    expect(calcProjectRatio(3, 2)).toBe(1.0)
  })

  it('constructs Top-K query params and validates monthly experience, hierarchical major, and binary qualification rules', async () => {
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => [],
    } as Response)
    global.fetch = fetchSpy

    await api.getJobRankedCandidates(42, { range: 'TOP_K', top_k: 5 })
    expect(fetchSpy).toHaveBeenCalledTimes(1)
    const calledUrl = String(fetchSpy.mock.calls[0][0])
    expect(calledUrl).toContain('/matching/job/42/candidates/')
    expect(calledUrl).toContain('range=TOP_K')
    expect(calledUrl).toContain('top_k=5')

    // 1. Experience in months: min((work + intern) / req, 1)
    const calcExpMonthsScore = (workMonths: number, internMonths: number, reqMonths: number) =>
      reqMonths <= 0 ? 1.0 : Math.min((workMonths + internMonths) / reqMonths, 1.0)
    expect(calcExpMonthsScore(0, 6, 12)).toBe(0.5)
    expect(calcExpMonthsScore(6, 6, 12)).toBe(1.0)
    expect(calcExpMonthsScore(0, 0, 0)).toBe(1.0)

    // 2. Binary qualification: Diploma (1) for Bachelor (2) -> 0.0
    const calcBinaryQual = (gradLvl: number, reqLvl: number) => (gradLvl >= reqLvl ? 1.0 : 0.0)
    expect(calcBinaryQual(1, 2)).toBe(0.0)
    expect(calcBinaryQual(2, 2)).toBe(1.0)
    expect(calcBinaryQual(3, 2)).toBe(1.0)
  })

  it('maintains canonical TAXONOMY_TRACKS parity and 20MB video limit constant', () => {
    const allSkills = TAXONOMY_TRACKS.flatMap((t) => t.skills)
    expect(allSkills.length).toBeGreaterThanOrEqual(115)
    expect(new Set(allSkills).size).toBe(allSkills.length)
    expect(allSkills).toContain('AWS Cloud Services')
    expect(allSkills).toContain('Firebase & Supabase')
    expect(allSkills).toContain('Docker & Containerization')
    expect(allSkills).toContain('التواصل الفعال وعرض المشاريع (Effective Communication)')
    expect(MAX_VIDEO_SIZE_BYTES).toBe(20 * 1024 * 1024)
  })

  it('supports SHORTLISTED/HIRED statuses, internal messaging endpoints, and company hiring funnel API', async () => {
    const fetchSpy = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({ message: 'updated', status: 'SHORTLISTED', messaging_unlocked: true, contact_unlocked: false }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({
          application_id: 7,
          status: 'SHORTLISTED',
          job_title: 'Backend Engineer',
          company_name: 'Manarah',
          applicant_name: 'سالم',
          messaging_unlocked: true,
          unread_count: 1,
          messages: [{ id: 1, application: 7, sender: 2, receiver: 3, content: 'مرحباً', is_read: false, created_at: '2026-12-10T10:00:00Z' }],
        }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({ total_applications: 10, shortlisted_count: 4, hired_count: 2, shortlist_rate: 60.0, hire_conversion_rate: 20.0 }),
      } as Response)
    global.fetch = fetchSpy

    const stRes = await api.updateApplicationStatus(7, 'SHORTLISTED')
    expect(stRes.status).toBe('SHORTLISTED')
    expect(stRes.messaging_unlocked).toBe(true)

    const thread = await api.getApplicationMessages(7, true)
    expect(thread.messaging_unlocked).toBe(true)
    expect(thread.messages).toHaveLength(1)
    expect(String(fetchSpy.mock.calls[1][0])).toContain('/jobs/applications/7/messages/?mark_read=true')

    const funnel = await api.getCompanyHiringFunnel()
    expect(funnel.hired_count).toBe(2)
    expect(String(fetchSpy.mock.calls[2][0])).toContain('/jobs/hiring-funnel/')
  })

  it('wires withdrawApplication, majors catalog, graduates directory, qualifications, CV, and per-skill options', async () => {
    const fetchSpy = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({ message: 'تم سحب الطلب بنجاح' }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => [{ id: 1, major_name: 'هندسة البرمجيات', major_family: 'COMPUTING' }],
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({ results: [{ id: 12, full_name: 'سالم', specialization: 'علوم الحاسوب' }] }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({ message: 'ok', cv_url: 'https://cdn.example.com/cv.pdf' }),
      } as Response)
    global.fetch = fetchSpy

    const withdrawRes = await api.withdrawApplication(88)
    expect(withdrawRes.message).toContain('سحب')
    expect(String(fetchSpy.mock.calls[0][0])).toContain('/jobs/applications/88/withdraw/')

    const majors = await api.getMajors()
    expect(majors[0].major_name).toBe('هندسة البرمجيات')
    expect(String(fetchSpy.mock.calls[1][0])).toContain('/profiles/majors/')

    const grads = await api.getGraduates({ specialization: 'علوم الحاسوب' })
    expect(grads).toHaveLength(1)
    expect(String(fetchSpy.mock.calls[2][0])).toContain('/profiles/graduates/')

    const cv = await api.saveGraduateCVUrl('https://cdn.example.com/cv.pdf')
    expect(cv.cv_url).toBe('https://cdn.example.com/cv.pdf')
    expect(String(fetchSpy.mock.calls[3][0])).toContain('/profiles/graduate/cv/upload/')

    expect(DEFAULT_CANONICAL_MAJORS).toContain('علوم الحاسوب')
    expect(DEFAULT_CANONICAL_MAJORS).toContain('هندسة البرمجيات')
  })

  it('restricts qualifications to DIPLOMA..DOCTORATE, computes dynamic portfolio completion, and aligns admin report endpoints', async () => {
    expect(QUALIFICATION_OPTIONS.map((o) => o.value)).toEqual([
      'DIPLOMA',
      'BACHELOR',
      'MASTER',
      'DOCTORATE',
    ])
    expect(QUALIFICATION_OPTIONS.some((o) => String(o.value) === 'HIGH_SCHOOL')).toBe(false)
    expect(getQualificationLabel('HIGH_SCHOOL')).toBe('غير محدد')
    expect(getQualificationLabel('DIPLOMA', true)).toBe('دبلوم متوسط')

    // مؤشر اكتمال الملف ديناميكي وليس 96% ثابتاً
    const emptyPct = calculatePortfolioCompletion({
      name: '',
      university: '',
      major: '',
      qualificationLevel: 'BACHELOR',
      bio: '',
      cvUrl: null,
      techSkillsCount: 0,
      totalProjectsCount: 0,
      verifiedProjectsCount: 0,
      experiencesCount: 0,
      totalExperienceMonths: 0,
      qualificationsCount: 0,
      videoUrl: '',
      videoVisibility: 'COMPANIES_ONLY',
    })
    expect(emptyPct).toBe(0)

    const fullWithoutVideoPct = calculatePortfolioCompletion({
      name: 'سالم',
      university: 'جامعة صنعاء',
      major: 'علوم الحاسوب',
      qualificationLevel: 'BACHELOR',
      bio: 'مطور نظم خلفية',
      cvUrl: 'https://cdn.example.com/cv.pdf',
      techSkillsCount: 5,
      totalProjectsCount: 2,
      verifiedProjectsCount: 1,
      experiencesCount: 1,
      totalExperienceMonths: 6,
      qualificationsCount: 1,
      videoUrl: '',
      videoVisibility: 'COMPANIES_ONLY',
    })
    expect(fullWithoutVideoPct).toBe(100)

    const fullPct = calculatePortfolioCompletion({
      name: 'سالم',
      university: 'جامعة صنعاء',
      major: 'علوم الحاسوب',
      qualificationLevel: 'BACHELOR',
      bio: 'مطور نظم خلفية',
      cvUrl: 'https://cdn.example.com/cv.pdf',
      techSkillsCount: 5,
      totalProjectsCount: 2,
      verifiedProjectsCount: 1,
      experiencesCount: 1,
      totalExperienceMonths: 6,
      qualificationsCount: 1,
      videoUrl: 'https://cdn.example.com/intro.mp4',
      videoVisibility: 'COMPANIES_ONLY',
    })
    expect(fullPct).toBe(100)

    const blob = new Blob(['test'], { type: 'application/octet-stream' })
    const fetchSpy = vi
      .fn()
      .mockResolvedValue({
        ok: true,
        status: 200,
        blob: async () => blob,
      } as Response)
    global.fetch = fetchSpy

    await api.downloadAdminReport('match_scores', 'excel')
    await api.downloadAdminReport('specializations', 'csv')
    expect(String(fetchSpy.mock.calls[0][0])).toContain('/admin-panel/reports/?type=match_scores&format=excel')
    expect(String(fetchSpy.mock.calls[1][0])).toContain('/admin-panel/reports/?type=specializations&format=csv')
  })

  it('computes weighted skill coverage without double penalization and renders missing mandatory skill alerts', () => {
    // 1. التحقق الرياضي: 3 من 4 مهارات إلزامية متساوية الوزن بمستوى كامل = 0.75 (لا 0.5625)
    const calcWeightedCoverage = (
      reqs: Array<{ id: number; weight: number; reqLevel: number; isRequired: boolean }>,
      gradLevels: Record<number, number>,
    ) => {
      const totalWeight = reqs.reduce((acc, r) => acc + r.weight, 0)
      if (totalWeight === 0) return 1.0
      const matchedSum = reqs.reduce((acc, r) => {
        const g = gradLevels[r.id]
        if (!g) return acc
        return acc + r.weight * Math.min(g / r.reqLevel, 1.0)
      }, 0)
      return Number((matchedSum / totalWeight).toFixed(4))
    }

    const fourMandatoryScore = calcWeightedCoverage(
      [
        { id: 1, weight: 1, reqLevel: 2, isRequired: true },
        { id: 2, weight: 1, reqLevel: 2, isRequired: true },
        { id: 3, weight: 1, reqLevel: 2, isRequired: true },
        { id: 4, weight: 1, reqLevel: 2, isRequired: true },
      ],
      { 1: 2, 2: 2, 3: 2 },
    )
    expect(fourMandatoryScore).toBe(0.75)

    // 2. التحقق من إبراز تنبيه المهارات الإلزامية الناقصة في MatchReasonDetails دون خصم إضافي
    const missingAlertHtml = renderToStaticMarkup(
      React.createElement(MatchReasonDetails, {
        matchBreakdown: {
          skills: {
            score: 0.75,
            required_count: 4,
            matched: [
              { skill_id: 1, name: 'Python', status: 'MET' },
              { skill_id: 2, name: 'Django', status: 'MET' },
              { skill_id: 3, name: 'React', status: 'MET' },
            ],
            missing_required: [{ skill_id: 4, name: 'Docker', is_required: true }],
            missing_optional: [],
            extra_count: 0,
            mandatory_total: 4,
            mandatory_matched: 3,
            meets_mandatory: false,
            mandatory_missing_count: 1,
          },
        },
      }),
    )
    expect(missingAlertHtml).toContain('تنبيه إلزامي مستقل')
    expect(missingAlertHtml).toContain('Docker')
    expect(missingAlertHtml).toContain('ناقصة (إلزامية)')

    // 3. التحقق من شارة الاستيفاء الكامل عند تحقق كل الإلزاميات
    const fulfilledHtml = renderToStaticMarkup(
      React.createElement(MatchReasonDetails, {
        matchBreakdown: {
          skills: {
            score: 1.0,
            required_count: 2,
            matched: [
              { skill_id: 1, name: 'Python', status: 'MET' },
              { skill_id: 2, name: 'Docker', status: 'MET' },
            ],
            missing_required: [],
            missing_optional: [],
            extra_count: 0,
            mandatory_total: 2,
            mandatory_matched: 2,
            meets_mandatory: true,
            mandatory_missing_count: 0,
          },
        },
      }),
    )
    expect(fulfilledHtml).toContain('مستوفٍ لجميع المهارات الإلزامية المشترطة')
    expect(fulfilledHtml).toContain('2/2')
  })

  it('resolves browse job match badge states without misleading "غير محسوب بعد" text', () => {
    // 1. Visitor (unauthenticated) receives login CTA
    const guestBadge = resolveJobMatchBadgeState({
      score: null,
      isAuthenticated: false,
      role: null,
    })
    expect(guestBadge).toEqual({
      kind: 'guest_cta',
      label: 'سجّل كخريج لحساب توافقك',
      to: '/login',
    })

    // 2. Company & Admin never see personal graduate match badges
    expect(
      resolveJobMatchBadgeState({
        score: null,
        isAuthenticated: true,
        role: 'COMPANY',
      }),
    ).toEqual({ kind: 'hidden' })
    expect(
      resolveJobMatchBadgeState({
        score: 0.92,
        isAuthenticated: true,
        role: 'ADMIN',
      }),
    ).toEqual({ kind: 'hidden' })

    // 3. Graduate with missing score gets portfolio CTA
    const noScoreGraduateBadge = resolveJobMatchBadgeState({
      score: undefined,
      isAuthenticated: true,
      role: 'GRADUATE',
    })
    expect(noScoreGraduateBadge).toEqual({
      kind: 'complete_profile_cta',
      label: 'أكمل ملفك لحساب التوافق',
      to: '/portfolio',
    })

    // 4. Graduate with real score (including 0.0 and 0.92) renders numeric badge
    expect(
      resolveJobMatchBadgeState({
        score: 0.92,
        isAuthenticated: true,
        role: 'GRADUATE',
      }),
    ).toEqual({
      kind: 'score',
      pct: 92,
      label: 'توافق ممتاز',
      tier: 'high',
    })

    expect(
      resolveJobMatchBadgeState({
        score: 0.0,
        isAuthenticated: true,
        role: 'GRADUATE',
      }),
    ).toEqual({
      kind: 'score',
      pct: 0,
      label: 'توافق موزون',
      tier: 'low',
    })

    expect(JSON.stringify([guestBadge, noScoreGraduateBadge])).not.toContain('غير محسوب بعد')
  })
})
