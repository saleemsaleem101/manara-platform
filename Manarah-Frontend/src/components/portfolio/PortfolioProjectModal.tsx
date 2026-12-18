import React, { useEffect } from 'react'
import { TAXONOMY_TRACKS } from '../../constants/skillsTaxonomy'

interface PortfolioProjectModalProps {
  isOpen: boolean
  editingProjectId: number | null
  projectTitle: string
  projectDesc: string
  projectTechs: string
  projectTechsList: string[]
  projectModalTrack: string | null
  projectGithub: string
  projectLiveUrl: string
  isGraduationProject: boolean
  projectFileError: string | null
  selectedProjectImageFile: File | null
  projectImageUrl: string
  isSavingProject: boolean
  onTitleChange: (val: string) => void
  onDescChange: (val: string) => void
  onTechsChange: (techsString: string, techsList: string[]) => void
  onTrackChange: (trackId: string | null) => void
  onGithubChange: (val: string) => void
  onLiveUrlChange: (val: string) => void
  onGraduationProjectChange: (val: boolean) => void
  onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void
  onClose: () => void
  onSubmit: (e: React.FormEvent) => void
}

export const PortfolioProjectModal: React.FC<PortfolioProjectModalProps> = ({
  isOpen,
  editingProjectId,
  projectTitle,
  projectDesc,
  projectTechs,
  projectTechsList,
  projectModalTrack,
  projectGithub,
  projectLiveUrl,
  isGraduationProject,
  projectFileError,
  selectedProjectImageFile,
  projectImageUrl,
  isSavingProject,
  onTitleChange,
  onDescChange,
  onTechsChange,
  onTrackChange,
  onGithubChange,
  onLiveUrlChange,
  onGraduationProjectChange,
  onFileChange,
  onClose,
  onSubmit,
}) => {
  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSavingProject) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, isSavingProject, onClose])

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 bg-slate-900/60 dark:bg-black/70 backdrop-blur-md z-50 flex justify-center p-2 sm:p-4 overflow-y-auto overscroll-contain"
      onClick={() => {
        if (!isSavingProject) onClose()
      }}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="glass-silk-card bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl rounded-2xl sm:rounded-3xl max-w-[560px] w-full max-h-[92dvh] my-auto flex flex-col overflow-hidden shadow-2xl border border-[#E8DEC8] dark:border-slate-800 transition-all"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 px-4 sm:px-7 pt-4 sm:pt-6 pb-3 border-b border-[#E8DEC8]/70 dark:border-slate-800 flex items-center justify-between gap-3">
          <h3 className="text-[16px] sm:text-[17px] font-black text-[#0F172A] dark:text-white">
            {editingProjectId ? 'تعديل بيانات المشروع البرمجي' : 'إضافة مشروع برمجي جديد'}
          </h3>
          <button
            type="button"
            disabled={isSavingProject}
            onClick={onClose}
            aria-label="إغلاق نافذة المشروع"
            className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-700 dark:hover:text-white flex items-center justify-center cursor-pointer transition text-xs shrink-0 disabled:opacity-50"
          >
            ✕
          </button>
        </div>

        <form onSubmit={onSubmit} className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 sm:px-7 py-4 space-y-3.5">
            {projectFileError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-300 text-[12px] font-bold flex items-center gap-2">
                <span>⚠️</span>
                <span>{projectFileError}</span>
              </div>
            )}
          <div>
            <label className="block text-[12px] font-bold text-[#0F172A] dark:text-slate-200 mb-1">عنوان المشروع *</label>
            <input
              type="text"
              required
              value={projectTitle}
              onChange={(e) => onTitleChange(e.target.value)}
              placeholder=""
              className="w-full h-10 px-3 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-[13px] font-semibold text-[#0F172A] dark:text-white focus:outline-none focus:border-[#38BDF8]"
            />
          </div>

          <div>
            <label className="block text-[12px] font-bold text-[#0F172A] dark:text-slate-200 mb-1">وصف المشروع ومميزاته *</label>
            <textarea
              required
              rows={3}
              value={projectDesc}
              onChange={(e) => onDescChange(e.target.value)}
              placeholder=""
              className="w-full p-3 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-[12px] font-medium text-[#0F172A] dark:text-white focus:outline-none focus:border-[#38BDF8]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-[12px] font-bold text-[#0F172A] dark:text-slate-200">
                التقنيات المستخدمة في المشروع (من الدليل المهيكل المعتمد) *
              </label>
              <span className="text-[11px] text-[#0284C7] dark:text-sky-400 font-bold">
                {projectTechsList.length} تقنيات محددة
              </span>
            </div>

            {projectTechsList.length > 0 ? (
              <div className="flex flex-wrap gap-1.5 p-2 rounded-xl bg-sky-50/70 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-900/60 mb-2">
                {projectTechsList.map((tech) => (
                  <span
                    key={tech}
                    className="px-2.5 py-1 rounded-lg bg-[#0284C7] text-white text-[11px] font-bold flex items-center gap-1.5 shadow-2xs"
                  >
                    <span>{tech}</span>
                    <button
                      type="button"
                      onClick={() => {
                        const updated = projectTechsList.filter((t) => t !== tech)
                        onTechsChange(updated.join(', '), updated)
                      }}
                      className="text-white/80 hover:text-white hover:bg-white/20 rounded-full w-4 h-4 flex items-center justify-center cursor-pointer text-[10px]"
                      title="إزالة"
                    >
                      ✕
                    </button>
                  </span>
                ))}
              </div>
            ) : (
              <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/50 mb-2">
                <p className="text-[11px] text-amber-900 dark:text-amber-300 font-medium">
                  ⚠️ اضغط على التخصص أدناه لاختيار التقنيات المستخدمة في المشروع مباشرة دون كتابة يدوية.
                </p>
              </div>
            )}

            <input
              type="text"
              required
              value={projectTechs}
              onChange={(e) => {
                const raw = e.target.value
                onTechsChange(raw, raw.split(',').map((t) => t.trim()).filter(Boolean))
              }}
              className="sr-only"
              tabIndex={-1}
            />

            <div className="p-3 rounded-2xl bg-[#FAF7F2] dark:bg-slate-800/80 border border-[#E8DEC8] dark:border-slate-700">
              {projectModalTrack === null ? (
                <div>
                  <span className="text-[11.5px] font-black text-slate-700 dark:text-slate-300 block mb-2">
                    👇 اضغط على تخصص لاختيار تقنياته للمشروع:
                  </span>
                  <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
                    {TAXONOMY_TRACKS.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => onTrackChange(t.id)}
                        className="px-2.5 py-1.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:border-[#0284C7] hover:bg-sky-50 dark:hover:bg-slate-700 transition cursor-pointer flex items-center gap-1.5 shadow-2xs"
                      >
                        <span>{t.icon}</span>
                        <span>{t.name}</span>
                        <span className="text-[10px] text-sky-600 font-bold">➔</span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div>
                  <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-slate-200 dark:border-slate-700">
                    <button
                      type="button"
                      onClick={() => onTrackChange(null)}
                      className="text-[11px] font-bold text-[#0284C7] dark:text-sky-300 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <span>←</span>
                      <span>العودة لاختيار تخصص آخر</span>
                    </button>
                    <span className="text-[11px] font-black text-slate-700 dark:text-slate-300">
                      {TAXONOMY_TRACKS.find((t) => t.id === projectModalTrack)?.name}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto p-1 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
                    {TAXONOMY_TRACKS.find((t) => t.id === projectModalTrack)?.skills.map((skName) => {
                      const isAdded = projectTechsList.includes(skName)
                      return (
                        <button
                          key={skName}
                          type="button"
                          onClick={() => {
                            const updated = isAdded
                              ? projectTechsList.filter((t) => t !== skName)
                              : [...projectTechsList, skName]
                            onTechsChange(updated.join(', '), updated)
                          }}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer border flex items-center gap-1 ${
                            isAdded
                              ? 'bg-[#0284C7] text-white border-[#0284C7] shadow-2xs font-black'
                              : 'bg-[#FAF7F2] dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-[#E8DEC8] dark:border-slate-700 hover:border-[#0284C7]'
                          }`}
                        >
                          <span>{skName}</span>
                          <span className="text-[10px] font-black">{isAdded ? '✓' : '+'}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[12px] font-bold text-[#0F172A] dark:text-slate-200">
                  رابط مستودع GitHub
                </label>
                <span className="text-[10px] font-bold text-[#0284C7] dark:text-sky-400">
                  مطلوب للتوثيق (أو Live Demo)
                </span>
              </div>
              <input
                type="url"
                value={projectGithub}
                onChange={(e) => onGithubChange(e.target.value)}
                placeholder="https://github.com/username/project"
                className="w-full h-10 px-3 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-[12px] text-[#0F172A] dark:text-white focus:outline-none focus:border-[#38BDF8]"
              />
              <p className="text-[10px] text-[#64748B] dark:text-slate-400 mt-1">
                إرفاق رابط GitHub أو رابط المعاينة شرط لاحتساب المشروع في معيار المشاريع (20%).
              </p>
            </div>
            <div>
              <label className="block text-[12px] font-bold text-[#0F172A] dark:text-slate-200 mb-1">رابط المعاينة المباشرة (Live Demo)</label>
              <input
                type="url"
                value={projectLiveUrl}
                onChange={(e) => onLiveUrlChange(e.target.value)}
                placeholder="https://my-app.vercel.app"
                className="w-full h-10 px-3 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-[12px] text-[#0F172A] dark:text-white focus:outline-none focus:border-[#38BDF8]"
              />
              <p className="text-[10px] text-[#64748B] dark:text-slate-400 mt-1">
                رابط تشغيل المشروع الحي على الويب (اختياري).
              </p>
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-bold text-[#0F172A] dark:text-slate-200 mb-1">
              صورة توضيحية للمشروع (اختياري - JPG/PNG/WEBP/GIF بحد 5MB)
            </label>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={onFileChange}
              className="w-full text-[12px] text-slate-600 dark:text-slate-400 file:ms-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-[11px] file:font-black file:bg-gradient-to-r file:from-[#0284C7] file:via-[#0EA5E9] file:to-[#38BDF8] file:text-white hover:file:opacity-90"
            />
            {(selectedProjectImageFile || projectImageUrl) && (
              <p className="text-[11px] text-emerald-700 dark:text-emerald-300 font-bold mt-1">
                {selectedProjectImageFile
                  ? `✓ ملف جاهز للرفع: ${selectedProjectImageFile.name}`
                  : '✓ صورة مرفقة حالياً للمشروع'}
              </p>
            )}
          </div>

          <div className="p-3.5 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/60 flex items-start gap-3">
            <input
              type="checkbox"
              id="gradProj"
              checked={isGraduationProject}
              onChange={(e) => onGraduationProjectChange(e.target.checked)}
              className="w-4 h-4 mt-0.5 rounded text-[#0284C7] focus:ring-[#0284C7] cursor-pointer"
            />
            <label htmlFor="gradProj" className="text-[12px] font-bold text-[#0F172A] dark:text-slate-200 cursor-pointer">
              <span className="text-amber-900 dark:text-amber-300 font-black block">
                🎓 هذا المشروع هو مشروع التخرج الجامعي (Capstone / Graduation Project)
              </span>
              <span className="text-[11px] font-medium text-amber-800/80 dark:text-amber-200/70 block mt-0.5 leading-relaxed">
                يُبرز مشروعك التخرجي بشارة توثيق مميزة أمام جهات التوظيف ضمن معيار المشاريع الموثقة (20%).
              </span>
            </label>
          </div>

          </div>

          <div className="shrink-0 px-4 sm:px-7 py-3 sm:py-4 border-t border-[#E8DEC8]/70 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-[12px] font-bold text-[#475569] dark:text-slate-400 hover:bg-[#FAF7F2] dark:hover:bg-slate-800 transition cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={isSavingProject}
              className="px-5 py-2.5 rounded-xl text-[12px] font-black bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] hover:from-[#0369A1] hover:to-[#0284C7] disabled:opacity-60 text-white shadow-sm transition cursor-pointer"
            >
              {isSavingProject ? 'جاري الرفع والحفظ...' : editingProjectId ? 'تحديث المشروع' : 'حفظ ونشر المشروع'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
