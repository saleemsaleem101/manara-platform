import React, { useState, useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { Navbar } from '../components/Navbar'
import { AdminCompanyRejectModal, type TargetCompanyData } from '../components/AdminCompanyRejectModal'
import { api } from '../services/api'
import type { AdminDashboardStats, AdminCompanyItem } from '../types'

export const AdminDashboardReportsPage: React.FC = () => {
  const location = useLocation()
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current)
    }
  }, [])

  // Auto-scroll to section if hash exists in URL
  useEffect(() => {
    if (location.hash) {
      const targetId = location.hash.replace('#', '')
      const el = document.getElementById(targetId)
      if (el) {
        setTimeout(() => {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }, 150)
      }
    }
  }, [location.hash])
  const [stats, setStats] = useState<AdminDashboardStats | null>(null)
  const [pendingCompanies, setPendingCompanies] = useState<AdminCompanyItem[]>([])
  const [, setIsLoading] = useState(true)
  const [isProcessingId, setIsProcessingId] = useState<number | null>(null)
  const [feedbackMsg, setFeedbackMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null)

  // Rejection Modal State (Screen 16)
  const [rejectModalCompany, setRejectModalCompany] = useState<TargetCompanyData | null>(null)
  const [isRejecting, setIsRejecting] = useState(false)

  // Document Preview Modal State
  const [previewDoc, setPreviewDoc] = useState<{ companyName: string; crNumber: string; url?: string } | null>(null)

  // Report Modal State
  const [activeReport, setActiveReport] = useState<{
    title: string
    type: 'jobs' | 'skills' | 'match_scores' | 'specializations' | 'companies' | 'hiring_funnel'
    data: Record<string, unknown>[] | Record<string, unknown> | string
  } | null>(null)
  const [isExporting, setIsExporting] = useState<string | null>(null)

  const showNotification = (text: string, type: 'success' | 'error' = 'success') => {
    setFeedbackMsg({ text, type })
    if (timeoutRef.current) clearTimeout(timeoutRef.current)
    timeoutRef.current = setTimeout(() => setFeedbackMsg(null), 5000)
  }

  const fetchData = async () => {
    try {
      const [statsData, companiesData] = await Promise.all([
        api.getAdminDashboardStats().catch(() => null),
        api.getAdminCompanies('PENDING').catch(() => []),
      ])

      setStats(statsData)
      setPendingCompanies(companiesData || [])
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message
      showNotification(msg || 'فشل تحميل بيانات لوحة الإدارة', 'error')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [])

  const handleVerify = async (companyId: number, newStatus: 'APPROVED' | 'REJECTED') => {
    try {
      setIsProcessingId(companyId)
      await api.verifyCompanyByAdmin(companyId, newStatus)

      setPendingCompanies((prev) => prev.filter((c) => c.id !== companyId))

      const statusLabels = {
        APPROVED: 'اعتماد الشركة بنجاح وتم تفعيل صلاحية نشر الشواغر',
        REJECTED: 'رفض طلب الاعتماد وإشعار الشركة بالقرار',
      }

      showNotification(statusLabels[newStatus], newStatus === 'APPROVED' ? 'success' : 'error')

      // Refresh stats
      const updatedStats = await api.getAdminDashboardStats().catch(() => null)
      if (updatedStats) setStats(updatedStats)
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message
      showNotification(msg || 'فشل معالجة طلب الاعتماد', 'error')
    } finally {
      setIsProcessingId(null)
    }
  }

  const handleConfirmReject = async (companyId: number, reason: string) => {
    try {
      setIsRejecting(true)
      await api.verifyCompanyByAdmin(companyId, 'REJECTED', reason)
      setPendingCompanies((prev) => prev.filter((c) => c.id !== companyId))
      setRejectModalCompany(null)
      showNotification('تم رفض طلب اعتماد الشركة بنجاح وتم إرسال إشعار توجيهي بالسبب إلى مسؤوليها', 'error')

      const updatedStats = await api.getAdminDashboardStats().catch(() => null)
      if (updatedStats) setStats(updatedStats)
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message
      showNotification(msg || 'فشل معالجة رفض طلب الاعتماد', 'error')
    } finally {
      setIsRejecting(false)
    }
  }

  const handlePreviewFunnelReport = async () => {
    try {
      setIsExporting('hiring_funnel_preview')
      const res = await api.getAdminReport('hiring_funnel', 'json')
      setActiveReport({
        title: 'تقرير مسار الاختيار والتوظيف (Hiring Funnel)',
        type: 'hiring_funnel',
        data: res,
      })
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message
      showNotification(msg || 'فشل تحميل تقرير مسار التوظيف', 'error')
    } finally {
      setIsExporting(null)
    }
  }

  const handleExportReport = async (
    type: 'jobs' | 'skills' | 'match_scores' | 'specializations' | 'companies' | 'hiring_funnel',
    format: 'pdf' | 'excel' | 'csv',
    label: string
  ) => {
    try {
      setIsExporting(type)
      const blob = await api.downloadAdminReport(type, format)
      const ext = format === 'excel' ? 'xlsx' : format
      const fileName = `manarah_report_${type}_${new Date().toISOString().slice(0, 10)}.${ext}`

      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = fileName
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)

      const formatLabel = format === 'pdf' ? 'PDF' : format === 'excel' ? 'Excel' : 'CSV'
      showNotification(`تم تصدير ${label} بنجاح كملف ${formatLabel}`, 'success')
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message
      showNotification(msg || 'فشل تصدير التقرير', 'error')
    } finally {
      setIsExporting(null)
    }
  }

  const graduatesCount = stats?.users?.graduates ?? 0
  const approvedCompaniesCount = stats?.companies_verification?.approved ?? 0
  const jobsCount = stats?.jobs?.total ?? 0
  const openJobsCount = stats?.jobs?.open ?? 0
  const hiddenJobsCount = stats?.jobs?.hidden ?? 0
  const pendingCount = stats?.companies_verification?.pending ?? pendingCompanies.length

  const displayGraduates = graduatesCount.toLocaleString()
  const displayApprovedCompanies = approvedCompaniesCount.toLocaleString()
  const displayJobs = jobsCount.toLocaleString()
  const displayPending = pendingCount.toLocaleString()

  const sortedCompanies = [...pendingCompanies].sort((a, b) => b.id - a.id)

  return (
    <div className="min-h-screen bg-[#FDFBF7] dark:bg-[#0B1120] text-[#0F172A] dark:text-white font-sans transition-colors duration-300 selection:bg-[#BAE6FD] selection:text-[#0284C7]" dir="rtl">
      <Navbar />

      <main className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Header Banner */}
        <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl border border-[#E8DEC8] dark:border-slate-800 p-5 sm:p-6 mb-6 shadow-sm flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="w-1.5 h-10 bg-gradient-to-b from-[#0284C7] to-[#38BDF8] rounded-full shrink-0" />
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-[#0F172A] dark:text-white">
                لوحة تحكم مدير النظام واعتماد المنشآت والتقارير
              </h1>
              <p className="text-[#6C4F3D] dark:text-slate-400 text-xs mt-1 font-medium">
                إدارة المستخدمين، الشواغر، اعتماد السجلات التجارية، واستخراج تقارير الأداء
              </p>
            </div>
          </div>
        </div>

        {/* Feedback Alert Floating Toast */}
        {feedbackMsg && (
          <div
            className={`fixed top-20 inset-x-0 mx-auto z-50 max-w-lg w-[90%] p-4 rounded-2xl border shadow-2xl text-sm font-bold flex items-center justify-between animate-fadeIn ${
              feedbackMsg.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                : 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800'
            }`}
          >
            <div className="flex items-center gap-3">
              <span className="text-base">{feedbackMsg.type === 'success' ? '✓' : '⚠'}</span>
              <span>{feedbackMsg.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedbackMsg(null)}
              className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-normal px-2 py-1 cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {/* 4 Stat Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {/* Card 1: Graduates */}
          <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl border border-[#E8DEC8] dark:border-slate-800 p-5 shadow-sm flex items-center justify-between hover:border-[#38BDF8] transition">
            <div className="space-y-1">
              <div className="text-xs font-bold text-[#6C4F3D] dark:text-slate-400">إجمالي الخريجين المسجلين</div>
              <div className="text-2xl sm:text-3xl font-black text-[#0F172A] dark:text-white font-mono">
                {displayGraduates}
              </div>
            </div>
            <div className="w-13 h-13 rounded-2xl bg-[#E0F2FE]/70 dark:bg-sky-950/60 text-[#0284C7] dark:text-[#38BDF8] border border-[#BAE6FD] dark:border-sky-800 flex items-center justify-center shrink-0 shadow-inner">
              <svg className="w-7 h-7" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 3L1 9L12 15L21 10.09V17H23V9M5 13.18V17.18L12 21L19 17.18V13.18L12 17L5 13.18Z" />
              </svg>
            </div>
          </div>

          {/* Card 2: Approved Companies */}
          <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl border border-[#E8DEC8] dark:border-slate-800 p-5 shadow-sm flex items-center justify-between hover:border-[#38BDF8] transition">
            <div className="space-y-1">
              <div className="text-xs font-bold text-[#6C4F3D] dark:text-slate-400">المنشآت المعتمدة / الشريكة</div>
              <div className="text-2xl sm:text-3xl font-black text-[#0F172A] dark:text-white font-mono">
                {displayApprovedCompanies}
              </div>
            </div>
            <div className="w-13 h-13 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center shrink-0 shadow-inner">
              <svg className="w-7 h-7" viewBox="0 0 24 24" fill="currentColor">
                <path d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
              </svg>
            </div>
          </div>

          {/* Card 3: Jobs Total */}
          <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl border border-[#E8DEC8] dark:border-slate-800 p-5 shadow-sm flex items-center justify-between hover:border-[#38BDF8] transition">
            <div className="space-y-1">
              <div className="text-xs font-bold text-[#6C4F3D] dark:text-slate-400">الشواغر والفرص المعلنة</div>
              <div className="text-2xl sm:text-3xl font-black text-[#0F172A] dark:text-white font-mono">
                {displayJobs}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[10px] font-bold">
                <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/70">
                  مفتوحة: {openJobsCount.toLocaleString()}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200/70 dark:border-amber-800/70">
                  مخفية: {hiddenJobsCount.toLocaleString()}
                </span>
              </div>
            </div>
            <div className="w-13 h-13 rounded-2xl bg-[#FAF7F2] dark:bg-slate-800 text-[#0284C7] dark:text-[#38BDF8] border border-[#E8DEC8] dark:border-slate-700 flex items-center justify-center shrink-0 shadow-inner">
              <svg className="w-7 h-7" viewBox="0 0 24 24" fill="currentColor">
                <path d="M20 6h-4V4c0-1.11-.89-2-2-2h-4c-1.11 0-2 .89-2 2v2H4c-1.11 0-1.99.89-1.99 2L2 19c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V8c0-1.11-.89-2-2-2zm-6 0h-4V4h4v2z" />
              </svg>
            </div>
          </div>

          {/* Card 4: Pending Verification */}
          <div
            onClick={() => {
              document.getElementById('approvals')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }}
            className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl border border-[#E8DEC8] dark:border-slate-800 p-5 shadow-sm flex items-center justify-between cursor-pointer hover:border-rose-400 transition"
          >
            <div className="space-y-1">
              <div className="text-xs font-bold text-[#6C4F3D] dark:text-slate-400">طلبات الاعتماد التجاري المعلقة</div>
              <div className="text-xl sm:text-2xl font-black text-rose-600 dark:text-rose-400 font-mono">
                {displayPending} بانتظار التدقيق
              </div>
            </div>
            <div className="w-13 h-13 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-500 dark:text-rose-300 border border-rose-200 dark:border-rose-900/50 flex items-center justify-center shrink-0 shadow-inner">
              <svg className="w-7 h-7" viewBox="0 0 24 24" fill="currentColor">
                <path d="M6 2v6h.01L6 8.01 10 12l-4 4 .01.01H6V22h12v-5.99h-.01L18 16l-4-4 4-3.99-.01-.01H18V2H6zm10 14.5V20H8v-3.5l4-4 4 4zM12 11.5L8 7.5V4h8v3.5l-4 4z" />
              </svg>
            </div>
          </div>
        </div>

        {/* Main Content: 2 Columns Side-by-Side */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start mb-8">
          {/* Right Column (Col 8): طلبات التحقق واعتماد الشركات الجديدة */}
          <div id="approvals" className="scroll-mt-24 lg:col-span-8 space-y-4">
            <div className="flex items-center justify-between pb-1 px-1">
              <h2 className="text-base sm:text-lg font-black text-[#0F172A] dark:text-white">
                طلبات التحقق واعتماد المنشآت الجديدة
              </h2>
              <span className="text-xs font-bold text-[#0284C7] dark:text-[#38BDF8] bg-[#E0F2FE]/70 dark:bg-sky-950/60 border border-[#BAE6FD] dark:border-sky-800 px-2.5 py-1 rounded-xl">
                {displayPending} منشآت تتطلب تدقيق السجل التجاري
              </span>
            </div>

            <div className="space-y-4">
              {sortedCompanies.length === 0 ? (
                <div className="p-8 rounded-3xl glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl border border-[#E8DEC8] dark:border-slate-800 text-center shadow-sm">
                  <p className="text-xs font-bold text-[#6C4F3D] dark:text-slate-400">لا توجد طلبات اعتماد معلقة حالياً — جميع المنشآت تم تدقيقها ✓</p>
                </div>
              ) : (
                sortedCompanies.map((company) => {
                  const cleanDocUrl = (company.cr_document_url || '').trim()
                  const docName = cleanDocUrl
                    ? cleanDocUrl.split('/').pop() || 'وثيقة السجل التجاري'
                    : 'لم يُرفق مستند'

                  return (
                    <div
                      key={company.id}
                      className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl border border-[#E8DEC8] dark:border-slate-800 p-5 sm:p-6 shadow-sm space-y-3 hover:border-[#38BDF8] transition"
                    >
                      <div>
                        <h3 className="text-base font-black text-[#0F172A] dark:text-white">{company.company_name}</h3>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#6C4F3D] dark:text-slate-400 mt-1 font-medium">
                          <span className="font-mono text-[#0F172A] dark:text-white font-bold">
                            السجل التجاري: {company.commercial_reg || 'غير محدد'}
                          </span>
                          <span>•</span>
                          <span>{company.location || 'غير محدد'}</span>
                          <span>•</span>
                          <span className="font-mono">
                            هاتف: {company.user_phone || 'غير مسجل'}
                          </span>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-[#E8DEC8] dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        {/* Action Buttons */}
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isProcessingId === company.id}
                            onClick={() => handleVerify(company.id, 'APPROVED')}
                            className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] hover:from-[#0369A1] hover:to-[#0284C7] text-white font-black text-xs transition shadow-md hover:shadow-sky-500/20 flex items-center gap-1.5 cursor-pointer"
                          >
                            {isProcessingId === company.id ? (
                              <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                            ) : (
                              <span>اعتماد المنشأة ✓</span>
                            )}
                          </button>

                          <button
                            type="button"
                            disabled={isProcessingId === company.id || isRejecting}
                            onClick={() =>
                              setRejectModalCompany({
                                id: company.id,
                                company_name: company.company_name,
                                commercial_reg: company.commercial_reg,
                                industry: company.industry,
                                email: company.user_email,
                              })
                            }
                            className="px-4 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-rose-700 dark:text-rose-300 font-black text-xs border border-rose-200 dark:border-rose-800 transition flex items-center gap-1.5 cursor-pointer"
                          >
                            <span>رفض الطلب ✕</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setPreviewDoc({
                                companyName: company.company_name,
                                crNumber: company.commercial_reg,
                                url: company.cr_document_url,
                              })
                            }
                            className="px-4 py-2 rounded-xl bg-[#FAF7F2] dark:bg-slate-800 hover:bg-[#E8DEC8]/30 dark:hover:bg-slate-700 text-[#0F172A] dark:text-white font-black text-xs border border-[#E8DEC8] dark:border-slate-700 transition shadow-xs cursor-pointer"
                          >
                            معاينة السجل
                          </button>
                        </div>

                        {/* Document Filename */}
                        <div className="text-xs text-[#6C4F3D] dark:text-slate-400 font-mono">
                          الوثيقة: {docName}
                        </div>
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </div>

          {/* Left Column (Col 4): استخراج وتصدير تقارير الأداء */}
          <div id="reports" className="scroll-mt-24 lg:col-span-4 space-y-4">
            <div className="pb-1 px-1">
              <h2 className="text-base sm:text-lg font-black text-[#0F172A] dark:text-white">
                استخراج وتصدير تقارير الأداء
              </h2>
            </div>

            <div className="space-y-4">
              {/* Report 1: Jobs & Applications */}
              <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl border border-[#E8DEC8] dark:border-slate-800 p-5 shadow-sm space-y-2 hover:border-[#38BDF8] transition">
                <h3 className="text-sm font-black text-[#0F172A] dark:text-white">
                  تقرير توظيف الخريجين ومعدلات القبول
                </h3>
                <p className="text-xs text-[#6C4F3D] dark:text-slate-400 leading-relaxed">
                  إحصائيات كاملة لطلبات التوظيف ونسب المطابقة والقبول
                </p>
                <div className="pt-1 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={Boolean(isExporting)}
                    onClick={() => handleExportReport('jobs', 'pdf', 'تقرير توظيف الخريجين ومعدلات القبول')}
                    className="py-2.5 px-5 rounded-xl bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] hover:from-[#0369A1] hover:to-[#0284C7] text-white font-black text-xs transition shadow-md hover:shadow-sky-500/20 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {isExporting === 'jobs' ? (
                      <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : null}
                    <span>تصدير PDF</span>
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(isExporting)}
                    onClick={() => handleExportReport('jobs', 'excel', 'تقرير توظيف الخريجين ومعدلات القبول')}
                    className="py-2.5 px-4 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-[#0F172A] dark:text-white font-black text-xs transition cursor-pointer"
                  >
                    Excel
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(isExporting)}
                    onClick={() => handleExportReport('jobs', 'csv', 'تقرير توظيف الخريجين ومعدلات القبول')}
                    className="py-2.5 px-4 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-[#0F172A] dark:text-white font-black text-xs transition cursor-pointer"
                  >
                    CSV
                  </button>
                </div>
              </div>

              {/* Report 2: Weighted Matching Scores Efficiency */}
              <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl border border-[#E8DEC8] dark:border-slate-800 p-5 shadow-sm space-y-2 hover:border-[#38BDF8] transition">
                <h3 className="text-sm font-black text-[#0F172A] dark:text-white">
                  تقرير كفاءة خوارزمية المطابقة الموزونة
                </h3>
                <p className="text-xs text-[#6C4F3D] dark:text-slate-400 leading-relaxed">
                  تحليل أداء عوامل الأوزان وتوزيع درجات التوافق المحققة
                </p>
                <div className="pt-1 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={Boolean(isExporting)}
                    onClick={() => handleExportReport('match_scores', 'excel', 'تقرير كفاءة خوارزمية المطابقة الموزونة')}
                    className="py-2.5 px-5 rounded-xl bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] hover:from-[#0369A1] hover:to-[#0284C7] text-white font-black text-xs transition shadow-md hover:shadow-sky-500/20 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {isExporting === 'match_scores' ? (
                      <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : null}
                    <span>تصدير Excel</span>
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(isExporting)}
                    onClick={() => handleExportReport('match_scores', 'pdf', 'تقرير كفاءة خوارزمية المطابقة الموزونة')}
                    className="py-2.5 px-4 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-[#0F172A] dark:text-white font-black text-xs transition cursor-pointer"
                  >
                    PDF
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(isExporting)}
                    onClick={() => handleExportReport('match_scores', 'csv', 'تقرير كفاءة خوارزمية المطابقة الموزونة')}
                    className="py-2.5 px-4 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-[#0F172A] dark:text-white font-black text-xs transition cursor-pointer"
                  >
                    CSV
                  </button>
                </div>
              </div>

              {/* Report 3: Universities & Specializations Demand */}
              <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl border border-[#E8DEC8] dark:border-slate-800 p-5 shadow-sm space-y-2 hover:border-[#38BDF8] transition">
                <h3 className="text-sm font-black text-[#0F172A] dark:text-white">
                  تقرير الجامعات والتخصصات الأكثر طلباً
                </h3>
                <p className="text-xs text-[#6C4F3D] dark:text-slate-400 leading-relaxed">
                  مؤشرات احتياج سوق العمل للتخصصات الأكاديمية وتوزيع الخريجين بالجامعات
                </p>
                <div className="pt-1 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={Boolean(isExporting)}
                    onClick={() => handleExportReport('specializations', 'csv', 'تقرير الجامعات والتخصصات الأكثر طلباً')}
                    className="py-2.5 px-5 rounded-xl bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] hover:from-[#0369A1] hover:to-[#0284C7] text-white font-black text-xs transition shadow-md hover:shadow-sky-500/20 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {isExporting === 'specializations' ? (
                      <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : null}
                    <span>تصدير CSV</span>
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(isExporting)}
                    onClick={() => handleExportReport('specializations', 'excel', 'تقرير الجامعات والتخصصات الأكثر طلباً')}
                    className="py-2.5 px-4 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-[#0F172A] dark:text-white font-black text-xs transition cursor-pointer"
                  >
                    Excel
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(isExporting)}
                    onClick={() => handleExportReport('specializations', 'pdf', 'تقرير الجامعات والتخصصات الأكثر طلباً')}
                    className="py-2.5 px-4 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-[#0F172A] dark:text-white font-black text-xs transition cursor-pointer"
                  >
                    PDF
                  </button>
                </div>
              </div>

              {/* Report 4: Required Market Skills */}
              <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl border border-[#E8DEC8] dark:border-slate-800 p-5 shadow-sm space-y-2 hover:border-[#38BDF8] transition">
                <h3 className="text-sm font-black text-[#0F172A] dark:text-white">
                  تقرير المهارات المطلوبة وتغطية السوق
                </h3>
                <p className="text-xs text-[#6C4F3D] dark:text-slate-400 leading-relaxed">
                  أكثر المهارات انتشاراً لدى الخريجين مقارنة بطلب الوظائف الفعلية
                </p>
                <div className="pt-1 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={Boolean(isExporting)}
                    onClick={() => handleExportReport('skills', 'excel', 'تقرير المهارات المطلوبة وتغطية السوق')}
                    className="py-2.5 px-5 rounded-xl bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] hover:from-[#0369A1] hover:to-[#0284C7] text-white font-black text-xs transition shadow-md hover:shadow-sky-500/20 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {isExporting === 'skills' ? (
                      <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : null}
                    <span>تصدير Excel</span>
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(isExporting)}
                    onClick={() => handleExportReport('skills', 'csv', 'تقرير المهارات المطلوبة وتغطية السوق')}
                    className="py-2.5 px-4 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-[#0F172A] dark:text-white font-black text-xs transition cursor-pointer"
                  >
                    CSV
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(isExporting)}
                    onClick={() => handleExportReport('skills', 'pdf', 'تقرير المهارات المطلوبة وتغطية السوق')}
                    className="py-2.5 px-4 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-[#0F172A] dark:text-white font-black text-xs transition cursor-pointer"
                  >
                    PDF
                  </button>
                </div>
              </div>

              {/* Report 5: Companies Verification & Job Counts */}
              <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl border border-[#E8DEC8] dark:border-slate-800 p-5 shadow-sm space-y-2 hover:border-[#38BDF8] transition">
                <h3 className="text-sm font-black text-[#0F172A] dark:text-white">
                  تقرير المنشآت والشركات وسجلات الاعتماد
                </h3>
                <p className="text-xs text-[#6C4F3D] dark:text-slate-400 leading-relaxed">
                  حالة السجلات التجارية للشركات المسجلة وعدد الشواغر المنشورة لكل منشأة
                </p>
                <div className="pt-1 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={Boolean(isExporting)}
                    onClick={() => handleExportReport('companies', 'excel', 'تقرير المنشآت والشركات وسجلات الاعتماد')}
                    className="py-2.5 px-5 rounded-xl bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] hover:from-[#0369A1] hover:to-[#0284C7] text-white font-black text-xs transition shadow-md hover:shadow-sky-500/20 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {isExporting === 'companies' ? (
                      <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : null}
                    <span>تصدير Excel</span>
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(isExporting)}
                    onClick={() => handleExportReport('companies', 'pdf', 'تقرير المنشآت والشركات وسجلات الاعتماد')}
                    className="py-2.5 px-4 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-[#0F172A] dark:text-white font-black text-xs transition cursor-pointer"
                  >
                    PDF
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(isExporting)}
                    onClick={() => handleExportReport('companies', 'csv', 'تقرير المنشآت والشركات وسجلات الاعتماد')}
                    className="py-2.5 px-4 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-[#0F172A] dark:text-white font-black text-xs transition cursor-pointer"
                  >
                    CSV
                  </button>
                </div>
              </div>

              {/* Report 6: Hiring Funnel (FR-21) */}
              <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl border border-[#E8DEC8] dark:border-slate-800 p-5 shadow-sm space-y-3 hover:border-[#10B981] transition">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-black text-[#0F172A] dark:text-white">
                      تقرير مسار الاختيار والتوظيف (Hiring Funnel)
                    </h3>
                    <p className="text-xs text-[#6C4F3D] dark:text-slate-400 leading-relaxed mt-1">
                      تحليل مراحل التحويل من التقديم إلى القائمة المختصرة والتعيين الفعلي
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                  <span className="px-2.5 py-1 rounded-lg bg-violet-100/80 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300">
                    قائمة مختصرة: {stats?.applications?.shortlisted ?? 0}
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-100/80 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300">
                    تم التعيين: {stats?.applications?.hired ?? 0}
                  </span>
                </div>
                <div className="pt-1 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={Boolean(isExporting)}
                    onClick={handlePreviewFunnelReport}
                    className="py-2 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs transition shadow-sm flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {isExporting === 'hiring_funnel_preview' ? (
                      <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : null}
                    <span>معاينة</span>
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(isExporting)}
                    onClick={() => handleExportReport('hiring_funnel', 'pdf', 'تقرير مسار الاختيار والتوظيف')}
                    className="py-2 px-4 rounded-xl bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] hover:from-[#0369A1] hover:to-[#0284C7] text-white font-black text-xs transition shadow-sm flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span>PDF</span>
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(isExporting)}
                    onClick={() => handleExportReport('hiring_funnel', 'excel', 'تقرير مسار الاختيار والتوظيف')}
                    className="py-2 px-4 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-[#0F172A] dark:text-white font-black text-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span>Excel</span>
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(isExporting)}
                    onClick={() => handleExportReport('hiring_funnel', 'csv', 'تقرير مسار الاختيار والتوظيف')}
                    className="py-2 px-4 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-[#0F172A] dark:text-white font-black text-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span>CSV</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Document Preview Modal */}
        {previewDoc && (
          <div className="fixed inset-0 z-50 bg-[#0F172A]/60 backdrop-blur-sm flex justify-center p-2 sm:p-4 overflow-y-auto overscroll-contain">
            <div className="glass-silk-card bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl rounded-2xl sm:rounded-3xl border border-[#E8DEC8] dark:border-slate-800 max-w-lg w-full max-h-[92dvh] my-auto overflow-y-auto overscroll-contain p-4 sm:p-7 shadow-2xl animate-scaleIn">
              <div className="flex items-center justify-between border-b border-[#E8DEC8] dark:border-slate-800 pb-3 mb-4">
                <div>
                  <h3 className="text-base font-black text-[#0F172A] dark:text-white">وثيقة السجل التجاري</h3>
                  <p className="text-xs text-[#6C4F3D] dark:text-slate-400">{previewDoc.companyName} ({previewDoc.crNumber})</p>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="w-8 h-8 rounded-full bg-[#FAF7F2] dark:bg-slate-800 border border-[#E8DEC8] dark:border-slate-700 hover:bg-[#E8DEC8]/30 dark:hover:bg-slate-700 text-[#6C4F3D] dark:text-slate-300 flex items-center justify-center text-xs font-bold transition cursor-pointer"
                >
                  ✕
                </button>
              </div>
              {(() => {
                const rawDocUrl = (previewDoc.url || '').trim()
                const docUrl = /^(https?:\/\/|\/)/i.test(rawDocUrl) ? rawDocUrl : ''
                const isImageDoc = /\.(png|jpe?g|webp|gif)(\?.*)?$/i.test(docUrl)
                if (!docUrl) {
                  return (
                    <div className="p-6 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-center space-y-2">
                      <div className="text-2xl">⚠️</div>
                      <p className="text-xs font-bold text-amber-900 dark:text-amber-200">
                        لم يتم إرفاق ملف وثيقة السجل التجاري لهذه المنشأة حتى الآن.
                      </p>
                      <p className="text-[11px] text-amber-800/80 dark:text-amber-300/80">
                        لا يمكن اعتماد المنشأة قبل رفع صورة أو ملف PDF للسجل التجاري ({previewDoc.crNumber || 'غير محدد'}).
                      </p>
                    </div>
                  )
                }
                return (
                  <div className="space-y-3">
                    {isImageDoc ? (
                      <div className="rounded-2xl overflow-hidden border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800/60 p-2 flex items-center justify-center">
                        <img
                          src={docUrl}
                          alt={`وثيقة السجل التجاري - ${previewDoc.companyName}`}
                          className="max-h-80 w-full object-contain rounded-xl"
                        />
                      </div>
                    ) : (
                      <iframe
                        src={docUrl}
                        title={`معاينة السجل التجاري - ${previewDoc.companyName}`}
                        className="w-full h-80 rounded-2xl border border-[#E8DEC8] dark:border-slate-700 bg-white"
                      />
                    )}
                    <div className="flex items-center justify-between gap-3 px-1">
                      <span className="text-[11px] font-mono text-[#6C4F3D] dark:text-slate-400 truncate" dir="ltr">
                        {docUrl.split('/').pop()}
                      </span>
                      <a
                        href={docUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs font-black text-[#0284C7] dark:text-[#38BDF8] hover:underline shrink-0"
                      >
                        فتح / تحميل الوثيقة الأصلية ↗
                      </a>
                    </div>
                  </div>
                )
              })()}
              <div className="mt-4 pt-3 border-t border-[#E8DEC8] dark:border-slate-800 flex justify-end">
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] text-white font-black text-xs cursor-pointer shadow-md hover:shadow-sky-500/20"
                >
                  إغلاق المعاينة
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Report Preview Modal */}
        {activeReport && (
          <div className="fixed inset-0 z-50 bg-[#0F172A]/60 backdrop-blur-sm flex justify-center p-2 sm:p-4 overflow-y-auto overscroll-contain">
            <div className="glass-silk-card bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl rounded-2xl sm:rounded-3xl border border-[#E8DEC8] dark:border-slate-800 max-w-2xl w-full max-h-[90dvh] my-auto overflow-y-auto overscroll-contain p-4 sm:p-7 shadow-2xl animate-scaleIn">
              <div className="flex items-center justify-between border-b border-[#E8DEC8] dark:border-slate-800 pb-3 mb-4">
                <div>
                  <h3 className="text-base font-black text-[#0F172A] dark:text-white">{activeReport.title}</h3>
                  <p className="text-xs text-[#6C4F3D] dark:text-slate-400">معاينة مباشرة للبيانات المستخرجة من المنصة</p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveReport(null)}
                  className="w-8 h-8 rounded-full bg-[#FAF7F2] dark:bg-slate-800 border border-[#E8DEC8] dark:border-slate-700 hover:bg-[#E8DEC8]/30 dark:hover:bg-slate-700 text-[#6C4F3D] dark:text-slate-300 flex items-center justify-center text-xs font-bold transition cursor-pointer"
                >
                  ✕
                </button>
              </div>
              <pre className="p-4 rounded-2xl bg-[#FAF7F2] dark:bg-slate-800/60 border border-[#E8DEC8] dark:border-slate-700 text-[#0F172A] dark:text-white font-mono text-xs overflow-x-auto max-h-96">
                {JSON.stringify(activeReport.data, null, 2)}
              </pre>
              <div className="mt-4 pt-3 border-t border-[#E8DEC8] dark:border-slate-800 flex justify-end">
                <button
                  type="button"
                  onClick={() => setActiveReport(null)}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] text-white font-black text-xs cursor-pointer shadow-md hover:shadow-sky-500/20"
                >
                  إغلاق
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Admin Company Reject Modal (Screen 16) */}
        <AdminCompanyRejectModal
          isOpen={Boolean(rejectModalCompany)}
          onClose={() => setRejectModalCompany(null)}
          company={rejectModalCompany}
          onConfirmReject={handleConfirmReject}
          isSubmitting={isRejecting}
        />
      </main>
    </div>
  )
}

