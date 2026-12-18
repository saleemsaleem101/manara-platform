import React from 'react'
import type { GraduateSkill, Skill } from '../../types'
import { TAXONOMY_TRACKS } from '../../constants/skillsTaxonomy'

export interface BatchSkillItem {
  id?: number | string
  name: string
  proficiency_level: string
}

interface PortfolioSkillAddModalProps {
  isOpen: boolean
  selectedSkillsBatch: BatchSkillItem[]
  graduateSkills: GraduateSkill[]
  modalSelectedTrack: string | null
  batchDefaultProficiency: string
  isSubmittingSkills: boolean
  skillSearchQuery?: string
  skillSearchResults?: Skill[]
  isSearchingSkills?: boolean
  onSkillSearchChange?: (query: string) => void
  onClose: () => void
  onSubmit: (e: React.FormEvent) => void
  onSelectTrack: (trackId: string | null) => void
  onToggleSkillInBatch: (skName: string, explicitId?: number) => void
  onToggleAllTrackSkills: (trackSkills: string[]) => void
  onSetSkillProficiencyInBatch: (skName: string, level: string) => void
  onRemoveSkillFromBatch: (skName: string) => void
  onClearBatch: () => void
  onChangeDefaultProficiency: (level: string) => void
}

export const PortfolioSkillAddModal: React.FC<PortfolioSkillAddModalProps> = ({
  isOpen,
  selectedSkillsBatch,
  graduateSkills,
  modalSelectedTrack,
  batchDefaultProficiency,
  isSubmittingSkills,
  skillSearchQuery = '',
  skillSearchResults = [],
  isSearchingSkills = false,
  onSkillSearchChange,
  onClose,
  onSubmit,
  onSelectTrack,
  onToggleSkillInBatch,
  onToggleAllTrackSkills,
  onSetSkillProficiencyInBatch,
  onRemoveSkillFromBatch,
  onClearBatch,
  onChangeDefaultProficiency,
}) => {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-slate-900/60 dark:bg-black/70 backdrop-blur-md z-50 flex justify-center p-2 sm:p-4 overflow-y-auto overscroll-contain">
      <div className="glass-silk-card bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl rounded-2xl sm:rounded-3xl max-w-[620px] w-full max-h-[92dvh] my-auto flex flex-col overflow-hidden p-4 sm:p-7 shadow-2xl border border-[#E8DEC8] dark:border-slate-800 transition-all">
        <div className="shrink-0 flex items-start justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-3.5">
          <div>
            <h3 className="text-[17px] font-black text-[#0F172A] dark:text-white flex items-center gap-2">
              <span>إضافة مهارات إلى ملفك المهني</span>
              {selectedSkillsBatch.length > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-sky-100 dark:bg-sky-900/60 text-[#0284C7] dark:text-sky-300 text-[11px] font-black">
                  {selectedSkillsBatch.length} محددة
                </span>
              )}
            </h3>
            <p className="text-[11.5px] text-[#64748B] dark:text-slate-400 mt-0.5">
              حدد كافة مهاراتك من مختلف التخصصات واللغات ثم احفظها جميعاً دفعة واحدة بنقرة واحدة.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-white flex items-center justify-center cursor-pointer transition text-xs"
          >
            ✕
          </button>
        </div>

        <form onSubmit={onSubmit} className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain pe-1 space-y-3.5">
            {selectedSkillsBatch.length > 0 ? (
              <div className="p-3.5 rounded-2xl bg-gradient-to-r from-sky-50 via-blue-50/50 to-indigo-50/40 dark:from-sky-950/40 dark:via-slate-900 dark:to-slate-900/50 border border-sky-200/90 dark:border-sky-800 shadow-2xs">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[12px] font-black text-[#0284C7] dark:text-sky-300 flex items-center gap-1.5">
                    <span>✨</span>
                    <span>المهارات المحددة للحفظ ({selectedSkillsBatch.length}):</span>
                  </span>
                  <button
                    type="button"
                    onClick={onClearBatch}
                    className="text-[11px] font-bold text-rose-500 hover:text-rose-700 hover:underline cursor-pointer"
                  >
                    مسح الكل ↺
                  </button>
                </div>

                <div className="flex flex-wrap gap-2 max-h-36 overflow-y-auto p-1">
                  {selectedSkillsBatch.map((item) => (
                    <div
                      key={item.name}
                      className="pl-1.5 pr-2.5 py-1 rounded-xl bg-white dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-[11px] font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2 shadow-2xs"
                    >
                      <span>{item.name}</span>
                      <select
                        value={item.proficiency_level}
                        onChange={(e) => onSetSkillProficiencyInBatch(item.name, e.target.value)}
                        className="text-[10px] font-bold bg-sky-50 dark:bg-slate-700 text-[#0284C7] dark:text-sky-300 rounded-lg px-1.5 py-0.5 border border-sky-200 dark:border-slate-600 focus:outline-none cursor-pointer"
                        title="تحديد مستوى الإتقان"
                      >
                        <option value="BEGINNER">مبتدئ</option>
                        <option value="INTERMEDIATE">متوسط</option>
                        <option value="ADVANCED">متقدم</option>
                        <option value="EXPERT">خبير</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => onRemoveSkillFromBatch(item.name)}
                        className="w-4 h-4 rounded-full bg-slate-100 dark:bg-slate-700 hover:bg-rose-100 dark:hover:bg-rose-900/50 hover:text-rose-600 text-slate-400 text-[10px] flex items-center justify-center cursor-pointer transition"
                        title="إزالة"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-900/60 flex items-center gap-2.5">
                <span className="text-amber-500 text-base">💡</span>
                <span className="text-[11.5px] font-medium text-amber-900 dark:text-amber-200">
                  اضغط على التخصص أدناه وانقر على المهارات التي تتقنها لتحديدها. يمكنك التنقل بحرية بين التخصصات وتحديد مهارات متعددة ثم حفظها دفعة واحدة!
                </span>
              </div>
            )}

            <div className="p-3 rounded-2xl bg-white dark:bg-slate-800/80 border border-[#E8DEC8] dark:border-slate-700 space-y-2.5">
              <div className="relative">
                <input
                  type="search"
                  value={skillSearchQuery}
                  onChange={(e) => onSkillSearchChange?.(e.target.value)}
                  placeholder="ابحث بالاسم أو المترادف (مثل: JS، K8s، React، أو مهارات مضافة من الإدارة)..."
                  aria-label="البحث في دليل المهارات والمترادفات"
                  className="w-full h-10 px-3.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-900 text-[12px] font-semibold text-[#0F172A] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#0284C7] transition"
                />
                {skillSearchQuery && (
                  <button
                    type="button"
                    onClick={() => onSkillSearchChange?.('')}
                    className="absolute end-2.5 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                    aria-label="مسح البحث"
                  >
                    ✕
                  </button>
                )}
              </div>

              {skillSearchQuery.trim() && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold text-[#64748B] dark:text-slate-400">
                    {isSearchingSkills
                      ? 'جاري البحث في الدليل والمترادفات...'
                      : `نتائج البحث من القاموس المعتمد (${skillSearchResults.length}):`}
                  </div>
                  {!isSearchingSkills && skillSearchResults.length === 0 ? (
                    <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                      لم يُعثر على مهارة مطابقة في القاموس أو المترادفات لـ «{skillSearchQuery}».
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto p-1">
                      {skillSearchResults.map((sk) => {
                        const isSelected = selectedSkillsBatch.some(
                          (s) => s.name.toLowerCase() === sk.name.toLowerCase()
                        )
                        const alreadyInProfile = graduateSkills.some(
                          (gs) => (gs.skill_name || '').toLowerCase() === sk.name.toLowerCase()
                        )
                        return (
                          <button
                            key={sk.id}
                            type="button"
                            onClick={() => onToggleSkillInBatch(sk.name, sk.id)}
                            className={`px-3 py-1.5 rounded-xl text-[11.5px] font-bold transition cursor-pointer border flex items-center gap-1.5 ${
                              isSelected
                                ? 'bg-[#0284C7] text-white border-[#0284C7] font-black ring-2 ring-sky-300 dark:ring-sky-600'
                                : alreadyInProfile
                                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800 hover:border-[#0284C7]'
                                  : 'bg-[#FAF7F2] dark:bg-slate-900 text-[#0F172A] dark:text-slate-200 border-[#E8DEC8] dark:border-slate-700 hover:border-[#0284C7]'
                            }`}
                          >
                            <span>{sk.name}</span>
                            <span className="text-[9.5px] opacity-75">
                              ({sk.category === 'SOFT' ? 'شخصية' : 'تقنية'})
                            </span>
                            <span>{isSelected ? '✓' : '+'}</span>
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="p-3.5 rounded-2xl bg-[#FAF7F2] dark:bg-slate-800/80 border border-[#E8DEC8] dark:border-slate-700">
              {modalSelectedTrack === null ? (
                <div>
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="text-[12px] font-black text-[#0F172A] dark:text-white">
                      👇 اختر التخصص الأكاديمي لعرض مهاراته وتحديد ما لديك:
                    </span>
                    <span className="text-[10.5px] font-bold text-[#0284C7] dark:text-sky-400">
                      7 تخصصات
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto p-1">
                    {TAXONOMY_TRACKS.map((t) => {
                      const countInTrack = selectedSkillsBatch.filter((s) => t.skills.includes(s.name)).length
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => onSelectTrack(t.id)}
                          className={`p-2.5 rounded-xl border text-start transition cursor-pointer flex items-center justify-between ${
                            countInTrack > 0
                              ? 'border-[#0284C7] bg-sky-50/70 dark:bg-sky-950/40 dark:border-sky-800'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-[#0284C7] hover:bg-sky-50 dark:hover:bg-slate-700'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-lg">{t.icon}</span>
                            <div>
                              <span className="text-[12px] font-black text-[#0F172A] dark:text-white block">{t.name}</span>
                              <span className="text-[10px] text-slate-500 dark:text-slate-400">{t.badge}</span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {countInTrack > 0 && (
                              <span className="text-[10px] font-black px-1.5 py-0.5 rounded-md bg-[#0284C7] text-white">
                                ✓ {countInTrack}
                              </span>
                            )}
                            <span className="text-[11px] text-[#0284C7] font-bold">➔</span>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </div>
              ) : (
                (() => {
                  const trackObj = TAXONOMY_TRACKS.find((t) => t.id === modalSelectedTrack)
                  const allTrackSelected = trackObj?.skills.every((sk) =>
                    selectedSkillsBatch.some((s) => s.name.toLowerCase() === sk.toLowerCase())
                  )
                  return (
                    <div>
                      <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-slate-200 dark:border-slate-700">
                        <button
                          type="button"
                          onClick={() => onSelectTrack(null)}
                          className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 text-[11px] font-black text-[#0284C7] dark:text-sky-300 hover:bg-sky-50 flex items-center gap-1 cursor-pointer transition shadow-2xs"
                        >
                          <span>←</span>
                          <span>العودة لاختيار تخصص آخر</span>
                        </button>
                        <div className="flex items-center gap-2">
                          <span className="text-[11.5px] font-black text-slate-800 dark:text-slate-200 flex items-center gap-1">
                            <span>{trackObj?.icon}</span>
                            <span>{trackObj?.name}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => trackObj && onToggleAllTrackSkills(trackObj.skills)}
                            className="text-[10.5px] font-bold text-[#0284C7] hover:underline cursor-pointer"
                          >
                            {allTrackSelected ? 'إلغاء تحديد الكل' : 'تحديد كل هذا التخصص'}
                          </button>
                        </div>
                      </div>

                      <span className="text-[11px] font-bold text-[#64748B] dark:text-slate-400 block mb-2">
                        انقر على أي مهارة لتحديدها أو إلغاء تحديدها:
                      </span>

                      <div className="flex flex-wrap gap-1.5 max-h-52 overflow-y-auto p-1.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
                        {trackObj?.skills.map((skName) => {
                          const isSelected = selectedSkillsBatch.some((s) => s.name.toLowerCase() === skName.toLowerCase())
                          const alreadyInProfile = graduateSkills.some(
                            (gs) => (gs.skill_name || '').toLowerCase() === skName.toLowerCase()
                          )
                          return (
                            <button
                              key={skName}
                              type="button"
                              onClick={() => onToggleSkillInBatch(skName)}
                              className={`px-3 py-1.5 rounded-xl text-[11.5px] font-bold transition cursor-pointer border flex items-center gap-1.5 ${
                                isSelected
                                  ? 'bg-[#0284C7] text-white border-[#0284C7] shadow-2xs font-black ring-2 ring-sky-300 dark:ring-sky-600'
                                  : alreadyInProfile
                                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800 hover:border-[#0284C7]'
                                  : 'bg-[#FAF7F2] dark:bg-slate-800 text-[#0F172A] dark:text-slate-200 border-[#E8DEC8] dark:border-slate-700 hover:border-[#0284C7] hover:bg-sky-50 dark:hover:bg-slate-700'
                              }`}
                              title={alreadyInProfile ? 'هذه المهارة موجودة في ملفك الشخصي مسبقاً (يمكنك تحديدها لتحديث مستواها)' : 'انقر للتحديد'}
                            >
                              <span>{skName}</span>
                              {isSelected ? (
                                <span className="text-white font-black text-xs">✓</span>
                              ) : alreadyInProfile ? (
                                <span className="text-[9.5px] px-1 rounded bg-emerald-200 dark:bg-emerald-900 text-emerald-900 dark:text-emerald-100 font-normal">
                                  في ملفك
                                </span>
                              ) : (
                                <span className="text-[10px] text-sky-500 font-bold">+</span>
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

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
              <label className="text-[11.5px] font-bold text-[#0F172A] dark:text-slate-200">
                مستوى الإتقان الافتراضي للمهارات المحددة:
              </label>
              <select
                value={batchDefaultProficiency}
                onChange={(e) => onChangeDefaultProficiency(e.target.value)}
                className="h-9 px-3 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-white dark:bg-slate-800 text-[12px] font-bold text-[#0F172A] dark:text-white focus:outline-none focus:border-[#38BDF8] cursor-pointer"
              >
                <option value="BEGINNER">مبتدئ (Beginner)</option>
                <option value="INTERMEDIATE">متوسط (Intermediate)</option>
                <option value="ADVANCED">متقدم (Advanced)</option>
                <option value="EXPERT">خبير ومحترف (Expert)</option>
              </select>
            </div>
          </div>

          <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 pt-3 mt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-[12px] font-bold text-[#475569] dark:text-slate-400 hover:bg-[#FAF7F2] dark:hover:bg-slate-800 transition cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={selectedSkillsBatch.length === 0 || isSubmittingSkills}
              className={`px-6 py-2.5 rounded-xl text-[12.5px] font-black transition flex items-center gap-2 cursor-pointer ${
                selectedSkillsBatch.length > 0 && !isSubmittingSkills
                  ? 'bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] hover:from-[#0369A1] hover:to-[#0284C7] text-white shadow-md'
                  : 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
              }`}
            >
              {isSubmittingSkills ? (
                <>
                  <span className="animate-spin text-sm">↻</span>
                  <span>جاري حفظ المهارات...</span>
                </>
              ) : selectedSkillsBatch.length > 0 ? (
                <span>✓ حفظ كافة المهارات المحددة ({selectedSkillsBatch.length})</span>
              ) : (
                <span>حدد مهارة واحدة على الأقل للحفظ</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

interface PortfolioSkillEditModalProps {
  editingSkill: GraduateSkill | null
  editingSkillLevel: string
  onChangeLevel: (level: string) => void
  onClose: () => void
  onSave: () => Promise<void>
}

export const PortfolioSkillEditModal: React.FC<PortfolioSkillEditModalProps> = ({
  editingSkill,
  editingSkillLevel,
  onChangeLevel,
  onClose,
  onSave,
}) => {
  if (!editingSkill) return null

  return (
    <div className="fixed inset-0 bg-slate-900/60 dark:bg-black/70 backdrop-blur-md z-50 flex justify-center p-2 sm:p-4 overflow-y-auto overscroll-contain">
      <div className="glass-silk-card bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl rounded-2xl sm:rounded-3xl max-w-[460px] w-full max-h-[92dvh] my-auto overflow-y-auto overscroll-contain p-4 sm:p-6 shadow-2xl border border-[#E8DEC8] dark:border-slate-800 transition-all">
        <div className="flex items-start justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-4">
          <div>
            <h3 className="text-[17px] font-black text-[#0F172A] dark:text-white flex items-center gap-2">
              <span>تعديل مستوى الإتقان للمهارة</span>
            </h3>
            <p className="text-[12.5px] text-[#0284C7] dark:text-sky-300 font-bold mt-1">
              المهارة: {editingSkill.skill_name}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-white flex items-center justify-center cursor-pointer transition text-xs"
          >
            ✕
          </button>
        </div>

        <p className="text-[12px] text-[#64748B] dark:text-slate-400 mb-3.5">
          اختر المستوى الذي يعبر عن كفاءتك الحالية في هذه المهارة. يتم تحديث نقاط التوافق والمطابقة الموزونة للوظائف تلقائياً:
        </p>

        <div className="space-y-2 mb-5">
          {[
            { level: 'BEGINNER', label: 'مبتدئ (Beginner)', desc: 'فهم المبادئ الأساسية وتطبيق التعليمات البسيطة', icon: '🌱' },
            { level: 'INTERMEDIATE', label: 'متوسط (Intermediate)', desc: 'القدرة على تنفيذ مهام عملية وحل المشكلات المعتادة', icon: '⚡' },
            { level: 'ADVANCED', label: 'متقدم (Advanced)', desc: 'بناء مشاريع متكاملة وتطبيق أفضل الممارسات البرمجية', icon: '🚀' },
            { level: 'EXPERT', label: 'خبير ومحترف (Expert)', desc: 'إتقان عميق، تحسين الأداء وتوجيه الآخرين وحل المشكلات المعقدة', icon: '🏆' },
          ].map((opt) => {
            const isSelected = editingSkillLevel === opt.level
            return (
              <button
                key={opt.level}
                type="button"
                onClick={() => onChangeLevel(opt.level)}
                className={`w-full p-3 rounded-2xl border text-start transition cursor-pointer flex items-center justify-between ${
                  isSelected
                    ? 'border-[#0284C7] bg-sky-50 dark:bg-sky-950/50 shadow-2xs ring-2 ring-sky-300 dark:ring-sky-700'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 hover:border-sky-300 dark:hover:border-slate-600'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="text-xl">{opt.icon}</span>
                  <div>
                    <span
                      className={`text-[12.5px] font-black block ${
                        isSelected ? 'text-[#0284C7] dark:text-sky-300' : 'text-[#0F172A] dark:text-white'
                      }`}
                    >
                      {opt.label}
                    </span>
                    <span className="text-[10.5px] text-[#64748B] dark:text-slate-400">{opt.desc}</span>
                  </div>
                </div>
                {isSelected && (
                  <span className="w-5 h-5 rounded-full bg-[#0284C7] text-white flex items-center justify-center text-xs font-black">
                    ✓
                  </span>
                )}
              </button>
            )
          })}
        </div>

        <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-[12px] font-bold text-[#475569] dark:text-slate-400 hover:bg-[#FAF7F2] dark:hover:bg-slate-800 transition cursor-pointer"
          >
            إلغاء
          </button>
          <button
            type="button"
            onClick={onSave}
            className="px-5 py-2.5 rounded-xl text-[12px] font-black bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] hover:from-[#0369A1] hover:to-[#0284C7] text-white shadow-sm transition cursor-pointer"
          >
            حفظ التعديل ✓
          </button>
        </div>
      </div>
    </div>
  )
}
