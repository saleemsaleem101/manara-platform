import React, { useState, useEffect, useRef, useId } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Navbar } from '../components/Navbar'
import { LoadingState } from '../components/LoadingState'
import { api } from '../services/api'
import { useMajors } from '../hooks/useMajors'
import type { CreateJobPayload, Skill, CompanyProfile } from '../types'
import { TAXONOMY_TRACKS } from '../constants/skillsTaxonomy'

type SkillProficiencyLevel = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | 'EXPERT'

interface SelectedJobSkill {
  skill: number
  is_required: boolean
  required_level: SkillProficiencyLevel
  weight: number
}

export const JobPostPage: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const isEditMode = Boolean(id)
  const navigate = useNavigate()
  const { majorNames } = useMajors()
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current)
    }
  }, [])

  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [feedbackMsg, setFeedbackMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null)

  // Company verification state
  const [companyProfile, setCompanyProfile] = useState<CompanyProfile | null>(null)

  // Form Fields
  const [title, setTitle] = useState('')
  const [requiredMajor, setRequiredMajor] = useState('')
  const [allowRelatedMajors, setAllowRelatedMajors] = useState(true)
  const [requiredExpMonths, setRequiredExpMonths] = useState(0)
  const [requiredProjects, setRequiredProjects] = useState(0)
  const [topKLimit, setTopKLimit] = useState<number | null>(10)
  const [requiredQualification, setRequiredQualification] = useState<'DIPLOMA' | 'BACHELOR' | 'MASTER' | 'DOCTORATE'>('BACHELOR')
  const [location, setLocation] = useState('')
  const [jobType, setJobType] = useState<'FULL_TIME' | 'PART_TIME' | 'REMOTE' | 'HYBRID'>('FULL_TIME')
  const [description, setDescription] = useState('')
  const [deadline, setDeadline] = useState('')

  // Skills from catalog (Structured by Academic Taxonomy + Per-Skill Requirements)
  const [catalogSkills, setCatalogSkills] = useState<Skill[]>([])
  const [selectedSkills, setSelectedSkills] = useState<SelectedJobSkill[]>([])
  const selectedSkillIds = selectedSkills.map((s) => s.skill)
  const [skillSearch, setSkillSearch] = useState('')
  const [selectedTrackTab, setSelectedTrackTab] = useState<string>('ALL')

  // Matching Weights: ∑w = 1.0 (جدول 2-1 و FR-18: 35% / 20% / 20% / 15% / 10%)
  const [skillsWeight, setSkillsWeight] = useState(0.35)
  const [projectsWeight, setProjectsWeight] = useState(0.20)
  const [expWeight, setExpWeight] = useState(0.20)
  const [majorWeight, setMajorWeight] = useState(0.15)
  const [qualWeight, setQualWeight] = useState(0.10)
  const [minMatchScore, setMinMatchScore] = useState(0.60)

  const totalWeight = Math.round((skillsWeight + projectsWeight + majorWeight + expWeight + qualWeight) * 100) / 100
  const isWeightsValid = Math.abs(totalWeight - 1.0) < 0.001

  // Unique IDs for form controls
  const titleInputId = useId()
  const majorSelectId = useId()
  const allowRelatedId = useId()
  const expSelectId = useId()
  const projectsSelectId = useId()
  const qualSelectId = useId()
  const locationInputId = useId()
  const jobTypeSelectId = useId()
  const deadlineInputId = useId()
  const skillSearchInputId = useId()
  const descTextareaId = useId()
  const skillsWeightSliderId = useId()
  const projectsWeightSliderId = useId()
  const majorWeightSliderId = useId()
  const expWeightSliderId = useId()
  const qualWeightSliderId = useId()
  const minScoreSliderId = useId()
  const topKSelectId = useId()

  useEffect(() => {
    async function loadData() {
      try {
        setIsLoading(true)
        // 1. Check Company Status
        const company = await api.getCompanyProfile().catch(() => null)
        setCompanyProfile(company)

        // 2. Load Skills Catalog
        const skillsList = await api.getSkills().catch(() => [])
        setCatalogSkills(skillsList)

        // 3. If Edit Mode, load job details
        if (isEditMode && id) {
          const job = await api.getJobDetails(Number(id))
          setTitle(job.title)
          setRequiredMajor(job.required_major)
          setAllowRelatedMajors(job.allow_related_majors ?? true)
          setRequiredExpMonths(job.required_exp_months ?? (job.required_exp || 0) * 12)
          setRequiredProjects(job.required_projects || 0)
          setTopKLimit(job.top_k_limit === undefined ? 10 : job.top_k_limit)
          setRequiredQualification(job.required_qualification || 'BACHELOR')
          setLocation(job.location || '')
          setJobType(job.job_type || 'FULL_TIME')
          setDescription(job.description || '')
          if (job.deadline) {
            setDeadline(job.deadline.split('T')[0])
          }
          if (job.skills_weight !== undefined) setSkillsWeight(job.skills_weight)
          if (job.projects_weight !== undefined) setProjectsWeight(job.projects_weight)
          if (job.specialization_weight !== undefined) setMajorWeight(job.specialization_weight)
          if (job.experience_weight !== undefined) setExpWeight(job.experience_weight)
          if (job.qualification_weight !== undefined) setQualWeight(job.qualification_weight)
          if (job.minimum_match_score !== undefined) setMinMatchScore(job.minimum_match_score)

          if (job.required_skills && job.required_skills.length > 0) {
            setSelectedSkills(
              job.required_skills.map((s) => ({
                skill: s.skill,
                is_required: s.is_required ?? true,
                required_level: (s.required_level as SkillProficiencyLevel) || 'INTERMEDIATE',
                weight: typeof s.weight === 'number' && s.weight >= 0.01 ? s.weight : 1.0,
              }))
            )
          }
        }
      } catch (err: unknown) {
        const msg = (err as { message?: string })?.message
        setFeedbackMsg({ text: msg || 'فشل تحميل بيانات الصفحة', type: 'error' })
      } finally {
        setIsLoading(false)
      }
    }

    loadData()
  }, [id, isEditMode])

  const toggleSkill = (skillId: number) => {
    if (selectedSkills.some((item) => item.skill === skillId)) {
      setSelectedSkills((prev) => prev.filter((item) => item.skill !== skillId))
    } else {
      setSelectedSkills((prev) => [
        ...prev,
        { skill: skillId, is_required: true, required_level: 'INTERMEDIATE', weight: 1.0 },
      ])
    }
  }

  const updateSelectedSkill = (skillId: number, patch: Partial<SelectedJobSkill>) => {
    setSelectedSkills((prev) =>
      prev.map((item) => (item.skill === skillId ? { ...item, ...patch } : item))
    )
  }

  const toggleTrackSkills = (trackSkills: string[]) => {
    const trackSkillIds = catalogSkills
      .filter((cs) => trackSkills.some((ts) => ts.toLowerCase() === cs.name.toLowerCase()))
      .map((cs) => cs.id)
    const allSelected = trackSkillIds.every((tid) => selectedSkills.some((s) => s.skill === tid))
    if (allSelected) {
      setSelectedSkills((prev) => prev.filter((item) => !trackSkillIds.includes(item.skill)))
    } else {
      const missing: SelectedJobSkill[] = trackSkillIds
        .filter((tid) => !selectedSkills.some((s) => s.skill === tid))
        .map((tid) => ({ skill: tid, is_required: true, required_level: 'INTERMEDIATE', weight: 1.0 }))
      setSelectedSkills((prev) => [...prev, ...missing])
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!isWeightsValid) {
      setFeedbackMsg({
        text: `مجموع أوزان المعايير يجب أن يساوي 100% (1.00) تماماً. المجموع الحالي: ${(totalWeight * 100).toFixed(0)}%`,
        type: 'error',
      })
      return
    }

    if (!title.trim() || !requiredMajor.trim() || !description.trim()) {
      setFeedbackMsg({ text: 'يرجى استكمال جميع الحقول الإلزامية المميزة بنجمة (*)', type: 'error' })
      return
    }

    if (selectedSkillIds.length === 0) {
      setFeedbackMsg({
        text: 'يرجى تحديد مهارة واحدة على الأقل من دليل المهارات المعتمد لتمكين خوارزمية المطابقة الموزونة.',
        type: 'error',
      })
      return
    }

    try {
      setIsSubmitting(true)
      const payload: CreateJobPayload = {
        title,
        description,
        required_major: requiredMajor,
        allow_related_majors: allowRelatedMajors,
        required_exp: Math.floor((Number(requiredExpMonths) || 0) / 12),
        required_exp_months: Number(requiredExpMonths) || 0,
        required_projects: Number(requiredProjects) || 0,
        top_k_limit: topKLimit,
        required_qualification: requiredQualification,
        location,
        job_type: jobType,
        deadline: deadline || undefined,
        skills_weight: skillsWeight,
        projects_weight: projectsWeight,
        specialization_weight: majorWeight,
        experience_weight: expWeight,
        qualification_weight: qualWeight,
        minimum_match_score: minMatchScore,
        skills: selectedSkills.map((item) => {
          const matched = catalogSkills.find((s) => s.id === item.skill)
          return {
            skill: item.skill,
            name: matched?.name || '',
            is_required: item.is_required,
            required_level: item.required_level,
            weight: Math.min(10.0, Math.max(0.01, Number(item.weight) || 1.0)),
          }
        }),
      }

      if (isEditMode && id) {
        await api.updateJob(Number(id), payload)
        setFeedbackMsg({
          text: 'تم تحديث بيانات الوظيفة وأوزان المطابقة بنجاح',
          type: 'success',
        })
      } else {
        await api.createJob(payload)
        setFeedbackMsg({
          text: 'تم نشر الوظيفة بنجاح وتفعيل معايير التوافق الموزونة',
          type: 'success',
        })
      }

      timeoutRef.current = setTimeout(() => {
        navigate('/company/jobs')
      }, 1500)
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message
      setFeedbackMsg({ text: msg || 'فشل حفظ الوظيفة، يرجى المحاولة لاحقاً', type: 'error' })
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#FDFBF7] dark:bg-[#0B1120] text-[#0F172A] dark:text-white transition-colors duration-300" dir="rtl">
        <Navbar />
        <div className="max-w-4xl mx-auto px-4 py-20">
          <LoadingState message="جاري تحميل بيانات الوظيفة ودليل المهارات..." />
        </div>
      </div>
    )
  }

  // Blocked State for unverified company (FR-23)
  const isApproved = companyProfile?.verification_status === 'APPROVED'
  if (!isApproved) {
    return (
      <div className="min-h-screen bg-[#FDFBF7] dark:bg-[#0B1120] text-[#0F172A] dark:text-white transition-colors duration-300" dir="rtl">
        <Navbar />
        <main className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
          <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl border border-[#BAE6FD] dark:border-sky-900/50 p-8 sm:p-10 shadow-sm text-center">
            <div className="w-16 h-16 rounded-2xl bg-[#E0F2FE]/70 dark:bg-sky-950/60 text-[#0284C7] dark:text-[#38BDF8] border border-[#BAE6FD] dark:border-sky-800 flex items-center justify-center mx-auto mb-6 text-2xl font-black shadow-inner">
              ℹ
            </div>
            <h1 className="text-2xl font-black text-[#0F172A] dark:text-white mb-3">
              نشر الوظائف غير متاح حالياً
            </h1>
            <p className="text-sm text-[#6C4F3D] dark:text-slate-300 max-w-lg mx-auto mb-8 leading-relaxed">
              وفقاً لضوابط واعتمادات المنصة، لا يمكن للمنشأة نشر شواغر وظيفية جديدة أو تعديل الشواغر حتى يتم التحقق من السجل التجاري واعتماد الحساب رسمياً من قبل الإدارة.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link
                to="/company/status"
                className="w-full sm:w-auto px-6 py-3 rounded-xl bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] hover:from-[#0369A1] hover:to-[#0284C7] text-white font-black text-sm transition shadow-md hover:shadow-sky-500/20"
              >
                متابعة حالة اعتماد المنشأة
              </Link>
              <Link
                to="/company/jobs"
                className="w-full sm:w-auto px-6 py-3 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 hover:bg-[#E8DEC8]/30 dark:hover:bg-slate-700 text-[#0F172A] dark:text-white font-bold text-sm transition"
              >
                العودة لوظائفي
              </Link>
            </div>
          </div>
        </main>
      </div>
    )
  }

  const filteredSkills = catalogSkills.filter((sk) => {
    const matchesSearch = !skillSearch.trim() || sk.name.toLowerCase().includes(skillSearch.toLowerCase().trim())
    if (!matchesSearch) return false

    if (selectedTrackTab === 'ALL') return true
    const currentTrack = TAXONOMY_TRACKS.find((t) => t.id === selectedTrackTab)
    if (!currentTrack) return true
    return currentTrack.skills.some((name) => name.toLowerCase() === sk.name.toLowerCase())
  })

  return (
    <div className="min-h-screen bg-[#FDFBF7] dark:bg-[#0B1120] text-[#0F172A] dark:text-white font-sans transition-colors duration-300 selection:bg-[#BAE6FD] selection:text-[#0284C7]" dir="rtl">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header Breadcrumbs */}
        <div className="mb-8">
          <div className="flex items-center gap-2 text-xs text-[#6C4F3D] dark:text-slate-400 mb-2 font-medium">
            <Link to="/company/jobs" className="hover:text-[#0284C7] dark:hover:text-[#38BDF8] transition">
              وظائفي
            </Link>
            <span>/</span>
            <span className="text-[#0284C7] dark:text-[#38BDF8] font-bold">
              {isEditMode ? 'تعديل وظيفة وتحديد أوزان المطابقة' : 'نشر شاغر جديد وضبط أوزان المطابقة'}
            </span>
          </div>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-[#0F172A] dark:text-white">
                {isEditMode ? 'تعديل بيانات الوظيفة وأوزان المطابقة' : 'نشر وظيفة جديدة وتحديد أوزان المطابقة'}
              </h1>
              <p className="text-[#6C4F3D] dark:text-slate-400 text-xs sm:text-sm mt-1">
                تحديد متطلبات الشاغر وضبط أوزان معايير التوافق الموزونة لحساب درجة التطابق بدقة
              </p>
            </div>
            <Link
              to="/company/jobs"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 hover:bg-[#E8DEC8]/30 dark:hover:bg-slate-700 text-[#0F172A] dark:text-white text-xs font-bold transition shadow-xs self-start"
            >
              العودة لقائمة وظائفي
            </Link>
          </div>
        </div>

        {/* Feedback message banner */}
        {feedbackMsg && (
          <div
            className={`mb-6 p-4 rounded-2xl flex items-center justify-between text-sm font-bold shadow-sm ${
              feedbackMsg.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                : 'bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
            }`}
          >
            <span>{feedbackMsg.text}</span>
            <button
              type="button"
              onClick={() => setFeedbackMsg(null)}
              className="text-xs text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 font-normal px-2 py-1 cursor-pointer"
            >
              إغلاق
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Section 1: تفاصيل الوظيفة والشروط (Col 7) */}
          <div className="lg:col-span-7 space-y-6">
            <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl border border-[#E8DEC8] dark:border-slate-800 p-6 sm:p-8 shadow-sm">
              <div className="flex items-center gap-3 border-b border-[#E8DEC8] dark:border-slate-800 pb-4 mb-6">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-r from-[#0284C7] to-[#0EA5E9] text-white font-black flex items-center justify-center text-base shadow-sm">
                  1
                </div>
                <div>
                  <h2 className="text-lg font-black text-[#0F172A] dark:text-white">تفاصيل الشاغر الوظيفي</h2>
                  <p className="text-xs text-[#6C4F3D] dark:text-slate-400">المعلومات الأساسية ومتطلبات التأهيل والشروط الأكاديمية</p>
                </div>
              </div>

              <div className="space-y-5">
                <div>
                  <label htmlFor={titleInputId} className="block text-xs font-bold text-[#6C4F3D] dark:text-slate-300 mb-1.5">
                    المسمى الوظيفي <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id={titleInputId}
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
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
                      onChange={(e) => setRequiredMajor(e.target.value)}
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
                        onChange={(e) => setAllowRelatedMajors(e.target.checked)}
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
                      onChange={(e) => setRequiredExpMonths(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-xs sm:text-sm font-semibold text-[#0F172A] dark:text-white font-mono focus:outline-none focus:border-[#38BDF8] focus:bg-white dark:focus:bg-slate-900 transition shadow-xs"
                    />
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {[
                        { val: 0, label: '0 (حديث تخرج)' },
                        { val: 6, label: '6 أشهر' },
                        { val: 12, label: '12 شهراً' },
                        { val: 24, label: '24 شهراً' },
                        { val: 36, label: '36 شهراً' },
                      ].map((preset) => (
                        <button
                          key={preset.val}
                          type="button"
                          onClick={() => setRequiredExpMonths(preset.val)}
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
                      onChange={(e) => setRequiredQualification(e.target.value as 'DIPLOMA' | 'BACHELOR' | 'MASTER' | 'DOCTORATE')}
                      className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-xs sm:text-sm font-semibold text-[#0F172A] dark:text-white focus:outline-none focus:border-[#38BDF8] focus:bg-white dark:focus:bg-slate-900 transition shadow-xs cursor-pointer"
                    >
                      <option value="DIPLOMA">دبلوم متوسط</option>
                      <option value="BACHELOR">بكالوريوس</option>
                      <option value="MASTER">ماجستير</option>
                      <option value="DOCTORATE">دكتوراه</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor={projectsSelectId} className="block text-xs font-bold text-[#6C4F3D] dark:text-slate-300 mb-1.5">
                      عدد المشاريع البرمجية الموثقة المطلوبة
                    </label>
                    <select
                      id={projectsSelectId}
                      value={requiredProjects}
                      onChange={(e) => setRequiredProjects(Number(e.target.value))}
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
                    <input
                      id={locationInputId}
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder=""
                      className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-xs sm:text-sm font-semibold text-[#0F172A] dark:text-white focus:outline-none focus:border-[#38BDF8] focus:bg-white dark:focus:bg-slate-900 transition shadow-xs"
                    />
                  </div>

                  <div>
                    <label htmlFor={jobTypeSelectId} className="block text-xs font-bold text-[#6C4F3D] dark:text-slate-300 mb-1.5">
                      نمط ونوع العمل
                    </label>
                    <select
                      id={jobTypeSelectId}
                      value={jobType}
                      onChange={(e) => setJobType(e.target.value as 'FULL_TIME' | 'PART_TIME' | 'REMOTE' | 'HYBRID')}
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
                    <input
                      id={deadlineInputId}
                      type="date"
                      value={deadline}
                      onChange={(e) => setDeadline(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-xs sm:text-sm font-semibold text-[#0F172A] dark:text-white focus:outline-none focus:border-[#38BDF8] focus:bg-white dark:focus:bg-slate-900 transition shadow-xs"
                    />
                  </div>
                </div>

                {/* Skills Picker from Catalog (Structured by Academic Taxonomy) */}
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

                  {/* 1. Selected Skills Tray (سلة المهارات المحددة للوظيفة مع تخصيص الإلزامية والمستوى والوزن) */}
                  {selectedSkills.length > 0 ? (
                    <div className="p-3.5 rounded-2xl bg-gradient-to-r from-sky-50 via-blue-50/50 to-indigo-50/40 dark:from-sky-950/40 dark:via-slate-900 dark:to-slate-900/50 border border-sky-200/90 dark:border-sky-800 shadow-2xs mb-3.5">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[12px] font-black text-[#0284C7] dark:text-sky-300 flex items-center gap-1.5">
                          <span>✨</span>
                          <span>المهارات المطلوبة للوظيفة وتفاصيل كل مهارة ({selectedSkills.length}):</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedSkills([])}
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
                                    onChange={(e) =>
                                      updateSelectedSkill(item.skill, { is_required: e.target.checked })
                                    }
                                    className="rounded accent-[#0284C7] cursor-pointer"
                                  />
                                  <span>إلزامية</span>
                                </label>

                                <select
                                  aria-label={`المستوى المطلوب لمهارة ${skObj.name}`}
                                  value={item.required_level}
                                  onChange={(e) =>
                                    updateSelectedSkill(item.skill, {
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
                                      updateSelectedSkill(item.skill, {
                                        weight: Math.min(10, Math.max(0.1, Number(e.target.value) || 1.0)),
                                      })
                                    }
                                    className="w-16 px-2 py-1 rounded-lg border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-900 text-[11px] font-mono font-bold text-center text-[#0F172A] dark:text-white"
                                  />
                                </label>

                                <button
                                  type="button"
                                  onClick={() => toggleSkill(item.skill)}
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
                    {/* Search Input */}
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

                    {/* Taxonomy Track Filter Tabs */}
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
                        const countInTrack = catalogSkills.filter((cs) => t.skills.some((n) => n.toLowerCase() === cs.name.toLowerCase()) && selectedSkillIds.includes(cs.id)).length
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
                              <span className={`text-[9.5px] px-1.5 py-0.2 rounded-full font-black ${
                                isCurrent ? 'bg-white/20 text-white' : 'bg-sky-100 dark:bg-sky-900/60 text-[#0284C7] dark:text-sky-300'
                              }`}>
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
                            <span>{activeTrackObj.name} ({filteredSkills.length} مهارة)</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => toggleTrackSkills(activeTrackObj.skills)}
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
                            onClick={() => toggleSkill(sk.id)}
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
                  <div className="mt-2.5 p-2.5 rounded-xl bg-sky-50/60 dark:bg-sky-950/30 border border-sky-200/60 dark:border-sky-900/40 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#0369A1] dark:text-sky-300">
                    <span className="flex items-center gap-1.5">
                      <span>📐</span>
                      <span>معيار المهارات التقنية يمثل افتراضياً <strong>35%</strong> من إجمالي درجة التوافق (تغطية غير متماثلة بدون عقوبة الإضافات).</span>
                    </span>
                    <span className="font-mono font-bold text-[10px] bg-white dark:bg-slate-800 px-2 py-0.5 rounded border border-sky-200 dark:border-sky-800" dir="ltr">
                      Ss = |A ∩ B|_w / |B|_w
                    </span>
                  </div>
                </div>

                {/* Description */}
                <div>
                  <label htmlFor={descTextareaId} className="block text-xs font-bold text-[#6C4F3D] dark:text-slate-300 mb-1.5">
                    الوصف الوظيفي والمسؤوليات الأساسية <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    id={descTextareaId}
                    rows={5}
                    required
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="اكتب وصفاً مفصلاً للمهام والمسؤوليات ومواصفات المرشح..."
                    className="w-full px-4 py-3 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-xs sm:text-sm font-semibold text-[#0F172A] dark:text-white focus:outline-none focus:border-[#38BDF8] focus:bg-white dark:focus:bg-slate-900 transition leading-relaxed shadow-xs"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: أوزان معايير التوافق (Col 5) */}
          <div className="lg:col-span-5 space-y-6">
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
                    onClick={() => {
                      setSkillsWeight(0.40)
                      setProjectsWeight(0.35)
                      setMajorWeight(0.15)
                      setExpWeight(0.0)
                      setQualWeight(0.10)
                    }}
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
                    onClick={() => {
                      setSkillsWeight(0.35)
                      setProjectsWeight(0.20)
                      setExpWeight(0.20)
                      setMajorWeight(0.15)
                      setQualWeight(0.10)
                    }}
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
                {/* Weight 1: Skills */}
                <div className="p-3.5 rounded-2xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2]/80 dark:bg-slate-800/60">
                  <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                    <label htmlFor={skillsWeightSliderId} className="text-[#0F172A] dark:text-white">1. وزن المهارات التقنية (التغطية الموزونة)</label>
                    <span className="font-mono text-[#0284C7] dark:text-[#38BDF8] bg-[#E0F2FE]/70 dark:bg-sky-950/60 px-2 py-0.5 rounded-md border border-[#BAE6FD] dark:border-sky-800">
                      <bdi dir="ltr">{(skillsWeight * 100).toFixed(0)}% ({skillsWeight.toFixed(2)})</bdi>
                    </span>
                  </div>
                  <input
                    id={skillsWeightSliderId}
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={skillsWeight}
                    onChange={(e) => setSkillsWeight(parseFloat(e.target.value))}
                    className="w-full accent-[#0284C7] dark:accent-[#38BDF8] cursor-pointer"
                  />
                </div>

                {/* Weight 2: Projects */}
                <div className="p-3.5 rounded-2xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2]/80 dark:bg-slate-800/60">
                  <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                    <label htmlFor={projectsWeightSliderId} className="text-[#0F172A] dark:text-white">2. وزن المشاريع البرمجية الموثقة (GitHub / Demo)</label>
                    <span className="font-mono text-[#B45309] dark:text-[#FBBF24] bg-amber-50 dark:bg-amber-950/60 px-2 py-0.5 rounded-md border border-amber-200 dark:border-amber-800">
                      <bdi dir="ltr">{(projectsWeight * 100).toFixed(0)}% ({projectsWeight.toFixed(2)})</bdi>
                    </span>
                  </div>
                  <input
                    id={projectsWeightSliderId}
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={projectsWeight}
                    onChange={(e) => setProjectsWeight(parseFloat(e.target.value))}
                    className="w-full accent-[#D97706] dark:accent-[#FBBF24] cursor-pointer"
                  />
                </div>

                {/* Weight 3: Experience */}
                <div className="p-3.5 rounded-2xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2]/80 dark:bg-slate-800/60">
                  <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                    <label htmlFor={expWeightSliderId} className="text-[#0F172A] dark:text-white">3. وزن الخبرة والتدريب الميداني (بالأشهر)</label>
                    <span className="font-mono text-[#0284C7] dark:text-[#38BDF8] bg-[#E0F2FE]/70 dark:bg-sky-950/60 px-2 py-0.5 rounded-md border border-[#BAE6FD] dark:border-sky-800">
                      <bdi dir="ltr">{(expWeight * 100).toFixed(0)}% ({expWeight.toFixed(2)})</bdi>
                    </span>
                  </div>
                  <input
                    id={expWeightSliderId}
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={expWeight}
                    onChange={(e) => setExpWeight(parseFloat(e.target.value))}
                    className="w-full accent-[#0284C7] dark:accent-[#38BDF8] cursor-pointer"
                  />
                </div>

                {/* Weight 4: Major */}
                <div className="p-3.5 rounded-2xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2]/80 dark:bg-slate-800/60">
                  <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                    <label htmlFor={majorWeightSliderId} className="text-[#0F172A] dark:text-white">4. وزن التخصص الأكاديمي</label>
                    <span className="font-mono text-[#0284C7] dark:text-[#38BDF8] bg-[#E0F2FE]/70 dark:bg-sky-950/60 px-2 py-0.5 rounded-md border border-[#BAE6FD] dark:border-sky-800">
                      <bdi dir="ltr">{(majorWeight * 100).toFixed(0)}% ({majorWeight.toFixed(2)})</bdi>
                    </span>
                  </div>
                  <input
                    id={majorWeightSliderId}
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={majorWeight}
                    onChange={(e) => setMajorWeight(parseFloat(e.target.value))}
                    className="w-full accent-[#0284C7] dark:accent-[#38BDF8] cursor-pointer"
                  />
                </div>

                {/* Weight 5: Qualification */}
                <div className="p-3.5 rounded-2xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2]/80 dark:bg-slate-800/60">
                  <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                    <label htmlFor={qualWeightSliderId} className="text-[#0F172A] dark:text-white">5. وزن المؤهل التعليمي</label>
                    <span className="font-mono text-[#0284C7] dark:text-[#38BDF8] bg-[#E0F2FE]/70 dark:bg-sky-950/60 px-2 py-0.5 rounded-md border border-[#BAE6FD] dark:border-sky-800">
                      <bdi dir="ltr">{(qualWeight * 100).toFixed(0)}% ({qualWeight.toFixed(2)})</bdi>
                    </span>
                  </div>
                  <input
                    id={qualWeightSliderId}
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={qualWeight}
                    onChange={(e) => setQualWeight(parseFloat(e.target.value))}
                    className="w-full accent-[#0284C7] dark:accent-[#38BDF8] cursor-pointer"
                  />
                </div>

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
                    onChange={(e) => setMinMatchScore(parseFloat(e.target.value))}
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
                      setTopKLimit(val === 'ALL' ? null : Number(val))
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
          </div>
        </form>
      </main>
    </div>
  )
}

export default JobPostPage
