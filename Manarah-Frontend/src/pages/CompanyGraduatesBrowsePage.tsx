import React, { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Navbar } from '../components/Navbar'
import { LoadingState } from '../components/LoadingState'
import { EmptyState } from '../components/EmptyState'
import { api } from '../services/api'
import { useMajors } from '../hooks/useMajors'
import { getEmbedVideoInfo, getVideoSourceUrl } from '../utils/video'
import type { GraduateDirectoryItem } from '../types'
import { getErrorMessage } from '../types'

const QUAL_LABELS: Record<string, string> = {
  DIPLOMA: 'دبلوم',
  BACHELOR: 'بكالوريوس',
  MASTER: 'ماجستير',
  DOCTORATE: 'دكتوراه',
}

export const CompanyGraduatesBrowsePage: React.FC = () => {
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
          <Link
            to="/company/jobs/new"
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] text-white text-xs font-black shadow-sm hover:brightness-105 transition self-start md:self-center"
          >
            + نشر وظيفة جديدة
          </Link>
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
            <option value="DIPLOMA">دبلوم</option>
            <option value="BACHELOR">بكالوريوس</option>
            <option value="MASTER">ماجستير</option>
            <option value="DOCTORATE">دكتوراه</option>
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
                          src={grad.profile_image}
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
                          {grad.specialization || grad.major || 'تقنية معلومات'}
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
      {selectedGrad && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setSelectedGrad(null)}
        >
          <div
            className="bg-white/95 dark:bg-slate-900/95 rounded-3xl max-w-3xl w-full max-h-[88vh] overflow-y-auto p-6 sm:p-7 border border-[#E8DEC8] dark:border-slate-800 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#E8DEC8] dark:border-slate-800 pb-4">
              <div>
                <h2 className="text-lg font-black text-[#0F172A] dark:text-white">
                  {selectedGrad.full_name || selectedGrad.name}
                </h2>
                <p className="text-xs font-bold text-[#0284C7] dark:text-[#38BDF8]">
                  {selectedGrad.specialization || selectedGrad.major} • {selectedGrad.university}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedGrad(null)}
                className="w-8 h-8 rounded-full bg-[#FAF7F2] dark:bg-slate-800 border border-[#E8DEC8] dark:border-slate-700 text-xs font-black cursor-pointer"
              >
                ✕
              </button>
            </div>

            {isLoadingDetail ? (
              <LoadingState message="جاري تحميل التفاصيل..." />
            ) : (
              <>
                {selectedGrad.bio && (
                  <p className="text-xs leading-relaxed text-[#475569] dark:text-slate-300 bg-[#FAF7F2] dark:bg-slate-800/50 p-4 rounded-2xl">
                    {selectedGrad.bio}
                  </p>
                )}

                {selectedGrad.cv_url && (
                  <a
                    href={selectedGrad.cv_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#E0F2FE] dark:bg-sky-950/60 text-[#0284C7] dark:text-[#38BDF8] text-xs font-black"
                  >
                    <span>📄 فتح السيرة الذاتية (CV) ↗</span>
                  </a>
                )}

                {/* Experiences / Internships */}
                {selectedGrad.experiences && selectedGrad.experiences.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-xs font-black text-[#0F172A] dark:text-white">الخبرات والتدريب الميداني</h3>
                    <div className="space-y-2">
                      {selectedGrad.experiences.map((exp, idx) => (
                        <div key={exp.id || idx} className="p-3 rounded-2xl bg-[#FAF7F2] dark:bg-slate-800/60 border border-[#E8DEC8] dark:border-slate-700 text-xs flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span className="font-black">{exp.job_title}</span> — <span>{exp.company_name}</span>
                            <span className="ms-2 text-[10px] font-bold text-[#0284C7]">
                              ({exp.experience_type === 'INTERNSHIP' ? 'تدريب ميداني' : 'عمل وظيفي'} • {exp.months_count ?? exp.duration_months ?? 0} شهر)
                            </span>
                          </div>
                          {exp.certificate_url && (
                            <a href={exp.certificate_url} target="_blank" rel="noreferrer" className="text-emerald-600 dark:text-emerald-400 font-black hover:underline">
                              عرض الشهادة ↗
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Projects */}
                {selectedGrad.projects && selectedGrad.projects.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-xs font-black text-[#0F172A] dark:text-white">المشاريع البرمجية</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {selectedGrad.projects.map((p, idx) => (
                        <div key={p.id || idx} className="p-3.5 rounded-2xl bg-[#FAF7F2] dark:bg-slate-800/60 border border-[#E8DEC8] dark:border-slate-700 space-y-2 text-xs">
                          {p.image_url && (
                            <img src={p.image_url} alt={p.title} className="w-full h-28 object-cover rounded-xl border border-[#E8DEC8] dark:border-slate-700" />
                          )}
                          <div className="font-black">{p.title}</div>
                          <p className="text-[11px] text-[#64748B] dark:text-slate-400 line-clamp-2">{p.description}</p>
                          <div className="flex flex-wrap gap-2 text-[11px] font-bold">
                            {p.github_url && (
                              <a href={p.github_url} target="_blank" rel="noreferrer" className="text-[#0284C7] hover:underline">GitHub ↗</a>
                            )}
                            {p.project_url && (
                              <a href={p.project_url} target="_blank" rel="noreferrer" className="text-emerald-600 hover:underline">معاينة حية ↗</a>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Video */}
                {selectedGrad.video_cv_url && selectedGrad.video_visibility !== 'PRIVATE' && (
                  <div className="space-y-2">
                    <h3 className="text-xs font-black text-[#0F172A] dark:text-white">الفيديو التعريفي الاختياري</h3>
                    {(() => {
                      const embedInfo = getEmbedVideoInfo(selectedGrad.video_cv_url)
                      if (embedInfo?.type === 'iframe') {
                        return (
                          <iframe
                            src={embedInfo.src}
                            title="Video CV"
                            className="w-full h-56 rounded-2xl border border-[#E8DEC8] dark:border-slate-700"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                            allowFullScreen
                          />
                        )
                      }
                      return (
                        <video
                          controls
                          src={embedInfo?.src || getVideoSourceUrl(selectedGrad.video_cv_url)}
                          className="w-full max-h-64 rounded-2xl bg-black"
                        />
                      )
                    })()}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default CompanyGraduatesBrowsePage
