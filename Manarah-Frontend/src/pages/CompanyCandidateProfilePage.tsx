import React, { useState, useEffect, useCallback } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Navbar } from '../components/Navbar'
import { LoadingState } from '../components/LoadingState'
import { ErrorState } from '../components/ErrorState'
import { StatusBadge } from '../components/StatusBadge'
import { MatchReasonDetails } from '../components/MatchReasonDetails'
import { ApplicationMessagesModal } from '../components/ApplicationMessagesModal'
import { api } from '../services/api'
import type { CandidateProfile, ApplicationStatusHistoryItem, MatchWeightsSummary, ApplicationStatus } from '../types'
import { getEmbedVideoInfo, getVideoSourceUrl } from '../utils/video'
import { getQualificationLabel } from '../utils/qualifications'
import { canTransitionApplicationStatus } from '../utils/applicationTransitions'

export const CompanyCandidateProfilePage: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const applicationId = Number(id)

  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [candidate, setCandidate] = useState<CandidateProfile | null>(null)
  const [matchWeights, setMatchWeights] = useState<MatchWeightsSummary | undefined>(undefined)
  const [statusHistory, setStatusHistory] = useState<ApplicationStatusHistoryItem[]>([])
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false)
  const [showChatModal, setShowChatModal] = useState(false)
  const [feedbackMsg, setFeedbackMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null)

  const handleUnreadCleared = useCallback(() => {
    setCandidate((prev) => {
      if (!prev || !prev.unread_messages_count) return prev
      return { ...prev, unread_messages_count: 0 }
    })
  }, [])

  useEffect(() => {
    async function loadCandidateData() {
      try {
        setIsLoading(true)
        setError(null)

        // 1. Candidate Application Profile + Match Weights
        let profile: CandidateProfile | null = null
        let loadedWeights: MatchWeightsSummary | undefined = undefined
        const matchResult = (await api.getApplicationMatchResult(applicationId).catch(() => null)) as Record<string, any> | null
        if (matchResult?.weights) {
          loadedWeights = matchResult.weights as MatchWeightsSummary
        }
        try {
          profile = await api.getCandidateApplicationProfile(applicationId)
          if (profile?.weights) {
            loadedWeights = profile.weights
          }
        } catch {
          if (matchResult) {
            profile = {
              id: applicationId,
              application_id: applicationId,
              full_name: (matchResult.applicant_name as string) || 'مرشح معتمد',
              email: matchResult.applicant_email || '',
              phone: matchResult.applicant_phone || '',
              city: matchResult.applicant_city || 'صنعاء',
              university: matchResult.applicant_university || '',
              major: matchResult.applicant_specialization || '',
              graduation_year: matchResult.applicant_graduation_year || 2024,
              gpa: matchResult.applicant_gpa || 'غير محدد',
              experience_years: matchResult.applicant_experience || 'حديث تخرج',
              bio: matchResult.bio || 'خريج متميز متخصص في التقنيات الحديثة وتطوير الأنظمة البرمجية.',
              skills: matchResult.skills || [],
              projects: matchResult.projects || [],
              experiences: matchResult.experiences || [],
              work_experience_months: matchResult.work_experience_months ?? 0,
              internship_months: matchResult.internship_months ?? 0,
              total_experience_months: matchResult.total_experience_months ?? 0,
              video_cv_url: matchResult.video_cv_url || null,
              video_visibility: matchResult.video_visibility || 'COMPANIES_ONLY',
              match_score: matchResult.matching_score || matchResult.match_score || 0,
              score_breakdown: matchResult.score_breakdown,
              match_breakdown: matchResult.match_breakdown || matchResult.score_breakdown?.match_breakdown,
              weights: loadedWeights,
              status: matchResult.status || 'UNDER_REVIEW',
              applied_at: matchResult.applied_at || new Date().toISOString(),
            }
          }
        }

        if (!profile) {
          throw new Error('لم يتم العثور على بيانات المرشح المطلوب')
        }

        setCandidate(profile)
        setMatchWeights(loadedWeights)

        // 3. Status History
        const history = await api.getApplicationHistory(applicationId).catch(() => [])
        setStatusHistory(history)
      } catch (err: unknown) {
        const msg = (err as { message?: string })?.message
        setError(msg || 'فشل تحميل ملف المرشح')
      } finally {
        setIsLoading(false)
      }
    }

    if (applicationId) {
      loadCandidateData()
    }
  }, [applicationId])

  const handleUpdateStatus = async (newStatus: 'UNDER_REVIEW' | 'SHORTLISTED' | 'ACCEPTED' | 'HIRED' | 'REJECTED') => {
    if (!candidate) return
    try {
      setIsUpdatingStatus(true)
      const res = await api.updateApplicationStatus(applicationId, newStatus)
      setCandidate({
        ...candidate,
        status: newStatus as ApplicationStatus,
        messaging_unlocked: res.messaging_unlocked ?? candidate.messaging_unlocked,
        contact_unlocked: res.contact_unlocked ?? candidate.contact_unlocked,
      })

      const labels: Record<string, string> = {
        UNDER_REVIEW: 'قيد المراجعة',
        SHORTLISTED: 'مُختار مبدئياً للمقابلة',
        ACCEPTED: 'مقبول',
        HIRED: 'تم التعيين',
        REJECTED: 'مرفوض',
      }
      setFeedbackMsg({
        text: `تم تحديث حالة الطلب إلى (${labels[newStatus]}) وتوثيق القرار في السجل.`,
        type: 'success',
      })

      // Refresh history
      const history = await api.getApplicationHistory(applicationId).catch(() => [])
      setStatusHistory(history)
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message
      setFeedbackMsg({ text: msg || 'فشل تحديث حالة الطلب', type: 'error' })
    } finally {
      setIsUpdatingStatus(false)
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#FDFBF7] dark:bg-[#0B1120] text-[#0F172A] dark:text-white transition-colors duration-300" dir="rtl">
        <Navbar />
        <div className="max-w-5xl mx-auto px-4 py-20">
          <LoadingState message="جاري استرجاع ملف المرشح وتفاصيل التوافق الموزونة..." />
        </div>
      </div>
    )
  }

  if (error || !candidate) {
    return (
      <div className="min-h-screen bg-[#FDFBF7] dark:bg-[#0B1120] text-[#0F172A] dark:text-white transition-colors duration-300" dir="rtl">
        <Navbar />
        <div className="max-w-3xl mx-auto px-4 py-20">
          <ErrorState
            message={error || 'البيانات المطلوبة غير متوفرة أو تم إغلاق الشاغر.'}
            onRetry={() => window.location.reload()}
          />
        </div>
      </div>
    )
  }

  const rawScore = candidate.match_score || 0
  const scorePct = rawScore <= 1.0 ? Math.round(rawScore * 100) : Math.round(rawScore)

  const getScoreNumber = (val?: number, max: number = 45) => {
    if (val === undefined || val === null) return '0'
    const res = (val <= 1.0 ? val * max : val).toFixed(1)
    return res.endsWith('.0') ? res.slice(0, -2) : res
  }

  return (
    <div className="min-h-screen bg-[#FDFBF7] dark:bg-[#0B1120] text-[#0F172A] dark:text-white font-sans transition-colors duration-300 selection:bg-[#BAE6FD] selection:text-[#0284C7]" dir="rtl">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Breadcrumb Navigation */}
        <div className="flex items-center gap-2 text-xs text-[#6C4F3D] dark:text-slate-400 mb-6 font-medium">
          <Link to="/company/jobs" className="hover:text-[#0284C7] dark:hover:text-[#38BDF8] transition">
            وظائفي
          </Link>
          <span>/</span>
          <Link to="/company/applicants" className="hover:text-[#0284C7] dark:hover:text-[#38BDF8] transition">
            المتقدمون
          </Link>
          <span>/</span>
          <span className="text-[#0284C7] dark:text-[#38BDF8] font-bold">ملف المرشح #{applicationId}</span>
        </div>

        {/* Feedback Alert */}
        {feedbackMsg && (
          <div
            className={`mb-6 p-4 rounded-2xl flex items-center justify-between text-sm font-bold shadow-sm ${
              feedbackMsg.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                : 'bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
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

        {/* Top Header Card */}
        <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl border border-[#E8DEC8] dark:border-slate-800 p-6 sm:p-8 shadow-sm mb-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] text-white text-xl font-black flex items-center justify-center shrink-0 shadow-md">
                {candidate.full_name.charAt(0)}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-3 mb-1">
                  <h1 className="text-2xl font-black text-[#0F172A] dark:text-white">{candidate.full_name}</h1>
                  <StatusBadge status={candidate.status} />
                </div>
                <p className="text-xs text-[#6C4F3D] dark:text-slate-400 font-medium">
                  {candidate.major} • {candidate.university} (دفعة <bdi dir="ltr">{candidate.graduation_year}</bdi>)
                </p>
                <div className="flex flex-wrap items-center gap-4 text-xs text-[#6C4F3D] dark:text-slate-400 mt-2 font-mono">
                  <span>المدينة: {candidate.city || 'صنعاء'}</span>
                  <span>•</span>
                  <span>الخبرة والتدريب: <bdi dir="ltr">{candidate.total_experience_months ?? 0}</bdi> شهر ({candidate.work_experience_months ?? 0} عمل + {candidate.internship_months ?? 0} تدريب ميداني)</span>
                  <span>•</span>
                  <span>المعدل الأكاديمي: <bdi dir="ltr">{candidate.gpa}</bdi></span>
                </div>
              </div>
            </div>

            {/* Overall Match Badge */}
            <div className="bg-[#FAF7F2] dark:bg-slate-800/60 border border-[#E8DEC8] dark:border-slate-700 rounded-2xl p-4 text-center sm:text-start shrink-0 min-w-44">
              <span className="text-xs font-bold text-[#6C4F3D] dark:text-slate-400 block mb-1">نسبة التوافق الموزونة</span>
              <div className="flex items-center justify-center sm:justify-start gap-2">
                <span
                  className={`text-3xl font-black font-mono ${
                    scorePct >= 85
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : scorePct >= 70
                      ? 'text-[#0284C7] dark:text-[#38BDF8]'
                      : 'text-[#6C4F3D] dark:text-slate-300'
                  }`}
                >
                  <bdi dir="ltr">{scorePct}%</bdi>
                </span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-[#E0F2FE]/70 dark:bg-sky-950/60 text-[#0284C7] dark:text-[#38BDF8] border border-[#BAE6FD] dark:border-sky-800 font-black">
                  مطابقة رياضية
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Main Column (8 cols) */}
          <div className="lg:col-span-8 space-y-8">
            {/* 1. Score Breakdown Matrix (5 Criteria) */}
            <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl border border-[#E8DEC8] dark:border-slate-800 p-6 sm:p-8 shadow-sm">
              <div className="flex items-center justify-between border-b border-[#E8DEC8] dark:border-slate-800 pb-4 mb-6">
                <div>
                  <h2 className="text-lg font-black text-[#0F172A] dark:text-white">تفاصيل المطابقة الموزونة (5 معايير مستقلة)</h2>
                  <p className="text-xs text-[#6C4F3D] dark:text-slate-400">الدرجات المحققة عبر الأوزان الخمسة المعتمدة للوظيفة</p>
                </div>
                <span className="text-xs font-mono font-black text-[#0284C7] dark:text-[#38BDF8] bg-[#E0F2FE]/70 dark:bg-sky-950/60 border border-[#BAE6FD] dark:border-sky-800 px-2.5 py-1 rounded-xl">
                  ∑ الأوزان = 1.00
                </span>
              </div>

              {(() => {
                const wsMax = Math.round((matchWeights?.skills_weight ?? 0.35) * 100)
                const wpMax = Math.round((matchWeights?.projects_weight ?? 0.20) * 100)
                const weMax = Math.round((matchWeights?.experience_weight ?? 0.20) * 100)
                const wmMax = Math.round((matchWeights?.specialization_weight ?? 0.15) * 100)
                const wqMax = Math.round((matchWeights?.qualification_weight ?? 0.10) * 100)
                return (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                    <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 text-center">
                      <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300 block mb-1">المهارات (التغطية)</span>
                      <div className="text-2xl font-black text-emerald-700 dark:text-emerald-300 font-mono">
                        <bdi dir="ltr">{getScoreNumber(candidate.score_breakdown?.skills_score, wsMax)}/{wsMax}</bdi>
                      </div>
                      <span className="text-[10px] text-emerald-700/80 dark:text-emerald-400/80 font-medium mt-1 block">|A∩B|_w / |B|_w</span>
                    </div>

                    <div className="p-4 rounded-2xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/60 text-center">
                      <span className="text-xs font-bold text-amber-800 dark:text-amber-300 block mb-1">المشاريع الموثقة</span>
                      <div className="text-2xl font-black text-amber-700 dark:text-amber-300 font-mono">
                        <bdi dir="ltr">{getScoreNumber(candidate.score_breakdown?.projects_score, wpMax)}/{wpMax}</bdi>
                      </div>
                      <span className="text-[10px] text-amber-700/80 dark:text-amber-400/80 font-medium mt-1 block">GitHub / Live Demo</span>
                    </div>

                    <div className="p-4 rounded-2xl bg-[#FAF7F2] dark:bg-slate-800/60 border border-[#E8DEC8] dark:border-slate-700 text-center">
                      <span className="text-xs font-bold text-[#6C4F3D] dark:text-slate-400 block mb-1">الخبرة والتدريب</span>
                      <div className="text-2xl font-black text-[#0F172A] dark:text-white font-mono">
                        <bdi dir="ltr">{getScoreNumber(candidate.score_breakdown?.experience_score, weMax)}/{weMax}</bdi>
                      </div>
                      <span className="text-[10px] text-[#6C4F3D] dark:text-slate-400 font-medium mt-1 block">بالأشهر (عمل + تدريب)</span>
                    </div>

                    <div className="p-4 rounded-2xl bg-[#E0F2FE]/60 dark:bg-sky-950/40 border border-[#BAE6FD] dark:border-sky-800 text-center">
                      <span className="text-xs font-bold text-[#0284C7] dark:text-[#38BDF8] block mb-1">التخصص الهرمي</span>
                      <div className="text-2xl font-black text-[#0284C7] dark:text-[#38BDF8] font-mono">
                        <bdi dir="ltr">{getScoreNumber(candidate.score_breakdown?.specialization_score, wmMax)}/{wmMax}</bdi>
                      </div>
                      <span className="text-[10px] text-[#0284C7]/80 dark:text-[#38BDF8]/80 font-medium mt-1 block">1.0 تام / 0.5 متقارب</span>
                    </div>

                    <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 text-center col-span-2 sm:col-span-1">
                      <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300 block mb-1">المؤهل العلمي</span>
                      <div className="text-2xl font-black text-emerald-700 dark:text-emerald-300 font-mono">
                        <bdi dir="ltr">{getScoreNumber(candidate.score_breakdown?.qualification_score, wqMax)}/{wqMax}</bdi>
                      </div>
                      <span className="text-[10px] text-emerald-700/80 dark:text-emerald-400/80 font-medium mt-1 block">ثنائي (1 أو 0)</span>
                    </div>
                  </div>
                )
              })()}

              <div className="mt-5">
                <MatchReasonDetails matchBreakdown={candidate.match_breakdown || candidate.score_breakdown?.match_breakdown} />
              </div>
            </div>

            {/* 1.5 Experiences & Field Training Section */}
            <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl border border-[#E8DEC8] dark:border-slate-800 p-6 sm:p-8 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <h2 className="text-lg font-black text-[#0F172A] dark:text-white">الخبرات العملية وسجلات التدريب الميداني</h2>
                <span className="text-xs font-bold px-3 py-1 rounded-xl bg-[#FAF7F2] dark:bg-slate-800 border border-[#E8DEC8] dark:border-slate-700 text-[#0284C7] dark:text-sky-300">
                  الإجمالي المحسوب: <bdi dir="ltr">{candidate.total_experience_months ?? 0}</bdi> شهر
                </span>
              </div>
              {candidate.experiences && candidate.experiences.length > 0 ? (
                <div className="space-y-3">
                  {candidate.experiences.map((exp, idx) => (
                    <div key={exp.id ?? idx} className="p-4 rounded-2xl bg-[#FAF7F2] dark:bg-slate-800/60 border border-[#E8DEC8] dark:border-slate-700/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-black text-[#0F172A] dark:text-white">{exp.job_title}</h3>
                          <span className={`text-[10px] px-2 py-0.5 rounded-full font-black border ${
                            exp.experience_type === 'INTERNSHIP'
                              ? 'bg-[#E0F2FE] dark:bg-sky-950/60 text-[#0284C7] dark:text-sky-300 border-[#BAE6FD] dark:border-sky-800'
                              : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                          }`}>
                            {exp.experience_type === 'INTERNSHIP' ? 'تدريب ميداني' : 'خبرة عملية'}
                          </span>
                        </div>
                        <p className="text-xs text-[#6C4F3D] dark:text-slate-400 mt-0.5">{exp.company_name}</p>
                        {exp.description && <p className="text-[11px] text-[#475569] dark:text-slate-300 mt-1">{exp.description}</p>}
                        {exp.certificate_url && (
                          <a
                            href={exp.certificate_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 mt-1.5 text-[11px] font-black text-[#0284C7] dark:text-[#38BDF8] hover:underline"
                          >
                            <span>📄 عرض شهادة التدريب / الخبرة الموثقة ↗</span>
                          </a>
                        )}
                      </div>
                      <span className="text-xs font-mono font-black text-[#0F172A] dark:text-white bg-white dark:bg-slate-900 px-3 py-1 rounded-xl border border-[#E8DEC8] dark:border-slate-700 shrink-0">
                        <bdi dir="ltr">{exp.months_count ?? exp.duration_months ?? 0} شهر</bdi>
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#6C4F3D] dark:text-slate-400">
                  الخبرة النصية المسجلة: {candidate.experience_years || 'حديث تخرج (0)'} • لم تُضف سجلات تفصيلية إضافية.
                </p>
              )}
            </div>

            {/* 1.7 Academic Qualifications & CV Document */}
            {((candidate.qualifications && candidate.qualifications.length > 0) || candidate.cv_url) && (
              <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl border border-[#E8DEC8] dark:border-slate-800 p-6 sm:p-8 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-lg font-black text-[#0F172A] dark:text-white">المؤهلات العلمية والسيرة الذاتية</h2>
                  {candidate.cv_url && (
                    <a
                      href={candidate.cv_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#0284C7] to-[#0EA5E9] hover:from-[#0369A1] hover:to-[#0284C7] text-white text-xs font-black flex items-center gap-1.5 shadow-xs transition"
                    >
                      <span>📄 فتح السيرة الذاتية (CV) ↗</span>
                    </a>
                  )}
                </div>
                {candidate.qualifications && candidate.qualifications.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {candidate.qualifications.map((q) => (
                      <div
                        key={q.id}
                        className="p-3.5 rounded-2xl bg-[#FAF7F2] dark:bg-slate-800/60 border border-[#E8DEC8] dark:border-slate-700/80 flex items-center justify-between gap-2"
                      >
                        <div>
                          <div className="text-xs font-black text-[#0F172A] dark:text-white">
                            {getQualificationLabel(q.degree)}{' '}
                            {q.major_name || ''}
                          </div>
                          <div className="text-[11px] text-[#6C4F3D] dark:text-slate-400">
                            {q.university} • <bdi dir="ltr">{q.graduation_year}</bdi>
                          </div>
                        </div>
                        {q.gpa && (
                          <span className="text-xs font-mono font-black text-[#0284C7] dark:text-sky-300" dir="ltr">
                            {q.gpa}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* 2. Skills Portfolio */}
            <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl border border-[#E8DEC8] dark:border-slate-800 p-6 sm:p-8 shadow-sm">
              <h2 className="text-lg font-black text-[#0F172A] dark:text-white mb-4">المهارات المعتمدة</h2>
              {candidate.skills && candidate.skills.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {candidate.skills.map((sk) => (
                    <span
                      key={sk.id}
                      className="px-3.5 py-2 rounded-xl text-xs font-bold bg-[#FAF7F2] dark:bg-slate-800/80 border border-[#E8DEC8] dark:border-slate-700 text-[#0F172A] dark:text-white flex items-center gap-2 shadow-xs"
                    >
                      <span>{sk.name}</span>
                      <span className="text-[10px] text-[#0284C7] dark:text-[#38BDF8] bg-[#E0F2FE]/70 dark:bg-sky-950/60 px-1.5 py-0.5 rounded-md font-bold">
                        {sk.category === 'TECHNICAL' ? 'تقنية' : 'ناعمة'}
                      </span>
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#6C4F3D] dark:text-slate-400">لم يتم تسجيل مهارات إضافية في هذا الملف.</p>
              )}
            </div>

            {/* 3. Projects Portfolio */}
            <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl border border-[#E8DEC8] dark:border-slate-800 p-6 sm:p-8 shadow-sm">
              <h2 className="text-lg font-black text-[#0F172A] dark:text-white mb-4">المشاريع البرمجية والنماذج العملية</h2>
              {candidate.projects && candidate.projects.length > 0 ? (
                <div className="space-y-4">
                  {candidate.projects.map((proj, idx) => (
                    <div key={idx} className="p-5 rounded-2xl bg-[#FAF7F2] dark:bg-slate-800/60 border border-[#E8DEC8] dark:border-slate-700/80 flex flex-col sm:flex-row gap-4">
                      {proj.image_url && (
                        <a
                          href={proj.image_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="shrink-0 block w-full sm:w-32 h-32 rounded-xl overflow-hidden border border-[#E8DEC8] dark:border-slate-700 bg-white dark:bg-slate-900"
                          title="معاينة صورة المشروع"
                        >
                          <img src={proj.image_url} alt={proj.title} className="w-full h-full object-cover" />
                        </a>
                      )}
                      <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-black text-[#0F172A] dark:text-white">{proj.title}</h3>
                          {proj.is_graduation_project && (
                            <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60 font-black flex items-center gap-1">
                              <span>🎓</span>
                              <span>مشروع تخرج نوعي موثق</span>
                            </span>
                          )}
                        </div>
                      </div>
                      <p className="text-xs text-[#6C4F3D] dark:text-slate-300 mb-3 leading-relaxed">{proj.description}</p>
                      <div className="flex flex-wrap items-center gap-3 text-xs">
                        <span className="text-[11px] text-[#6C4F3D] dark:text-slate-400 font-mono">
                          التقنيات: {proj.technologies}
                        </span>
                        {proj.github_url && (
                          <a
                            href={proj.github_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs font-bold text-[#0284C7] dark:text-[#38BDF8] hover:underline flex items-center gap-1"
                          >
                            <span>💻</span>
                            <span>مستودع GitHub ↗</span>
                          </a>
                        )}
                        {proj.project_url && (
                          <a
                            href={proj.project_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
                          >
                            معاينة حية للمشروع ↗
                          </a>
                        )}
                      </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#6C4F3D] dark:text-slate-400">لا توجد مشاريع مرفقة في ملف المرشح.</p>
              )}
            </div>

            {/* 4. Video CV */}
            <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl border border-[#E8DEC8] dark:border-slate-800 p-6 sm:p-8 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <h2 className="text-lg font-black text-[#0F172A] dark:text-white">الفيديو التعريفي (Video CV)</h2>
                <span className="text-[10px] px-2.5 py-1 rounded-full bg-[#FAF7F2] dark:bg-slate-800 border border-[#E8DEC8] dark:border-slate-700 text-[#64748B] dark:text-slate-300 font-bold">
                  وسيلة عرض وتواصل اختيارية (0% تأثير على الدرجة)
                </span>
              </div>
              {candidate.video_cv_url && candidate.video_visibility !== 'PRIVATE' ? (
                <div>
                  {(() => {
                    const embedInfo = getEmbedVideoInfo(candidate.video_cv_url)
                    if (embedInfo?.type === 'iframe') {
                      return (
                        <div className="w-full aspect-video max-h-80 rounded-2xl bg-black overflow-hidden shadow-inner">
                          <iframe
                            src={embedInfo.src}
                            title="الفيديو التعريفي Video CV"
                            className="w-full h-full border-0"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                            allowFullScreen
                          />
                        </div>
                      )
                    }
                    return (
                      <video
                        controls
                        className="w-full max-h-80 rounded-2xl bg-black shadow-inner object-cover"
                        src={embedInfo?.src || getVideoSourceUrl(candidate.video_cv_url)}
                      >
                        متصفحك لا يدعم تشغيل الفيديو.
                      </video>
                    )
                  })()}
                  <p className="text-[11px] text-[#6C4F3D] dark:text-slate-400 mt-2">
                    المدة:{' '}
                    {candidate.video_duration_seconds && candidate.video_duration_seconds > 0 ? (
                      <bdi dir="ltr">{candidate.video_duration_seconds} ثانية</bdi>
                    ) : (
                      <span>غير محددة</span>
                    )}{' '}
                    • متاح للمنشآت المعتمدة
                  </p>
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-[#FAF7F2] dark:bg-slate-800/60 border border-[#E8DEC8] dark:border-slate-700 text-xs text-[#6C4F3D] dark:text-slate-400">
                  {candidate.video_visibility === 'PRIVATE'
                    ? '🔒 الفيديو التعريفي محدد كخاص بواسطة المرشح وغير متاح للعرض.'
                    : 'لم يقم المرشح برفع فيديو تعريفي بعد.'}
                </div>
              )}
            </div>
          </div>

          {/* Side Column (4 cols): Decision & Contact */}
          <div className="lg:col-span-4 space-y-6">
            {/* Decision Action Card */}
            <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl border border-[#E8DEC8] dark:border-slate-800 p-6 shadow-sm sticky top-24">
              <h2 className="text-base font-black text-[#0F172A] dark:text-white mb-1">قرار التوظيف بشأن الطلب</h2>
              <p className="text-xs text-[#6C4F3D] dark:text-slate-400 mb-5">
                تحديث حالة الطلب وإرسال إشعار رسمي فوري للمرشح
              </p>

              <div className="space-y-3">
                <button
                  type="button"
                  disabled={
                    isUpdatingStatus ||
                    candidate.status === 'SHORTLISTED' ||
                    !canTransitionApplicationStatus(candidate.status, 'SHORTLISTED')
                  }
                  onClick={() => handleUpdateStatus('SHORTLISTED')}
                  className={`w-full py-3 px-4 rounded-xl font-black text-xs transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                    candidate.status === 'SHORTLISTED'
                      ? 'bg-[#E0F2FE] dark:bg-sky-950/60 text-[#0284C7] dark:text-sky-300 border border-[#BAE6FD] dark:border-sky-800 cursor-default'
                      : 'bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] hover:from-[#0369A1] hover:to-[#0284C7] text-white shadow-md hover:shadow-sky-500/20'
                  }`}
                >
                  <span>{candidate.status === 'SHORTLISTED' ? '⭐ مُختار مبدئياً للمقابلة' : 'اختيار مبدئي للمقابلة (Shortlist)'}</span>
                </button>

                <button
                  type="button"
                  disabled={
                    isUpdatingStatus ||
                    candidate.status === 'HIRED' ||
                    !canTransitionApplicationStatus(candidate.status, 'HIRED')
                  }
                  onClick={() => handleUpdateStatus('HIRED')}
                  className={`w-full py-3 px-4 rounded-xl font-black text-xs transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                    candidate.status === 'HIRED'
                      ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-700 cursor-default'
                      : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                  }`}
                >
                  <span>{candidate.status === 'HIRED' ? '✓ تم التعيين في الوظيفة (Hired)' : 'توثيق التعيين (Hired)'}</span>
                </button>

                <button
                  type="button"
                  disabled={
                    isUpdatingStatus ||
                    candidate.status === 'ACCEPTED' ||
                    !canTransitionApplicationStatus(candidate.status, 'ACCEPTED')
                  }
                  onClick={() => handleUpdateStatus('ACCEPTED')}
                  className={`w-full py-2.5 px-4 rounded-xl font-bold text-xs transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                    candidate.status === 'ACCEPTED'
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 cursor-default'
                      : 'bg-[#FAF7F2] dark:bg-slate-800 hover:bg-[#E8DEC8]/30 dark:hover:bg-slate-700 text-[#0F172A] dark:text-white border border-[#E8DEC8] dark:border-slate-700'
                  }`}
                >
                  <span>{candidate.status === 'ACCEPTED' ? '✓ مقبول (التواصل مفتوح)' : 'قبول الطلب وفتح التواصل المباشر'}</span>
                </button>

                <button
                  type="button"
                  disabled={
                    isUpdatingStatus ||
                    candidate.status === 'UNDER_REVIEW' ||
                    !canTransitionApplicationStatus(candidate.status, 'UNDER_REVIEW')
                  }
                  onClick={() => handleUpdateStatus('UNDER_REVIEW')}
                  className={`w-full py-2.5 px-4 rounded-xl font-bold text-xs transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                    candidate.status === 'UNDER_REVIEW'
                      ? 'bg-[#E0F2FE]/70 dark:bg-sky-950/50 text-[#0284C7] dark:text-[#38BDF8] border border-[#BAE6FD] dark:border-sky-800 cursor-default'
                      : 'bg-[#FAF7F2] dark:bg-slate-800 hover:bg-[#E8DEC8]/30 dark:hover:bg-slate-700 text-[#0F172A] dark:text-white border border-[#E8DEC8] dark:border-slate-700'
                  }`}
                >
                  <span>قيد المراجعة</span>
                </button>

                <button
                  type="button"
                  disabled={
                    isUpdatingStatus ||
                    candidate.status === 'REJECTED' ||
                    !canTransitionApplicationStatus(candidate.status, 'REJECTED')
                  }
                  onClick={() => handleUpdateStatus('REJECTED')}
                  className={`w-full py-2.5 px-4 rounded-xl font-bold text-xs transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                    candidate.status === 'REJECTED'
                      ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800 cursor-default'
                      : 'bg-rose-600 hover:bg-rose-700 text-white shadow-sm'
                  }`}
                >
                  <span>رفض الطلب</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowChatModal(true)}
                  className="w-full py-2.5 px-4 rounded-xl font-black text-xs bg-[#FAF7F2] dark:bg-slate-800 hover:bg-[#E0F2FE] dark:hover:bg-sky-950/60 text-[#0284C7] dark:text-sky-300 border border-[#BAE6FD] dark:border-sky-800 transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>💬 فتح المراسلات الداخلية</span>
                  {(candidate.unread_messages_count ?? 0) > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full bg-rose-600 text-white text-[10px]">
                      {candidate.unread_messages_count}
                    </span>
                  )}
                </button>
              </div>

              {/* Contact Information (Gated by acceptance/hired status) */}
              <div className="mt-6 pt-6 border-t border-[#E8DEC8] dark:border-slate-800">
                <h3 className="text-xs font-black text-[#0F172A] dark:text-white mb-3">بيانات التواصل المباشر</h3>
                {candidate.status === 'ACCEPTED' || candidate.status === 'HIRED' ? (
                  <div className="space-y-3 text-xs">
                    <div className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-emerald-800 dark:text-emerald-300 text-[11px] font-bold">قناة التواصل مفتوحة وموثقة:</span>
                        <span className="text-[10px] bg-emerald-600 text-white px-2 py-0.5 rounded-full font-bold">مقبول ✓</span>
                      </div>
                      <div className="space-y-2 mt-2">
                        {candidate.phone && (
                          <div className="flex items-center justify-between">
                            <span className="text-[#6C4F3D] dark:text-slate-400 font-medium">رقم الهاتف / واتساب:</span>
                            <span className="font-bold text-[#0F172A] dark:text-white font-mono" dir="ltr">{candidate.phone}</span>
                          </div>
                        )}
                        {candidate.email && (
                          <div className="flex items-center justify-between">
                            <span className="text-[#6C4F3D] dark:text-slate-400 font-medium">البريد المهني:</span>
                            <span className="font-bold text-[#0F172A] dark:text-white font-mono" dir="ltr">{candidate.email}</span>
                          </div>
                        )}
                      </div>

                      {/* Quick Action Buttons */}
                      <div className="flex items-center gap-2 mt-3 pt-2.5 border-t border-emerald-200/60 dark:border-emerald-850">
                        {candidate.phone && (
                          <a
                            href={`https://wa.me/${candidate.phone.replace(/[^0-9]/g, '')}`}
                            target="_blank"
                            rel="noreferrer"
                            className="flex-1 py-2 px-3 rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] text-white font-bold text-center transition flex items-center justify-center gap-1.5 shadow-xs"
                          >
                            <span>مراسلة واتساب</span>
                          </a>
                        )}
                        {candidate.email && (
                          <a
                            href={`mailto:${candidate.email}`}
                            className="flex-1 py-2 px-3 rounded-xl bg-gradient-to-r from-[#0284C7] to-[#0EA5E9] hover:from-[#0369A1] hover:to-[#0284C7] text-white font-bold text-center transition flex items-center justify-center gap-1.5 shadow-xs"
                          >
                            <span>إرسال بريد</span>
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="p-3.5 rounded-2xl bg-[#FAF7F2] dark:bg-slate-800/60 border border-[#E8DEC8] dark:border-slate-700 text-xs leading-relaxed text-[#6C4F3D] dark:text-slate-300">
                    <div className="flex items-center gap-1.5 font-bold text-[#0F172A] dark:text-white mb-1.5">
                      <span>🔒</span>
                      <span>بيانات التواصل محمية</span>
                    </div>
                    <p className="text-[11px]">
                      تظهر بيانات الاتصال المباشر (رقم الواتساب، الهاتف، والبريد المهني) للمنشأة فقط عند قبول الطلب وتحديد موعد المقابلة، حمايةً لخصوصية المرشح وتنظيماً لعملية التوظيف.
                    </p>
                  </div>
                )}
              </div>

              {/* Status Change Audit Log */}
              <div className="mt-6 pt-6 border-t border-[#E8DEC8] dark:border-slate-800">
                <h3 className="text-xs font-black text-[#0F172A] dark:text-white mb-3">سجل القرارات التاريخي</h3>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {statusHistory.length > 0 ? (
                    statusHistory.map((item) => (
                      <div key={item.history_id} className="text-[11px] p-2.5 rounded-xl bg-[#FAF7F2] dark:bg-slate-800/60 border border-[#E8DEC8] dark:border-slate-700">
                        <div className="font-bold text-[#0F172A] dark:text-white">
                          {item.new_status === 'SHORTLISTED'
                            ? 'اختيار مبدئي للمقابلة'
                            : item.new_status === 'HIRED'
                            ? 'تم التعيين'
                            : item.new_status === 'ACCEPTED'
                            ? 'قبول'
                            : item.new_status === 'REJECTED'
                            ? 'رفض'
                            : 'قيد المراجعة'}
                        </div>
                        <div className="text-[#6C4F3D] dark:text-slate-400 font-mono text-[10px] mt-0.5">
                          <bdi dir="ltr">{new Date(item.changed_at).toLocaleString('ar-YE')}</bdi>
                        </div>
                      </div>
                    ))
                  ) : (
                    <span className="text-[11px] text-[#6C4F3D] dark:text-slate-400">لا توجد تحديثات سابقة مسجلة.</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <ApplicationMessagesModal
        isOpen={showChatModal}
        onClose={() => setShowChatModal(false)}
        applicationId={applicationId}
        counterpartName={candidate.full_name}
        viewerRole="COMPANY"
        onUnreadCleared={handleUnreadCleared}
      />
    </div>
  )
}

export default CompanyCandidateProfilePage
