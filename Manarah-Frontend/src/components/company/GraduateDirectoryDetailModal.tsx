import React, { useEffect } from 'react'
import { API_BASE_URL } from '../../services/api'
import { getQualificationLabel } from '../../utils/qualifications'
import { getEmbedVideoInfo, getVideoSourceUrl } from '../../utils/video'
import type { GraduateDirectoryItem } from '../../types'

const PROFICIENCY_LABELS: Record<string, string> = {
  BEGINNER: 'مبتدئ',
  INTERMEDIATE: 'متوسط',
  ADVANCED: 'متقدم',
  EXPERT: 'خبير',
}

export function resolveMediaAssetUrl(rawUrl?: string | null): string {
  const cleaned = String(rawUrl || '').trim()
  if (!cleaned) return ''
  const lower = cleaned.toLowerCase()
  if (lower.startsWith('javascript:') || lower.startsWith('data:') || lower.startsWith('vbscript:')) {
    return ''
  }
  if (cleaned.startsWith('http://') || cleaned.startsWith('https://')) {
    return cleaned
  }
  if (cleaned.startsWith('/')) {
    const apiOrigin = API_BASE_URL.startsWith('http')
      ? API_BASE_URL.replace(/\/api\/?$/, '')
      : ''
    return apiOrigin ? `${apiOrigin}${cleaned}` : cleaned
  }
  return cleaned
}

interface GraduateDirectoryDetailModalProps {
  graduate: GraduateDirectoryItem | null
  isLoadingDetail?: boolean
  onClose: () => void
}

