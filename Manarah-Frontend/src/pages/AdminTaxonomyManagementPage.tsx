import React, { useCallback, useEffect, useState } from 'react'
import { Navbar } from '../components/Navbar'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { LoadingState } from '../components/LoadingState'
import { api } from '../services/api'
import type { AdminSkillAliasItem, AdminSkillItem, MajorItem } from '../types'
import { getErrorMessage } from '../types'

type ActiveTab = 'skills' | 'aliases' | 'majors'

export const AdminTaxonomyManagementPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ActiveTab>('skills')
  const [skills, setSkills] = useState<AdminSkillItem[]>([])
  const [aliases, setAliases] = useState<AdminSkillAliasItem[]>([])
  const [majors, setMajors] = useState<MajorItem[]>([])
  const [isLoading, setIsLoading] = useState(true)

  // Filters
  const [skillSearch, setSkillSearch] = useState('')
  const [skillCategoryFilter, setSkillCategoryFilter] = useState<'ALL' | 'TECHNICAL' | 'SOFT'>('ALL')
  const [aliasSearch, setAliasSearch] = useState('')
  const [majorSearch, setMajorSearch] = useState('')

  // Add forms
  const [newSkillName, setNewSkillName] = useState('')
  const [newSkillCategory, setNewSkillCategory] = useState<'TECHNICAL' | 'SOFT'>('TECHNICAL')
  const [editingSkill, setEditingSkill] = useState<{ id: number; name: string; category: 'TECHNICAL' | 'SOFT' } | null>(null)

  const [newAliasSkillId, setNewAliasSkillId] = useState<number>(0)
  const [newAliasName, setNewAliasName] = useState('')
  const [editingAlias, setEditingAlias] = useState<{ id: number; skill: number; alias_name: string } | null>(null)

  const [newMajorName, setNewMajorName] = useState('')
  const [newMajorCollege, setNewMajorCollege] = useState('كلية الحاسبات وتكنولوجيا المعلومات')
  const [newMajorFamily, setNewMajorFamily] = useState<'COMPUTING' | 'OTHER'>('COMPUTING')
  const [newMajorParentId, setNewMajorParentId] = useState<number | ''>('')
  const [editingMajor, setEditingMajor] = useState<{
    id: number
    major_name: string
    college: string
    major_family: 'COMPUTING' | 'OTHER'
    parent_major: number | ''
  } | null>(null)

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<{ kind: ActiveTab; id: number; label: string } | null>(null)

  const notify = (msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type })
    setTimeout(() => setToast(null), 4000)
  }

  const loadAll = useCallback(async () => {
    setIsLoading(true)
    try {
      const [sk, al, mj] = await Promise.all([
        api.getAdminSkills(),
        api.getAdminSkillAliases(),
        api.getAdminMajors(),
      ])
      setSkills(sk)
      setAliases(al)
      setMajors(mj)
      if (sk.length > 0) {
        setNewAliasSkillId((prev) => prev || sk[0].id)
      }
    } catch (err) {
      notify(getErrorMessage(err, 'تعذر تحميل قاموس المهارات والتخصصات'), 'error')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  const handleAddSkill = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newSkillName.trim()) return
    try {
      setIsSubmitting(true)
      const created = await api.createAdminSkill({
        name: newSkillName.trim(),
        category: newSkillCategory,
      })
      setSkills((prev) => [created, ...prev])
      setNewSkillName('')
      notify('تمت إضافة المهارة إلى القاموس الموحد بنجاح.')
    } catch (err) {
      notify(getErrorMessage(err, 'تعذر إضافة المهارة'), 'error')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleSaveSkillEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingSkill || !editingSkill.name.trim()) return
    try {
      setIsSubmitting(true)
      const updated = await api.updateAdminSkill(editingSkill.id, {
        name: editingSkill.name.trim(),
        category: editingSkill.category,
      })
      setSkills((prev) => prev.map((s) => (s.id === updated.id ? updated : s)))
      setEditingSkill(null)
      notify('تم تحديث بيانات المهارة بنجاح.')
    } catch (err) {
      notify(getErrorMessage(err, 'فشل تحديث المهارة'), 'error')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleAddAlias = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newAliasSkillId || !newAliasName.trim()) return
    try {
      setIsSubmitting(true)
      const created = await api.createAdminSkillAlias({
        skill: newAliasSkillId,
        alias_name: newAliasName.trim(),
      })
      setAliases((prev) => [created, ...prev])
      setNewAliasName('')
      notify('تم ربط المترادف بالمهارة المعيارية بنجاح.')
    } catch (err) {
      notify(getErrorMessage(err, 'تعذر إضافة المترادف'), 'error')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleSaveAliasEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingAlias || !editingAlias.skill || !editingAlias.alias_name.trim()) return
    try {
      setIsSubmitting(true)
      const updated = await api.updateAdminSkillAlias(editingAlias.id, {
        skill: editingAlias.skill,
        alias_name: editingAlias.alias_name.trim(),
      })
      setAliases((prev) => prev.map((a) => (a.id === updated.id ? updated : a)))
      setEditingAlias(null)
      notify('تم تحديث المترادف وربطه بنجاح.')
    } catch (err) {
      notify(getErrorMessage(err, 'فشل تحديث المترادف'), 'error')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleAddMajor = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newMajorName.trim()) return
    try {
      setIsSubmitting(true)
      const created = await api.createAdminMajor({
        major_name: newMajorName.trim(),
        college: newMajorCollege.trim(),
        major_family: newMajorFamily,
        parent_major: newMajorParentId ? Number(newMajorParentId) : null,
      })
      setMajors((prev) => [...prev, created])
      setNewMajorName('')
      notify('تمت إضافة التخصص الأكاديمي بنجاح.')
    } catch (err) {
      notify(getErrorMessage(err, 'تعذر إضافة التخصص'), 'error')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleSaveMajorEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingMajor || !editingMajor.major_name.trim()) return
    try {
      setIsSubmitting(true)
      const updated = await api.updateAdminMajor(editingMajor.id, {
        major_name: editingMajor.major_name.trim(),
        college: editingMajor.college.trim(),
        major_family: editingMajor.major_family,
        parent_major: editingMajor.parent_major ? Number(editingMajor.parent_major) : null,
      })
      setMajors((prev) => prev.map((m) => (m.id === updated.id ? updated : m)))
      setEditingMajor(null)
      notify('تم تحديث بيانات التخصص الأكاديمي بنجاح.')
    } catch (err) {
      notify(getErrorMessage(err, 'فشل تحديث التخصص'), 'error')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    try {
      setIsSubmitting(true)
      if (deleteTarget.kind === 'skills') {
        await api.deleteAdminSkill(deleteTarget.id)
        setSkills((prev) => prev.filter((s) => s.id !== deleteTarget.id))
        setAliases((prev) => prev.filter((a) => a.skill !== deleteTarget.id))
      } else if (deleteTarget.kind === 'aliases') {
        await api.deleteAdminSkillAlias(deleteTarget.id)
        setAliases((prev) => prev.filter((a) => a.id !== deleteTarget.id))
      } else {
        await api.deleteAdminMajor(deleteTarget.id)
        setMajors((prev) => prev.filter((m) => m.id !== deleteTarget.id))
      }
      notify(`تم حذف «${deleteTarget.label}» بنجاح.`)
      setDeleteTarget(null)
    } catch (err) {
      notify(getErrorMessage(err, 'فشل الحذف'), 'error')
    } finally {
      setIsSubmitting(false)
    }
  }

  const filteredSkills = skills.filter((s) => {
    const matchCat = skillCategoryFilter === 'ALL' || s.category === skillCategoryFilter
    const q = skillSearch.trim().toLowerCase()
    const matchText =
      !q ||
      s.name.toLowerCase().includes(q) ||
      (s.aliases_preview || []).some((a) => a.toLowerCase().includes(q))
    return matchCat && matchText
  })

  const filteredAliases = aliases.filter((a) => {
    const q = aliasSearch.trim().toLowerCase()
    return !q || a.alias_name.toLowerCase().includes(q) || a.skill_name.toLowerCase().includes(q)
  })

  const filteredMajors = majors.filter((m) => {
    const q = majorSearch.trim().toLowerCase()
    return !q || m.major_name.toLowerCase().includes(q) || (m.college || '').toLowerCase().includes(q)
  })

  return (
    <div className="min-h-screen bg-[#FDFBF7] dark:bg-[#0B1120] font-['Cairo'] text-[#0F172A] dark:text-slate-100 flex flex-col transition-colors duration-300" dir="rtl">
      <Navbar />

      {toast && (
        <div
          className={`fixed bottom-6 start-6 z-50 px-5 py-3.5 rounded-2xl shadow-xl font-bold text-xs flex items-center gap-2 border animate-slideUp ${
            toast.type === 'success'
              ? 'bg-emerald-950/90 text-emerald-100 border-emerald-500/40'
              : 'bg-rose-950/90 text-rose-100 border-rose-500/40'
          }`}
        >
          <span>{toast.type === 'success' ? '✓' : '⚠️'}</span>
          <span>{toast.msg}</span>
        </div>
      )}

      <main className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 space-y-6 flex-1">
        {/* Header */}
        <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl p-6 sm:p-8 border border-[#E8DEC8] dark:border-slate-800 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="inline-block px-3 py-1 rounded-full bg-[#E0F2FE] dark:bg-sky-950/60 border border-[#BAE6FD] dark:border-sky-800 text-[#0284C7] dark:text-[#38BDF8] text-[11px] font-black mb-2">
              مخطط الأصناف (الشكل 3-1 و 3-8) • manageSkillDictionary
            </span>
            <h1 className="text-xl sm:text-2xl font-black text-[#0F172A] dark:text-white">
              إدارة قاموس المهارات والمترادفات والتخصصات
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400 mt-1">
              التحكم المركزي بالمهارات المعيارية (`Skill`) وربط مترادفاتها (`SkillAlias`) وشجرة التخصصات الهرمية (`Major`) لضمان دقة المطابقة الذكية.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-black">
            <span className="px-3.5 py-2 rounded-2xl bg-[#FAF7F2] dark:bg-slate-800 border border-[#E8DEC8] dark:border-slate-700">
              المهارات: <span className="text-[#0284C7] dark:text-[#38BDF8] font-mono">{skills.length}</span>
            </span>
            <span className="px-3.5 py-2 rounded-2xl bg-[#FAF7F2] dark:bg-slate-800 border border-[#E8DEC8] dark:border-slate-700">
              المترادفات: <span className="text-emerald-600 dark:text-emerald-400 font-mono">{aliases.length}</span>
            </span>
            <span className="px-3.5 py-2 rounded-2xl bg-[#FAF7F2] dark:bg-slate-800 border border-[#E8DEC8] dark:border-slate-700">
              التخصصات: <span className="text-violet-600 dark:text-violet-400 font-mono">{majors.length}</span>
            </span>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2">
          {[
            { key: 'skills' as const, label: `المهارات المعيارية (${skills.length})`, icon: '⚡' },
            { key: 'aliases' as const, label: `مترادفات المهارات (${aliases.length})`, icon: '🔗' },
            { key: 'majors' as const, label: `التخصصات الهرمية (${majors.length})`, icon: '🎓' },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`px-5 py-2.5 rounded-2xl text-xs font-black border transition cursor-pointer flex items-center gap-2 ${
                activeTab === tab.key
                  ? 'bg-[#0284C7] text-white border-[#0284C7] shadow-sm'
                  : 'bg-white/85 dark:bg-slate-900/85 text-[#475569] dark:text-slate-300 border-[#E8DEC8] dark:border-slate-800 hover:border-[#38BDF8]'
              }`}
            >
              <span>{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {isLoading ? (
          <LoadingState message="جاري تحميل القاموس الموحد..." />
        ) : (
          <>
            {/* TAB 1: SKILLS */}
            {activeTab === 'skills' && (
              <div className="space-y-6">
                <form
                  onSubmit={handleAddSkill}
                  className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl p-5 border border-[#E8DEC8] dark:border-slate-800 shadow-sm grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
                >
                  <div className="md:col-span-6">
                    <label className="block text-xs font-bold mb-1.5">اسم المهارة المعيارية الجديدة *</label>
                    <input
                      type="text"
                      required
                      value={newSkillName}
                      onChange={(e) => setNewSkillName(e.target.value)}
                      placeholder="مثال: FastAPI أو Rust"
                      className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-xs font-bold focus:outline-none focus:border-[#38BDF8]"
                    />
                  </div>
                  <div className="md:col-span-3">
                    <label className="block text-xs font-bold mb-1.5">التصنيف</label>
                    <select
                      value={newSkillCategory}
                      onChange={(e) => setNewSkillCategory(e.target.value as 'TECHNICAL' | 'SOFT')}
                      className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-xs font-bold focus:outline-none focus:border-[#38BDF8]"
                    >
                      <option value="TECHNICAL">تقنية (Hard Skill)</option>
                      <option value="SOFT">شخصية / ناعمة (Soft Skill)</option>
                    </select>
                  </div>
                  <div className="md:col-span-3">
                    <button
                      type="submit"
                      disabled={isSubmitting || !newSkillName.trim()}
                      className="w-full py-2.5 px-5 rounded-xl bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] text-white font-black text-xs shadow-sm hover:brightness-105 transition cursor-pointer disabled:opacity-60"
                    >
                      + إضافة للقاموس
                    </button>
                  </div>
                </form>

                {/* Filter + Table */}
                <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl p-5 border border-[#E8DEC8] dark:border-slate-800 shadow-sm space-y-4">
                  <div className="flex flex-col sm:flex-row gap-3">
                    <input
                      type="text"
                      value={skillSearch}
                      onChange={(e) => setSkillSearch(e.target.value)}
                      placeholder="ابحث باسم المهارة أو أحد مترادفاتها..."
                      className="flex-1 px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-xs font-semibold focus:outline-none focus:border-[#38BDF8]"
                    />
                    <select
                      value={skillCategoryFilter}
                      onChange={(e) => setSkillCategoryFilter(e.target.value as 'ALL' | 'TECHNICAL' | 'SOFT')}
                      className="px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-xs font-bold focus:outline-none focus:border-[#38BDF8]"
                    >
                      <option value="ALL">جميع التصنيفات</option>
                      <option value="TECHNICAL">تقنية فقط</option>
                      <option value="SOFT">ناعمة فقط</option>
                    </select>
                  </div>

                  {editingSkill && (
                    <form
                      onSubmit={handleSaveSkillEdit}
                      className="p-4 rounded-2xl bg-[#E0F2FE]/60 dark:bg-sky-950/30 border border-[#BAE6FD] dark:border-sky-800 flex flex-wrap items-center gap-3"
                    >
                      <input
                        type="text"
                        value={editingSkill.name}
                        onChange={(e) => setEditingSkill({ ...editingSkill, name: e.target.value })}
                        className="flex-1 min-w-[200px] px-3 py-2 rounded-xl border border-[#BAE6FD] dark:border-sky-700 bg-white dark:bg-slate-900 text-xs font-bold"
                      />
                      <select
                        value={editingSkill.category}
                        onChange={(e) => setEditingSkill({ ...editingSkill, category: e.target.value as 'TECHNICAL' | 'SOFT' })}
                        className="px-3 py-2 rounded-xl border border-[#BAE6FD] dark:border-sky-700 bg-white dark:bg-slate-900 text-xs font-bold"
                      >
                        <option value="TECHNICAL">تقنية</option>
                        <option value="SOFT">ناعمة</option>
                      </select>
                      <button type="submit" disabled={isSubmitting} className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-black cursor-pointer">
                        حفظ التعديل
                      </button>
                      <button type="button" onClick={() => setEditingSkill(null)} className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold cursor-pointer">
                        إلغاء
                      </button>
                    </form>
                  )}

                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-start border-collapse">
                      <thead>
                        <tr className="border-b border-[#E8DEC8] dark:border-slate-800 text-[#64748B] dark:text-slate-400">
                          <th className="py-3 px-3 font-black">المهارة المعيارية</th>
                          <th className="py-3 px-3 font-black">التصنيف</th>
                          <th className="py-3 px-3 font-black">المترادفات</th>
                          <th className="py-3 px-3 font-black">خريجون / وظائف</th>
                          <th className="py-3 px-3 font-black text-center">إجراءات</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#FAF7F2] dark:divide-slate-800/80">
                        {filteredSkills.map((sk) => (
                          <tr key={sk.id} className="hover:bg-[#FAF7F2]/60 dark:hover:bg-slate-800/40">
                            <td className="py-3 px-3 font-black text-[#0F172A] dark:text-white">{sk.name}</td>
                            <td className="py-3 px-3">
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                                  sk.category === 'TECHNICAL'
                                    ? 'bg-[#E0F2FE] dark:bg-sky-950/60 text-[#0284C7] dark:text-[#38BDF8]'
                                    : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
                                }`}
                              >
                                {sk.category === 'TECHNICAL' ? 'تقنية' : 'ناعمة'}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-[11px] text-[#64748B] dark:text-slate-400">
                              {(sk.aliases_preview || []).length > 0
                                ? `${sk.aliases_preview?.join('، ')}`
                                : '—'}
                            </td>
                            <td className="py-3 px-3 font-mono text-[11px]">
                              {sk.graduates_count ?? 0} / {sk.jobs_count ?? 0}
                            </td>
                            <td className="py-3 px-3 text-center">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setEditingSkill({ id: sk.id, name: sk.name, category: sk.category })}
                                  className="px-2.5 py-1 rounded-lg bg-[#FAF7F2] dark:bg-slate-800 border border-[#E8DEC8] dark:border-slate-700 hover:border-[#38BDF8] font-bold cursor-pointer"
                                >
                                  تعديل
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget({ kind: 'skills', id: sk.id, label: sk.name })}
                                  className="px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/50 font-bold cursor-pointer"
                                >
                                  حذف
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: SKILL ALIASES */}
            {activeTab === 'aliases' && (
              <div className="space-y-6">
                <form
                  onSubmit={handleAddAlias}
                  className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl p-5 border border-[#E8DEC8] dark:border-slate-800 shadow-sm grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
                >
                  <div className="md:col-span-5">
                    <label className="block text-xs font-bold mb-1.5">المهارة المعيارية الأصلية *</label>
                    <select
                      value={newAliasSkillId}
                      onChange={(e) => setNewAliasSkillId(Number(e.target.value))}
                      className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-xs font-bold focus:outline-none focus:border-[#38BDF8]"
                    >
                      {skills.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="md:col-span-4">
                    <label className="block text-xs font-bold mb-1.5">المترادف / الاختصار *</label>
                    <input
                      type="text"
                      required
                      value={newAliasName}
                      onChange={(e) => setNewAliasName(e.target.value)}
                      placeholder="مثال: ReactJS أو Py"
                      className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-xs font-bold focus:outline-none focus:border-[#38BDF8]"
                    />
                  </div>
                  <div className="md:col-span-3">
                    <button
                      type="submit"
                      disabled={isSubmitting || !newAliasName.trim() || !newAliasSkillId}
                      className="w-full py-2.5 px-5 rounded-xl bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] text-white font-black text-xs shadow-sm hover:brightness-105 transition cursor-pointer disabled:opacity-60"
                    >
                      + ربط مترادف جديد
                    </button>
                  </div>
                </form>

                <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl p-5 border border-[#E8DEC8] dark:border-slate-800 shadow-sm space-y-4">
                  <input
                    type="text"
                    value={aliasSearch}
                    onChange={(e) => setAliasSearch(e.target.value)}
                    placeholder="ابحث بالمترادف أو بالمهارة المعيارية..."
                    className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-xs font-semibold focus:outline-none focus:border-[#38BDF8]"
                  />

                  {editingAlias && (
                    <form
                      onSubmit={handleSaveAliasEdit}
                      className="p-4 rounded-2xl bg-[#E0F2FE]/60 dark:bg-sky-950/30 border border-[#BAE6FD] dark:border-sky-800 flex flex-wrap items-center gap-3"
                    >
                      <input
                        type="text"
                        required
                        value={editingAlias.alias_name}
                        onChange={(e) => setEditingAlias({ ...editingAlias, alias_name: e.target.value })}
                        placeholder="صيغة المترادف"
                        className="flex-1 min-w-[180px] px-3 py-2 rounded-xl border border-[#BAE6FD] dark:border-sky-700 bg-white dark:bg-slate-900 text-xs font-bold"
                      />
                      <select
                        value={editingAlias.skill}
                        onChange={(e) => setEditingAlias({ ...editingAlias, skill: Number(e.target.value) })}
                        className="min-w-[200px] px-3 py-2 rounded-xl border border-[#BAE6FD] dark:border-sky-700 bg-white dark:bg-slate-900 text-xs font-bold"
                      >
                        {skills.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} ({s.category === 'TECHNICAL' ? 'تقنية' : 'ناعمة'})
                          </option>
                        ))}
                      </select>
                      <button type="submit" disabled={isSubmitting} className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-black cursor-pointer">
                        حفظ التعديل
                      </button>
                      <button type="button" onClick={() => setEditingAlias(null)} className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold cursor-pointer">
                        إلغاء
                      </button>
                    </form>
                  )}

                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-start border-collapse">
                      <thead>
                        <tr className="border-b border-[#E8DEC8] dark:border-slate-800 text-[#64748B] dark:text-slate-400">
                          <th className="py-3 px-3 font-black">صيغة المترادف</th>
                          <th className="py-3 px-3 font-black">المهارة المعيارية المعتمدة</th>
                          <th className="py-3 px-3 font-black">الصيغة المطبّعة</th>
                          <th className="py-3 px-3 font-black text-center">إجراء</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#FAF7F2] dark:divide-slate-800/80">
                        {filteredAliases.map((al) => (
                          <tr key={al.id} className="hover:bg-[#FAF7F2]/60 dark:hover:bg-slate-800/40">
                            <td className="py-3 px-3 font-bold text-[#0F172A] dark:text-white">{al.alias_name}</td>
                            <td className="py-3 px-3 font-black text-[#0284C7] dark:text-[#38BDF8]">{al.skill_name}</td>
                            <td className="py-3 px-3 font-mono text-[11px] text-[#64748B] dark:text-slate-400">{al.normalized_alias || '—'}</td>
                            <td className="py-3 px-3 text-center">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setEditingAlias({ id: al.id, skill: al.skill, alias_name: al.alias_name })}
                                  className="px-2.5 py-1 rounded-lg bg-[#FAF7F2] dark:bg-slate-800 border border-[#E8DEC8] dark:border-slate-700 hover:border-[#38BDF8] font-bold cursor-pointer"
                                >
                                  تعديل
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget({ kind: 'aliases', id: al.id, label: al.alias_name })}
                                  className="px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/50 font-bold cursor-pointer"
                                >
                                  حذف
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: MAJORS */}
            {activeTab === 'majors' && (
              <div className="space-y-6">
                <form
                  onSubmit={handleAddMajor}
                  className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl p-5 border border-[#E8DEC8] dark:border-slate-800 shadow-sm grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
                >
                  <div className="md:col-span-3">
                    <label className="block text-xs font-bold mb-1.5">اسم التخصص الأكاديمي *</label>
                    <input
                      type="text"
                      required
                      value={newMajorName}
                      onChange={(e) => setNewMajorName(e.target.value)}
                      placeholder="مثال: هندسة السحابة"
                      className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-xs font-bold focus:outline-none focus:border-[#38BDF8]"
                    />
                  </div>
                  <div className="md:col-span-3">
                    <label className="block text-xs font-bold mb-1.5">الكلية</label>
                    <input
                      type="text"
                      value={newMajorCollege}
                      onChange={(e) => setNewMajorCollege(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-xs font-bold focus:outline-none focus:border-[#38BDF8]"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-bold mb-1.5">العائلة</label>
                    <select
                      value={newMajorFamily}
                      onChange={(e) => setNewMajorFamily(e.target.value as 'COMPUTING' | 'OTHER')}
                      className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-xs font-bold focus:outline-none focus:border-[#38BDF8]"
                    >
                      <option value="COMPUTING">حاسوبي (COMPUTING)</option>
                      <option value="OTHER">أخرى (OTHER)</option>
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-bold mb-1.5">التخصص الأب</label>
                    <select
                      value={newMajorParentId}
                      onChange={(e) => setNewMajorParentId(e.target.value ? Number(e.target.value) : '')}
                      className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-xs font-bold focus:outline-none focus:border-[#38BDF8]"
                    >
                      <option value="">بدون تخصص أب</option>
                      {majors.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.major_name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <button
                      type="submit"
                      disabled={isSubmitting || !newMajorName.trim()}
                      className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] text-white font-black text-xs shadow-sm hover:brightness-105 transition cursor-pointer disabled:opacity-60"
                    >
                      + إضافة تخصص
                    </button>
                  </div>
                </form>

                <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl p-5 border border-[#E8DEC8] dark:border-slate-800 shadow-sm space-y-4">
                  <input
                    type="text"
                    value={majorSearch}
                    onChange={(e) => setMajorSearch(e.target.value)}
                    placeholder="ابحث باسم التخصص أو الكلية..."
                    className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-xs font-semibold focus:outline-none focus:border-[#38BDF8]"
                  />

                  {editingMajor && (
                    <form
                      onSubmit={handleSaveMajorEdit}
                      className="p-4 rounded-2xl bg-[#E0F2FE]/60 dark:bg-sky-950/30 border border-[#BAE6FD] dark:border-sky-800 grid grid-cols-1 md:grid-cols-12 gap-3 items-center"
                    >
                      <input
                        type="text"
                        required
                        value={editingMajor.major_name}
                        onChange={(e) => setEditingMajor({ ...editingMajor, major_name: e.target.value })}
                        placeholder="اسم التخصص"
                        className="md:col-span-3 px-3 py-2 rounded-xl border border-[#BAE6FD] dark:border-sky-700 bg-white dark:bg-slate-900 text-xs font-bold"
                      />
                      <input
                        type="text"
                        value={editingMajor.college}
                        onChange={(e) => setEditingMajor({ ...editingMajor, college: e.target.value })}
                        placeholder="الكلية"
                        className="md:col-span-3 px-3 py-2 rounded-xl border border-[#BAE6FD] dark:border-sky-700 bg-white dark:bg-slate-900 text-xs font-bold"
                      />
                      <select
                        value={editingMajor.major_family}
                        onChange={(e) => setEditingMajor({ ...editingMajor, major_family: e.target.value as 'COMPUTING' | 'OTHER' })}
                        className="md:col-span-2 px-3 py-2 rounded-xl border border-[#BAE6FD] dark:border-sky-700 bg-white dark:bg-slate-900 text-xs font-bold"
                      >
                        <option value="COMPUTING">حاسوبية (COMPUTING)</option>
                        <option value="OTHER">أخرى (OTHER)</option>
                      </select>
                      <select
                        value={editingMajor.parent_major}
                        onChange={(e) => setEditingMajor({ ...editingMajor, parent_major: e.target.value ? Number(e.target.value) : '' })}
                        className="md:col-span-2 px-3 py-2 rounded-xl border border-[#BAE6FD] dark:border-sky-700 bg-white dark:bg-slate-900 text-xs font-bold"
                      >
                        <option value="">جذر رئيسي</option>
                        {majors
                          .filter((m) => m.id !== editingMajor.id)
                          .map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.major_name}
                            </option>
                          ))}
                      </select>
                      <div className="md:col-span-2 flex items-center gap-2">
                        <button type="submit" disabled={isSubmitting} className="flex-1 px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-black cursor-pointer">
                          حفظ
                        </button>
                        <button type="button" onClick={() => setEditingMajor(null)} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold cursor-pointer">
                          إلغاء
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-start border-collapse">
                      <thead>
                        <tr className="border-b border-[#E8DEC8] dark:border-slate-800 text-[#64748B] dark:text-slate-400">
                          <th className="py-3 px-3 font-black">التخصص</th>
                          <th className="py-3 px-3 font-black">الكلية</th>
                          <th className="py-3 px-3 font-black">العائلة</th>
                          <th className="py-3 px-3 font-black">التخصص الأب</th>
                          <th className="py-3 px-3 font-black text-center">إجراء</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#FAF7F2] dark:divide-slate-800/80">
                        {filteredMajors.map((mj) => (
                          <tr key={mj.id} className="hover:bg-[#FAF7F2]/60 dark:hover:bg-slate-800/40">
                            <td className="py-3 px-3 font-black text-[#0F172A] dark:text-white">{mj.major_name}</td>
                            <td className="py-3 px-3 text-[#64748B] dark:text-slate-400">{mj.college || '—'}</td>
                            <td className="py-3 px-3">
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#E0F2FE] dark:bg-sky-950/60 text-[#0284C7] dark:text-[#38BDF8]">
                                {mj.major_family || 'COMPUTING'}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-xs">{mj.parent_major_name || 'جذر رئيسي'}</td>
                            <td className="py-3 px-3 text-center">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditingMajor({
                                      id: mj.id,
                                      major_name: mj.major_name,
                                      college: mj.college || '',
                                      major_family: mj.major_family || 'COMPUTING',
                                      parent_major: mj.parent_major ?? '',
                                    })
                                  }
                                  className="px-2.5 py-1 rounded-lg bg-[#FAF7F2] dark:bg-slate-800 border border-[#E8DEC8] dark:border-slate-700 hover:border-[#38BDF8] font-bold cursor-pointer"
                                >
                                  تعديل
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget({ kind: 'majors', id: mj.id, label: mj.major_name })}
                                  className="px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/50 font-bold cursor-pointer"
                                >
                                  حذف
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="تأكيد الحذف من القاموس"
        message={`هل أنت متأكد من حذف «${deleteTarget?.label || ''}»؟ قد يؤثر حذف المهارة المعيارية على سجلات البحث المرتبطة بها.`}
        confirmLabel="نعم، احذف"
        isLoading={isSubmitting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}

export default AdminTaxonomyManagementPage
