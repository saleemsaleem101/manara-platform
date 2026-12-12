import React, { useState, useEffect, useRef, useId } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Navbar } from '../components/Navbar'
import { LoadingState } from '../components/LoadingState'
import { JobDetailsFormFields } from '../components/jobs/JobDetailsFormFields'
import {
  JobSkillsRequirementsSection,
  type SelectedJobSkill,
  type SkillProficiencyLevel,
} from '../components/jobs/JobSkillsRequirementsSection'
import { JobWeightsConfigPanel } from '../components/jobs/JobWeightsConfigPanel'
import { api } from '../services/api'
import { useMajors } from '../hooks/useMajors'
import type { CreateJobPayload, QualificationLevel, Skill, CompanyProfile } from '../types'

export const JobPostPage: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const isEditMode = Boolean(id)
  const navigate = useNavigate()
  const { majorNames } = useMajors()
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const descTextareaId = useId()

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current)
    }
  }, [])

  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [feedbackMsg, setFeedbackMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null)
  const [companyProfile, setCompanyProfile] = useState<CompanyProfile | null>(null)

  const [title, setTitle] = useState('')
  const [requiredMajor, setRequiredMajor] = useState('')
  const [allowRelatedMajors, setAllowRelatedMajors] = useState(true)
  const [requiredExpMonths, setRequiredExpMonths] = useState(0)
  const [requiredProjects, setRequiredProjects] = useState(0)
  const [topKLimit, setTopKLimit] = useState<number | null>(10)
  const [requiredQualification, setRequiredQualification] = useState<QualificationLevel>('BACHELOR')
  const [location, setLocation] = useState('')
  const [jobType, setJobType] = useState<'FULL_TIME' | 'PART_TIME' | 'REMOTE' | 'HYBRID'>('FULL_TIME')
  const [description, setDescription] = useState('')
  const [deadline, setDeadline] = useState('')

  const [catalogSkills, setCatalogSkills] = useState<Skill[]>([])
  const [selectedSkills, setSelectedSkills] = useState<SelectedJobSkill[]>([])
  const selectedSkillIds = selectedSkills.map((s) => s.skill)

  // Matching Weights: ∑w = 1.0 (جدول 2-1 و FR-18: 35% / 20% / 20% / 15% / 10%)
  const [skillsWeight, setSkillsWeight] = useState(0.35)
  const [projectsWeight, setProjectsWeight] = useState(0.20)
  const [expWeight, setExpWeight] = useState(0.20)
  const [majorWeight, setMajorWeight] = useState(0.15)
  const [qualWeight, setQualWeight] = useState(0.10)
  const [minMatchScore, setMinMatchScore] = useState(0.60)

  const totalWeight = Math.round((skillsWeight + projectsWeight + majorWeight + expWeight + qualWeight) * 100) / 100
  const isWeightsValid = Math.abs(totalWeight - 1.0) < 0.001

  useEffect(() => {
    async function loadData() {
      try {
        setIsLoading(true)
        const company = await api.getCompanyProfile().catch(() => null)
        setCompanyProfile(company)

        const skillsList = await api.getSkills().catch(() => [])
        setCatalogSkills(skillsList)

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
                <JobDetailsFormFields
                  title={title}
                  onTitleChange={setTitle}
                  requiredMajor={requiredMajor}
                  onRequiredMajorChange={setRequiredMajor}
                  allowRelatedMajors={allowRelatedMajors}
                  onAllowRelatedMajorsChange={setAllowRelatedMajors}
                  requiredExpMonths={requiredExpMonths}
                  onRequiredExpMonthsChange={setRequiredExpMonths}
                  requiredQualification={requiredQualification}
                  onRequiredQualificationChange={setRequiredQualification}
                  requiredProjects={requiredProjects}
                  onRequiredProjectsChange={setRequiredProjects}
                  location={location}
                  onLocationChange={setLocation}
                  jobType={jobType}
                  onJobTypeChange={setJobType}
                  deadline={deadline}
                  onDeadlineChange={setDeadline}
                  majorNames={majorNames}
                />

                <JobSkillsRequirementsSection
                  catalogSkills={catalogSkills}
                  selectedSkills={selectedSkills}
                  onToggleSkill={toggleSkill}
                  onUpdateSelectedSkill={updateSelectedSkill}
                  onToggleTrackSkills={toggleTrackSkills}
                  onClearSelectedSkills={() => setSelectedSkills([])}
                />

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
            <JobWeightsConfigPanel
              skillsWeight={skillsWeight}
              onSkillsWeightChange={setSkillsWeight}
              projectsWeight={projectsWeight}
              onProjectsWeightChange={setProjectsWeight}
              expWeight={expWeight}
              onExpWeightChange={setExpWeight}
              majorWeight={majorWeight}
              onMajorWeightChange={setMajorWeight}
              qualWeight={qualWeight}
              onQualWeightChange={setQualWeight}
              minMatchScore={minMatchScore}
              onMinMatchScoreChange={setMinMatchScore}
              topKLimit={topKLimit}
              onTopKLimitChange={setTopKLimit}
              totalWeight={totalWeight}
              isWeightsValid={isWeightsValid}
              isSubmitting={isSubmitting}
              isEditMode={isEditMode}
              onApplyPreset={(preset) => {
                setSkillsWeight(preset.skills)
                setProjectsWeight(preset.projects)
                setExpWeight(preset.exp)
                setMajorWeight(preset.major)
                setQualWeight(preset.qual)
              }}
            />
          </div>
        </form>
      </main>
    </div>
  )
}

export default JobPostPage
