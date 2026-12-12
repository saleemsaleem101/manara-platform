import React, { useId } from 'react'
import { Link } from 'react-router-dom'

interface JobWeightsConfigPanelProps {
  skillsWeight: number
  onSkillsWeightChange: (val: number) => void
  projectsWeight: number
  onProjectsWeightChange: (val: number) => void
  expWeight: number
  onExpWeightChange: (val: number) => void
  majorWeight: number
  onMajorWeightChange: (val: number) => void
  qualWeight: number
  onQualWeightChange: (val: number) => void
  minMatchScore: number
  onMinMatchScoreChange: (val: number) => void
  topKLimit: number | null
  onTopKLimitChange: (val: number | null) => void
  totalWeight: number
  isWeightsValid: boolean
  isSubmitting: boolean
  isEditMode: boolean
  onApplyPreset: (preset: { skills: number; projects: number; exp: number; major: number; qual: number }) => void
}

export const JobWeightsConfigPanel: React.FC<JobWeightsConfigPanelProps> = ({
  skillsWeight,
  onSkillsWeightChange,
  projectsWeight,
  onProjectsWeightChange,
  expWeight,
  onExpWeightChange,
  majorWeight,
  onMajorWeightChange,
  qualWeight,
  onQualWeightChange,
  minMatchScore,
  onMinMatchScoreChange,
  topKLimit,
  onTopKLimitChange,
  totalWeight,
  isWeightsValid,
  isSubmitting,
  isEditMode,
  onApplyPreset,
}) => {
  const skillsWeightSliderId = useId()
  const projectsWeightSliderId = useId()
  const expWeightSliderId = useId()
  const majorWeightSliderId = useId()
  const qualWeightSliderId = useId()
  const minScoreSliderId = useId()
  const topKSelectId = useId()

  const weightSliders = [
    {
      id: skillsWeightSliderId,
      label: '1. وزن المهارات التقنية (التغطية الموزونة)',
      value: skillsWeight,
      onChange: onSkillsWeightChange,
      badgeClass: 'text-[#0284C7] dark:text-[#38BDF8] bg-[#E0F2FE]/70 dark:bg-sky-950/60 border-[#BAE6FD] dark:border-sky-800',
      accentClass: 'accent-[#0284C7] dark:accent-[#38BDF8]',
    },
    {
      id: projectsWeightSliderId,
      label: '2. وزن المشاريع البرمجية الموثقة (GitHub / Demo)',
      value: projectsWeight,
      onChange: onProjectsWeightChange,
      badgeClass: 'text-[#B45309] dark:text-[#FBBF24] bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800',
      accentClass: 'accent-[#D97706] dark:accent-[#FBBF24]',
    },
    {
      id: expWeightSliderId,
      label: '3. وزن الخبرة والتدريب الميداني (بالأشهر)',
      value: expWeight,
      onChange: onExpWeightChange,
      badgeClass: 'text-[#0284C7] dark:text-[#38BDF8] bg-[#E0F2FE]/70 dark:bg-sky-950/60 border-[#BAE6FD] dark:border-sky-800',
      accentClass: 'accent-[#0284C7] dark:accent-[#38BDF8]',
    },
    {
      id: majorWeightSliderId,
      label: '4. وزن التخصص الأكاديمي',
      value: majorWeight,
      onChange: onMajorWeightChange,
      badgeClass: 'text-[#0284C7] dark:text-[#38BDF8] bg-[#E0F2FE]/70 dark:bg-sky-950/60 border-[#BAE6FD] dark:border-sky-800',
      accentClass: 'accent-[#0284C7] dark:accent-[#38BDF8]',
    },
    {
      id: qualWeightSliderId,
      label: '5. وزن المؤهل التعليمي',
      value: qualWeight,
      onChange: onQualWeightChange,
      badgeClass: 'text-[#0284C7] dark:text-[#38BDF8] bg-[#E0F2FE]/70 dark:bg-sky-950/60 border-[#BAE6FD] dark:border-sky-800',
      accentClass: 'accent-[#0284C7] dark:accent-[#38BDF8]',
    },
  ]

  return (
    <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl border border-[#E8DEC8] dark:border-slate-800 p-6 sm:p-8 shadow-sm sticky top-24">
      <div className="flex items-center gap-3 border-b border-[#E8DEC8] dark:border-slate-800 pb-4 mb-6">
        <div className="w-10 h-10 rounded-2xl bg-gradient-to-r from-[#0EA5E9] to-[#38BDF8] text-white font-black flex items-center justify-center text-base shadow-sm">
          2
        </div>
        <div>
          <h2 className="text-lg font-black text-[#0F172A] dark:text-white">أوزان معايير التوافق (5 معايير)</h2>
          <p className="text-xs text-[#6C4F3D] dark:text-slate-400">حدد أوزان العوامل الخمسة بشرط: المجموع = 1.0 (100%) تماماً</p>
        </div>
      </div>

      {/* Formula Badge */}
      <div className="p-4 rounded-2xl bg-[#FAF7F2] dark:bg-slate-800/60 border border-[#E8DEC8] dark:border-slate-700 mb-4 text-xs">
        <div className="flex items-center justify-between font-black mb-2">
          <span className="text-[#0284C7] dark:text-[#38BDF8]">صيغة التوافق الموزونة (SAW):</span>
          <span className="font-mono text-[#0284C7] dark:text-[#38BDF8] bg-[#E0F2FE]/70 dark:bg-sky-950/60 px-2 py-0.5 rounded-md border border-[#BAE6FD] dark:border-sky-800">
            ∑w = 1.00 (100%)
          </span>
        </div>
        <p className="text-[#6C4F3D] dark:text-slate-300 text-[11px] leading-relaxed font-mono" dir="ltr">
          Score = (ws × Ss) + (wp × Sp) + (we × Se) + (wm × Sm) + (wq × Sq)
        </p>
      </div>

      {/* Quick Weight Presets */}
      <div className="mb-5 space-y-2">
        <span className="text-[11px] font-bold text-[#6C4F3D] dark:text-slate-400 block">أنماط الأوزان السريعة والمخصصة:</span>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onApplyPreset({ skills: 0.40, projects: 0.35, major: 0.15, exp: 0.0, qual: 0.10 })}
            className={`p-2.5 rounded-xl border text-[11px] font-bold text-start transition cursor-pointer ${
              expWeight === 0.0 && projectsWeight === 0.35 && skillsWeight === 0.40
                ? 'bg-[#E0F2FE]/70 dark:bg-sky-950/60 border-[#BAE6FD] dark:border-sky-800 text-[#0284C7] dark:text-[#38BDF8]'
                : 'bg-[#FAF7F2] dark:bg-slate-800 border-[#E8DEC8] dark:border-slate-700 text-[#0F172A] dark:text-white hover:border-[#38BDF8]'
            }`}
          >
            <div className="font-black flex items-center gap-1 mb-0.5">
              <span>🎓</span>
              <span>نمط خريجي الحاسوب الجدد</span>
            </div>
            <span className="text-[10px] text-[#6C4F3D] dark:text-slate-400 block">
              40% مهارات • 35% مشاريع • 15% تخصص • 0% خبرة • 10% مؤهل
            </span>
          </button>

          <button
            type="button"
            onClick={() => onApplyPreset({ skills: 0.35, projects: 0.20, exp: 0.20, major: 0.15, qual: 0.10 })}
            className={`p-2.5 rounded-xl border text-[11px] font-bold text-start transition cursor-pointer ${
              expWeight === 0.20 && projectsWeight === 0.20 && skillsWeight === 0.35 && majorWeight === 0.15
                ? 'bg-[#E0F2FE]/70 dark:bg-sky-950/60 border-[#BAE6FD] dark:border-sky-800 text-[#0284C7] dark:text-[#38BDF8]'
                : 'bg-[#FAF7F2] dark:bg-slate-800 border-[#E8DEC8] dark:border-slate-700 text-[#0F172A] dark:text-white hover:border-[#38BDF8]'
            }`}
          >
            <div className="font-black flex items-center gap-1 mb-0.5">
              <span>⚖️</span>
              <span>النمط الموزون القياسي</span>
            </div>
            <span className="text-[10px] text-[#6C4F3D] dark:text-slate-400 block">
              35% مهارات • 20% مشاريع • 20% خبرة • 15% تخصص • 10% مؤهل
            </span>
          </button>
        </div>
      </div>

      {/* 5 Weights Sliders */}
      <div className="space-y-4">
        {weightSliders.map((slider) => (
          <div key={slider.id} className="p-3.5 rounded-2xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2]/80 dark:bg-slate-800/60">
            <div className="flex items-center justify-between text-xs font-bold mb-1.5">
              <label htmlFor={slider.id} className="text-[#0F172A] dark:text-white">{slider.label}</label>
              <span className={`font-mono px-2 py-0.5 rounded-md border ${slider.badgeClass}`}>
                <bdi dir="ltr">{(slider.value * 100).toFixed(0)}% ({slider.value.toFixed(2)})</bdi>
              </span>
            </div>
            <input
              id={slider.id}
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={slider.value}
              onChange={(e) => slider.onChange(parseFloat(e.target.value))}
              className={`w-full cursor-pointer ${slider.accentClass}`}
            />
          </div>
        ))}

        {/* Total Weight Verification Badge */}
        <div
          className={`p-4 rounded-2xl border flex items-center justify-between text-xs font-black transition ${
            isWeightsValid
              ? 'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
              : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300'
          }`}
        >
          <div className="flex items-center gap-2">
            <span className="text-base">{isWeightsValid ? '✓' : '⚠'}</span>
            <span>إجمالي مجموع الأوزان:</span>
          </div>
          <span className="font-mono text-sm">
            <bdi dir="ltr">{(totalWeight * 100).toFixed(0)}% / 100%</bdi>
          </span>
        </div>

        {/* Minimum Threshold */}
        <div className="pt-2">
          <div className="flex items-center justify-between text-xs font-bold mb-1.5">
            <label htmlFor={minScoreSliderId} className="text-[#0F172A] dark:text-white">الحد الأدنى لنسبة التوافق للظهور</label>
            <span className="font-mono text-[#0F172A] dark:text-white bg-[#FAF7F2] dark:bg-slate-800 border border-[#E8DEC8] dark:border-slate-700 px-2 py-0.5 rounded-md">
              <bdi dir="ltr">{(minMatchScore * 100).toFixed(0)}%</bdi>
            </span>
          </div>
          <input
            id={minScoreSliderId}
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={minMatchScore}
            onChange={(e) => onMinMatchScoreChange(parseFloat(e.target.value))}
            className="w-full accent-[#0284C7] dark:accent-[#38BDF8] cursor-pointer"
          />
          <p className="text-[11px] text-[#6C4F3D] dark:text-slate-400 mt-1">
            يحدد عتبة المرشحين المؤهلين في القائمة المختصرة Top-K (مع بقاء استعراض جميع الطلبات متاحاً دون رفض آلي).
          </p>
        </div>

        {/* Top-K Limit Selector (FR-17) */}
        <div className="pt-2">
          <div className="flex items-center justify-between text-xs font-bold mb-1.5">
            <label htmlFor={topKSelectId} className="text-[#0F172A] dark:text-white">نطاق عرض أبرز المرشحين (Top-K)</label>
            <span className="font-mono text-[#0284C7] dark:text-[#38BDF8] bg-[#E0F2FE]/70 dark:bg-sky-950/60 border border-[#BAE6FD] dark:border-sky-800 px-2 py-0.5 rounded-md">
              {topKLimit === null ? 'عرض الكل' : `Top ${topKLimit}`}
            </span>
          </div>
          <select
            id={topKSelectId}
            value={topKLimit === null ? 'ALL' : String(topKLimit)}
            onChange={(e) => {
              const val = e.target.value
              onTopKLimitChange(val === 'ALL' ? null : Number(val))
            }}
            className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-xs font-bold text-[#0F172A] dark:text-white focus:outline-none focus:border-[#38BDF8] transition cursor-pointer"
          >
            <option value="5">أبرز 5 مرشحين (Top 5)</option>
            <option value="10">أبرز 10 مرشحين (Top 10 — الافتراضي)</option>
            <option value="15">أبرز 15 مرشحاً (Top 15)</option>
            <option value="ALL">عرض جميع المرشحين المستوفين (الكل)</option>
          </select>
          <p className="text-[11px] text-[#6C4F3D] dark:text-slate-400 mt-1">
            تُرتّب الخوارزمية الطلبات تنازلياً وتعرض هذا النطاق أولاً لدعم الاختيار الأولي (Shortlisting).
          </p>
        </div>
      </div>

      {/* Submit Buttons */}
      <div className="pt-6 border-t border-[#E8DEC8] dark:border-slate-800 space-y-3">
        <button
          type="submit"
          disabled={isSubmitting || !isWeightsValid}
          className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] hover:from-[#0369A1] hover:to-[#0284C7] disabled:opacity-50 disabled:cursor-not-allowed text-white font-black text-sm transition shadow-md hover:shadow-sky-500/20 flex items-center justify-center gap-2 cursor-pointer"
        >
          {isSubmitting ? (
            <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
          ) : (
            <span>{isEditMode ? 'حفظ تعديلات الوظيفة والأوزان' : 'نشر الوظيفة واعتماد الأوزان'}</span>
          )}
        </button>

        <Link
          to="/company/jobs"
          className="block text-center py-2.5 text-xs font-bold text-[#6C4F3D] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white transition"
        >
          إلغاء والعودة
        </Link>
      </div>
    </div>
  )
}
