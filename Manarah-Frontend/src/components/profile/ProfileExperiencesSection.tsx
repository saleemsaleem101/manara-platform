import { forwardRef, useImperativeHandle, useState } from 'react'
import type { ExperienceItem } from '../../types'

interface ProfileExperiencesSectionProps {
  experiences: ExperienceItem[]
  expLoading: boolean
  expAdding: boolean
  expUpdating: boolean
  onAddExperience: (payload: Partial<ExperienceItem>) => Promise<boolean>
  onUpdateExperience: (id: number, payload: Partial<ExperienceItem>) => Promise<boolean>
  onDeleteExperience: (id?: number) => Promise<void>
}

interface EditingExpState {
  id: number
  job_title: string
  company_name: string
  experience_type: 'WORK' | 'INTERNSHIP'
  duration_months: number
  certificate_url: string
  description: string
}

export interface ProfileExperiencesSectionHandle {
  commitPending: () => Promise<boolean>
}

export const ProfileExperiencesSection = forwardRef<
  ProfileExperiencesSectionHandle,
  ProfileExperiencesSectionProps
>(({
  experiences,
  expLoading,
  expAdding,
  expUpdating,
  onAddExperience,
  onUpdateExperience,
  onDeleteExperience,
}, ref) => {
  const [newExpTitle, setNewExpTitle] = useState('')
  const [newExpCompany, setNewExpCompany] = useState('')
  const [newExpType, setNewExpType] = useState<'WORK' | 'INTERNSHIP'>('INTERNSHIP')
  const [newExpMonths, setNewExpMonths] = useState<number>(3)
  const [newExpCertificateUrl, setNewExpCertificateUrl] = useState('')
  const [newExpDesc, setNewExpDesc] = useState('')
  const [justAdded, setJustAdded] = useState(false)
  const [editingExp, setEditingExp] = useState<EditingExpState | null>(null)

  const handleCreate = async (): Promise<boolean> => {
    const ok = await onAddExperience({
      job_title: newExpTitle.trim(),
      company_name: newExpCompany.trim(),
      experience_type: newExpType,
      duration_months: Number(newExpMonths),
      certificate_url: newExpCertificateUrl.trim() || undefined,
      description: newExpDesc.trim(),
    })
    if (ok) {
      setNewExpTitle('')
      setNewExpCompany('')
      setNewExpMonths(3)
      setNewExpCertificateUrl('')
      setNewExpDesc('')
      setJustAdded(true)
      setTimeout(() => setJustAdded(false), 3500)
    }
    return ok
  }

  useImperativeHandle(ref, () => ({
    commitPending: async () => {
      const hasDraft = Boolean(
        newExpTitle.trim() ||
          newExpCompany.trim() ||
          newExpCertificateUrl.trim() ||
          newExpDesc.trim()
      )
      if (!hasDraft) return true
      return handleCreate()
    },
  }))

  const handleSaveEdit = async () => {
    if (!editingExp) return
    const ok = await onUpdateExperience(editingExp.id, {
      job_title: editingExp.job_title.trim(),
      company_name: editingExp.company_name.trim(),
      experience_type: editingExp.experience_type,
      duration_months: Number(editingExp.duration_months),
      certificate_url: editingExp.certificate_url.trim() || '',
      description: editingExp.description.trim(),
    })
    if (ok) {
      setEditingExp(null)
    }
  }

  return (
    <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl border border-[#E8DEC8] dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-5 transition-all">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8DEC8]/60 dark:border-slate-800 pb-3.5">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
          <h2 className="text-[15px] font-black text-[#0F172A] dark:text-white">
            4. سجلات الخبرة العملية والتدريب الميداني (بالأشهر — FR-05)
          </h2>
        </div>
        <span className="text-[11px] font-bold text-[#0284C7] dark:text-sky-300 bg-[#E0F2FE]/60 dark:bg-sky-950/60 px-3 py-1 rounded-xl border border-[#BAE6FD] dark:border-sky-800">
          {justAdded ? (
            <span className="text-emerald-700 dark:text-emerald-300 font-black">
              ✓ تمت إضافة السجل وحفظه بنجاح
            </span>
          ) : (
            'تُجمع أشهر العمل + أشهر التدريب آلياً (وتُحفظ المسوّدة تلقائياً عند الحفظ)'
          )}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 bg-[#FAF7F2] dark:bg-slate-800/70 p-4 rounded-2xl border border-[#E8DEC8] dark:border-slate-700">
        <div className="sm:col-span-3">
          <label className="block text-[11px] font-bold text-[#0F172A] dark:text-slate-200 mb-1">نوع السجل</label>
          <select
            value={newExpType}
            onChange={(e) => setNewExpType(e.target.value as 'WORK' | 'INTERNSHIP')}
            className="w-full px-3 py-2 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
          >
            <option value="INTERNSHIP">تدريب ميداني / عملي</option>
            <option value="WORK">خبرة عمل وظيفية</option>
          </select>
        </div>
        <div className="sm:col-span-3">
          <label className="block text-[11px] font-bold text-[#0F172A] dark:text-slate-200 mb-1">المسمى / البرنامج</label>
          <input
            type="text"
            value={newExpTitle}
            onChange={(e) => setNewExpTitle(e.target.value)}
            placeholder="مثال: متدرب تطوير ويب"
            className="w-full px-3 py-2 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
          />
        </div>
        <div className="sm:col-span-3">
          <label className="block text-[11px] font-bold text-[#0F172A] dark:text-slate-200 mb-1">الجهة / الشركة</label>
          <input
            type="text"
            value={newExpCompany}
            onChange={(e) => setNewExpCompany(e.target.value)}
            placeholder="مثال: شركة يمن سوفت"
            className="w-full px-3 py-2 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
          />
        </div>
        <div className="sm:col-span-3">
          <label className="block text-[11px] font-bold text-[#0F172A] dark:text-slate-200 mb-1">المدة بالأشهر</label>
          <div className="flex gap-2">
            <input
              type="number"
              min={1}
              max={240}
              value={newExpMonths}
              onChange={(e) => setNewExpMonths(Math.max(1, Number(e.target.value) || 1))}
              className="w-full px-3 py-2 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono font-bold"
            />
            <button
              type="button"
              disabled={expAdding}
              onClick={handleCreate}
              className="px-3.5 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-black shrink-0 cursor-pointer disabled:opacity-60"
            >
              {expAdding ? '...' : '+ إضافة'}
            </button>
          </div>
        </div>
        <div className="sm:col-span-6">
          <label className="block text-[11px] font-bold text-[#0F172A] dark:text-slate-200 mb-1">
            رابط شهادة التدريب الميداني أو إثبات الخبرة (اختياري)
          </label>
          <input
            type="url"
            value={newExpCertificateUrl}
            onChange={(e) => setNewExpCertificateUrl(e.target.value)}
            placeholder="https://drive.google.com/... أو رابط الشهادة الموثقة"
            dir="ltr"
            className="w-full px-3 py-2 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
          />
        </div>
        <div className="sm:col-span-6">
          <label className="block text-[11px] font-bold text-[#0F172A] dark:text-slate-200 mb-1">
            وصف موجز للمهام والتقنيات الممارسة (اختياري)
          </label>
          <input
            type="text"
            value={newExpDesc}
            onChange={(e) => setNewExpDesc(e.target.value)}
            placeholder="مثال: تطوير واجهات React وواجهات برمجية REST APIs"
            className="w-full px-3 py-2 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
          />
        </div>
      </div>

      {editingExp && (
        <div className="p-4 rounded-2xl bg-[#E0F2FE]/60 dark:bg-sky-950/30 border border-[#BAE6FD] dark:border-sky-800 space-y-3">
          <div className="text-xs font-black text-[#0284C7] dark:text-sky-300">
            تعديل سجل الخبرة / التدريب الميداني
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <select
              value={editingExp.experience_type}
              onChange={(e) => setEditingExp({ ...editingExp, experience_type: e.target.value as 'WORK' | 'INTERNSHIP' })}
              className="sm:col-span-3 px-3 py-2 rounded-xl border border-[#BAE6FD] dark:border-sky-700 bg-white dark:bg-slate-900 text-xs font-bold"
            >
              <option value="INTERNSHIP">تدريب ميداني / عملي</option>
              <option value="WORK">خبرة عمل وظيفية</option>
            </select>
            <input
              type="text"
              value={editingExp.job_title}
              onChange={(e) => setEditingExp({ ...editingExp, job_title: e.target.value })}
              placeholder="المسمى / البرنامج"
              className="sm:col-span-3 px-3 py-2 rounded-xl border border-[#BAE6FD] dark:border-sky-700 bg-white dark:bg-slate-900 text-xs font-semibold"
            />
            <input
              type="text"
              value={editingExp.company_name}
              onChange={(e) => setEditingExp({ ...editingExp, company_name: e.target.value })}
              placeholder="الجهة / الشركة"
              className="sm:col-span-3 px-3 py-2 rounded-xl border border-[#BAE6FD] dark:border-sky-700 bg-white dark:bg-slate-900 text-xs font-semibold"
            />
            <input
              type="number"
              min={1}
              max={240}
              value={editingExp.duration_months}
              onChange={(e) => setEditingExp({ ...editingExp, duration_months: Math.max(1, Number(e.target.value) || 1) })}
              className="sm:col-span-3 px-3 py-2 rounded-xl border border-[#BAE6FD] dark:border-sky-700 bg-white dark:bg-slate-900 text-xs font-mono font-bold"
            />
            <input
              type="url"
              dir="ltr"
              value={editingExp.certificate_url}
              onChange={(e) => setEditingExp({ ...editingExp, certificate_url: e.target.value })}
              placeholder="رابط الشهادة الموثقة (اختياري)"
              className="sm:col-span-6 px-3 py-2 rounded-xl border border-[#BAE6FD] dark:border-sky-700 bg-white dark:bg-slate-900 text-xs font-medium"
            />
            <input
              type="text"
              value={editingExp.description}
              onChange={(e) => setEditingExp({ ...editingExp, description: e.target.value })}
              placeholder="وصف المهام والتقنيات"
              className="sm:col-span-6 px-3 py-2 rounded-xl border border-[#BAE6FD] dark:border-sky-700 bg-white dark:bg-slate-900 text-xs font-medium"
            />
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={expUpdating}
              onClick={handleSaveEdit}
              className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer disabled:opacity-60"
            >
              {expUpdating ? 'جاري الحفظ...' : 'حفظ التعديل'}
            </button>
            <button
              type="button"
              onClick={() => setEditingExp(null)}
              className="px-3.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold cursor-pointer"
            >
              إلغاء
            </button>
          </div>
        </div>
      )}

      {experiences.length > 0 && (
        <div className="space-y-2.5">
          {experiences.map((item) => (
            <div
              key={item.id}
              className="p-3.5 rounded-2xl bg-[#FAF7F2] dark:bg-slate-800/80 border border-[#E8DEC8] dark:border-slate-700 flex items-center justify-between gap-3"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-black text-[#0F172A] dark:text-white">{item.job_title}</span>
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full font-bold border ${
                      item.experience_type === 'INTERNSHIP'
                        ? 'bg-[#E0F2FE] dark:bg-sky-950/60 text-[#0284C7] dark:text-sky-300 border-[#BAE6FD]'
                        : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200'
                    }`}
                  >
                    {item.experience_type === 'INTERNSHIP' ? 'تدريب ميداني' : 'خبرة عمل'}
                  </span>
                </div>
                <span className="text-[11px] text-[#64748B] dark:text-slate-400">
                  {item.company_name} • <bdi dir="ltr">{item.months_count ?? item.duration_months ?? 0} شهر</bdi>
                  {item.certificate_url ? (
                    <>
                      {' • '}
                      <a
                        href={item.certificate_url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[#0284C7] dark:text-sky-400 font-bold hover:underline"
                      >
                        شهادة موثقة ↗
                      </a>
                    </>
                  ) : null}
                </span>
                {item.description && (
                  <p className="text-[11px] text-[#475569] dark:text-slate-300 mt-1">{item.description}</p>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {item.id !== undefined && (
                  <button
                    type="button"
                    onClick={() =>
                      setEditingExp({
                        id: item.id!,
                        job_title: item.job_title,
                        company_name: item.company_name,
                        experience_type: item.experience_type,
                        duration_months: item.months_count ?? item.duration_months ?? 1,
                        certificate_url: item.certificate_url || '',
                        description: item.description || '',
                      })
                    }
                    className="text-xs font-bold text-[#0284C7] dark:text-sky-300 px-2.5 py-1 rounded-lg border border-[#BAE6FD] dark:border-sky-800 bg-white dark:bg-slate-900 cursor-pointer"
                  >
                    تعديل
                  </button>
                )}
                <button
                  type="button"
                  disabled={expLoading}
                  onClick={() => onDeleteExperience(item.id)}
                  className="text-xs font-bold text-rose-600 hover:text-rose-700 px-2.5 py-1 rounded-lg border border-rose-200 dark:border-rose-800 cursor-pointer"
                >
                  حذف
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
})

ProfileExperiencesSection.displayName = 'ProfileExperiencesSection'
