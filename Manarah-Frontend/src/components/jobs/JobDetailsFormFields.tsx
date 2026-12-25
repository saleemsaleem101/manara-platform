import React, { useId, useState } from 'react'
import type { QualificationLevel } from '../../types'
import { QUALIFICATION_OPTIONS } from '../../utils/qualifications'
import { YEMEN_CITIES, isCustomOptionValue } from '../../utils/universities'

const JOB_LOCATION_OPTIONS: readonly string[] = [...YEMEN_CITIES, 'عن بُعد']

interface JobDetailsFormFieldsProps {
  title: string
  onTitleChange: (val: string) => void
  requiredMajor: string
  onRequiredMajorChange: (val: string) => void
  allowRelatedMajors: boolean
  onAllowRelatedMajorsChange: (val: boolean) => void
  requiredExpMonths: number
  onRequiredExpMonthsChange: (val: number) => void
  requiredQualification: QualificationLevel
  onRequiredQualificationChange: (val: QualificationLevel) => void
  requiredProjects: number
  onRequiredProjectsChange: (val: number) => void
  location: string
  onLocationChange: (val: string) => void
  jobType: 'FULL_TIME' | 'PART_TIME' | 'REMOTE' | 'HYBRID'
  onJobTypeChange: (val: 'FULL_TIME' | 'PART_TIME' | 'REMOTE' | 'HYBRID') => void
  deadline: string
  onDeadlineChange: (val: string) => void
  majorNames: string[]
}

const EXP_MONTH_PRESETS = [
  { val: 0, label: '0 (حديث تخرج)' },
  { val: 6, label: '6 أشهر' },
  { val: 12, label: '12 شهراً' },
  { val: 24, label: '24 شهراً' },
  { val: 36, label: '36 شهراً' },
]

