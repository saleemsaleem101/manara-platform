import { forwardRef, useImperativeHandle, useState } from 'react'
import type { MajorItem, QualificationItem, QualificationLevel } from '../../types'
import { QUALIFICATION_OPTIONS, getQualificationLabel } from '../../utils/qualifications'
import { YEMEN_UNIVERSITIES, isCustomOptionValue } from '../../utils/universities'

/**
 * تطبيع قيمة الخبرة النصية/الرقمية (مثل "18 أشهر" أو "2 سنة" أو "حديث التخرج") إلى رقم سنوات
 * صالح لحقل <input type="number"> حتى لا يُفرغ المتصفح القيمة ويعطّل الحفظ.
 */
export function normalizeExperienceYearsForInput(raw: string | number | undefined | null): string {
  if (raw === undefined || raw === null) return '0'
  const text = String(raw).trim()
  if (!text) return ''
  if (/^\d+(?:\.\d+)?$/.test(text)) return text
  if (text.includes('حديث') || text.includes('بدون') || text.includes('لا يوجد') || text.includes('صفر')) {
    return '0'
  }
  const numMatch = text.match(/\d+(?:\.\d+)?/)
  if (!numMatch) return '0'
  const num = parseFloat(numMatch[0])
  if (!Number.isFinite(num) || num < 0) return '0'
  if (text.includes('شهر') || text.includes('أشهر') || text.includes('شهور')) {
    const years = Math.round((num / 12) * 10) / 10
    return String(years)
  }
  return String(num)
}

interface ProfileQualificationsSectionProps {
  university: string
  major: string
  qualificationLevel: QualificationLevel | string
  graduationYear: number
  gpa: string
  experienceYears: string
  majorNames: string[]
  majors: MajorItem[]
  qualifications: QualificationItem[]
  qualAdding: boolean
  qualUpdating: boolean
  qualDeletingId: number | null
  onFieldChange: (
    field: 'university' | 'major' | 'qualification_level' | 'graduationYear' | 'gpa' | 'experienceYears',
    value: string | number
  ) => void
  onAddQualification: (payload: Partial<QualificationItem>) => Promise<boolean>
  onUpdateQualification: (id: number, payload: Partial<QualificationItem>) => Promise<boolean>
  onDeleteQualification: (id?: number) => Promise<void>
}

interface EditingQualState {
  id: number
  degree: QualificationLevel
  majorId: string
  university: string
  graduation_year: number
  gpa: string
}

export interface ProfileQualificationsSectionHandle {
  commitPending: () => Promise<boolean>
}

export const ProfileQualificationsSection = forwardRef<
  ProfileQualificationsSectionHandle,
  ProfileQualificationsSectionProps
