import React, { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Navbar } from '../components/Navbar'
import { LoadingState } from '../components/LoadingState'
import { EmptyState } from '../components/EmptyState'
import { api } from '../services/api'
import { useProfile } from '../context/ProfileContext'
import { useMajors } from '../hooks/useMajors'
import {
  GraduateDirectoryDetailModal,
  resolveMediaAssetUrl,
} from '../components/company/GraduateDirectoryDetailModal'
import type { GraduateDirectoryItem } from '../types'
import { getErrorMessage } from '../types'
import { QUALIFICATION_LABELS as QUAL_LABELS, QUALIFICATION_OPTIONS } from '../utils/qualifications'

export const CompanyGraduatesBrowsePage: React.FC = () => {
  const { companyStatus } = useProfile()
  const { majorNames } = useMajors()
  const [graduates, setGraduates] = useState<GraduateDirectoryItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [isPendingVerification, setIsPendingVerification] = useState(false)

  const [search, setSearch] = useState('')
  const [specialization, setSpecialization] = useState('')
  const [qualification, setQualification] = useState('')
  const [university, setUniversity] = useState('')

  const [selectedGrad, setSelectedGrad] = useState<GraduateDirectoryItem | null>(null)
  const [isLoadingDetail, setIsLoadingDetail] = useState(false)

  const fetchGraduates = useCallback(async () => {
    try {
      setIsLoading(true)
      setErrorMsg(null)
      setIsPendingVerification(false)
      const list = await api.getGraduates({
        search: search.trim() || undefined,
        specialization: specialization || undefined,
        qualification: qualification || undefined,
        university: university.trim() || undefined,
      })
      setGraduates(list)
    } catch (err) {
      const status = (err as { status?: number })?.status
      if (status === 403) {
        setIsPendingVerification(true)
      }
      setErrorMsg(getErrorMessage(err, 'تعذر تحميل قائمة الخريجين.'))
    } finally {
      setIsLoading(false)
    }
  }, [search, specialization, qualification, university])

  useEffect(() => {
    fetchGraduates()
  }, [fetchGraduates])

  const openDetailModal = async (grad: GraduateDirectoryItem) => {
    setSelectedGrad(grad)
    try {
      setIsLoadingDetail(true)
      const full = await api.getGraduateById(grad.id)
      setSelectedGrad(full)
    } catch {
      // keep summary item if detailed call fails
    } finally {
      setIsLoadingDetail(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#FDFBF7] dark:bg-[#0B1120] font-['Cairo'] text-[#0F172A] dark:text-slate-100 flex flex-col transition-colors duration-300" dir="rtl">
      <Navbar />

      <main className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 space-y-6 flex-1">
        {/* Header */}
        <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl p-6 sm:p-8 border border-[#E8DEC8] dark:border-slate-800 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="inline-block px-3 py-1 rounded-full bg-[#E0F2FE] dark:bg-sky-950/60 border border-[#BAE6FD] dark:border-sky-800 text-[#0284C7] dark:text-[#38BDF8] text-[11px] font-black mb-2">
              استكشاف الكفاءات التقنية (US-07)
            </span>
            <h1 className="text-xl sm:text-2xl font-black text-[#0F172A] dark:text-white">
              استعراض والبحث في ملفات الخريجين
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400 mt-1">
              استكشف ملفات الخريجين المؤهلين ومشاريعهم وتدريبهم الميداني وشهاداتهم الموثقة في المنصة.
            </p>
          </div>
          {companyStatus === 'APPROVED' && (
            <Link
              to="/company/jobs/new"
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] text-white text-xs font-black shadow-sm hover:brightness-105 transition self-start md:self-center"
            >
              + نشر وظيفة جديدة
            </Link>
          )}
        </div>

        {/* Filters */}
        <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl p-5 border border-[#E8DEC8] dark:border-slate-800 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث بالاسم أو النبذة..."
            className="px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-xs font-semibold focus:outline-none focus:border-[#38BDF8]"
          />
          <select
            value={specialization}
            onChange={(e) => setSpecialization(e.target.value)}
            className="px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-xs font-bold focus:outline-none focus:border-[#38BDF8]"
          >
            <option value="">جميع التخصصات</option>
            {majorNames.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <select
            value={qualification}
            onChange={(e) => setQualification(e.target.value)}
            className="px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-xs font-bold focus:outline-none focus:border-[#38BDF8]"
          >
            <option value="">جميع المؤهلات</option>
            {QUALIFICATION_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={university}
            onChange={(e) => setUniversity(e.target.value)}
            placeholder="تصفية بالجامعة..."
            className="px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-xs font-semibold focus:outline-none focus:border-[#38BDF8]"
          />
        </div>

        {/* Results */}
        {isLoading ? (
          <LoadingState message="جاري تحميل ملفات الخريجين..." />
        ) : isPendingVerification ? (
          <div className="glass-silk-card bg-amber-50/90 dark:bg-amber-950/30 rounded-3xl p-8 border border-amber-200 dark:border-amber-800 text-center space-y-3">
            <div className="text-3xl">🛡️</div>
            <h2 className="text-base font-black text-amber-900 dark:text-amber-200">
              استعراض ملفات الخريجين متاح للشركات المعتمدة فقط
            </h2>
            <p className="text-xs text-amber-800 dark:text-amber-300">{errorMsg}</p>
            <Link
              to="/company/status"
              className="inline-block px-5 py-2.5 rounded-xl bg-amber-600 text-white text-xs font-black"
            >
              متابعة حالة اعتماد الشركة ←
            </Link>
          </div>
        ) : errorMsg ? (
          <div className="p-6 rounded-3xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-xs font-bold text-center">
            {errorMsg}
          </div>
        ) : graduates.length === 0 ? (
          <EmptyState
            title="لا يوجد خريجون مطابقون للبحث"
            description="جرّب تخفيف الفلاتر أو مسح حقل البحث لاستعراض كافة الخريجين."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {graduates.map((grad) => {
              const displayName = grad.full_name || grad.name || 'خريج منارة'
              const techSkills = (grad.skills || []).filter((s) => s.skill_category === 'TECHNICAL')
              return (
                <div
                  key={grad.id}
                  className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl p-5 border border-[#E8DEC8] dark:border-slate-800 shadow-sm hover:border-[#38BDF8] transition flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      {grad.profile_image ? (
                        <img
                          src={resolveMediaAssetUrl(grad.profile_image)}
                          alt={displayName}
                          className="w-12 h-12 rounded-2xl object-cover border border-[#E8DEC8] dark:border-slate-700 shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#0284C7] to-[#38BDF8] text-white font-black text-base flex items-center justify-center shrink-0">
                          {displayName.trim().charAt(0)}
                        </div>
                      )}
                      <div className="min-w-0">
                        <h3 className="text-sm font-black text-[#0F172A] dark:text-white truncate">{displayName}</h3>
                        <p className="text-[11px] font-bold text-[#0284C7] dark:text-[#38BDF8] truncate">
                          {grad.specialization || grad.major || 'غير محدد'}
                        </p>
                        <p className="text-[11px] text-[#64748B] dark:text-slate-400 truncate">
                          {grad.university || 'جامعة غير محددة'} • {QUAL_LABELS[grad.qualification_level || 'BACHELOR'] || grad.qualification_level}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
                      <span className="px-2.5 py-1 rounded-lg bg-[#FAF7F2] dark:bg-slate-800 border border-[#E8DEC8] dark:border-slate-700">
                        خبرة وتدريب: {grad.total_experience_months ?? 0} شهر
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-[#FAF7F2] dark:bg-slate-800 border border-[#E8DEC8] dark:border-slate-700">
                        مشاريع: {grad.projects?.length ?? 0}
                      </span>
                      {grad.video_cv_url && grad.video_visibility !== 'PRIVATE' && (
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                          🎬 فيديو تعريفي
                        </span>
                      )}
                    </div>

                    {techSkills.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {techSkills.slice(0, 5).map((sk) => (
                          <span
                            key={sk.id}
                            className="px-2 py-0.5 rounded-full bg-[#E0F2FE]/80 dark:bg-sky-950/60 text-[#0284C7] dark:text-[#38BDF8] text-[10px] font-bold"
                          >
                            {sk.skill_name}
                          </span>
                        ))}
                        {techSkills.length > 5 && (
                          <span className="text-[10px] font-bold text-[#64748B]">+{techSkills.length - 5}</span>
                        )}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => openDetailModal(grad)}
                    className="w-full py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-slate-800 hover:bg-[#0284C7] hover:text-white border border-[#E8DEC8] dark:border-slate-700 text-xs font-black transition cursor-pointer"
                  >
                    استعراض الملف الكامل والمشاريع ←
                  </button>
                </div>
              )
            })}
          </div>
        )}
      </main>

      {/* Graduate Detail Modal */}
      <GraduateDirectoryDetailModal
        graduate={selectedGrad}
        isLoadingDetail={isLoadingDetail}
        onClose={() => setSelectedGrad(null)}
      />
    </div>
  )
}

export default CompanyGraduatesBrowsePage
