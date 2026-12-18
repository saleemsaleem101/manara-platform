import React, { useState } from 'react'
import type { GraduateSkill } from '../../types'
import { TAXONOMY_TRACKS, TOTAL_TAXONOMY_SKILLS } from '../../constants/skillsTaxonomy'

interface PortfolioSkillsSectionProps {
  graduateSkills: GraduateSkill[]
  techSkills: GraduateSkill[]
  softSkills: GraduateSkill[]
  onOpenAddSkill: (presetSkillName?: string) => void
  onOpenEditSkill: (skill: GraduateSkill) => void
  onUpdateSkillLevel: (id: number, newLevel: string, skillName?: string) => Promise<void>
  onDeleteSkill: (id: number) => Promise<void>
}

export const PortfolioSkillsSection: React.FC<PortfolioSkillsSectionProps> = ({
  graduateSkills,
  techSkills,
  softSkills,
  onOpenAddSkill,
  onOpenEditSkill,
  onUpdateSkillLevel,
  onDeleteSkill,
}) => {
  const [selectedTaxonomyTab, setSelectedTaxonomyTab] = useState<string | null>(null)
  const [showFullTaxonomyExplorer, setShowFullTaxonomyExplorer] = useState(false)

  const renderSkillBadges = (items: GraduateSkill[], isTechnical: boolean) => (
    <div className="flex flex-wrap gap-2.5">
      {items.map((sk) => (
        <div
          key={sk.id}
          className={`px-3 py-1.5 rounded-2xl bg-white dark:bg-slate-800/90 border text-[12px] font-bold flex items-center gap-2 group transition hover:border-[#0284C7] shadow-2xs ${
            isTechnical
              ? 'border-sky-200/90 dark:border-slate-700 text-[#0F172A] dark:text-slate-100'
              : 'border-[#E8DEC8] dark:border-slate-700 text-[#0F172A] dark:text-slate-200'
          }`}
        >
          <button
            type="button"
            onClick={() => onOpenEditSkill(sk)}
            className={`${isTechnical ? "font-['Plus_Jakarta_Sans'] " : ''}font-black text-[#0F172A] dark:text-white hover:text-[#0284C7] dark:hover:text-sky-300 transition cursor-pointer flex items-center gap-1.5 text-start`}
            title="انقر لتعديل مستوى المهارة"
          >
            <span>{sk.skill_name}</span>
            <span className="text-[10px] text-slate-400 group-hover:text-[#0284C7] transition">✏️</span>
          </button>

          <select
            value={sk.proficiency_level}
            onChange={(e) => onUpdateSkillLevel(sk.id, e.target.value, sk.skill_name)}
            className={`text-[10.5px] font-black rounded-lg px-2 py-0.5 border cursor-pointer transition focus:outline-none focus:ring-1 focus:ring-sky-400 ${
              sk.proficiency_level === 'EXPERT'
                ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-700'
                : sk.proficiency_level === 'ADVANCED'
                ? 'bg-sky-50 dark:bg-sky-950/50 text-[#0284C7] dark:text-sky-300 border-sky-300 dark:border-sky-700'
                : sk.proficiency_level === 'INTERMEDIATE'
                ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border-blue-300 dark:border-blue-700'
                : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700'
            }`}
            title="تغيير مستوى الإتقان فوراً"
          >
            <option value="BEGINNER">🌱 مبتدئ</option>
            <option value="INTERMEDIATE">⚡ متوسط</option>
            <option value="ADVANCED">🚀 متقدم</option>
            <option value="EXPERT">🏆 خبير</option>
          </select>

          <button
            type="button"
            onClick={() => onDeleteSkill(sk.id)}
            className="text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-full w-5 h-5 flex items-center justify-center transition text-[11px] font-bold cursor-pointer"
            title="حذف المهارة من ملفك"
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  )

  return (
    <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl p-6 sm:p-7 border border-[#E8DEC8] dark:border-slate-800 shadow-sm transition-all">
      <div className="flex items-center justify-between pb-4 border-b border-[#E8DEC8]/60 dark:border-slate-800 mb-5">
        <div className="flex items-center gap-2.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#38BDF8]" />
          <h2 className="text-[16px] font-black text-[#0F172A] dark:text-white">
            1. المهارات المعتمدة (التقنية والشخصية)
          </h2>
        </div>
        <span
          className={`px-3.5 py-1 rounded-full text-[11px] font-bold border ${
            techSkills.length > 0
              ? 'bg-[#E0F2FE] dark:bg-sky-950/60 text-[#0284C7] dark:text-sky-300 border-[#BAE6FD] dark:border-sky-800'
              : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
          }`}
        >
          {techSkills.length > 0
            ? `مهاراتك المسجلة (${techSkills.length} / 15 تقنية) ✓`
            : 'لم تُضف مهارات تقنية بعد'}
        </span>
      </div>

      {/* Comprehensive Faculty Taxonomy Catalog Showcase */}
      <div className="mb-6 p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-sky-50/70 via-sky-50/30 to-amber-50/40 dark:from-sky-950/40 dark:via-slate-900 dark:to-amber-950/20 border border-sky-200 dark:border-sky-900/60 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-sky-200/60 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <span className="text-xl">🎓</span>
            <div>
              <h4 className="text-[13px] sm:text-[14px] font-black text-[#0F172A] dark:text-white">
                دليل المهارات المهيكلة المعتمد لكلية الحاسبات والهندسة (Predefined Taxonomy)
              </h4>
              <p className="text-[11px] text-[#0284C7] dark:text-sky-400 font-semibold">
                {TOTAL_TAXONOMY_SKILLS} مهارة ولغة برمجية معتمدة تغطي كافة مسارات وأقسام كلية الحاسبات والهندسة بالكامل
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowFullTaxonomyExplorer(!showFullTaxonomyExplorer)}
            className="self-start sm:self-auto px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-[11px] font-bold text-[#0284C7] dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-slate-700 transition cursor-pointer flex items-center gap-1.5 shadow-xs"
          >
            <span>
              {showFullTaxonomyExplorer
                ? 'إخفاء تفاصيل الدليل ▲'
                : `استعراض تصنيفات الدليل الشامل (${TOTAL_TAXONOMY_SKILLS} مهارة) ▼`}
            </span>
          </button>
        </div>

        <p className="text-[#475569] dark:text-slate-300 text-[11.5px] leading-relaxed mt-2.5">
          تعتمد المنصة دليلاً مهيكلاً شاملاً لكافة أقسام كلية الحاسبات والهندسة يمنع تباين المسميات اللغوية العشوائية ويوفر مدخلات قياسية ذات معرفات فريدة لخوارزمية المطابقة الموزونة (معامل تغطية المهارات التقنية غير المتماثل بدون عقوبة للإضافات وبسقف أقصى 15 مهارة تقنية). يشمل الدليل ({TOTAL_TAXONOMY_SKILLS} مهارة):{' '}
          {TAXONOMY_TRACKS.map((t) => `${t.skills.length} في ${t.name}`).join('، ')}.
        </p>

        {showFullTaxonomyExplorer && (
          <div className="mt-4 pt-3.5 border-t border-sky-200/50 dark:border-slate-800">
            {selectedTaxonomyTab === null ? (
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[12px] font-black text-[#0F172A] dark:text-white">
                    👇 اختر التخصص الأكاديمي أولاً لاستعراض لغاته ومهاراته المعتمدة:
                  </span>
                  <span className="text-[11px] font-bold text-[#0284C7] dark:text-sky-400">
                    7 تخصصات أكاديمية
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                  {TAXONOMY_TRACKS.map((track) => (
                    <button
                      key={track.id}
                      type="button"
                      onClick={() => setSelectedTaxonomyTab(track.id)}
                      className="p-3.5 rounded-2xl bg-white dark:bg-slate-800/90 border border-sky-100 dark:border-slate-700/80 hover:border-[#0284C7] hover:shadow-sm text-start transition cursor-pointer flex flex-col justify-between group"
                    >
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <span className="text-xl p-1.5 rounded-xl bg-sky-50 dark:bg-sky-950/40 text-sky-600 border border-sky-100 dark:border-sky-900/40">
                          {track.icon}
                        </span>
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-sky-100 dark:bg-sky-900/60 text-[#0284C7] dark:text-sky-300">
                          {track.badge}
                        </span>
                      </div>
                      <div>
                        <h5 className="text-[12.5px] font-black text-[#0F172A] dark:text-white group-hover:text-[#0284C7] transition-colors mb-1">
                          {track.name}
                        </h5>
                        <p className="text-[10.5px] text-[#64748B] dark:text-slate-400 line-clamp-2 leading-relaxed">
                          {track.desc}
                        </p>
                      </div>
                      <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] font-bold text-[#0284C7] dark:text-sky-400">
                        <span>استعراض المهارات واللغات</span>
                        <span className="group-hover:translate-x-[-3px] transition-transform">➔</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              (() => {
                const activeTrack = TAXONOMY_TRACKS.find((t) => t.id === selectedTaxonomyTab)
                if (!activeTrack) return null
                return (
                  <div className="p-4 rounded-2xl bg-white/90 dark:bg-slate-900/90 border border-sky-200 dark:border-slate-700">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800 mb-3">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedTaxonomyTab(null)}
                          className="px-3 py-1.5 rounded-xl bg-[#FAF7F2] dark:bg-slate-800 border border-sky-300 dark:border-slate-700 text-[11px] font-black text-[#0284C7] dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-slate-700 transition cursor-pointer flex items-center gap-1.5 shadow-2xs"
                        >
                          <span>←</span>
                          <span>العودة إلى قائمة التخصصات (اختيار تخصص آخر)</span>
                        </button>
                        <span className="text-[12.5px] font-black text-[#0F172A] dark:text-white flex items-center gap-1.5">
                          <span>{activeTrack.icon}</span>
                          <span>{activeTrack.name} ({activeTrack.skills.length} مهارة معتمدة)</span>
                        </span>
                      </div>
                      <p className="text-[11px] text-[#64748B] dark:text-slate-400">{activeTrack.desc}</p>
                    </div>

                    <div className="flex flex-wrap gap-1.5 max-h-56 overflow-y-auto pt-1">
                      {activeTrack.skills.map((skillName) => {
                        const existing = graduateSkills.find(
                          (gs) => (gs.skill_name || '').toLowerCase() === skillName.toLowerCase()
                        )
                        return (
                          <button
                            key={skillName}
                            type="button"
                            onClick={() => {
                              if (existing) {
                                onOpenEditSkill(existing)
                              } else {
                                onOpenAddSkill(skillName)
                              }
                            }}
                            className={`px-2.5 py-1.5 rounded-xl border text-[11.5px] font-bold transition cursor-pointer flex items-center gap-1.5 shadow-2xs ${
                              existing
                                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800 hover:border-[#0284C7]'
                                : 'bg-[#F0F9FF] dark:bg-sky-950/40 text-[#0369A1] dark:text-sky-300 border-sky-200/80 dark:border-sky-800 hover:bg-sky-100 dark:hover:bg-sky-900/60'
                            }`}
                            title={existing ? 'هذه المهارة في ملفك - انقر لتعديل مستواها' : 'اضغط لإضافة المهارة إلى ملفك'}
                          >
                            <span>{skillName}</span>
                            {existing ? (
                              <span className="text-[9.5px] px-1.5 py-0.2 rounded-md bg-emerald-200/80 dark:bg-emerald-900 text-emerald-900 dark:text-emerald-100 font-black">
                                {existing.proficiency_level === 'EXPERT'
                                  ? '🏆 خبير'
                                  : existing.proficiency_level === 'ADVANCED'
                                  ? '🚀 متقدم'
                                  : existing.proficiency_level === 'INTERMEDIATE'
                                  ? '⚡ متوسط'
                                  : '🌱 مبتدئ'}{' '}
                                ✏️
                              </span>
                            ) : (
                              <span className="text-[10px] text-sky-500 font-black">+</span>
                            )}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )
              })()
            )}
          </div>
        )}
      </div>

      {/* Technical Skills */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <h3 className="text-[13px] font-bold text-[#475569] dark:text-slate-300">
              المهارات التقنية والبرمجية (Technical Skills):
            </h3>
            <span className="text-[10.5px] px-2 py-0.5 rounded-full font-black bg-[#E0F2FE] dark:bg-sky-950/60 text-[#0284C7] dark:text-sky-300 border border-[#BAE6FD] dark:border-sky-800 font-mono">
              <bdi dir="ltr">{techSkills.length} / 15</bdi>
            </span>
          </div>
          <button
            type="button"
            onClick={() => onOpenAddSkill()}
            className="text-[12px] font-bold text-[#0284C7] dark:text-sky-400 hover:underline cursor-pointer"
          >
            + إضافة مهارة
          </button>
        </div>

        {techSkills.length === 0 ? (
          <p className="text-[12px] text-[#94A3B8] italic bg-[#FAF7F2] dark:bg-slate-800/40 p-4 rounded-xl border border-dashed border-[#E8DEC8] dark:border-slate-700">
            لم تقم بإضافة مهارات تقنية بعد. اضغط على زر (+ مهارة) أعلاه لإضافة أول مهارة.
          </p>
        ) : (
          renderSkillBadges(techSkills, true)
        )}
      </div>

      {/* Soft Skills */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-[13px] font-bold text-[#475569] dark:text-slate-300">
            المهارات الشخصية والناعمة (Soft Skills):
          </h3>
        </div>

        {softSkills.length === 0 ? (
          <p className="text-[12px] text-[#94A3B8] italic bg-[#FAF7F2] dark:bg-slate-800/40 p-4 rounded-xl border border-dashed border-[#E8DEC8] dark:border-slate-700">
            لم تقم بإضافة مهارات شخصية بعد.
          </p>
        ) : (
          renderSkillBadges(softSkills, false)
        )}
      </div>
    </div>
  )
}
