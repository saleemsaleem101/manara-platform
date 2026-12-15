import React, { useState, useEffect, useRef, useCallback } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Navbar } from '../components/Navbar'
import { GraduateMatchBreakdownModal } from '../components/GraduateMatchBreakdownModal'
import { ApplicationMessagesModal } from '../components/ApplicationMessagesModal'
import { LoadingState } from '../components/LoadingState'
import { EmptyState } from '../components/EmptyState'
import { api } from '../services/api'
import {
  canTransitionApplicationStatus,
  isTerminalApplicationStatus,
} from '../utils/applicationTransitions'
import type { Job, JobApplication, ApplicationStatusHistoryItem, HiringFunnelReport, ApplicationStatus } from '../types'

export const CompanyApplicantsMatchingPage: React.FC = () => {
  const { id: routeJobId } = useParams<{ id: string }>()
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current)
    }
  }, [])

  // 1. Data States
  const [jobs, setJobs] = useState<Job[]>([])
  const [selectedJobId, setSelectedJobId] = useState<number | null>(routeJobId ? Number(routeJobId) : null)
  const [applications, setApplications] = useState<JobApplication[]>([])
  const [auditLogs, setAuditLogs] = useState<ApplicationStatusHistoryItem[]>([])

  // 2. UI / Filter States
  const [isLoading, setIsLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState<string>('الكل')
  const [rangeFilter, setRangeFilter] = useState<'TOP_K' | 'ALL' | 'BELOW'>('TOP_K')
  const [topKFilter, setTopKFilter] = useState<number | null>(10)
  const [sortBy, setSortBy] = useState<'MATCH_SCORE' | 'NEWEST'>('MATCH_SCORE')
  const [isUpdatingStatus, setIsUpdatingStatus] = useState<number | null>(null)
  const [feedbackMsg, setFeedbackMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null)

  // 3. Modals & Messaging / Funnel
  const [matchModalApp, setMatchModalApp] = useState<JobApplication | null>(null)
  const [chatModalApp, setChatModalApp] = useState<JobApplication | null>(null)
  const [unreadByApp, setUnreadByApp] = useState<Record<string, number>>({})
  const [funnelStats, setFunnelStats] = useState<HiringFunnelReport | null>(null)

  const handleUnreadCleared = useCallback((clearedAppId: number) => {
    setUnreadByApp((prev) => ({ ...prev, [String(clearedAppId)]: 0 }))
  }, [])

  const showNotification = (text: string, type: 'success' | 'error') => {
    setFeedbackMsg({ text, type })
    if (timeoutRef.current) clearTimeout(timeoutRef.current)
    timeoutRef.current = setTimeout(() => setFeedbackMsg(null), 4000)
  }

  // Initial Load: Company's Jobs
  useEffect(() => {
    async function loadCompanyJobs() {
      try {
        setIsLoading(true)
        const myJobs = await api.getCompanyJobs()
        setJobs(myJobs)

        if (myJobs.length > 0) {
          const matchedJob = routeJobId ? myJobs.find((j) => j.id === Number(routeJobId)) : undefined
          const targetJob = matchedJob || myJobs[0]
          setSelectedJobId(targetJob.id)
          setTopKFilter(targetJob.top_k_limit === undefined ? 10 : targetJob.top_k_limit)
        }
      } catch (err: unknown) {
        const msg = (err as { message?: string })?.message
        showNotification(msg || 'فشل جلب قائمة وظائف المنشأة', 'error')
      } finally {
        setIsLoading(false)
      }
    }

    loadCompanyJobs()
  }, [routeJobId])

  // Load Applicants whenever selectedJobId changes
  useEffect(() => {
    if (!selectedJobId) return

    async function loadJobApplications(jobId: number) {
      try {
        setIsLoading(true)
        const [rankedApplicants, funnelData] = await Promise.all([
          api.getJobRankedCandidates(jobId),
          api.getCompanyHiringFunnel(jobId).catch(() => null),
        ])
        setApplications(rankedApplicants)
        setFunnelStats(funnelData)

        // Load audit status history for candidates in parallel
        const historyChunks = await Promise.all(
          rankedApplicants.map((app) =>
            app.status_history && app.status_history.length > 0
              ? Promise.resolve(app.status_history)
              : api.getApplicationHistory(app.id).catch(() => [])
          )
        )
        const histories = historyChunks
          .flat()
          .sort((a, b) => new Date(b.changed_at).getTime() - new Date(a.changed_at).getTime())
        setAuditLogs(histories)
      } catch (err: unknown) {
        const msg = (err as { message?: string })?.message
        showNotification(msg || 'فشل تحميل المتقدمين للوظيفة', 'error')
      } finally {
        setIsLoading(false)
      }
    }

    loadJobApplications(selectedJobId)
  }, [selectedJobId])

  useEffect(() => {
    let mounted = true
    const syncUnread = async () => {
      const res = await api.getUnreadMessagesCount()
      if (mounted) setUnreadByApp(res.by_application || {})
    }
    syncUnread()
    const timer = setInterval(syncUnread, 15000)
    return () => {
      mounted = false
      clearInterval(timer)
    }
  }, [])

  // Status Change (قيد المراجعة / اختيار مبدئي / تعيين / مقبول / مرفوض)
  const handleStatusChange = async (
    appId: number,
    newStatus: 'UNDER_REVIEW' | 'SHORTLISTED' | 'ACCEPTED' | 'HIRED' | 'REJECTED'
  ) => {
    try {
      setIsUpdatingStatus(appId)
      const res = await api.updateApplicationStatus(appId, newStatus)

      setApplications((prev) =>
        prev.map((app) =>
          app.id === appId
            ? {
                ...app,
                status: newStatus as ApplicationStatus,
                messaging_unlocked: res.messaging_unlocked ?? app.messaging_unlocked,
                contact_unlocked: res.contact_unlocked ?? app.contact_unlocked,
              }
            : app
        )
      )

      const statusLabels: Record<string, string> = {
        UNDER_REVIEW: 'قيد المراجعة',
        SHORTLISTED: 'مُختار مبدئياً للمقابلة',
        ACCEPTED: 'مقبول',
        HIRED: 'تم التعيين',
        REJECTED: 'مرفوض',
      }

      showNotification(`تم تحديث حالة الطلب بنجاح إلى: (${statusLabels[newStatus]}) وتم إرسال إشعار للخريج`, 'success')

      if (selectedJobId) {
        const [h, refreshedFunnel] = await Promise.all([
          api.getApplicationHistory(appId).catch(() => []),
          api.getCompanyHiringFunnel(selectedJobId).catch(() => null),
        ])
        if (refreshedFunnel) setFunnelStats(refreshedFunnel)
        setAuditLogs((prev) => [...h, ...prev.filter((p) => p.application !== appId)].sort((a, b) => new Date(b.changed_at).getTime() - new Date(a.changed_at).getTime()))
      }
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message
      showNotification(msg || 'فشل تحديث حالة الطلب', 'error')
    } finally {
      setIsUpdatingStatus(null)
    }
  }

  const selectedJob = jobs.find((j) => j.id === selectedJobId)
  const minThresholdPct = Math.round((selectedJob?.minimum_match_score ?? 0.6) * 100)

  const eligibleCandidates = applications
    .filter((app) => {
      const raw = app.matching_score ?? app.match_score ?? 0
      const pct = raw <= 1.0 ? Math.round(raw * 100) : Math.round(raw)
      return pct >= minThresholdPct
    })
    .sort((a, b) => (b.matching_score ?? b.match_score ?? 0) - (a.matching_score ?? a.match_score ?? 0))

  const topKCandidates =
    topKFilter !== null && topKFilter > 0 ? eligibleCandidates.slice(0, topKFilter) : eligibleCandidates

  const belowRangeCandidates = applications.filter((app) => {
    const raw = app.matching_score ?? app.match_score ?? 0
    const pct = raw <= 1.0 ? Math.round(raw * 100) : Math.round(raw)
    return pct < minThresholdPct
  })

  // Filter & Sort Applications (with Top-K & min_score support without automatic rejection per FR-17)
  const topKIdSet = new Set(topKCandidates.map((a) => a.id))
  const filteredApplications = applications
    .filter((app) => {
      // 1. Status Filter
      if (statusFilter !== 'الكل') {
        if (statusFilter === 'UNDER_REVIEW') {
          if (app.status !== 'UNDER_REVIEW' && app.status !== 'SUBMITTED') return false
        } else if (app.status !== statusFilter) {
          return false
        }
      }
      // 2. Top-K & Job Minimum Threshold Filter
      const raw = app.matching_score ?? app.match_score ?? 0
      const pct = raw <= 1.0 ? Math.round(raw * 100) : Math.round(raw)
      if (rangeFilter === 'TOP_K') return topKIdSet.has(app.id)
      if (rangeFilter === 'BELOW') return pct < minThresholdPct
      return true
    })
    .sort((a, b) => {
      if (sortBy === 'MATCH_SCORE') {
        const scoreA = a.matching_score ?? a.match_score ?? 0
        const scoreB = b.matching_score ?? b.match_score ?? 0
        return scoreB - scoreA
      }
      if (sortBy === 'NEWEST') {
        return new Date(b.applied_at).getTime() - new Date(a.applied_at).getTime()
      }
      return 0
    })

  const getBreakdownScore = (score: number | undefined, max: number): string => {
    if (score === undefined || score === null) return '0'
    const val = (score <= 1.0 ? score * max : score).toFixed(1)
    return val.endsWith('.0') ? val.slice(0, -2) : val
  }

  return (
    <div className="min-h-screen bg-[#FDFBF7] dark:bg-[#0B1120] text-[#0F172A] dark:text-slate-100 font-sans transition-colors duration-300" dir="rtl">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header Breadcrumbs */}
        <div className="mb-8">
          <div className="flex items-center gap-2 text-xs text-[#64748B] dark:text-slate-400 mb-2 font-medium">
            <Link to="/company/jobs" className="hover:text-[#0284C7] dark:hover:text-sky-400 transition">
              وظائفي
            </Link>
            <span>/</span>
            <span className="text-[#0284C7] dark:text-sky-400 font-bold">المتقدمون وفرز التوافق</span>
          </div>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-[#0F172A] dark:text-white">
                المتقدمون وترتيب التوافق الموزون
              </h1>
              <p className="text-[#64748B] dark:text-slate-400 text-xs sm:text-sm mt-1">
                فرز وترتيب المتقدمين وفق درجات التطابق الموزونة وسجل القرارات
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Link
                to="/company/jobs/new"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] hover:from-[#0369A1] hover:to-[#0284C7] text-white font-black text-xs transition shadow-sm"
              >
                + نشر شاغر جديد
              </Link>
            </div>
          </div>
        </div>

        {/* Feedback Alert */}
        {feedbackMsg && (
          <div
            className={`mb-6 p-4 rounded-2xl flex items-center justify-between text-sm font-bold shadow-2xs ${
              feedbackMsg.type === 'success'
                ? 'bg-[#E0F2FE] dark:bg-sky-950/60 text-[#0284C7] dark:text-sky-300 border border-[#BAE6FD] dark:border-sky-800'
                : 'bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-900'
            }`}
          >
            <span>{feedbackMsg.text}</span>
            <button
              type="button"
              onClick={() => setFeedbackMsg(null)}
              className="text-xs text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 font-normal px-2 py-1 cursor-pointer"
            >
              إغلاق
            </button>
          </div>
        )}

        {/* Top Filter & Job Switcher */}
        <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl border border-[#E8DEC8] dark:border-slate-800 p-6 shadow-sm mb-8 transition-all">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            {/* Job Select Dropdown */}
            <div className="md:col-span-5">
              <label htmlFor="job-select-dropdown" className="block text-xs font-bold text-[#475569] dark:text-slate-300 mb-1.5">
                الشاغر الوظيفي المستهدف:
              </label>
              <select
                id="job-select-dropdown"
                value={selectedJobId || ''}
                onChange={(e) => {
                  const nextId = Number(e.target.value)
                  setSelectedJobId(nextId)
                  const nextJob = jobs.find((j) => j.id === nextId)
                  setTopKFilter(nextJob?.top_k_limit === undefined ? 10 : nextJob.top_k_limit)
                }}
                className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-sm font-bold text-[#0F172A] dark:text-white focus:outline-none focus:border-[#38BDF8] transition"
              >
                {jobs.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.title} — {j.location || 'حضوري'} ({j.status === 'OPEN' ? 'مفتوحة' : 'مغلقة'})
                  </option>
                ))}
              </select>
            </div>

            {/* Sort Select */}
            <div className="md:col-span-4">
              <label htmlFor="sort-by-select" className="block text-xs font-bold text-[#475569] dark:text-slate-300 mb-1.5">
                ترتيب المتقدمين:
              </label>
              <select
                id="sort-by-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'MATCH_SCORE' | 'NEWEST')}
                className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-xs font-bold text-[#0F172A] dark:text-white focus:outline-none focus:border-[#38BDF8] transition"
              >
                <option value="MATCH_SCORE">الأعلى نسبة توافق (تنازلياً)</option>
                <option value="NEWEST">الأحدث تقديماً</option>
              </select>
            </div>

            {/* Status Filter */}
            <div className="md:col-span-3">
              <label htmlFor="status-filter-select" className="block text-xs font-bold text-[#475569] dark:text-slate-300 mb-1.5">
                تصفية الحالة:
              </label>
              <select
                id="status-filter-select"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-xs font-bold text-[#0F172A] dark:text-white focus:outline-none focus:border-[#38BDF8] transition"
              >
                <option value="الكل">الكل ({applications.length})</option>
                <option value="UNDER_REVIEW">قيد المراجعة</option>
                <option value="SHORTLISTED">مُختار مبدئياً للمقابلة</option>
                <option value="ACCEPTED">مقبول</option>
                <option value="HIRED">تم التعيين</option>
                <option value="REJECTED">مرفوض</option>
              </select>
            </div>
          </div>
        </div>

        {/* Hiring Funnel Metrics Strip (FR-21) */}
        {funnelStats && (
          <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl border border-[#E8DEC8] dark:border-slate-800 p-5 shadow-sm mb-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-center">
            <div className="p-2.5 rounded-2xl bg-[#FAF7F2] dark:bg-slate-800/70 border border-[#E8DEC8] dark:border-slate-700">
              <div className="text-[11px] font-bold text-[#64748B] dark:text-slate-400">إجمالي المتقدمين</div>
              <div className="text-lg font-black text-[#0F172A] dark:text-white font-mono">{funnelStats.total_applications}</div>
            </div>
            <div className="p-2.5 rounded-2xl bg-[#FAF7F2] dark:bg-slate-800/70 border border-[#E8DEC8] dark:border-slate-700">
              <div className="text-[11px] font-bold text-[#64748B] dark:text-slate-400">قيد المراجعة</div>
              <div className="text-lg font-black text-amber-600 dark:text-amber-400 font-mono">{funnelStats.under_review_count + funnelStats.submitted_count}</div>
            </div>
            <div className="p-2.5 rounded-2xl bg-[#E0F2FE]/60 dark:bg-sky-950/40 border border-[#BAE6FD] dark:border-sky-800">
              <div className="text-[11px] font-bold text-[#0284C7] dark:text-sky-300">مُختار مبدئياً</div>
              <div className="text-lg font-black text-[#0284C7] dark:text-sky-300 font-mono">{funnelStats.shortlisted_count}</div>
            </div>
            <div className="p-2.5 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800">
              <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">تم التعيين</div>
              <div className="text-lg font-black text-emerald-700 dark:text-emerald-300 font-mono">{funnelStats.hired_count}</div>
            </div>
            <div className="p-2.5 rounded-2xl bg-[#FAF7F2] dark:bg-slate-800/70 border border-[#E8DEC8] dark:border-slate-700">
              <div className="text-[11px] font-bold text-[#64748B] dark:text-slate-400">نسبة الاختيار الأولي</div>
              <div className="text-lg font-black text-[#0284C7] dark:text-sky-400 font-mono"><bdi dir="ltr">{funnelStats.shortlist_rate}%</bdi></div>
            </div>
            <div className="p-2.5 rounded-2xl bg-[#FAF7F2] dark:bg-slate-800/70 border border-[#E8DEC8] dark:border-slate-700">
              <div className="text-[11px] font-bold text-[#64748B] dark:text-slate-400">نسبة التعيين</div>
              <div className="text-lg font-black text-emerald-700 dark:text-emerald-400 font-mono"><bdi dir="ltr">{funnelStats.hire_conversion_rate}%</bdi></div>
            </div>
          </div>
        )}

        {/* Top-K & Job Minimum Threshold Tabs (FR-17) */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6 border-b border-[#E8DEC8] dark:border-slate-800 pb-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setRangeFilter('TOP_K')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
                rangeFilter === 'TOP_K'
                  ? 'bg-emerald-600 text-white shadow-xs font-black'
                  : 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900/60 hover:border-emerald-500'
              }`}
            >
              <span>⭐ القائمة المختصرة ({topKFilter === null ? 'الكل' : `Top ${topKFilter}`} فوق {minThresholdPct}%)</span>
              <span className={`text-[10px] px-2 py-0.2 rounded-full font-black ${
                rangeFilter === 'TOP_K' ? 'bg-white/20 text-white' : 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300'
              }`}>
                {topKCandidates.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setRangeFilter('ALL')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
                rangeFilter === 'ALL'
                  ? 'bg-[#0284C7] text-white shadow-xs font-black'
                  : 'bg-white dark:bg-slate-800 text-[#475569] dark:text-slate-300 border border-[#E8DEC8] dark:border-slate-700 hover:border-[#0284C7]'
              }`}
            >
              <span>جميع المتقدمين (بدون رفض آلي)</span>
              <span className={`text-[10px] px-2 py-0.2 rounded-full font-bold ${
                rangeFilter === 'ALL' ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
              }`}>
                {applications.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setRangeFilter('BELOW')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
                rangeFilter === 'BELOW'
                  ? 'bg-slate-700 text-white shadow-xs font-black'
                  : 'bg-white dark:bg-slate-800 text-[#64748B] dark:text-slate-400 border border-[#E8DEC8] dark:border-slate-700 hover:border-slate-400'
              }`}
            >
              <span>دون الحد الأدنى للوظيفة (&lt; {minThresholdPct}%)</span>
              <span className={`text-[10px] px-2 py-0.2 rounded-full font-bold ${
                rangeFilter === 'BELOW' ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
              }`}>
                {belowRangeCandidates.length}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="topk-quick-select" className="text-[11px] font-bold text-[#64748B] dark:text-slate-400">
              نطاق Top-K:
            </label>
            <select
              id="topk-quick-select"
              value={topKFilter === null ? 'ALL' : String(topKFilter)}
              onChange={(e) => {
                const v = e.target.value
                setTopKFilter(v === 'ALL' ? null : Number(v))
                setRangeFilter('TOP_K')
              }}
              className="px-3 py-1.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-[#0F172A] dark:text-white cursor-pointer"
            >
              <option value="5">Top 5</option>
              <option value="10">Top 10</option>
              <option value="15">Top 15</option>
              <option value="ALL">الكل (فوق {minThresholdPct}%)</option>
            </select>
          </div>
        </div>

        {/* Candidates List */}
        <div className="space-y-4 mb-12">
          {isLoading ? (
            <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl border border-[#E8DEC8] dark:border-slate-800 p-12 text-center shadow-sm">
              <LoadingState message="جاري تحميل وترتيب المتقدمين وفق درجات التوافق..." />
            </div>
          ) : filteredApplications.length === 0 ? (
            <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl border border-[#E8DEC8] dark:border-slate-800 p-12 text-center shadow-sm space-y-4">
              <EmptyState
                title={
                  rangeFilter === 'TOP_K' && applications.length > 0
                    ? `لا يوجد متقدمون حالياً ضمن نطاق Top-K فوق الحد الأدنى (${minThresholdPct}%)`
                    : 'لا يوجد متقدمون يطابقون المعايير المحددة'
                }
                description={
                  rangeFilter === 'TOP_K' && applications.length > 0
                    ? `يوجد ${applications.length} طلب تقديم بحالتهم دون رفض آلي؛ يمكنك استعراض جميع المتقدمين الآن.`
                    : 'لم يتم تسجيل طلبات تقديم مطابقة لشروط التصفية أو أن الشاغر لم يستقبل متقدمين بعد.'
                }
              />
              {rangeFilter === 'TOP_K' && applications.length > 0 && (
                <button
                  type="button"
                  onClick={() => setRangeFilter('ALL')}
                  className="px-5 py-2.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-black transition cursor-pointer"
                >
                  عرض جميع المتقدمين ({applications.length})
                </button>
              )}
            </div>
          ) : (
            filteredApplications.map((app, index) => {
              const rawScore = app.matching_score ?? app.match_score ?? 0
              const scorePct = rawScore <= 1.0 ? Math.round(rawScore * 100) : Math.round(rawScore)
              const minScore = minThresholdPct
              const isBelowMin = scorePct < minScore

              const rangeInfo = !isBelowMin
                ? { label: `مستوفٍ للحد الأدنى (>= ${minScore}%)`, badge: `⭐ ضمن النطاق (>= ${minScore}%)`, color: 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 font-bold' }
                : { label: `دون الحد الأدنى المشترط (< ${minScore}%)`, badge: `دون الحد (< ${minScore}%)`, color: 'text-[#64748B] dark:text-slate-400 bg-[#FAF7F2] dark:bg-slate-800 border-[#E8DEC8] dark:border-slate-700' }

              const isZeroExp = !app.applicant_experience || app.applicant_experience === '0' || app.applicant_experience.includes('حديث') || app.applicant_experience.includes('بدون')
              const isContactOpen = app.status === 'ACCEPTED' || app.status === 'HIRED'
              const unreadChatCount = unreadByApp[String(app.id)] ?? app.unread_messages_count ?? 0
              const skillsBreakdown = (app.match_breakdown || app.score_breakdown?.match_breakdown)?.skills
              const missingRequiredSkills = skillsBreakdown?.missing_required ?? []
              const missingMandatoryCount =
                skillsBreakdown?.mandatory_missing_count ?? missingRequiredSkills.length
              const mandatoryTotal = skillsBreakdown?.mandatory_total ?? 0
              const hasMissingMandatory =
                skillsBreakdown?.meets_mandatory === false ||
                missingMandatoryCount > 0 ||
                missingRequiredSkills.length > 0
              const allMandatoryMet =
                !hasMissingMandatory && (skillsBreakdown?.meets_mandatory === true || mandatoryTotal > 0)

              return (
                <div
                  key={app.id}
                  className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl border border-[#E8DEC8] dark:border-slate-800 p-6 sm:p-7 shadow-sm hover:border-[#BAE6FD] dark:hover:border-sky-800 transition"
                >
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                    {/* Col 1: Basic Info & Project Strengths (4 cols) */}
                    <div className="lg:col-span-4 flex items-start gap-4">
                      <div className="w-12 h-12 rounded-2xl bg-[#E0F2FE] dark:bg-sky-950/60 text-[#0284C7] dark:text-sky-300 border border-[#BAE6FD] dark:border-sky-800 font-mono font-black text-lg flex items-center justify-center shrink-0 shadow-2xs">
                        <bdi dir="ltr">#{index + 1}</bdi>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 mb-1">
                          <h3 className="text-base font-black text-[#0F172A] dark:text-white truncate">
                            {app.applicant_name}
                          </h3>
                          <span className={`text-[10px] px-2 py-0.5 rounded-full border font-black ${rangeInfo.color}`}>
                            {rangeInfo.badge}
                          </span>
                        </div>
                        <p className="text-xs text-[#64748B] dark:text-slate-400 font-medium">
                          {app.applicant_specialization} • {app.applicant_university}
                        </p>
                        <div className="flex items-center gap-2 text-[11px] text-[#64748B] dark:text-slate-400 mt-2 font-mono flex-wrap">
                          <span>
                            الخبرة والتدريب:{' '}
                            <bdi dir="ltr">{app.applicant_total_months ?? 0}</bdi> شهر
                            {(app.applicant_internship_months ?? 0) > 0
                              ? ` (منها ${app.applicant_internship_months} تدريب ميداني)`
                              : ''}
                          </span>
                          <span>•</span>
                          <span>المعدل: <bdi dir="ltr">{app.applicant_gpa || 'غير محدد'}</bdi></span>
                        </div>

                        {/* شارات إثبات القوة العملية ومشاريع GitHub والتخرج وتنبيه الإلزامية */}
                        <div className="flex flex-wrap gap-1.5 mt-2.5">
                          {hasMissingMandatory && (
                            <button
                              type="button"
                              onClick={() => setMatchModalApp(app)}
                              title="اضغط لعرض تفاصيل المهارات الإلزامية الناقصة"
                              className="text-[10px] px-2.5 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 dark:hover:bg-rose-900/60 font-black flex items-center gap-1 cursor-pointer transition"
                            >
                              <span>⚠</span>
                              <span>
                                ينقصه <bdi dir="ltr">{missingMandatoryCount}</bdi> مهارة إلزامية
                                {missingRequiredSkills.length > 0
                                  ? `: ${missingRequiredSkills
                                      .slice(0, 2)
                                      .map((s) => s.name)
                                      .join('، ')}${missingRequiredSkills.length > 2 ? '…' : ''}`
                                  : ''}
                              </span>
                            </button>
                          )}

                          {allMandatoryMet && (
                            <button
                              type="button"
                              onClick={() => setMatchModalApp(app)}
                              title="اضغط لعرض تفصيل استيفاء المهارات"
                              className="text-[10px] px-2.5 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 font-black flex items-center gap-1 cursor-pointer transition"
                            >
                              <span>✓</span>
                              <span>مستوفٍ للإلزاميات</span>
                            </button>
                          )}
                          {(app.has_graduation_project || (app.projects_count && app.projects_count > 0)) && (
                            <span className="text-[10px] px-2 py-0.5 rounded-md bg-[#FEF3C7] dark:bg-amber-950/60 text-[#92400E] dark:text-amber-300 border border-[#FDE68A] dark:border-amber-800 font-bold flex items-center gap-1">
                              <span>🎓</span>
                              <span>{app.graduation_project_title ? `مشروع: ${app.graduation_project_title.slice(0, 22)}...` : 'مشروع تخرج نوعي'}</span>
                            </span>
                          )}

                          {(app.has_github || app.github_url) && (
                            <a
                              href={app.github_url || 'https://github.com'}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="text-[10px] px-2 py-0.5 rounded-md bg-[#0F172A] dark:bg-slate-800 text-white hover:bg-slate-800 font-bold flex items-center gap-1 transition"
                            >
                              <span>💻</span>
                              <span>GitHub ↗</span>
                            </a>
                          )}

                          {app.has_video_cv && (
                            <span className="text-[10px] px-2 py-0.5 rounded-md bg-[#E0F2FE] dark:bg-sky-950/60 text-[#0284C7] dark:text-sky-300 border border-[#BAE6FD] dark:border-sky-800 font-black flex items-center gap-1">
                              <span>🎥</span>
                              <span>فيديو موثق</span>
                            </span>
                          )}

                          {isZeroExp && (app.has_graduation_project || app.has_github || (app.projects_count && app.projects_count > 0)) && (
                            <span className="text-[10px] px-2 py-0.5 rounded-md bg-[#E0F2FE] dark:bg-sky-950/60 text-[#0284C7] dark:text-sky-300 border border-[#BAE6FD] dark:border-sky-800 font-bold">
                              ✨ كفاءة مشاريع برمجية
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Col 2: Score Breakdown (4 cols) */}
                    <div className="lg:col-span-4 border-y lg:border-y-0 lg:border-x border-[#E8DEC8] dark:border-slate-800 py-4 lg:py-0 lg:px-6">
                      <div className="flex items-center justify-between text-xs font-bold text-[#475569] dark:text-slate-300 mb-2">
                        <span>تفصيل معايير التوافق الخمسة (SAW):</span>
                        <button
                          type="button"
                          onClick={() => setMatchModalApp(app)}
                          className="text-[11px] text-[#0284C7] dark:text-sky-400 hover:text-[#0369A1] font-black cursor-pointer"
                        >
                          المعادلة ↗
                        </button>
                      </div>
                      {(() => {
                        const wsMax = Math.round((selectedJob?.skills_weight ?? 0.35) * 100)
                        const wpMax = Math.round((selectedJob?.projects_weight ?? 0.20) * 100)
                        const weMax = Math.round((selectedJob?.experience_weight ?? 0.20) * 100)
                        const wmMax = Math.round((selectedJob?.specialization_weight ?? 0.15) * 100)
                        const wqMax = Math.round((selectedJob?.qualification_weight ?? 0.10) * 100)
                        return (
                          <div className="grid grid-cols-2 gap-2 text-xs">
                            <div className="p-2 rounded-xl bg-[#FAF7F2] dark:bg-slate-800/70 border border-[#E8DEC8] dark:border-slate-700">
                              <span className="text-[#64748B] dark:text-slate-400 text-[11px] block font-semibold">المهارات:</span>
                              <span className="font-bold text-[#0F172A] dark:text-white font-mono">
                                <bdi dir="ltr">{getBreakdownScore(app.score_breakdown?.skills_score, wsMax)}/{wsMax}</bdi>
                              </span>
                            </div>
                            <div className="p-2 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/60">
                              <span className="text-amber-800 dark:text-amber-300 text-[11px] block font-semibold">المشاريع الموثقة:</span>
                              <span className="font-bold text-amber-900 dark:text-amber-200 font-mono">
                                <bdi dir="ltr">{getBreakdownScore(app.score_breakdown?.projects_score, wpMax)}/{wpMax}</bdi>
                              </span>
                            </div>
                            <div className="p-2 rounded-xl bg-[#FAF7F2] dark:bg-slate-800/70 border border-[#E8DEC8] dark:border-slate-700">
                              <span className="text-[#64748B] dark:text-slate-400 text-[11px] block font-semibold">الخبرة والتدريب (أشهر):</span>
                              <span className="font-bold text-[#0F172A] dark:text-white font-mono">
                                <bdi dir="ltr">{getBreakdownScore(app.score_breakdown?.experience_score, weMax)}/{weMax}</bdi>
                              </span>
                            </div>
                            <div className="p-2 rounded-xl bg-[#FAF7F2] dark:bg-slate-800/70 border border-[#E8DEC8] dark:border-slate-700">
                              <span className="text-[#64748B] dark:text-slate-400 text-[11px] block font-semibold">التخصص الأكاديمي:</span>
                              <span className="font-bold text-[#0F172A] dark:text-white font-mono">
                                <bdi dir="ltr">{getBreakdownScore(app.score_breakdown?.specialization_score, wmMax)}/{wmMax}</bdi>
                              </span>
                            </div>
                            <div className="col-span-2 p-2 rounded-xl bg-[#FAF7F2] dark:bg-slate-800/70 border border-[#E8DEC8] dark:border-slate-700 flex items-center justify-between">
                              <span className="text-[#64748B] dark:text-slate-400 text-[11px] font-semibold">المؤهل والدرجة:</span>
                              <span className="font-bold text-[#0F172A] dark:text-white font-mono">
                                <bdi dir="ltr">{getBreakdownScore(app.score_breakdown?.qualification_score, wqMax)}/{wqMax}</bdi>
                              </span>
                            </div>
                          </div>
                        )
                      })()}
                    </div>

                    {/* Col 3: Total Match Score & Actions (4 cols) */}
                    <div className="lg:col-span-4 flex flex-col sm:flex-row items-center justify-between gap-4">
                      {/* Overall Match Score */}
                      <div className="text-center sm:text-start">
                        <div className="text-[11px] font-bold text-[#64748B] dark:text-slate-400 mb-1">نسبة التوافق الموزونة:</div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-2xl font-black font-mono ${
                              !isBelowMin
                                ? 'text-[#0284C7] dark:text-sky-400'
                                : 'text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            <bdi dir="ltr">{scorePct}%</bdi>
                          </span>
                          {isBelowMin ? (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900 font-bold">
                              دون الحد الأدنى
                            </span>
                          ) : (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#E0F2FE] dark:bg-sky-950/60 text-[#0284C7] dark:text-sky-300 border border-[#BAE6FD] dark:border-sky-800 font-black">
                              مستوفٍ للشروط
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-[#64748B] dark:text-slate-400 font-medium block mt-1">
                          {rangeInfo.label}
                        </span>
                      </div>

                      {/* Status Selector & Decision */}
                      <div className="space-y-2 w-full sm:w-auto">
                        <select
                          aria-label={`تعديل حالة طلب ${app.applicant_name}`}
                          value={app.status}
                          disabled={isUpdatingStatus === app.id || isTerminalApplicationStatus(app.status)}
                          onChange={(e) =>
                            handleStatusChange(
                              app.id,
                              e.target.value as 'UNDER_REVIEW' | 'SHORTLISTED' | 'ACCEPTED' | 'HIRED' | 'REJECTED'
                            )
                          }
                          className={`w-full text-xs font-black px-3 py-2 rounded-xl border focus:outline-none transition disabled:opacity-75 disabled:cursor-not-allowed ${
                            app.status === 'ACCEPTED' || app.status === 'HIRED' || app.status === 'SHORTLISTED'
                              ? 'bg-[#E0F2FE] dark:bg-sky-950/60 border-[#BAE6FD] dark:border-sky-800 text-[#0284C7] dark:text-sky-300'
                              : app.status === 'REJECTED' || app.status === 'WITHDRAWN'
                              ? 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-300'
                              : 'bg-[#FAF7F2] dark:bg-slate-800 border-[#E8DEC8] dark:border-slate-700 text-[#0284C7] dark:text-sky-300'
                          }`}
                        >
                          {app.status === 'SUBMITTED' && (
                            <option value="SUBMITTED" disabled>تم التقديم (جديد) ▾</option>
                          )}
                          {app.status === 'WITHDRAWN' && (
                            <option value="WITHDRAWN" disabled>سُحب الطلب ✕</option>
                          )}
                          <option
                            value="UNDER_REVIEW"
                            disabled={app.status !== 'UNDER_REVIEW' && !canTransitionApplicationStatus(app.status, 'UNDER_REVIEW')}
                          >
                            قيد المراجعة ▾
                          </option>
                          <option
                            value="SHORTLISTED"
                            disabled={app.status !== 'SHORTLISTED' && !canTransitionApplicationStatus(app.status, 'SHORTLISTED')}
                          >
                            مُختار مبدئياً للمقابلة ⭐
                          </option>
                          <option
                            value="ACCEPTED"
                            disabled={app.status !== 'ACCEPTED' && !canTransitionApplicationStatus(app.status, 'ACCEPTED')}
                          >
                            مقبول ✓ (فتح التواصل)
                          </option>
                          <option
                            value="HIRED"
                            disabled={app.status !== 'HIRED' && !canTransitionApplicationStatus(app.status, 'HIRED')}
                          >
                            تم التعيين ✓
                          </option>
                          <option
                            value="REJECTED"
                            disabled={app.status !== 'REJECTED' && !canTransitionApplicationStatus(app.status, 'REJECTED')}
                          >
                            مرفوض ✕
                          </option>
                        </select>

                        <button
                          type="button"
                          onClick={() => setChatModalApp(app)}
                          className="w-full text-xs font-black text-[#0284C7] dark:text-sky-300 bg-[#E0F2FE]/70 dark:bg-sky-950/50 hover:bg-[#BAE6FD]/60 dark:hover:bg-sky-900/50 border border-[#BAE6FD] dark:border-sky-800 py-1.5 px-3 rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <span>💬 المراسلة الداخلية</span>
                          {unreadChatCount > 0 && (
                            <span className="px-1.5 py-0.2 rounded-full bg-rose-600 text-white text-[10px]">
                              {unreadChatCount}
                            </span>
                          )}
                        </button>

                        {/* Direct Contact Button when Accepted or Hired */}
                        {isContactOpen && (
                          <div className="flex items-center gap-1.5">
                            {app.applicant_phone && (
                              <a
                                href={`https://wa.me/${app.applicant_phone.replace(/[^0-9]/g, '')}`}
                                target="_blank"
                                rel="noreferrer"
                                className="flex-1 py-1 px-2 rounded-lg bg-[#25D366] hover:bg-[#1EBE5D] text-white text-[11px] font-bold text-center transition flex items-center justify-center gap-1"
                              >
                                <span>واتساب</span>
                              </a>
                            )}
                            {app.applicant_email && (
                              <a
                                href={`mailto:${app.applicant_email}`}
                                className="flex-1 py-1 px-2 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] text-white text-[11px] font-bold text-center transition flex items-center justify-center gap-1"
                              >
                                <span>إيميل</span>
                              </a>
                            )}
                          </div>
                        )}

                        {/* Link to Candidate Profile */}
                        <Link
                          to={`/company/applications/${app.id}`}
                          className="w-full text-xs font-bold text-[#0F172A] dark:text-white bg-[#FAF7F2] dark:bg-slate-800 hover:bg-[#E5D7C3]/50 dark:hover:bg-slate-700 border border-[#E8DEC8] dark:border-slate-700 py-1.5 px-3 rounded-xl transition block text-center shadow-2xs"
                        >
                          عرض الملف الكامل ➔
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              )
            })
          )}
        </div>

        {/* Audit Log Section */}
        <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl border border-[#E8DEC8] dark:border-slate-800 p-6 sm:p-8 shadow-sm transition-all">
          <div className="flex items-center gap-3 border-b border-[#E8DEC8] dark:border-slate-800 pb-4 mb-4">
            <div className="w-8 h-8 rounded-xl bg-[#E0F2FE] dark:bg-sky-950/60 text-[#0284C7] dark:text-sky-300 border border-[#BAE6FD] dark:border-sky-800 flex items-center justify-center text-sm font-black">
              ✓
            </div>
            <div>
              <h2 className="text-base font-black text-[#0F172A] dark:text-white">سجل تحديث حالات المتقدمين</h2>
              <p className="text-xs text-[#64748B] dark:text-slate-400">توثيق تاريخي لكل قرار اتخذه مسؤول التوظيف مع التوقيت المعتمد</p>
            </div>
          </div>

          <div className="space-y-3">
            {auditLogs.length > 0 ? (
              auditLogs.slice(0, 10).map((log) => {
                const statusLabels: Record<string, string> = {
                  SUBMITTED: 'تقديم الطلب',
                  UNDER_REVIEW: 'قيد المراجعة',
                  SHORTLISTED: 'مُختار مبدئياً للمقابلة',
                  ACCEPTED: 'مقبول',
                  HIRED: 'تم التعيين',
                  REJECTED: 'مرفوض',
                  WITHDRAWN: 'تم السحب',
                  NONE: 'بداية التسجيل',
                }
                const formattedDate = new Date(log.changed_at).toLocaleString('ar-YE', {
                  dateStyle: 'short',
                  timeStyle: 'short',
                })

                return (
                  <div
                    key={log.history_id}
                    className="p-3.5 rounded-2xl bg-[#FAF7F2] dark:bg-slate-800/70 border border-[#E8DEC8] dark:border-slate-700 flex items-start gap-3 text-xs"
                  >
                    <span className="w-2 h-2 rounded-full bg-[#0284C7] mt-1.5 shrink-0" />
                    <div className="flex-1">
                      <p className="text-[#475569] dark:text-slate-300">
                        تم تحديث حالة الطلب <bdi dir="ltr">#{log.application}</bdi> من ({statusLabels[log.previous_status] || log.previous_status}) إلى (
                        <span className="font-black text-[#0F172A] dark:text-white">{statusLabels[log.new_status] || log.new_status}</span>
                        ) بواسطة مسؤول التوظيف <span className="text-[#0F172A] dark:text-white font-black">{log.changed_by_name || 'مسؤول التوظيف'}</span>.
                      </p>
                      <span className="text-[10px] text-[#94A3B8] dark:text-slate-400 font-mono mt-0.5 block">
                        <bdi dir="ltr">{formattedDate}</bdi>
                      </span>
                    </div>
                  </div>
                )
              })
            ) : (
              <div className="text-xs text-[#64748B] dark:text-slate-400 p-3 rounded-xl bg-[#FAF7F2] dark:bg-slate-800/50 border border-[#E8DEC8] dark:border-slate-700">
                • يتم توثيق قرارات مسؤولي التوظيف لحظياً في السجل التاريخي للطلبات.
              </div>
            )}
          </div>
        </div>

        {/* Match Breakdown Modal */}
        {matchModalApp && (
          <GraduateMatchBreakdownModal
            isOpen={Boolean(matchModalApp)}
            onClose={() => setMatchModalApp(null)}
            jobTitle={jobs.find((j) => j.id === selectedJobId)?.title || 'الوظيفة الشاغرة'}
            companyName={jobs.find((j) => j.id === selectedJobId)?.company_name || 'جهة العمل'}
            applicationId={matchModalApp.id}
            matchScore={matchModalApp.matching_score || matchModalApp.match_score || 0}
            status={matchModalApp.status}
            scoreBreakdown={matchModalApp.score_breakdown}
            matchBreakdown={matchModalApp.match_breakdown || matchModalApp.score_breakdown?.match_breakdown}
            weights={{
              skills_weight: selectedJob?.skills_weight ?? 0.35,
              projects_weight: selectedJob?.projects_weight ?? 0.20,
              experience_weight: selectedJob?.experience_weight ?? 0.20,
              specialization_weight: selectedJob?.specialization_weight ?? 0.15,
              qualification_weight: selectedJob?.qualification_weight ?? 0.10,
              min_score: selectedJob?.minimum_match_score ?? 0.6,
            }}
          />
        )}

        {chatModalApp && (
          <ApplicationMessagesModal
            isOpen={Boolean(chatModalApp)}
            onClose={() => setChatModalApp(null)}
            applicationId={chatModalApp.id}
            jobTitle={jobs.find((j) => j.id === selectedJobId)?.title || 'الوظيفة الشاغرة'}
            counterpartName={chatModalApp.applicant_name}
            viewerRole="COMPANY"
            onUnreadCleared={handleUnreadCleared}
          />
        )}
      </main>
    </div>
  )
}

export default CompanyApplicantsMatchingPage