export const GraduateDirectoryDetailModal: React.FC<GraduateDirectoryDetailModalProps> = ({
  graduate,
  isLoadingDetail = false,
  onClose,
}) => {
  useEffect(() => {
    if (!graduate) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [graduate, onClose])

  if (!graduate) return null

  const displayName = graduate.full_name || graduate.name || 'خريج منارة'
  const avatarUrl = resolveMediaAssetUrl(graduate.profile_image)
  const cvUrl = resolveMediaAssetUrl(graduate.cv_url || graduate.cv_file_url || graduate.cv_file)
  const githubUrl = resolveMediaAssetUrl(graduate.github_url)
  const linkedinUrl = resolveMediaAssetUrl(graduate.linkedin_url)

  const contactEmail = (graduate.email || graduate.user_email || '').trim()
  const contactPhone = (graduate.phone || graduate.user_phone || '').trim()
  const hasUnlockedContact = Boolean(contactEmail || contactPhone)

  const skills = graduate.skills || []
  const techSkills = skills.filter((s) => s.skill_category === 'TECHNICAL')
  const softSkills = skills.filter((s) => s.skill_category === 'SOFT')

  const qualifications = graduate.qualifications || []
  const experiences = graduate.experiences || []
  const projects = graduate.projects || []

  const totalMonths = graduate.total_experience_months ?? 0
  const workMonths = graduate.work_experience_months ?? 0
  const internshipMonths = graduate.internship_months ?? 0

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-md flex justify-center p-2 sm:p-4 overflow-y-auto overscroll-contain"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`الملف المهني الكامل للخريج ${displayName}`}
    >
      <div
        className="glass-silk-card bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl rounded-2xl sm:rounded-3xl max-w-4xl w-full max-h-[92dvh] my-auto flex flex-col overflow-hidden border border-[#E8DEC8] dark:border-slate-800 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Pinned Header */}
        <div className="shrink-0 px-4 sm:px-7 pt-4 sm:pt-6 pb-4 border-b border-[#E8DEC8] dark:border-slate-800 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={displayName}
                className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl object-cover border border-[#E8DEC8] dark:border-slate-700 shrink-0 shadow-sm"
              />
            ) : (
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] text-white font-black text-xl flex items-center justify-center shrink-0 shadow-sm">
                {displayName.trim().charAt(0)}
              </div>
            )}

            <div className="min-w-0 space-y-1.5">
              <h2 className="text-base sm:text-xl font-black text-[#0F172A] dark:text-white truncate">
                {displayName}
              </h2>
              <p className="text-xs font-bold text-[#0284C7] dark:text-[#38BDF8]">
                {graduate.specialization || graduate.major || 'تقنية معلومات'} • {graduate.university || 'جامعة غير محددة'}
              </p>

              {/* Academic & Profile Meta Badges */}
              <div className="flex flex-wrap gap-1.5 text-[11px] font-bold pt-0.5">
                {graduate.qualification_level && (
                  <span className="px-2.5 py-0.5 rounded-lg bg-[#E0F2FE] dark:bg-sky-950/60 text-[#0284C7] dark:text-sky-300 border border-[#BAE6FD] dark:border-sky-800">
                    {getQualificationLabel(graduate.qualification_level)}
                  </span>
                )}
                {graduate.city && (
                  <span className="px-2.5 py-0.5 rounded-lg bg-[#FAF7F2] dark:bg-slate-800 text-[#475569] dark:text-slate-300 border border-[#E8DEC8] dark:border-slate-700">
                    📍 {graduate.city}
                  </span>
                )}
                {graduate.graduation_year && (
                  <span className="px-2.5 py-0.5 rounded-lg bg-[#FAF7F2] dark:bg-slate-800 text-[#475569] dark:text-slate-300 border border-[#E8DEC8] dark:border-slate-700">
                    🎓 دفعة <bdi dir="ltr">{graduate.graduation_year}</bdi>
                  </span>
                )}
                {graduate.gpa && (
                  <span className="px-2.5 py-0.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                    المعدل: <bdi dir="ltr">{graduate.gpa}</bdi>
                  </span>
                )}
                <span className="px-2.5 py-0.5 rounded-lg bg-[#FAF7F2] dark:bg-slate-800 text-[#0F172A] dark:text-slate-200 border border-[#E8DEC8] dark:border-slate-700">
                  الخبرة والتدريب: <bdi dir="ltr">{totalMonths}</bdi> شهر ({workMonths} عمل + {internshipMonths} تدريب)
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة الملف المهني"
            className="w-8 h-8 rounded-full bg-[#FAF7F2] dark:bg-slate-800 border border-[#E8DEC8] dark:border-slate-700 text-xs font-black hover:bg-slate-200 dark:hover:bg-slate-700 transition cursor-pointer shrink-0"
          >
            ✕
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 sm:px-7 py-5 space-y-5">
          {isLoadingDetail && (
            <div className="px-3.5 py-2 rounded-xl bg-[#E0F2FE]/70 dark:bg-sky-950/40 border border-[#BAE6FD] dark:border-sky-800 text-[#0284C7] dark:text-sky-300 text-[11px] font-bold flex items-center gap-2">
              <span className="w-3.5 h-3.5 border-2 border-[#0284C7] border-t-transparent rounded-full animate-spin shrink-0" />
              <span>جاري مزامنة أحدث تفاصيل الملف من الخادم...</span>
            </div>
          )}

          {/* Quick Links Row: CV + GitHub + LinkedIn */}
          <div className="flex flex-wrap items-center gap-2.5">
            {cvUrl ? (
              <a
                href={cvUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-[#0284C7] to-[#0EA5E9] hover:from-[#0369A1] hover:to-[#0284C7] text-white text-xs font-black shadow-xs transition"
              >
                <span>📄 فتح السيرة الذاتية (CV) ↗</span>
              </a>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAF7F2] dark:bg-slate-800/70 border border-[#E8DEC8] dark:border-slate-700 text-[11px] font-semibold text-[#64748B] dark:text-slate-400">
                📄 لم تُرفق سيرة ذاتية بعد
              </span>
            )}

            {githubUrl && (
              <a
                href={githubUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FAF7F2] dark:bg-slate-800 hover:border-[#0284C7] border border-[#E8DEC8] dark:border-slate-700 text-[#0F172A] dark:text-white text-xs font-black transition"
              >
                <span>GitHub</span>
                <span className="text-[#0284C7]">↗</span>
              </a>
            )}

            {linkedinUrl && (
              <a
                href={linkedinUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E0F2FE]/60 dark:bg-sky-950/50 hover:bg-[#E0F2FE] border border-[#BAE6FD] dark:border-sky-800 text-[#0284C7] dark:text-sky-300 text-xs font-black transition"
              >
                <span>LinkedIn</span>
                <span>↗</span>
              </a>
            )}
          </div>

          {/* Contact Privacy Banner / Direct Contact */}
          {hasUnlockedContact ? (
            <div className="p-3.5 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/70 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="font-black text-emerald-800 dark:text-emerald-300">
                ✓ بيانات التواصل المباشر (متاحة لوجود قبول أو تعيين):
              </div>
              <div className="flex flex-wrap items-center gap-3 font-bold text-[#0F172A] dark:text-white" dir="ltr">
                {contactEmail && (
                  <a href={`mailto:${contactEmail}`} className="text-[#0284C7] dark:text-[#38BDF8] hover:underline">
                    {contactEmail}
                  </a>
                )}
                {contactPhone && (
                  <a href={`tel:${contactPhone}`} className="text-emerald-700 dark:text-emerald-300 hover:underline">
                    {contactPhone}
                  </a>
                )}
              </div>
            </div>
          ) : (
            <div className="p-3 rounded-2xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-800/50 text-[11px] font-bold text-amber-800 dark:text-amber-300">
              🔒 بيانات التواصل المباشر (البريد والهاتف) محمية وتُفتح تلقائياً عند قبول طلب المتقدم (ACCEPTED / HIRED).
            </div>
          )}

          {/* Bio */}
          {graduate.bio && (
            <div className="space-y-1.5">
              <h3 className="text-xs font-black text-[#0F172A] dark:text-white">النبذة التعريفية</h3>
              <p className="text-xs leading-relaxed text-[#475569] dark:text-slate-300 bg-[#FAF7F2] dark:bg-slate-800/50 p-4 rounded-2xl border border-[#E8DEC8]/70 dark:border-slate-700/60 whitespace-pre-line">
                {graduate.bio}
              </p>
            </div>
          )}

          {/* Skills Section (Technical & Soft + Proficiency) */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-black text-[#0F172A] dark:text-white">
                المهارات المسجلة (<bdi dir="ltr">{skills.length}</bdi>)
              </h3>
              {skills.length > 0 && (
                <span className="text-[11px] font-bold text-[#64748B] dark:text-slate-400">
                  تقنية: <bdi dir="ltr">{techSkills.length}</bdi> • ناعمة: <bdi dir="ltr">{softSkills.length}</bdi>
                </span>
              )}
            </div>

            {skills.length > 0 ? (
              <div className="space-y-2.5 p-4 rounded-2xl bg-[#FAF7F2] dark:bg-slate-800/50 border border-[#E8DEC8] dark:border-slate-700/70">
                {techSkills.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-black text-[#0284C7] dark:text-[#38BDF8]">المهارات التقنية</div>
                    <div className="flex flex-wrap gap-2">
                      {techSkills.map((sk) => (
                        <span
                          key={sk.id}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white dark:bg-slate-900 border border-[#BAE6FD] dark:border-sky-800/70 text-xs font-bold text-[#0F172A] dark:text-white"
                        >
                          <span>{sk.skill_name}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-[#E0F2FE] dark:bg-sky-950/70 text-[#0284C7] dark:text-sky-300 font-bold">
                            {PROFICIENCY_LABELS[sk.proficiency_level] || sk.proficiency_level_display || sk.proficiency_level}
                          </span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {softSkills.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <div className="text-[11px] font-black text-emerald-700 dark:text-emerald-400">المهارات الناعمة</div>
                    <div className="flex flex-wrap gap-2">
                      {softSkills.map((sk) => (
                        <span
                          key={sk.id}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800/60 text-xs font-bold text-[#0F172A] dark:text-white"
                        >
                          <span>{sk.skill_name}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-bold">
                            {PROFICIENCY_LABELS[sk.proficiency_level] || sk.proficiency_level_display || sk.proficiency_level}
                          </span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-[#64748B] dark:text-slate-400 bg-[#FAF7F2] dark:bg-slate-800/40 p-3.5 rounded-2xl border border-[#E8DEC8]/70 dark:border-slate-700/50">
                لم يضف الخريج مهارات في ملفه بعد.
              </p>
            )}
          </div>

          {/* Academic Qualifications */}
          <div className="space-y-2">
            <h3 className="text-xs font-black text-[#0F172A] dark:text-white">المؤهلات العلمية</h3>
            {qualifications.length > 0 ? (
              <div className={`grid grid-cols-1 ${qualifications.length > 1 ? 'sm:grid-cols-2' : ''} gap-2.5`}>
                {qualifications.map((q, idx) => (
                  <div
                    key={q.id || idx}
                    className="p-3.5 rounded-2xl bg-[#FAF7F2] dark:bg-slate-800/60 border border-[#E8DEC8] dark:border-slate-700 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-black text-[#0F172A] dark:text-white">
                        {getQualificationLabel(q.degree)} {q.major_name || ''}
                      </div>
                      <div className="text-[11px] text-[#64748B] dark:text-slate-400 mt-0.5">
                        {q.university} • دفعة <bdi dir="ltr">{q.graduation_year}</bdi>
                      </div>
                    </div>
                    {q.gpa && (
                      <span className="font-mono font-black text-[#0284C7] dark:text-sky-300 shrink-0" dir="ltr">
                        {q.gpa}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-3.5 rounded-2xl bg-[#FAF7F2] dark:bg-slate-800/50 border border-[#E8DEC8] dark:border-slate-700 text-xs flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-black text-[#0F172A] dark:text-white">
                    {getQualificationLabel(graduate.qualification_level)} {graduate.specialization || graduate.major || ''}
                  </span>
                  <span className="text-[#64748B] dark:text-slate-400 ms-2">
                    ({graduate.university || 'جامعة غير محددة'}
                    {graduate.graduation_year ? ` • ${graduate.graduation_year}` : ''})
                  </span>
                </div>
                {graduate.gpa && (
                  <span className="font-mono font-black text-[#0284C7] dark:text-sky-300" dir="ltr">
                    {graduate.gpa}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Experiences / Internships */}
          <div className="space-y-2">
            <h3 className="text-xs font-black text-[#0F172A] dark:text-white">الخبرات والتدريب الميداني</h3>
            {experiences.length > 0 ? (
              <div className="space-y-2.5">
                {experiences.map((exp, idx) => {
                  const certUrl = resolveMediaAssetUrl(exp.certificate_url)
                  return (
                    <div
                      key={exp.id || idx}
                      className="p-3.5 rounded-2xl bg-[#FAF7F2] dark:bg-slate-800/60 border border-[#E8DEC8] dark:border-slate-700 text-xs space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-black text-[#0F172A] dark:text-white">{exp.job_title}</span> —{' '}
                          <span className="text-[#475569] dark:text-slate-300">{exp.company_name}</span>
                          <span className="ms-2 text-[10px] font-bold text-[#0284C7] dark:text-[#38BDF8]">
                            ({exp.experience_type === 'INTERNSHIP' ? 'تدريب ميداني' : 'عمل وظيفي'} •{' '}
                            <bdi dir="ltr">{exp.months_count ?? exp.duration_months ?? 0}</bdi> شهر)
                          </span>
                        </div>
                        {certUrl && (
                          <a
                            href={certUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-emerald-600 dark:text-emerald-400 font-black hover:underline shrink-0"
                          >
                            عرض الشهادة ↗
                          </a>
                        )}
                      </div>
                      {exp.description && (
                        <p className="text-[11px] text-[#64748B] dark:text-slate-400 leading-relaxed whitespace-pre-line">
                          {exp.description}
                        </p>
                      )}
                    </div>
                  )
                })}
              </div>
            ) : (
              <p className="text-xs text-[#64748B] dark:text-slate-400 bg-[#FAF7F2] dark:bg-slate-800/40 p-3.5 rounded-2xl border border-[#E8DEC8]/70 dark:border-slate-700/50">
                لم تُضف سجلات خبرات عملية أو تدريب ميداني بعد.
              </p>
            )}
          </div>

          {/* Projects */}
          <div className="space-y-2">
            <h3 className="text-xs font-black text-[#0F172A] dark:text-white">
              المشاريع البرمجية (<bdi dir="ltr">{projects.length}</bdi>)
            </h3>
            {projects.length > 0 ? (
              <div className={`grid grid-cols-1 ${projects.length > 1 ? 'sm:grid-cols-2' : ''} gap-3`}>
                {projects.map((p, idx) => {
                  const projectImage = resolveMediaAssetUrl(p.image_url)
                  const projectGithub = resolveMediaAssetUrl(p.github_url)
                  const projectDemo = resolveMediaAssetUrl(p.project_url)
                  const techList = String(p.technologies || '')
                    .split(',')
                    .map((t) => t.trim())
                    .filter(Boolean)

                  return (
                    <div
                      key={p.id || idx}
                      className="p-4 rounded-2xl bg-[#FAF7F2] dark:bg-slate-800/60 border border-[#E8DEC8] dark:border-slate-700 space-y-2.5 text-xs flex flex-col justify-between"
                    >
                      <div className="space-y-2">
                        {projectImage && (
                          <a href={projectImage} target="_blank" rel="noreferrer" className="block">
                            <img
                              src={projectImage}
                              alt={p.title}
                              className="w-full h-36 object-cover rounded-xl border border-[#E8DEC8] dark:border-slate-700"
                            />
                          </a>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="font-black text-sm text-[#0F172A] dark:text-white">{p.title}</div>
                          <div className="flex items-center gap-1.5">
                            {p.is_graduation_project && (
                              <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300/70 dark:border-amber-800 text-[10px] font-black">
                                🎓 مشروع التخرج
                              </span>
                            )}
                            {p.project_date && (
                              <span className="text-[10px] font-mono text-[#64748B] dark:text-slate-400" dir="ltr">
                                {p.project_date}
                              </span>
                            )}
                          </div>
                        </div>

                        {p.description && (
                          <p className="text-[11px] text-[#475569] dark:text-slate-300 leading-relaxed whitespace-pre-line">
                            {p.description}
                          </p>
                        )}

                        {techList.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-0.5">
                            {techList.map((tech, tIdx) => (
                              <span
                                key={`${tech}-${tIdx}`}
                                className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-[#E8DEC8] dark:border-slate-700 text-[10px] font-bold text-[#0284C7] dark:text-[#38BDF8]"
                              >
                                {tech}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      {(projectGithub || projectDemo) && (
                        <div className="flex flex-wrap gap-3 text-[11px] font-black pt-1 border-t border-[#E8DEC8]/50 dark:border-slate-700/60">
                          {projectGithub && (
                            <a
                              href={projectGithub}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[#0284C7] dark:text-[#38BDF8] hover:underline"
                            >
                              GitHub ↗
                            </a>
                          )}
                          {projectDemo && (
                            <a
                              href={projectDemo}
                              target="_blank"
                              rel="noreferrer"
                              className="text-emerald-600 dark:text-emerald-400 hover:underline"
                            >
                              معاينة حية ↗
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            ) : (
              <p className="text-xs text-[#64748B] dark:text-slate-400 bg-[#FAF7F2] dark:bg-slate-800/40 p-3.5 rounded-2xl border border-[#E8DEC8]/70 dark:border-slate-700/50">
                لم يضف الخريج مشاريع برمجية بعد.
              </p>
            )}
          </div>

          {/* Video CV */}
          <div className="space-y-2">
            <h3 className="text-xs font-black text-[#0F172A] dark:text-white">الفيديو التعريفي الاختياري</h3>
            {graduate.video_cv_url && graduate.video_visibility !== 'PRIVATE' ? (
              (() => {
                const embedInfo = getEmbedVideoInfo(graduate.video_cv_url)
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
                    src={embedInfo?.src || getVideoSourceUrl(graduate.video_cv_url)}
                    className="w-full max-h-64 rounded-2xl bg-black"
                  />
                )
              })()
            ) : graduate.video_visibility === 'PRIVATE' ? (
              <p className="text-xs text-[#64748B] dark:text-slate-400 bg-[#FAF7F2] dark:bg-slate-800/40 p-3.5 rounded-2xl border border-[#E8DEC8]/70 dark:border-slate-700/50">
                🔒 الفيديو التعريفي مضبوط على وضع «خاص» من قِبل الخريج.
              </p>
            ) : (
              <p className="text-xs text-[#64748B] dark:text-slate-400 bg-[#FAF7F2] dark:bg-slate-800/40 p-3.5 rounded-2xl border border-[#E8DEC8]/70 dark:border-slate-700/50">
                لم يرفع الخريج فيديو تعريفياً بعد.
              </p>
            )}
          </div>
        </div>

        {/* Pinned Footer */}
        <div className="shrink-0 px-4 sm:px-7 py-3.5 border-t border-[#E8DEC8] dark:border-slate-800 flex items-center justify-end gap-2 bg-white/80 dark:bg-slate-900/80">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-[#FAF7F2] dark:bg-slate-800 hover:bg-[#E5D7C3]/60 dark:hover:bg-slate-700 border border-[#E8DEC8] dark:border-slate-700 text-xs font-black transition cursor-pointer"
          >
            إغلاق النافذة
          </button>
        </div>
      </div>
    </div>
  )
}
