import React from 'react'
import type { MatchDetailsBreakdown } from '../types'
import { QUALIFICATION_LABELS } from '../utils/qualifications'

interface MatchReasonDetailsProps {
  matchBreakdown?: MatchDetailsBreakdown
}

export const MatchReasonDetails: React.FC<MatchReasonDetailsProps> = ({ matchBreakdown }) => {
  if (!matchBreakdown) return null

  const skills = matchBreakdown.skills
  const projects = matchBreakdown.projects
  const exp = matchBreakdown.experience
  const spec = matchBreakdown.specialization
  const qual = matchBreakdown.qualification

  const majorTypeLabel =
    spec?.match_type === 'EXACT'
      ? 'تطابق تام (1.0)'
      : spec?.match_type === 'RELATED'
      ? 'تخصص حاسوبي متقارب (0.5)'
      : spec?.match_type === 'RELATED_DISABLED'
      ? 'غير مطابق (خيار التخصصات المتقاربة معطل)'
      : 'غير مطابق (0.0)'

  return (
    <div className="p-4 rounded-2xl bg-[#FAF7F2] dark:bg-slate-800/70 border border-[#E8DEC8] dark:border-slate-700 space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8DEC8]/70 dark:border-slate-700 pb-2.5">
        <h5 className="font-black text-[#0F172A] dark:text-white flex items-center gap-1.5">
          <span>📋</span>
          <span>تفصيل أسباب التوافق والمتطلبات المستوفاة والناقصة (FR-16)</span>
        </h5>
        <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-white dark:bg-slate-900 border border-[#E8DEC8] dark:border-slate-700 text-[#64748B] dark:text-slate-300 font-bold">
          أثر الفيديو التعريفي: 0% (اختياري للعرض فقط)
        </span>
      </div>

      {/* Skills Breakdown */}
      {skills && (() => {
        const missingRequiredCount = skills.mandatory_missing_count ?? skills.missing_required.length
        const mandatoryTotal = skills.mandatory_total ?? 0
        const hasMissingMandatory =
          skills.meets_mandatory === false || missingRequiredCount > 0 || skills.missing_required.length > 0
        const allMandatoryMet =
          !hasMissingMandatory && (skills.meets_mandatory === true || mandatoryTotal > 0)

        return (
          <div className="space-y-2">
            <div className="font-bold text-[#0F172A] dark:text-slate-200 flex items-center justify-between">
              <span>المهارات التقنية (القاموس الموحد):</span>
              {skills.extra_count > 0 && (
                <span className="text-[10px] text-[#0284C7] dark:text-sky-300 font-semibold">
                  +{skills.extra_count} مهارات إضافية (دون أي خصم)
                </span>
              )}
            </div>

            {hasMissingMandatory && (
              <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-[11px] text-rose-800 dark:text-rose-200 font-bold flex items-start gap-2">
                <span className="shrink-0">⚠</span>
                <span>
                  تنبيه إلزامي مستقل: ينقص المرشح{' '}
                  <bdi dir="ltr">{missingRequiredCount}</bdi> مهارة إلزامية (
                  {skills.missing_required.map((s) => s.name).join('، ') || 'غير مستوفاة'}) — يُعرض كإشارة قرار دون مضاعفة العقوبة في الدرجة.
                </span>
              </div>
            )}

            {allMandatoryMet && (
              <div className="px-2.5 py-1.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-[11px] text-emerald-700 dark:text-emerald-300 font-bold flex items-center gap-1.5">
                <span>✓</span>
                <span>
                  مستوفٍ لجميع المهارات الإلزامية المشترطة (
                  <bdi dir="ltr">
                    {skills.mandatory_matched ?? mandatoryTotal}/{mandatoryTotal}
                  </bdi>
                  )
                </span>
              </div>
            )}

            <div className="flex flex-wrap gap-1.5">
            {skills.matched.map((sk) => (
              <span
                key={`m-${sk.skill_id}`}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                  sk.status === 'MET'
                    ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                    : 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                }`}
              >
                ✓ {sk.name}
                {sk.status === 'PARTIAL_LEVEL' && sk.graduate_level && sk.required_level
                  ? ` (مستواك ${sk.graduate_level} / المطلوب ${sk.required_level})`
                  : ''}
              </span>
            ))}

            {skills.missing_required.map((sk) => (
              <span
                key={`mr-${sk.skill_id}`}
                className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800"
              >
                ✕ ناقصة (إلزامية): {sk.name}
              </span>
            ))}

            {skills.missing_optional.map((sk) => (
              <span
                key={`mo-${sk.skill_id}`}
                className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-amber-50/70 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
              >
                • ناقصة (مفضلة): {sk.name}
              </span>
            ))}

            {skills.required_count === 0 && (
              <span className="text-[11px] text-[#64748B] dark:text-slate-400">
                لم تُشترط مهارات تقنية محددة (تغطية كاملة تلقائياً ✓).
              </span>
            )}
            </div>
          </div>
        )
      })()}

      {/* Projects / Experience / Major / Qualification Summary Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {projects && (
          <div className="p-3 rounded-xl bg-white dark:bg-slate-900/90 border border-[#E8DEC8] dark:border-slate-700 space-y-1">
            <div className="font-bold text-[#0F172A] dark:text-white flex items-center justify-between">
              <span>المشاريع الموثقة</span>
              <span className={projects.score >= 1 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}>
                {projects.verified_count} / {projects.required_projects || 0}
              </span>
            </div>
            <p className="text-[11px] text-[#64748B] dark:text-slate-400">
              {projects.required_projects <= 0
                ? 'لا يُشترط عدد محدد للمشاريع (مستوفى ✓).'
                : projects.missing_count === 0
                ? `تم استيفاء المشاريع الموثقة المطلوبة (${projects.verified_count}) ✓.`
                : `ناقص ${projects.missing_count} مشروع موثق برابط GitHub أو معاينة حية.`}
            </p>
          </div>
        )}

        {exp && (
          <div className="p-3 rounded-xl bg-white dark:bg-slate-900/90 border border-[#E8DEC8] dark:border-slate-700 space-y-1">
            <div className="font-bold text-[#0F172A] dark:text-white flex items-center justify-between">
              <span>الخبرة والتدريب (بالأشهر)</span>
              <span className={exp.score >= 1 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}>
                {exp.total_months} / {exp.required_months} شهر
              </span>
            </div>
            <p className="text-[11px] text-[#64748B] dark:text-slate-400">
              عمل: <bdi dir="ltr">{exp.work_months}</bdi> ش + تدريب ميداني: <bdi dir="ltr">{exp.internship_months}</bdi> ش
              {exp.missing_months > 0 ? ` • ينقص ${exp.missing_months} شهر` : ' • مستوفى ✓'}
            </p>
          </div>
        )}

        {spec && (
          <div className="p-3 rounded-xl bg-white dark:bg-slate-900/90 border border-[#E8DEC8] dark:border-slate-700 space-y-1">
            <div className="font-bold text-[#0F172A] dark:text-white flex items-center justify-between">
              <span>التخصص الأكاديمي الهرمي</span>
              <span className={spec.score >= 1 ? 'text-emerald-600 dark:text-emerald-400' : spec.score > 0 ? 'text-[#0284C7] dark:text-sky-400' : 'text-rose-600 dark:text-rose-400'}>
                {majorTypeLabel}
              </span>
            </div>
            <p className="text-[11px] text-[#64748B] dark:text-slate-400">
              المطلوب: {spec.required_major || '—'} • المسجل: {spec.graduate_major || 'غير محدد'}
            </p>
          </div>
        )}

        {qual && (
          <div className="p-3 rounded-xl bg-white dark:bg-slate-900/90 border border-[#E8DEC8] dark:border-slate-700 space-y-1">
            <div className="font-bold text-[#0F172A] dark:text-white flex items-center justify-between">
              <span>المؤهل العلمي (ثنائي 1 أو 0)</span>
              <span className={qual.status === 'MET' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
                {qual.status === 'MET' ? 'مستوفٍ ✓ (1.0)' : 'أقل من المطلوب ✕ (0.0)'}
              </span>
            </div>
            <p className="text-[11px] text-[#64748B] dark:text-slate-400">
              المطلوب: {QUALIFICATION_LABELS[qual.required_level] || qual.required_level} • مؤهلك: {QUALIFICATION_LABELS[qual.graduate_level] || qual.graduate_level}
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
