import React, { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { Navbar } from '../components/Navbar'
import { StatusBadge } from '../components/StatusBadge'
import { EmptyState } from '../components/EmptyState'
import { LoadingState } from '../components/LoadingState'
import { ErrorState } from '../components/ErrorState'
import { GraduateMatchBreakdownModal } from '../components/GraduateMatchBreakdownModal'
import { ApplicationMessagesModal } from '../components/ApplicationMessagesModal'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { api } from '../services/api'
import type { JobApplication, MatchWeightsSummary } from '../types'

export const ApplicationsTrackingPage: React.FC = () => {
  const [applications, setApplications] = useState<JobApplication[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Tabs: ALL, UNDER_REVIEW (includes SUBMITTED), SHORTLISTED, ACCEPTED, HIRED, REJECTED, WITHDRAWN
  const [activeTab, setActiveTab] = useState<
    'ALL' | 'UNDER_REVIEW' | 'SHORTLISTED' | 'ACCEPTED' | 'HIRED' | 'REJECTED' | 'WITHDRAWN'
  >('ALL')

  // Selected App for Modal 13 & Messages Modal & Withdraw Confirmation
  const [selectedMatchApp, setSelectedMatchApp] = useState<JobApplication | null>(null)
  const [selectedMatchWeights, setSelectedMatchWeights] = useState<MatchWeightsSummary | undefined>(undefined)
  const [chatModalApp, setChatModalApp] = useState<JobApplication | null>(null)
  const [unreadByApp, setUnreadByApp] = useState<Record<string, number>>({})
  const [withdrawTarget, setWithdrawTarget] = useState<JobApplication | null>(null)
  const [isWithdrawing, setIsWithdrawing] = useState(false)
  const [feedback, setFeedback] = useState<{ text: string; type: 'success' | 'error' } | null>(null)

  const handleUnreadCleared = useCallback((clearedAppId: number) => {
    const key = String(clearedAppId)
    setUnreadByApp((prev) => {
      if (!prev[key]) return prev
      return { ...prev, [key]: 0 }
    })
  }, [])

  const canWithdraw = (status: JobApplication['status']) =>
    status === 'SUBMITTED' || status === 'UNDER_REVIEW' || status === 'SHORTLISTED'

  const handleConfirmWithdraw = async () => {
    if (!withdrawTarget) return
    try {
      setIsWithdrawing(true)
      await api.withdrawApplication(withdrawTarget.id)
      setApplications((prev) =>
        prev.map((a) => (a.id === withdrawTarget.id ? { ...a, status: 'WITHDRAWN', messaging_unlocked: false } : a))
      )
      setFeedback({ text: `تم سحب طلب التوظيف لوظيفة "${withdrawTarget.job_title}" بنجاح.`, type: 'success' })
      setWithdrawTarget(null)
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message
      setFeedback({ text: msg || 'تعذّر سحب طلب التوظيف', type: 'error' })
      setWithdrawTarget(null)
    } finally {
      setIsWithdrawing(false)
    }
  }

  const handleOpenMatchBreakdown = async (app: JobApplication) => {
    setSelectedMatchApp(app)
    setSelectedMatchWeights(app.weights)
    if (!app.weights) {
      const matchRes = (await api.getApplicationMatchResult(app.id).catch(() => null)) as Record<string, any> | null
      if (matchRes?.weights) {
        setSelectedMatchWeights(matchRes.weights as MatchWeightsSummary)
      }
    }
  }

  const fetchApplications = useCallback(async () => {
    try {
      setIsLoading(true)
      setError(null)
      const data = await api.getMyApplications()
      setApplications(data)
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message
      setError(msg || 'فشل تحميل قائمة طلبات التوظيف')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchApplications()
  }, [fetchApplications])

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

  // Filter applications by tab
  const filteredApps = applications.filter((app) => {
    if (activeTab === 'ALL') return true
    if (activeTab === 'UNDER_REVIEW') {
      return app.status === 'UNDER_REVIEW' || app.status === 'SUBMITTED'
    }
    return app.status === activeTab
  })

  return (
    <div className="min-h-screen bg-[#FDFBF7] dark:bg-[#0B1120] flex flex-col font-['Cairo'] text-start text-[#0F172A] dark:text-slate-100 transition-colors duration-300" dir="rtl">
      <Navbar />

      <main className="max-w-6xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 space-y-6 flex-1">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black text-[#0F172A] dark:text-white">طلباتي وسجل المتابعة</h1>
            <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1 font-medium">
              متابعة حالة طلبات التوظيف المقدمة، وسجل التحديثات، وتفاصيل درجات التوافق
            </p>
          </div>
          <Link
            to="/jobs"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] hover:from-[#0369A1] hover:to-[#0284C7] text-white text-xs font-black transition self-start sm:self-auto shadow-sm"
          >
            <span>استكشاف فرص وظيفية جديدة</span>
            <span>←</span>
          </Link>
        </div>

        {feedback && (
          <div
            className={`p-4 rounded-2xl text-xs font-bold flex items-center justify-between border shadow-xs ${
              feedback.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900'
                : 'bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-900'
            }`}
          >
            <span>{feedback.text}</span>
            <button type="button" onClick={() => setFeedback(null)} className="font-black px-2 cursor-pointer">
              ✕
            </button>
          </div>
        )}

        {/* Status Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-[#E8DEC8] dark:border-slate-800">
          <button
            type="button"
            onClick={() => setActiveTab('ALL')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
              activeTab === 'ALL'
                ? 'bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] text-white shadow-sm font-black'
                : 'bg-[#FAF7F2] dark:bg-slate-800 text-[#475569] dark:text-slate-300 hover:bg-[#E5D7C3]/50 dark:hover:bg-slate-700 border border-[#E8DEC8] dark:border-slate-700'
            }`}
          >
            جميع الطلبات (<bdi dir="ltr">{applications.length}</bdi>)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('UNDER_REVIEW')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
              activeTab === 'UNDER_REVIEW'
                ? 'bg-[#0284C7] text-white shadow-sm font-black'
                : 'bg-[#FAF7F2] dark:bg-slate-800 text-[#475569] dark:text-slate-300 hover:bg-[#E5D7C3]/50 dark:hover:bg-slate-700 border border-[#E8DEC8] dark:border-slate-700'
            }`}
          >
            قيد المراجعة (
            <bdi dir="ltr">
              {applications.filter((a) => a.status === 'UNDER_REVIEW' || a.status === 'SUBMITTED').length}
            </bdi>
            )
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('SHORTLISTED')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
              activeTab === 'SHORTLISTED'
                ? 'bg-[#0284C7] text-white shadow-sm font-black'
                : 'bg-[#FAF7F2] dark:bg-slate-800 text-[#475569] dark:text-slate-300 hover:bg-[#E5D7C3]/50 dark:hover:bg-slate-700 border border-[#E8DEC8] dark:border-slate-700'
            }`}
          >
            مُختار مبدئياً (
            <bdi dir="ltr">
              {applications.filter((a) => a.status === 'SHORTLISTED').length}
            </bdi>
            )
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('ACCEPTED')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
              activeTab === 'ACCEPTED'
                ? 'bg-[#0284C7] text-white shadow-sm font-black'
                : 'bg-[#FAF7F2] dark:bg-slate-800 text-[#475569] dark:text-slate-300 hover:bg-[#E5D7C3]/50 dark:hover:bg-slate-700 border border-[#E8DEC8] dark:border-slate-700'
            }`}
          >
            مقبول (
            <bdi dir="ltr">
              {applications.filter((a) => a.status === 'ACCEPTED').length}
            </bdi>
            )
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('HIRED')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
              activeTab === 'HIRED'
                ? 'bg-emerald-600 text-white shadow-sm font-black'
                : 'bg-[#FAF7F2] dark:bg-slate-800 text-[#475569] dark:text-slate-300 hover:bg-[#E5D7C3]/50 dark:hover:bg-slate-700 border border-[#E8DEC8] dark:border-slate-700'
            }`}
          >
            تم التعيين (
            <bdi dir="ltr">
              {applications.filter((a) => a.status === 'HIRED').length}
            </bdi>
            )
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('REJECTED')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
              activeTab === 'REJECTED'
                ? 'bg-rose-600 text-white shadow-sm font-black'
                : 'bg-[#FAF7F2] dark:bg-slate-800 text-[#475569] dark:text-slate-300 hover:bg-[#E5D7C3]/50 dark:hover:bg-slate-700 border border-[#E8DEC8] dark:border-slate-700'
            }`}
          >
            مرفوض (
            <bdi dir="ltr">
              {applications.filter((a) => a.status === 'REJECTED').length}
            </bdi>
            )
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('WITHDRAWN')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
              activeTab === 'WITHDRAWN'
                ? 'bg-slate-600 text-white shadow-sm font-black'
                : 'bg-[#FAF7F2] dark:bg-slate-800 text-[#475569] dark:text-slate-300 hover:bg-[#E5D7C3]/50 dark:hover:bg-slate-700 border border-[#E8DEC8] dark:border-slate-700'
            }`}
          >
            مسحوب (
            <bdi dir="ltr">
              {applications.filter((a) => a.status === 'WITHDRAWN').length}
            </bdi>
            )
          </button>
        </div>

        {/* Content Area */}
        {isLoading ? (
          <LoadingState message="جاري استرجاع سجل طلبات التوظيف..." />
        ) : error ? (
          <ErrorState message={error} onRetry={fetchApplications} />
        ) : filteredApps.length === 0 ? (
          <EmptyState
            title="لم تقدّم على أي وظيفة بعد"
            description="يمكنك تصفح الفرص الوظيفية الشاغرة والتقديم المباشر بملفك المهني المعتمد."
            actionLabel="استعراض الفرص الوظيفية"
            actionTo="/jobs"
          />
        ) : (
          <div className="space-y-4">
            {filteredApps.map((app) => {
              const scorePct =
                app.matching_score !== undefined && app.matching_score !== null
                  ? Math.round(app.matching_score * 100)
                  : app.match_score !== undefined && app.match_score !== null
                  ? Math.round(app.match_score * 100)
                  : null

              return (
                <div
                  key={app.id}
                  className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl p-6 border border-[#E8DEC8] dark:border-slate-800 shadow-sm hover:border-[#BAE6FD] dark:hover:border-sky-800 transition space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="text-base font-black text-[#0F172A] dark:text-white">{app.job_title}</h3>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] dark:text-slate-400 mt-1">
                        <span className="font-bold text-[#475569] dark:text-slate-300">{app.company_name}</span>
                        <span>•</span>
                        <span>
                          تاريخ التقديم: {new Date(app.applied_at).toLocaleDateString('ar-EG')}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      {scorePct !== null && (
                        <div className="px-3 py-1 rounded-xl bg-[#E0F2FE] dark:bg-sky-950/60 border border-[#BAE6FD] dark:border-sky-800 text-xs font-black text-[#0284C7] dark:text-sky-300 font-mono">
                          التوافق: <bdi dir="ltr">{scorePct}%</bdi>
                        </div>
                      )}
                      <StatusBadge status={app.status} />
                    </div>
                  </div>

                  {/* Status History Timeline */}
                  <div className="p-3.5 rounded-2xl bg-[#FAF7F2] dark:bg-slate-800/70 border border-[#E8DEC8] dark:border-slate-700 text-xs text-[#475569] dark:text-slate-300 space-y-1.5">
                    <div className="font-bold text-[#0F172A] dark:text-white text-[11px]">سجل ومسار الطلب:</div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="text-[#0284C7] dark:text-sky-300 font-bold">1. تم إرسال الطلب</span>
                      <span>➔</span>
                      {app.status === 'UNDER_REVIEW' || app.status === 'SUBMITTED' ? (
                        <span className="text-[#0284C7] dark:text-sky-300 font-bold">2. قيد مراجعة بيانات المرشح</span>
                      ) : app.status === 'SHORTLISTED' ? (
                        <span className="text-[#0284C7] dark:text-sky-300 font-black">2. تم اختيارك مبدئياً للمقابلة ⭐ (المراسلات الداخلية مفتوحة)</span>
                      ) : app.status === 'HIRED' ? (
                        <span className="text-emerald-700 dark:text-emerald-300 font-black">2. تم التعيين في الوظيفة ✓</span>
                      ) : app.status === 'ACCEPTED' ? (
                        <span className="text-[#0284C7] dark:text-sky-300 font-black">2. تم القبول بنجاح ✓ (تم فتح التواصل المباشر)</span>
                      ) : app.status === 'WITHDRAWN' ? (
                        <span className="text-slate-500 font-bold">2. تم سحب الطلب</span>
                      ) : (
                        <span className="text-rose-600 dark:text-rose-400 font-bold">2. تم الاعتذار عن القبول</span>
                      )}
                    </div>
                    {app.status === 'ACCEPTED' || app.status === 'HIRED' ? (
                      <div className="mt-2.5 pt-2.5 border-t border-emerald-200/60 dark:border-emerald-900/60 space-y-2.5">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-1.5 font-bold text-emerald-800 dark:text-emerald-300">
                            <span>🎉</span>
                            <span>تم قبول طلبك رسمياً وتفعيل قنوات التواصل المعتمدة للمقابلة المباشرة.</span>
                          </div>
                          <span className="text-[10px] bg-emerald-600 text-white px-2 py-0.5 rounded-full font-bold self-start sm:self-auto">
                            قناة تواصل معتمدة ✓
                          </span>
                        </div>

                        {/* Unlocked Company Contact Channels */}
                        <div className="p-3 rounded-2xl bg-white/90 dark:bg-slate-900/90 border border-emerald-200/80 dark:border-emerald-800/60 flex flex-wrap items-center justify-between gap-3">
                          <div className="space-y-1 text-[11px]">
                            {app.company_phone && (
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-slate-500 dark:text-slate-400">رقم الواتساب / الهاتف:</span>
                                <span className="font-bold text-[#0F172A] dark:text-white font-mono" dir="ltr">{app.company_phone}</span>
                              </div>
                            )}
                            {app.company_email && (
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-slate-500 dark:text-slate-400">البريد المهني المعتمد:</span>
                                <span className="font-bold text-[#0F172A] dark:text-white font-mono" dir="ltr">{app.company_email}</span>
                              </div>
                            )}
                          </div>

                          <div className="flex items-center gap-2 w-full sm:w-auto">
                            {app.company_phone && (
                              <a
                                href={`https://wa.me/${app.company_phone.replace(/[^0-9]/g, '')}`}
                                target="_blank"
                                rel="noreferrer"
                                className="flex-1 sm:flex-none px-3.5 py-1.5 rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] text-white text-[11px] font-bold text-center transition flex items-center justify-center gap-1.5 shadow-xs"
                              >
                                <span>محادثة WhatsApp المعتمدة ↗</span>
                              </a>
                            )}
                            {app.company_email && (
                              <a
                                href={`mailto:${app.company_email}`}
                                className="flex-1 sm:flex-none px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#0284C7] to-[#0EA5E9] hover:from-[#0369A1] hover:to-[#0284C7] text-white text-[11px] font-bold text-center transition flex items-center justify-center gap-1.5 shadow-xs"
                              >
                                <span>إرسال بريد مهني ↗</span>
                              </a>
                            )}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-2 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="flex items-center gap-1">
                          <span>🔒</span>
                          <span>بيانات التواصل المباشر مع المنشأة مشروطة بقبول الطلب وتنظيم المقابلة الرسمية.</span>
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                          تواصل ممنهج ومحمي
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Action Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E8DEC8]/60 dark:border-slate-800">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenMatchBreakdown(app)}
                        className="px-4 py-2 rounded-xl bg-[#FAF7F2] dark:bg-slate-800 hover:bg-[#E5D7C3]/50 dark:hover:bg-slate-700 text-[#0284C7] dark:text-sky-300 border border-[#E8DEC8] dark:border-slate-700 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
                      >
                        <span>تفاصيل المطابقة</span>
                        {scorePct !== null && (
                          <span className="text-[#0284C7] dark:text-sky-300 font-black font-mono">(<bdi dir="ltr">{scorePct}%</bdi>)</span>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => setChatModalApp(app)}
                        className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border shadow-2xs ${
                          app.messaging_unlocked
                            ? 'bg-[#E0F2FE] dark:bg-sky-950/60 border-[#BAE6FD] dark:border-sky-800 text-[#0284C7] dark:text-sky-300 hover:bg-sky-100'
                            : 'bg-[#FAF7F2] dark:bg-slate-800 border-[#E8DEC8] dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        <span>{app.messaging_unlocked ? '💬' : '🔒'}</span>
                        <span>المراسلة الداخلية</span>
                        {(unreadByApp[String(app.id)] ?? app.unread_messages_count ?? 0) > 0 && (
                          <span className="px-1.5 py-0.2 rounded-full bg-rose-600 text-white text-[10px] font-black">
                            {unreadByApp[String(app.id)] ?? app.unread_messages_count}
                          </span>
                        )}
                      </button>

                      {canWithdraw(app.status) && (
                        <button
                          type="button"
                          onClick={() => setWithdrawTarget(app)}
                          className="px-3.5 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-xs font-bold transition cursor-pointer"
                        >
                          سحب الطلب
                        </button>
                      )}
                    </div>

                    <Link
                      to={`/jobs/${app.job}`}
                      className="text-xs font-bold text-[#64748B] dark:text-slate-400 hover:text-[#0284C7] dark:hover:text-sky-400 underline underline-offset-4"
                    >
                      عرض الشاغر الأصلي
                    </Link>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </main>

      {/* Graduate Match Breakdown Modal (Screen 13) */}
      {selectedMatchApp && (
        <GraduateMatchBreakdownModal
          isOpen={Boolean(selectedMatchApp)}
          onClose={() => {
            setSelectedMatchApp(null)
            setSelectedMatchWeights(undefined)
          }}
          jobTitle={selectedMatchApp.job_title}
          companyName={selectedMatchApp.company_name}
          applicationId={selectedMatchApp.id}
          matchScore={selectedMatchApp.matching_score ?? selectedMatchApp.match_score ?? 0}
          status={selectedMatchApp.status}
          scoreBreakdown={selectedMatchApp.score_breakdown}
          matchBreakdown={selectedMatchApp.match_breakdown || selectedMatchApp.score_breakdown?.match_breakdown}
          weights={selectedMatchWeights}
        />
      )}

      {/* Internal Messaging Modal (MESSAGES / FR-31, FR-32) */}
      {chatModalApp && (
        <ApplicationMessagesModal
          isOpen={Boolean(chatModalApp)}
          onClose={() => setChatModalApp(null)}
          applicationId={chatModalApp.id}
          jobTitle={chatModalApp.job_title}
          counterpartName={chatModalApp.company_name}
          viewerRole="GRADUATE"
          onUnreadCleared={handleUnreadCleared}
        />
      )}

      {/* Confirm Withdraw Application Dialog (FR-13) */}
      <ConfirmDialog
        isOpen={Boolean(withdrawTarget)}
        title="تأكيد سحب طلب التوظيف"
        message={`هل أنت متأكد من سحب طلب التوظيف المقدم لوظيفة "${withdrawTarget?.job_title || ''}" لدى ${withdrawTarget?.company_name || ''}؟ لا يمكن التراجع عن هذا الإجراء.`}
        confirmLabel="نعم، سحب الطلب"
        variant="danger"
        isLoading={isWithdrawing}
        onConfirm={handleConfirmWithdraw}
        onCancel={() => !isWithdrawing && setWithdrawTarget(null)}
      />
    </div>
  )
}

export default ApplicationsTrackingPage