export const JobDetailsFormFields: React.FC<JobDetailsFormFieldsProps> = ({
  title,
  onTitleChange,
  requiredMajor,
  onRequiredMajorChange,
  allowRelatedMajors,
  onAllowRelatedMajorsChange,
  requiredExpMonths,
  onRequiredExpMonthsChange,
  requiredQualification,
  onRequiredQualificationChange,
  requiredProjects,
  onRequiredProjectsChange,
  location,
  onLocationChange,
  jobType,
  onJobTypeChange,
  deadline,
  onDeadlineChange,
  majorNames,
}) => {
  const titleInputId = useId()
  const [isDeadlineFocused, setIsDeadlineFocused] = useState(false)
  const isDeadlineDateMode = Boolean(deadline) || isDeadlineFocused
  const majorSelectId = useId()
  const allowRelatedId = useId()
  const expSelectId = useId()
  const projectsSelectId = useId()
  const qualSelectId = useId()
  const locationInputId = useId()
  const jobTypeSelectId = useId()
  const deadlineInputId = useId()

  return (
    <>
      <div>
        <label htmlFor={titleInputId} className="block text-xs font-bold text-[#6C4F3D] dark:text-slate-300 mb-1.5">
          المسمى الوظيفي <span className="text-rose-500">*</span>
        </label>
        <input
          id={titleInputId}
          type="text"
          required
          value={title}
          onChange={(e) => onTitleChange(e.target.value)}
          placeholder=""
          className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-xs sm:text-sm font-semibold text-[#0F172A] dark:text-white focus:outline-none focus:border-[#38BDF8] focus:bg-white dark:focus:bg-slate-900 transition shadow-xs"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor={majorSelectId} className="block text-xs font-bold text-[#6C4F3D] dark:text-slate-300 mb-1.5">
            التخصص المطلوب <span className="text-rose-500">*</span>
          </label>
          <select
            id={majorSelectId}
            required
            value={requiredMajor}
            onChange={(e) => onRequiredMajorChange(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-xs sm:text-sm font-semibold text-[#0F172A] dark:text-white focus:outline-none focus:border-[#38BDF8] focus:bg-white dark:focus:bg-slate-900 transition shadow-xs cursor-pointer"
          >
            <option value="">اختر التخصص الأكاديمي المطلوب</option>
            {majorNames.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
            {requiredMajor && !majorNames.includes(requiredMajor) && (
              <option value={requiredMajor}>{requiredMajor}</option>
            )}
          </select>
          <label htmlFor={allowRelatedId} className="flex items-start gap-2 mt-2 text-[11px] font-bold text-[#0F172A] dark:text-slate-300 cursor-pointer">
            <input
              id={allowRelatedId}
              type="checkbox"
              checked={allowRelatedMajors}
              onChange={(e) => onAllowRelatedMajorsChange(e.target.checked)}
              className="mt-0.5 rounded accent-[#0284C7] cursor-pointer"
            />
            <span>قبول التخصصات الحاسوبية المتقاربة (يمنح 0.5 من وزن المعيار)</span>
          </label>
        </div>

        <div>
          <label htmlFor={expSelectId} className="block text-xs font-bold text-[#6C4F3D] dark:text-slate-300 mb-1.5">
            الخبرة والتدريب المطلوبة بالأشهر <span className="text-rose-500">*</span>
          </label>
          <input
            id={expSelectId}
            type="number"
            min={0}
            max={240}
            value={requiredExpMonths}
            onChange={(e) => onRequiredExpMonthsChange(Math.max(0, Number(e.target.value) || 0))}
            className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-xs sm:text-sm font-semibold text-[#0F172A] dark:text-white font-mono focus:outline-none focus:border-[#38BDF8] focus:bg-white dark:focus:bg-slate-900 transition shadow-xs"
          />
          <div className="flex flex-wrap gap-1.5 mt-2">
            {EXP_MONTH_PRESETS.map((preset) => (
              <button
                key={preset.val}
                type="button"
                onClick={() => onRequiredExpMonthsChange(preset.val)}
                className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition cursor-pointer ${
                  requiredExpMonths === preset.val
                    ? 'bg-[#0284C7] text-white border-[#0284C7]'
                    : 'bg-[#FAF7F2] dark:bg-slate-800 text-[#64748B] dark:text-slate-300 border-[#E8DEC8] dark:border-slate-700 hover:border-[#0284C7]'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor={qualSelectId} className="block text-xs font-bold text-[#6C4F3D] dark:text-slate-300 mb-1.5">
            المؤهل التعليمي الأدنى <span className="text-rose-500">*</span>
          </label>
          <select
            id={qualSelectId}
            value={requiredQualification}
            onChange={(e) => onRequiredQualificationChange(e.target.value as QualificationLevel)}
            className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-xs sm:text-sm font-semibold text-[#0F172A] dark:text-white focus:outline-none focus:border-[#38BDF8] focus:bg-white dark:focus:bg-slate-900 transition shadow-xs cursor-pointer"
          >
            {QUALIFICATION_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.detailedLabel}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor={projectsSelectId} className="block text-xs font-bold text-[#6C4F3D] dark:text-slate-300 mb-1.5">
            عدد المشاريع البرمجية الموثقة المطلوبة
          </label>
          <select
            id={projectsSelectId}
            value={requiredProjects}
            onChange={(e) => onRequiredProjectsChange(Number(e.target.value))}
            className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-xs sm:text-sm font-semibold text-[#0F172A] dark:text-white focus:outline-none focus:border-[#38BDF8] focus:bg-white dark:focus:bg-slate-900 transition shadow-xs cursor-pointer"
          >
            <option value={0}>0 (لا يُشترط عدد محدد — درجة كاملة)</option>
            <option value={1}>مشروع واحد موثق على الأقل</option>
            <option value={2}>مشروعان موثقان (GitHub / Live Demo)</option>
            <option value={3}>3 مشاريع موثقة</option>
            <option value={4}>4 مشاريع موثقة</option>
            <option value={5}>5 مشاريع موثقة</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label htmlFor={locationInputId} className="block text-xs font-bold text-[#6C4F3D] dark:text-slate-300 mb-1.5">
            المدينة / مقر العمل
          </label>
          <select
            id={locationInputId}
            value={location}
            onChange={(e) => onLocationChange(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-xs sm:text-sm font-semibold text-[#0F172A] dark:text-white focus:outline-none focus:border-[#38BDF8] focus:bg-white dark:focus:bg-slate-900 transition shadow-xs cursor-pointer"
          >
            <option value="">اختر المدينة أو مقر العمل</option>
            {JOB_LOCATION_OPTIONS.map((city) => (
              <option key={city} value={city}>
                {city}
              </option>
            ))}
            {isCustomOptionValue(location, JOB_LOCATION_OPTIONS) && (
              <option value={location}>{location}</option>
            )}
          </select>
        </div>

        <div>
          <label htmlFor={jobTypeSelectId} className="block text-xs font-bold text-[#6C4F3D] dark:text-slate-300 mb-1.5">
            نمط ونوع العمل
          </label>
          <select
            id={jobTypeSelectId}
            value={jobType}
            onChange={(e) => onJobTypeChange(e.target.value as 'FULL_TIME' | 'PART_TIME' | 'REMOTE' | 'HYBRID')}
            className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-xs sm:text-sm font-semibold text-[#0F172A] dark:text-white focus:outline-none focus:border-[#38BDF8] focus:bg-white dark:focus:bg-slate-900 transition shadow-xs cursor-pointer"
          >
            <option value="FULL_TIME">دوام كامل (حضوري)</option>
            <option value="PART_TIME">دوام جزئي</option>
            <option value="REMOTE">عن بُعد بالكامل</option>
            <option value="HYBRID">هجين (حضوري وعن بُعد)</option>
          </select>
        </div>

        <div>
          <label htmlFor={deadlineInputId} className="block text-xs font-bold text-[#6C4F3D] dark:text-slate-300 mb-1.5">
            آخر موعد لاستقبال الطلبات
          </label>
          <div className="relative">
            <input
              id={deadlineInputId}
              type={isDeadlineDateMode ? 'date' : 'text'}
              dir={isDeadlineDateMode ? 'ltr' : 'rtl'}
              lang={isDeadlineDateMode ? 'en' : 'ar'}
              value={deadline}
              placeholder="سنة / شهر / يوم (اختياري)"
              onFocus={(e) => {
                setIsDeadlineFocused(true)
                const inputEl = e.currentTarget
                requestAnimationFrame(() => {
                  try {
                    inputEl.showPicker?.()
                  } catch {
                    // Some browsers block showPicker outside direct click gestures
                  }
                })
              }}
              onBlur={() => setIsDeadlineFocused(false)}
              onChange={(e) => onDeadlineChange(e.target.value)}
              className={`w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-xs sm:text-sm font-semibold text-[#0F172A] dark:text-white placeholder:text-[#94A3B8] text-right focus:outline-none focus:border-[#38BDF8] focus:bg-white dark:focus:bg-slate-900 transition shadow-xs ${
                isDeadlineDateMode ? '' : 'pl-10'
              }`}
            />
            {!isDeadlineDateMode && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B] dark:text-slate-400"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                  />
                </svg>
              </span>
            )}
          </div>
        </div>
      </div>
    </>
  )
}