>(({
  university,
  major,
  qualificationLevel,
  graduationYear,
  gpa,
  experienceYears,
  majorNames,
  majors,
  qualifications,
  qualAdding,
  qualUpdating,
  qualDeletingId,
  onFieldChange,
  onAddQualification,
  onUpdateQualification,
  onDeleteQualification,
}, ref) => {
  const [newQualDegree, setNewQualDegree] = useState<QualificationLevel>('BACHELOR')
  const [newQualMajorId, setNewQualMajorId] = useState<string>('')
  const [newQualUniversity, setNewQualUniversity] = useState('')
  const [newQualGradYear, setNewQualGradYear] = useState<number>(2026)
  const [newQualGpa, setNewQualGpa] = useState('')
  const [justAdded, setJustAdded] = useState(false)
  const [editingQual, setEditingQual] = useState<EditingQualState | null>(null)

  const handleCreate = async (): Promise<boolean> => {
    const ok = await onAddQualification({
      degree: newQualDegree,
      major: newQualMajorId ? Number(newQualMajorId) : null,
      university: newQualUniversity.trim(),
      graduation_year: Number(newQualGradYear) || 2026,
      gpa: newQualGpa.trim() || undefined,
    })
    if (ok) {
      setNewQualMajorId('')
      setNewQualUniversity('')
      setNewQualGradYear(2026)
      setNewQualGpa('')
      setJustAdded(true)
      setTimeout(() => setJustAdded(false), 3500)
    }
    return ok
  }

  useImperativeHandle(ref, () => ({
    commitPending: async () => {
      const hasDraft = Boolean(
        newQualUniversity.trim() || newQualGpa.trim() || newQualMajorId
      )
      if (!hasDraft) return true
      return handleCreate()
    },
  }))

  const handleSaveEdit = async () => {
    if (!editingQual) return
    const ok = await onUpdateQualification(editingQual.id, {
      degree: editingQual.degree,
      major: editingQual.majorId ? Number(editingQual.majorId) : null,
      university: editingQual.university.trim(),
      graduation_year: Number(editingQual.graduation_year) || 2026,
      gpa: editingQual.gpa.trim() || undefined,
    })
    if (ok) {
      setEditingQual(null)
    }
  }

  return (
    <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl border border-[#E8DEC8] dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-5 transition-all">
      <div className="flex items-center gap-2 border-b border-[#E8DEC8]/60 dark:border-slate-800 pb-3.5">
        <span className="w-2.5 h-2.5 rounded-full bg-[#38BDF8]" />
        <h2 className="text-[15px] font-black text-[#0F172A] dark:text-white">
          2. المؤهل الأكاديمي والجامعة
        </h2>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div className="text-start">
          <label className="block text-[12px] font-bold text-[#0F172A] dark:text-slate-200 mb-1.5">الجامعة *</label>
          <select
            required
            id="input-university"
            value={university}
            onChange={(e) => onFieldChange('university', e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-[13px] font-bold text-[#0F172A] dark:text-white focus:outline-none focus:border-[#38BDF8] transition"
          >
            <option value="">اختر الجامعة</option>
            {YEMEN_UNIVERSITIES.map((uni) => (
              <option key={uni} value={uni}>
                {uni}
              </option>
            ))}
            <option value="أخرى">جامعة أخرى</option>
            {isCustomOptionValue(university, YEMEN_UNIVERSITIES) && (
              <option value={university}>{university}</option>
            )}
          </select>
        </div>

        <div className="text-start">
          <label className="block text-[12px] font-bold text-[#0F172A] dark:text-slate-200 mb-1.5">
            التخصص الأكاديمي *
          </label>
          <select
            required
            id="input-major"
            value={major}
            onChange={(e) => onFieldChange('major', e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-[13px] font-bold text-[#0F172A] dark:text-white focus:outline-none focus:border-[#38BDF8] transition"
          >
            <option value="">اختر التخصص الأكاديمي</option>
            {majorNames.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
            <option value="أخرى">تخصص آخر</option>
            {major && !majorNames.includes(major) && major !== 'أخرى' && (
              <option value={major}>{major}</option>
            )}
          </select>
        </div>
      </div>

      {/* Qualification Degree Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 pt-1">
        <div className="text-start">
          <label className="block text-[12px] font-bold text-[#0F172A] dark:text-slate-200 mb-1.5">المؤهل العلمي *</label>
          <select
            required
            id="input-qualification"
            value={qualificationLevel}
            onChange={(e) => onFieldChange('qualification_level', e.target.value as QualificationLevel)}
            className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-[13px] font-bold text-[#0F172A] dark:text-white focus:outline-none focus:border-[#38BDF8] transition"
          >
            {QUALIFICATION_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.detailedLabel}
              </option>
            ))}
          </select>
        </div>
        <div className="text-start">
          <label className="block text-[12px] font-bold text-[#0F172A] dark:text-slate-200 mb-1.5">سنة التخرج *</label>
          <select
            required
            id="input-gradyear"
            value={graduationYear}
            onChange={(e) => onFieldChange('graduationYear', parseInt(e.target.value, 10) || 2026)}
            className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-[13px] font-bold text-[#0F172A] dark:text-white font-mono focus:outline-none focus:border-[#38BDF8] transition"
          >
            {[2027, 2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018].map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
        </div>

        <div className="text-start">
          <label className="block text-[12px] font-bold text-[#0F172A] dark:text-slate-200 mb-1.5">
            المعدل التراكمي (من 4 / 5 / %) *
          </label>
          <input
            type="number"
            min="0"
            max="100"
            step="0.01"
            required
            id="input-gpa"
            placeholder="مثال: 3.85 أو 91.5"
            value={gpa ? gpa.toString().replace(/[^0-9.]/g, '') : ''}
            onChange={(e) => onFieldChange('gpa', e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-[13px] font-bold text-[#0F172A] dark:text-white font-mono focus:outline-none focus:border-[#38BDF8] transition"
          />
        </div>

        <div className="text-start">
          <label className="block text-[12px] font-bold text-[#0F172A] dark:text-slate-200 mb-1.5">
            سنوات الخبرة السابقة (أو 0)
          </label>
          <input
            type="number"
            min="0"
            max="50"
            step="0.1"
            required
            id="input-experience"
            placeholder="0 للحديث التخرج"
            value={normalizeExperienceYearsForInput(experienceYears)}
            onChange={(e) => onFieldChange('experienceYears', e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-[13px] font-semibold text-[#0F172A] dark:text-white font-mono focus:outline-none focus:border-[#38BDF8] transition"
          />
        </div>
      </div>

      {/* Additional Academic Qualifications (Qualification CRUD) */}
      <div className="pt-4 border-t border-[#E8DEC8]/60 dark:border-slate-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-black text-[#0F172A] dark:text-white">
            الشهادات والمؤهلات العلمية الإضافية (دبلوم / بكالوريوس / ماجستير / دكتوراه)
          </h3>
          <span className="text-[11px] font-semibold text-[#64748B] dark:text-slate-400">
            تُربط مع دليل التخصصات المعتمد
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 bg-[#FAF7F2] dark:bg-slate-800/70 p-3.5 rounded-2xl border border-[#E8DEC8] dark:border-slate-700">
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-bold text-[#0F172A] dark:text-slate-200 mb-1">الدرجة</label>
            <select
              value={newQualDegree}
              onChange={(e) => setNewQualDegree(e.target.value as QualificationLevel)}
              className="w-full px-2.5 py-2 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
            >
              {QUALIFICATION_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-3">
            <label className="block text-[11px] font-bold text-[#0F172A] dark:text-slate-200 mb-1">التخصص المعتمد</label>
            <select
              value={newQualMajorId}
              onChange={(e) => setNewQualMajorId(e.target.value)}
              className="w-full px-2.5 py-2 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
            >
              <option value="">اختياري — اختر التخصص</option>
              {majors.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.major_name}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-3">
            <label className="block text-[11px] font-bold text-[#0F172A] dark:text-slate-200 mb-1">الجامعة / الجهة المانحة</label>
            <input
              type="text"
              value={newQualUniversity}
              onChange={(e) => setNewQualUniversity(e.target.value)}
              placeholder="مثال: جامعة صنعاء"
              className="w-full px-3 py-2 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-bold text-[#0F172A] dark:text-slate-200 mb-1">سنة التخرج</label>
            <input
              type="number"
              min={1990}
              max={2035}
              value={newQualGradYear}
              onChange={(e) => setNewQualGradYear(Number(e.target.value) || 2026)}
              className="w-full px-3 py-2 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono font-bold"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-bold text-[#0F172A] dark:text-slate-200 mb-1">المعدل</label>
            <input
              type="number"
              min={0}
              max={100}
              step="0.01"
              value={newQualGpa}
              onChange={(e) => setNewQualGpa(e.target.value)}
              placeholder="3.8 / 90"
              className="w-full px-2.5 py-2 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono font-bold"
            />
          </div>
          <div className="sm:col-span-12 flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-[11px] font-semibold text-[#64748B] dark:text-slate-400">
              {justAdded ? (
                <span className="text-emerald-700 dark:text-emerald-300 font-black">
                  ✓ تمت إضافة المؤهل العلمي وحفظه بنجاح
                </span>
              ) : (
                'اضغط «+ إضافة مؤهل» لإدراجه فوراً، أو سيُحفظ تلقائياً عند الضغط على «حفظ التعديلات بالكامل».'
              )}
            </span>
            <button
              type="button"
              disabled={qualAdding}
              onClick={handleCreate}
              className="px-4 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-black shrink-0 cursor-pointer disabled:opacity-60 transition"
            >
              {qualAdding ? 'جاري الإضافة...' : '+ إضافة مؤهل'}
            </button>
          </div>
        </div>

        {editingQual && (
          <div className="p-3.5 rounded-2xl bg-[#E0F2FE]/60 dark:bg-sky-950/30 border border-[#BAE6FD] dark:border-sky-800 space-y-3">
            <div className="text-xs font-black text-[#0284C7] dark:text-sky-300">
              تعديل بيانات المؤهل الأكاديمي
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <select
                value={editingQual.degree}
                onChange={(e) => setEditingQual({ ...editingQual, degree: e.target.value as QualificationLevel })}
                className="sm:col-span-2 px-2.5 py-2 rounded-xl border border-[#BAE6FD] dark:border-sky-700 bg-white dark:bg-slate-900 text-xs font-bold"
              >
                {QUALIFICATION_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <select
                value={editingQual.majorId}
                onChange={(e) => setEditingQual({ ...editingQual, majorId: e.target.value })}
                className="sm:col-span-3 px-2.5 py-2 rounded-xl border border-[#BAE6FD] dark:border-sky-700 bg-white dark:bg-slate-900 text-xs font-bold"
              >
                <option value="">اختياري — اختر التخصص</option>
                {majors.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.major_name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={editingQual.university}
                onChange={(e) => setEditingQual({ ...editingQual, university: e.target.value })}
                placeholder="الجامعة / الجهة المانحة"
                className="sm:col-span-3 px-3 py-2 rounded-xl border border-[#BAE6FD] dark:border-sky-700 bg-white dark:bg-slate-900 text-xs font-semibold"
              />
              <input
                type="number"
                min={1990}
                max={2035}
                value={editingQual.graduation_year}
                onChange={(e) => setEditingQual({ ...editingQual, graduation_year: Number(e.target.value) || 2026 })}
                className="sm:col-span-2 px-3 py-2 rounded-xl border border-[#BAE6FD] dark:border-sky-700 bg-white dark:bg-slate-900 text-xs font-mono font-bold"
              />
              <input
                type="number"
                min={0}
                max={100}
                step="0.01"
                value={editingQual.gpa}
                onChange={(e) => setEditingQual({ ...editingQual, gpa: e.target.value })}
                placeholder="المعدل"
                className="sm:col-span-2 px-2.5 py-2 rounded-xl border border-[#BAE6FD] dark:border-sky-700 bg-white dark:bg-slate-900 text-xs font-mono font-bold"
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={qualUpdating}
                onClick={handleSaveEdit}
                className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer disabled:opacity-60"
              >
                {qualUpdating ? 'جاري الحفظ...' : 'حفظ التعديل'}
              </button>
              <button
                type="button"
                onClick={() => setEditingQual(null)}
                className="px-3.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        )}

        {qualifications.length > 0 && (
          <div className="space-y-2">
            {qualifications.map((q) => (
              <div
                key={q.id}
                className="p-3 rounded-2xl bg-[#FAF7F2] dark:bg-slate-800/80 border border-[#E8DEC8] dark:border-slate-700 flex items-center justify-between gap-3"
              >
                <div>
                  <div className="text-xs font-black text-[#0F172A] dark:text-white">
                    {getQualificationLabel(q.degree)} {q.major_name || ''}
                  </div>
                  <div className="text-[11px] text-[#64748B] dark:text-slate-400">
                    {q.university} • دفعة <bdi dir="ltr">{q.graduation_year}</bdi>
                    {q.gpa ? <> • المعدل: <bdi dir="ltr">{q.gpa}</bdi></> : null}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {q.id !== undefined && (
                    <button
                      type="button"
                      onClick={() =>
                        setEditingQual({
                          id: q.id!,
                          degree: q.degree,
                          majorId: q.major ? String(q.major) : '',
                          university: q.university,
                          graduation_year: q.graduation_year,
                          gpa: q.gpa || '',
                        })
                      }
                      className="text-xs font-bold text-[#0284C7] dark:text-sky-300 px-2.5 py-1 rounded-lg border border-[#BAE6FD] dark:border-sky-800 bg-white dark:bg-slate-900 cursor-pointer"
                    >
                      تعديل
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={qualDeletingId === q.id}
                    onClick={() => onDeleteQualification(q.id)}
                    className="text-xs font-bold text-rose-600 hover:text-rose-700 px-2.5 py-1 rounded-lg border border-rose-200 dark:border-rose-800 cursor-pointer disabled:opacity-50"
                  >
                    حذف
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
})

ProfileQualificationsSection.displayName = 'ProfileQualificationsSection'
