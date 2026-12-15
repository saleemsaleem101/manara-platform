import React, { useState, useId } from 'react'
import type { Skill } from '../../types'
import { TAXONOMY_TRACKS } from '../../constants/skillsTaxonomy'

export type SkillProficiencyLevel = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | 'EXPERT'

export interface SelectedJobSkill {
  skill: number
  is_required: boolean
  required_level: SkillProficiencyLevel
  weight: number
}

interface JobSkillsRequirementsSectionProps {
  catalogSkills: Skill[]
  selectedSkills: SelectedJobSkill[]
  onToggleSkill: (skillId: number) => void
  onUpdateSelectedSkill: (skillId: number, patch: Partial<SelectedJobSkill>) => void
  onToggleTrackSkills: (trackSkills: string[]) => void
  onClearSelectedSkills: () => void
}

export const JobSkillsRequirementsSection: React.FC<JobSkillsRequirementsSectionProps> = ({
  catalogSkills,
  selectedSkills,
  onToggleSkill,
  onUpdateSelectedSkill,
  onToggleTrackSkills,
  onClearSelectedSkills,
}) => {
  const [skillSearch, setSkillSearch] = useState('')
  const [selectedTrackTab, setSelectedTrackTab] = useState<string>('ALL')
  const skillSearchInputId = useId()

  const selectedSkillIds = selectedSkills.map((s) => s.skill)

  const filteredSkills = catalogSkills.filter((sk) => {
    const matchesSearch = !skillSearch.trim() || sk.name.toLowerCase().includes(skillSearch.toLowerCase().trim())
    if (!matchesSearch) return false
    if (selectedTrackTab === 'ALL') return true
    const currentTrack = TAXONOMY_TRACKS.find((t) => t.id === selectedTrackTab)
    if (!currentTrack) return true
    return currentTrack.skills.some((name) => name.toLowerCase() === sk.name.toLowerCase())
  })

  return (
    <div className="pt-2">
      <div className="flex items-center justify-between mb-2">
        <div>
          <label htmlFor={skillSearchInputId} className="block text-xs font-bold text-[#6C4F3D] dark:text-slate-300">
            المهارات والتقنيات المطلوبة (دليل كلية الحاسبات والهندسة) <span className="text-rose-500">*</span>
          </label>
          <p className="text-[11px] text-[#6C4F3D] dark:text-slate-400 mt-0.5">
            حدد المهارات المطلوبة بدقة لتفعيل معامل تغطية المهارات الموزون بمستوى الإتقان (دون عقوبة للمهارات الإضافية).
          </p>
        </div>
        <span className="text-[11px] px-2.5 py-1 rounded-full bg-sky-100 dark:bg-sky-950/60 text-[#0284C7] dark:text-sky-300 font-black border border-sky-200 dark:border-sky-800 shadow-2xs">
          المحدد: <bdi dir="ltr">{selectedSkillIds.length}</bdi> مهارات
        </span>
      </div>

      {/* 1. Selected Skills Tray */}
      {selectedSkills.length > 0 ? (
        <div className="p-3.5 rounded-2xl bg-gradient-to-r from-sky-50 via-blue-50/50 to-indigo-50/40 dark:from-sky-950/40 dark:via-slate-900 dark:to-slate-900/50 border border-sky-200/90 dark:border-sky-800 shadow-2xs mb-3.5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[12px] font-black text-[#0284C7] dark:text-sky-300 flex items-center gap-1.5">
              <span>✨</span>
              <span>المهارات المطلوبة للوظيفة وتفاصيل كل مهارة ({selectedSkills.length}):</span>
            </span>
            <button
              type="button"
              onClick={onClearSelectedSkills}
              className="text-[11px] font-bold text-rose-500 hover:text-rose-700 hover:underline cursor-pointer"
            >
              مسح الكل ↺
            </button>
          </div>

          <div className="space-y-2 max-h-72 overflow-y-auto p-1">
            {selectedSkills.map((item) => {
              const skObj = catalogSkills.find((s) => s.id === item.skill)
              if (!skObj) return null
              return (
                <div
                  key={item.skill}
                  className="px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-sky-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2 shadow-2xs"
                >
                  <div className="flex items-center gap-2 min-w-[140px]">
                    <span className="text-[12px] font-black text-slate-800 dark:text-slate-100">{skObj.name}</span>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                        item.is_required
                          ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                          : 'bg-sky-50 dark:bg-sky-950/60 text-[#0284C7] dark:text-sky-300 border border-sky-200 dark:border-sky-800'
                      }`}
                    >
                      {item.is_required ? 'إلزامية' : 'تفضيلية'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <label className="flex items-center gap-1 text-[11px] font-bold text-slate-600 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={item.is_required}
                        onChange={(e) => onUpdateSelectedSkill(item.skill, { is_required: e.target.checked })}
                        className="rounded accent-[#0284C7] cursor-pointer"
                      />
                      <span>إلزامية</span>
                    </label>

                    <select
                      aria-label={`المستوى المطلوب لمهارة ${skObj.name}`}
                      value={item.required_level}
                      onChange={(e) =>
                        onUpdateSelectedSkill(item.skill, {
                          required_level: e.target.value as SkillProficiencyLevel,
                        })
                      }
                      className="px-2 py-1 rounded-lg border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-900 text-[11px] font-bold text-[#0F172A] dark:text-white"
                    >
                      <option value="BEGINNER">مبتدئ</option>
                      <option value="INTERMEDIATE">متوسط</option>
                      <option value="ADVANCED">متقدم</option>
                      <option value="EXPERT">خبير</option>
                    </select>

                    <label className="flex items-center gap-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      <span>الوزن:</span>
                      <input
                        type="number"
                        min={0.1}
                        max={10}
                        step={0.1}
                        value={item.weight}
                        onChange={(e) =>
                          onUpdateSelectedSkill(item.skill, {
                            weight: Math.min(10, Math.max(0.1, Number(e.target.value) || 1.0)),
                          })
                        }
                        className="w-16 px-2 py-1 rounded-lg border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-900 text-[11px] font-mono font-bold text-center text-[#0F172A] dark:text-white"
                      />
                    </label>

                    <button
                      type="button"
                      onClick={() => onToggleSkill(item.skill)}
                      className="w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-700 hover:bg-rose-100 dark:hover:bg-rose-900/50 hover:text-rose-600 text-slate-500 text-xs flex items-center justify-center cursor-pointer transition"
                      title="إزالة المهارة"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      ) : (
        <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-900/60 mb-3.5 flex items-center gap-2.5">
          <span className="text-amber-500 text-base">💡</span>
          <span className="text-[11.5px] font-medium text-amber-900 dark:text-amber-200">
            اختر التخصص أدناه أو استخدم البحث لتحديد المهارات المطلوبة. كلما حددت المهارات بدقة، كلما رشحت الخوارزمية الخريجين الأنسب تلقائياً.
          </span>
        </div>
      )}

      {/* 2. Search & Track Filter Tabs */}
      <div className="space-y-2 mb-3">
        <div className="relative">
          <input
            id={skillSearchInputId}
            type="text"
            value={skillSearch}
            onChange={(e) => setSkillSearch(e.target.value)}
            placeholder="🔍 ابحث بالاسم: React, Python, Docker, Flutter, C++, Security..."
            className="w-full h-10 px-4 pe-9 rounded-xl border border-[#E8DEC8] dark:border-slate-700 text-xs font-semibold bg-[#FAF7F2] dark:bg-slate-800 text-[#0F172A] dark:text-white focus:outline-none focus:border-[#0284C7] focus:bg-white dark:focus:bg-slate-900 transition shadow-2xs"
          />
          {skillSearch && (
            <button
              type="button"
              onClick={() => setSkillSearch('')}
              className="absolute left-3 top-2.5 text-xs text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
            >
              ✕
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[#FAF7F2] dark:bg-slate-800/80 border border-[#E8DEC8] dark:border-slate-700">
          <button
            type="button"
            onClick={() => setSelectedTrackTab('ALL')}
            className={`px-3 py-1.5 rounded-lg text-[11px] font-black transition cursor-pointer flex items-center gap-1.5 ${
              selectedTrackTab === 'ALL'
                ? 'bg-[#0284C7] text-white shadow-2xs'
                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-[#0284C7]'
            }`}
          >
            <span>🌐</span>
            <span>كافة التخصصات ({catalogSkills.length})</span>
          </button>

          {TAXONOMY_TRACKS.map((t) => {
            const isCurrent = selectedTrackTab === t.id
            const countInTrack = catalogSkills.filter(
              (cs) => t.skills.some((n) => n.toLowerCase() === cs.name.toLowerCase()) && selectedSkillIds.includes(cs.id)
            ).length
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSelectedTrackTab(t.id)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer flex items-center gap-1.5 ${
                  isCurrent
                    ? 'bg-[#0284C7] text-white shadow-2xs font-black'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-[#0284C7] border border-slate-100 dark:border-slate-700'
                }`}
              >
                <span>{t.icon}</span>
                <span>{t.name}</span>
                {countInTrack > 0 && (
                  <span
                    className={`text-[9.5px] px-1.5 py-0.2 rounded-full font-black ${
                      isCurrent ? 'bg-white/20 text-white' : 'bg-sky-100 dark:bg-sky-900/60 text-[#0284C7] dark:text-sky-300'
                    }`}
                  >
                    ✓ {countInTrack}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </div>

      {/* 3. Skills Catalog Chips Grid */}
      <div className="p-3 rounded-2xl border border-sky-100 dark:border-slate-700 bg-white dark:bg-slate-900/60 shadow-2xs">
        {selectedTrackTab !== 'ALL' && (() => {
          const activeTrackObj = TAXONOMY_TRACKS.find((t) => t.id === selectedTrackTab)
          if (!activeTrackObj) return null
          return (
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-[11.5px] font-black text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <span>{activeTrackObj.icon}</span>
                <span>
                  {activeTrackObj.name} ({filteredSkills.length} مهارة)
                </span>
              </span>
              <button
                type="button"
                onClick={() => onToggleTrackSkills(activeTrackObj.skills)}
                className="text-[10.5px] font-bold text-[#0284C7] dark:text-sky-400 hover:underline cursor-pointer"
              >
                تحديد / إلغاء تحديد الكل في هذا التخصص
              </button>
            </div>
          )
        })()}

        <div className="max-h-56 overflow-y-auto flex flex-wrap gap-1.5 pt-1">
          {filteredSkills.map((sk) => {
            const isSelected = selectedSkillIds.includes(sk.id)
            return (
              <button
                key={sk.id}
                type="button"
                onClick={() => onToggleSkill(sk.id)}
                className={`px-3 py-1.5 rounded-xl text-[11.5px] font-bold transition flex items-center gap-1.5 cursor-pointer border ${
                  isSelected
                    ? 'bg-[#0284C7] text-white border-[#0284C7] font-black shadow-xs ring-2 ring-sky-300 dark:ring-sky-600'
                    : 'bg-[#FAF7F2] dark:bg-slate-800 text-[#0F172A] dark:text-slate-200 border-[#E8DEC8] dark:border-slate-700 hover:border-[#0284C7] hover:bg-sky-50 dark:hover:bg-slate-700'
                }`}
              >
                <span>{sk.name}</span>
                <span className={isSelected ? 'text-white font-black' : 'text-sky-600 font-black'}>
                  {isSelected ? '✓' : '+'}
                </span>
              </button>
            )
          })}
          {filteredSkills.length === 0 && (
            <div className="w-full text-center py-4 text-xs text-slate-500 dark:text-slate-400">
              لا توجد مهارات مطابقة في هذا التصنيف
            </div>
          )}
        </div>
      </div>

      {/* Algorithm explanation tip */}
      <div className="mt-2.5 p-3 rounded-xl bg-sky-50/60 dark:bg-sky-950/30 border border-sky-200/60 dark:border-sky-900/40 space-y-1.5 text-[11px] text-[#0369A1] dark:text-sky-300">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-1.5">
            <span>📐</span>
            <span>
              معيار المهارات التقنية يمثل افتراضياً <strong>35%</strong> من إجمالي درجة التوافق (تغطية موزونة بمستوى الإتقان دون عقوبة الإضافات).
            </span>
          </span>
          <span
            className="font-mono font-bold text-[10px] bg-white dark:bg-slate-800 px-2 py-0.5 rounded border border-sky-200 dark:border-sky-800"
            dir="ltr"
          >
            Ss = |A ∩ B|_w / |B|_w
          </span>
        </div>
        <p className="text-[10.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
          💡 تفعيل خيار <strong>«إلزامية»</strong> يُظهر تنبيهاً حاسماً عند فرز المرشحين حال نقص المهارة، ويمكن رفع <strong>«الوزن»</strong> (مثلاً <bdi dir="ltr">2.0</bdi> أو <bdi dir="ltr">3.0</bdi>) لزيادة ثقل المهارة حسابياً في الدرجة (مع بقاء الوزن قابلاً للتعديل).
        </p>
      </div>
    </div>
  )
}
