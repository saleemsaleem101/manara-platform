import React from 'react'
import type { ProjectItem } from '../../types'

interface PortfolioProjectsSectionProps {
  projects: ProjectItem[]
  onOpenAddProject: () => void
  onOpenEditProject: (proj: ProjectItem) => void
  onDeleteProject: (id: number) => Promise<void>
}

export const PortfolioProjectsSection: React.FC<PortfolioProjectsSectionProps> = ({
  projects,
  onOpenAddProject,
  onOpenEditProject,
  onDeleteProject,
}) => {
  return (
    <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl p-6 sm:p-7 border border-[#E8DEC8] dark:border-slate-800 shadow-sm transition-all">
      <div className="flex items-center justify-between pb-4 border-b border-[#E8DEC8]/60 dark:border-slate-800 mb-5">
        <div className="flex items-center gap-2.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#0284C7]" />
          <h2 className="text-[16px] font-black text-[#0F172A] dark:text-white">
            2. المشاريع البرمجية الموثقة
          </h2>
        </div>
        <button
          type="button"
          onClick={onOpenAddProject}
          className="text-[12px] font-bold text-[#0284C7] dark:text-sky-400 hover:underline cursor-pointer"
        >
          + إضافة مشروع جديد
        </button>
      </div>

      {/* Feature Note */}
      <div className="mb-5 p-3.5 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/50 flex items-start gap-3">
        <span className="text-base">🚀</span>
        <div className="text-xs">
          <span className="font-black text-amber-900 dark:text-amber-300 block mb-0.5">
            معيار المشاريع البرمجية الموثقة (20% مستقل):
          </span>
          <p className="text-amber-800/90 dark:text-amber-200/80 text-[11px] leading-relaxed">
            لضمان الشفافية ومنع التلاعب، يُحتسب المشروع ضمن درجة المطابقة (وزن افتراضي 20%) فقط عندما يكون موثقاً برابط مستودع GitHub أو رابط معاينة تشغيل مباشرة (Live Demo).
          </p>
        </div>
      </div>

      {projects.length === 0 ? (
        <div className="text-center py-10 bg-[#FAF7F2] dark:bg-slate-800/40 rounded-2xl border border-dashed border-[#E8DEC8] dark:border-slate-700">
          <p className="text-[13px] font-bold text-[#475569] dark:text-slate-300 mb-2">لا توجد مشاريع مضافة حتى الآن</p>
          <p className="text-[12px] text-[#64748B] dark:text-slate-400 mb-4">
            أضف مشاريعك البرمجية ومشاريع التخرج لرفع درجة التوافق في المطابقة الموزونة للوظائف.
          </p>
          <button
            type="button"
            onClick={onOpenAddProject}
            className="px-5 py-2.5 bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] text-white text-[12px] font-black rounded-xl shadow-xs cursor-pointer"
          >
            + إضافة أول مشروع
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {projects.map((proj) => (
            <div
              key={proj.id}
              className="p-5 rounded-2xl bg-[#FAF7F2] dark:bg-slate-800/70 border border-[#E8DEC8] dark:border-slate-700 hover:border-[#BAE6FD] dark:hover:border-sky-800 transition shadow-2xs"
            >
              <div className="flex items-start justify-between gap-4 mb-2.5">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-[15px] font-bold text-[#0F172A] dark:text-white">{proj.title}</h3>
                    {proj.is_graduation_project && (
                      <span className="text-[10px] px-2.5 py-0.5 rounded-full font-black bg-[#FEF3C7] dark:bg-amber-950/60 text-[#92400E] dark:text-amber-300 border border-[#FDE68A] dark:border-amber-800 flex items-center gap-1">
                        <span>🎓</span>
                        <span>مشروع تخرج نوعي موثق</span>
                      </span>
                    )}
                  </div>
                  <p className="text-[12px] font-medium text-[#475569] dark:text-slate-300 mt-1.5 leading-relaxed">
                    {proj.description}
                  </p>
                  {proj.image_url && (
                    <a
                      href={proj.image_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-block mt-2.5"
                    >
                      <img
                        src={proj.image_url}
                        alt={`صورة ${proj.title}`}
                        className="h-24 w-40 object-cover rounded-xl border border-[#E8DEC8] dark:border-slate-700 shadow-2xs hover:opacity-90 transition"
                      />
                    </a>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onOpenEditProject(proj)}
                    className="text-[#0284C7] dark:text-sky-400 hover:text-[#0369A1] transition text-[12px] font-bold px-2.5 py-1 rounded-lg hover:bg-[#E0F2FE] dark:hover:bg-sky-950/40 cursor-pointer"
                    title="تعديل المشروع"
                  >
                    تعديل
                  </button>
                  <button
                    type="button"
                    onClick={() => proj.id && onDeleteProject(proj.id)}
                    className="text-rose-400 hover:text-rose-600 transition text-[12px] font-bold px-2 py-1 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                    title="حذف المشروع"
                  >
                    حذف
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E8DEC8]/60 dark:border-slate-700/60 mt-3 text-[12px]">
                <div className="text-[11px] font-bold text-[#64748B] dark:text-slate-400">
                  التقنيات: <span className="text-[#0F172A] dark:text-slate-200 font-semibold">{proj.technologies}</span>
                </div>
                <div className="flex items-center gap-3">
                  {proj.github_url && (
                    <a
                      href={proj.github_url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[12px] font-bold text-[#0284C7] dark:text-sky-400 hover:underline flex items-center gap-1"
                    >
                      <span>مستودع GitHub ↗</span>
                    </a>
                  )}
                  {proj.project_url && (
                    <a
                      href={proj.project_url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[12px] font-bold text-[#0284C7] dark:text-sky-400 hover:underline flex items-center gap-1"
                    >
                      <span>معاينة حية ↗</span>
                    </a>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
