import React, { useState, useEffect, useRef } from 'react'
import { Navbar } from '../components/Navbar'
import { PortfolioSkillsSection } from '../components/portfolio/PortfolioSkillsSection'
import { PortfolioProjectsSection } from '../components/portfolio/PortfolioProjectsSection'
import { PortfolioVideoSidebarCard } from '../components/portfolio/PortfolioVideoSidebarCard'
import {
  PortfolioSkillAddModal,
  PortfolioSkillEditModal,
  type BatchSkillItem,
} from '../components/portfolio/PortfolioSkillModals'
import { PortfolioProjectModal } from '../components/portfolio/PortfolioProjectModal'
import { PortfolioVideoModal } from '../components/portfolio/PortfolioVideoModal'
import { useProfile } from '../context/ProfileContext'
import { api } from '../services/api'
import type { Skill, GraduateSkill, ProjectItem, VideoCVInfo } from '../types'
import {
  isSupabaseStorageConfigured,
  uploadVideoToSupabase,
  MAX_VIDEO_SIZE_BYTES,
} from '../utils/supabaseStorage'
import { TAXONOMY_TRACKS, findExactSkillByName } from '../constants/skillsTaxonomy'
import { calculatePortfolioCompletion } from '../utils/qualifications'

export const SkillsPortfolioPage: React.FC = () => {
  const { profile } = useProfile()
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current)
    }
  }, [])

  const [availableSkills, setAvailableSkills] = useState<Skill[]>([])
  const [graduateSkills, setGraduateSkills] = useState<GraduateSkill[]>([])
  const [projects, setProjects] = useState<ProjectItem[]>([])
  const [experiencesCount, setExperiencesCount] = useState(0)
  const [qualificationsCount, setQualificationsCount] = useState(0)
  const [videoInfo, setVideoInfo] = useState<VideoCVInfo>({
    video_cv_url: '',
    video_duration_seconds: 0,
    video_visibility: 'COMPANIES_ONLY',
    video_verified: false,
  })

  const [isLoading, setIsLoading] = useState(true)
  const [feedbackMsg, setFeedbackMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null)

  const [showSkillModal, setShowSkillModal] = useState(false)
  const [showProjectModal, setShowProjectModal] = useState(false)
  const [showVideoModal, setShowVideoModal] = useState(false)
  const [editingProjectId, setEditingProjectId] = useState<number | null>(null)
  const [editingSkill, setEditingSkill] = useState<GraduateSkill | null>(null)
  const [editingSkillLevel, setEditingSkillLevel] = useState<string>('ADVANCED')

  const [selectedSkillsBatch, setSelectedSkillsBatch] = useState<BatchSkillItem[]>([])
  const [batchDefaultProficiency, setBatchDefaultProficiency] = useState<string>('ADVANCED')
  const [isSubmittingSkills, setIsSubmittingSkills] = useState(false)
  const [modalSelectedTrack, setModalSelectedTrack] = useState<string | null>(null)
  const [skillSearchQuery, setSkillSearchQuery] = useState('')
  const [skillSearchResults, setSkillSearchResults] = useState<Skill[]>([])
  const [isSearchingSkills, setIsSearchingSkills] = useState(false)
  const [projectModalTrack, setProjectModalTrack] = useState<string | null>(null)
  const [projectTechsList, setProjectTechsList] = useState<string[]>([])

  const [projectTitle, setProjectTitle] = useState('')
  const [projectDesc, setProjectDesc] = useState('')
  const [projectTechs, setProjectTechs] = useState('')
  const [projectGithub, setProjectGithub] = useState('')
  const [projectLiveUrl, setProjectLiveUrl] = useState('')
  const [isGraduationProject, setIsGraduationProject] = useState(false)
  const [projectFileError, setProjectFileError] = useState<string | null>(null)
  const [selectedProjectImageFile, setSelectedProjectImageFile] = useState<File | null>(null)
  const [projectImageUrl, setProjectImageUrl] = useState<string>('')
  const [isSavingProject, setIsSavingProject] = useState(false)

  const [videoUrlInput, setVideoUrlInput] = useState('')
  const [videoVisibilityInput, setVideoVisibilityInput] = useState<'PUBLIC' | 'COMPANIES_ONLY' | 'PRIVATE'>('COMPANIES_ONLY')
  const [videoDurationSecondsInput, setVideoDurationSecondsInput] = useState<number>(90)
  const [selectedVideoFile, setSelectedVideoFile] = useState<File | null>(null)
  const [videoUploadTab, setVideoUploadTab] = useState<'FILE' | 'URL'>('FILE')
  const [uploadProgress, setUploadProgress] = useState<number>(0)
  const [isUploadingVideo, setIsUploadingVideo] = useState(false)
  const [isDeletingVideo, setIsDeletingVideo] = useState(false)
  const [videoFileError, setVideoFileError] = useState<string | null>(null)

  const showNotification = (text: string, type: 'success' | 'error' = 'success') => {
    setFeedbackMsg({ text, type })
    if (timeoutRef.current) clearTimeout(timeoutRef.current)
    timeoutRef.current = setTimeout(() => setFeedbackMsg(null), 4000)
  }

  const fetchData = async () => {
    try {
      const [skillsList, gradSkills, projs, vid, exps, quals] = await Promise.all([
        api.getSkills().catch(() => []),
        api.getGraduateSkills().catch(() => []),
        api.getGraduateProjects().catch(() => []),
        api.getGraduateVideo().catch(() => null),
        api.getGraduateExperiences().catch(() => []),
        api.getGraduateQualifications().catch(() => []),
      ])

      setAvailableSkills(skillsList)
      setGraduateSkills(gradSkills)
      setProjects(projs)
      setExperiencesCount(exps.length)
      setQualificationsCount(quals.length)
      if (vid) setVideoInfo(vid)
    } catch {
      // Keep state intact
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [])

  // البحث الحي في دليل المهارات والمترادفات (SKILL_ALIASES) والمهارات المضافة من الإدارة
  useEffect(() => {
    const q = skillSearchQuery.trim()
    if (!showSkillModal || !q) {
      setSkillSearchResults([])
      setIsSearchingSkills(false)
      return
    }
    let cancelled = false
    setIsSearchingSkills(true)
    const timer = setTimeout(async () => {
      try {
        const results = await api.getSkills(undefined, q)
        if (!cancelled) {
          setSkillSearchResults(results)
        }
      } catch {
        if (!cancelled) {
          const lower = q.toLowerCase()
          setSkillSearchResults(availableSkills.filter((s) => s.name.toLowerCase().includes(lower)))
        }
      } finally {
        if (!cancelled) setIsSearchingSkills(false)
      }
    }, 220)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [showSkillModal, skillSearchQuery, availableSkills])

  const resolveSkillId = (skName: string, explicitId?: number): number | string => {
    if (explicitId !== undefined) return explicitId
    const found =
      findExactSkillByName(skillSearchResults, skName) ||
      findExactSkillByName(availableSkills, skName)
    return found ? found.id : skName
  }

  const toggleSkillInBatch = (skName: string, explicitId?: number) => {
    setSelectedSkillsBatch((prev) => {
      const exists = prev.find((s) => s.name.toLowerCase() === skName.toLowerCase())
      if (exists) {
        return prev.filter((s) => s.name.toLowerCase() !== skName.toLowerCase())
      }
      return [
        ...prev,
        {
          id: resolveSkillId(skName, explicitId),
          name: skName,
          proficiency_level: batchDefaultProficiency,
        },
      ]
    })
  }

  const setSkillProficiencyInBatch = (skName: string, level: string) => {
    setSelectedSkillsBatch((prev) =>
      prev.map((s) => (s.name.toLowerCase() === skName.toLowerCase() ? { ...s, proficiency_level: level } : s))
    )
  }

  const removeSkillFromBatch = (skName: string) => {
    setSelectedSkillsBatch((prev) => prev.filter((s) => s.name.toLowerCase() !== skName.toLowerCase()))
  }

  const toggleAllTrackSkills = (trackSkills: string[]) => {
    const allSelected = trackSkills.every((sk) =>
      selectedSkillsBatch.some((s) => s.name.toLowerCase() === sk.toLowerCase())
    )
    if (allSelected) {
      setSelectedSkillsBatch((prev) =>
        prev.filter((s) => !trackSkills.some((tsk) => tsk.toLowerCase() === s.name.toLowerCase()))
      )
    } else {
      setSelectedSkillsBatch((prev) => {
        const result = [...prev]
        for (const sk of trackSkills) {
          if (!result.some((s) => s.name.toLowerCase() === sk.toLowerCase())) {
            result.push({
              id: resolveSkillId(sk),
              name: sk,
              proficiency_level: batchDefaultProficiency,
            })
          }
        }
        return result
      })
    }
  }

  const openAddSkill = (presetSkillName?: string) => {
    setSkillSearchQuery('')
    setSkillSearchResults([])
    if (presetSkillName) {
      setSelectedSkillsBatch([
        {
          id: resolveSkillId(presetSkillName),
          name: presetSkillName,
          proficiency_level: batchDefaultProficiency,
        },
      ])
      const track = TAXONOMY_TRACKS.find((t) => t.skills.includes(presetSkillName))
      setModalSelectedTrack(track ? track.id : null)
    } else {
      setSelectedSkillsBatch([])
      setModalSelectedTrack(null)
    }
    setShowSkillModal(true)
  }

  const openAddProject = () => {
    setEditingProjectId(null)
    setProjectTitle('')
    setProjectDesc('')
    setProjectTechs('')
    setProjectTechsList([])
    setProjectModalTrack(null)
    setProjectGithub('')
    setProjectLiveUrl('')
    setIsGraduationProject(false)
    setProjectFileError(null)
    setSelectedProjectImageFile(null)
    setProjectImageUrl('')
    setShowProjectModal(true)
  }

  const handleAddSkill = async (e: React.FormEvent) => {
    e.preventDefault()
    if (selectedSkillsBatch.length === 0) {
      showNotification('يرجى تحديد مهارة واحدة على الأقل للحفظ', 'error')
      return
    }
    setIsSubmittingSkills(true)
    try {
      const payloadList = selectedSkillsBatch.map((item) => {
        const isNum = typeof item.id === 'number' || (typeof item.id === 'string' && /^\d+$/.test(item.id))
        return isNum
          ? { skill: Number(item.id), proficiency_level: item.proficiency_level }
          : { skill_name: item.name, proficiency_level: item.proficiency_level }
      })

      const softTrackSkills = new Set(
        (TAXONOMY_TRACKS.find((t) => t.id === 'SOFT')?.skills || []).map((s) => s.toLowerCase())
      )
      const existingTechCount = graduateSkills.filter((gs) => gs.skill_category !== 'SOFT').length
      const existingNames = new Set(graduateSkills.map((gs) => (gs.skill_name || '').toLowerCase()))
      const newTechAdditions = selectedSkillsBatch.filter((item) => {
        const matchedAvail = availableSkills.find(
          (s) => String(s.id) === String(item.id) || s.name.toLowerCase() === item.name.toLowerCase()
        )
        const isSoft = matchedAvail ? matchedAvail.category === 'SOFT' : softTrackSkills.has(item.name.toLowerCase())
        const alreadyOwned = existingNames.has(item.name.toLowerCase())
        return !isSoft && !alreadyOwned
      }).length

      if (existingTechCount + newTechAdditions > 15) {
        showNotification(`الحد الأقصى للمهارات التقنية هو 15 مهارة فقط منعاً لتضخيم الملف (لديك ${existingTechCount} حالياً).`, 'error')
        setIsSubmittingSkills(false)
        return
      }

      await api.addGraduateSkillsBatch(payloadList)
      showNotification(`تم حفظ ${selectedSkillsBatch.length} مهارة بنجاح في ملفك المهني ✓`)
      setShowSkillModal(false)
      setSelectedSkillsBatch([])
      setModalSelectedTrack(null)
      fetchData()
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message
      showNotification(msg || 'فشل حفظ المهارات المحددة', 'error')
    } finally {
      setIsSubmittingSkills(false)
    }
  }

  const handleUpdateSkillLevel = async (id: number, newLevel: string, skillName?: string) => {
    try {
      const levelLabels: Record<string, string> = {
        BEGINNER: 'مبتدئ',
        INTERMEDIATE: 'متوسط',
        ADVANCED: 'متقدم',
        EXPERT: 'خبير',
      }
      const label = levelLabels[newLevel] || newLevel
      setGraduateSkills((prev) =>
        prev.map((s) =>
          s.id === id
            ? {
                ...s,
                proficiency_level: newLevel as 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | 'EXPERT',
                proficiency_level_display: label,
              }
            : s
        )
      )
      await api.updateGraduateSkill(id, { proficiency_level: newLevel })
      showNotification(`تم تحديث مستوى مهارة ${skillName ? `(${skillName})` : ''} إلى (${label}) بنجاح ✓`)
      fetchData()
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message
      showNotification(msg || 'فشل تحديث مستوى المهارة', 'error')
      fetchData()
    }
  }

  const handleDeleteSkill = async (id: number) => {
    if (!window.confirm('هل تريد بالتأكيد إزالة هذه المهارة من ملفك؟')) return
    try {
      await api.deleteGraduateSkill(id)
      showNotification('تم حذف المهارة بنجاح')
      fetchData()
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message
      showNotification(msg || 'فشل حذف المهارة', 'error')
    }
  }

  const handleSaveProject = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!projectTitle || !projectDesc || isSavingProject) return
    try {
      setIsSavingProject(true)
      let finalImageUrl = projectImageUrl || undefined
      if (selectedProjectImageFile) {
        const uploaded = await api.uploadImageWithCloudFallback(selectedProjectImageFile, 'project')
        finalImageUrl = uploaded.image_url
      }
      const payload = {
        title: projectTitle,
        description: projectDesc,
        technologies: projectTechs,
        github_url: projectGithub,
        project_url: projectLiveUrl,
        image_url: finalImageUrl,
        is_graduation_project: isGraduationProject,
      }
      if (editingProjectId) {
        await api.updateGraduateProject(editingProjectId, payload)
        showNotification('تم تحديث بيانات المشروع بنجاح ✓')
      } else {
        await api.createGraduateProject(payload)
        showNotification('تمت إضافة المشروع بنجاح إلى محفظتك البرمجية ✓')
      }
      setShowProjectModal(false)
      setEditingProjectId(null)
      setProjectTitle('')
      setProjectDesc('')
      setProjectTechs('')
      setProjectGithub('')
      setProjectLiveUrl('')
      setIsGraduationProject(false)
      setProjectFileError(null)
      setSelectedProjectImageFile(null)
      setProjectImageUrl('')
      fetchData()
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message
      showNotification(msg || 'فشل حفظ المشروع', 'error')
    } finally {
      setIsSavingProject(false)
    }
  }

  const openEditProject = (proj: ProjectItem) => {
    setEditingProjectId(proj.id || null)
    setProjectTitle(proj.title)
    setProjectDesc(proj.description)
    setProjectTechs(proj.technologies || '')
    setProjectTechsList((proj.technologies || '').split(',').map((t) => t.trim()).filter(Boolean))
    setProjectModalTrack(null)
    setProjectGithub(proj.github_url || '')
    setProjectLiveUrl(proj.project_url || '')
    setIsGraduationProject(Boolean(proj.is_graduation_project))
    setProjectFileError(null)
    setSelectedProjectImageFile(null)
    setProjectImageUrl(proj.image_url || '')
    setShowProjectModal(true)
  }

  const handleProjectFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    setProjectFileError(null)
    if (!file) {
      setSelectedProjectImageFile(null)
      return
    }
    const maxSizeBytes = 5 * 1024 * 1024
    if (file.size > maxSizeBytes) {
      setProjectFileError('حجم الصورة يتجاوز الحد المسموح به: 5 ميجابايت كحد أقصى.')
      setSelectedProjectImageFile(null)
      e.target.value = ''
      return
    }
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
    if (!allowedTypes.includes(file.type)) {
      setProjectFileError('نوع الملف غير مدعوم. الصيغ المسموحة للصور: JPG, PNG, WEBP, GIF فقط.')
      setSelectedProjectImageFile(null)
      e.target.value = ''
      return
    }
    setSelectedProjectImageFile(file)
    showNotification(`تم اختيار الصورة التوضيحية (${file.name}) وسيتم رفعها وحفظها مع المشروع ✓`)
  }

  const handleVideoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    setVideoFileError(null)
    setUploadProgress(0)
    if (!file) {
      setSelectedVideoFile(null)
      return
    }
    const maxSizeBytes = MAX_VIDEO_SIZE_BYTES
    const fileSizeMB = (file.size / (1024 * 1024)).toFixed(2)

    if (file.size > maxSizeBytes) {
      setVideoFileError(
        `حجم ملف الفيديو (${fileSizeMB} ميجابايت) يتجاوز الحد الأقصى المسموح به (20 ميجابايت). يمكنك ضغط الملف أو استخدام خيار "رابط سحابي" لرفعه عبر Google Drive بدون أي قيود على الحجم.`
      )
      setSelectedVideoFile(null)
      e.target.value = ''
      return
    }
    const allowedTypes = ['video/mp4', 'video/webm', 'video/quicktime']
    if (!allowedTypes.includes(file.type)) {
      setVideoFileError('صيغة الفيديو غير مدعومة. الصيغ المعتمدة: MP4, WebM, MOV.')
      setSelectedVideoFile(null)
      e.target.value = ''
      return
    }
    setSelectedVideoFile(file)
    showNotification(`تم فحص وتأكيد جاهزية الملف: ${file.name} (${fileSizeMB} MB) ✓`)
  }

  const handleDeleteProject = async (id: number) => {
    if (!window.confirm('هل تريد بالتأكيد حذف هذا المشروع من محفظتك؟')) return
    try {
      await api.deleteGraduateProject(id)
      showNotification('تم حذف المشروع بنجاح')
      fetchData()
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message
      showNotification(msg || 'فشل حذف المشروع', 'error')
    }
  }

  const handleUpdateVideo = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsUploadingVideo(true)
    setVideoFileError(null)
    setUploadProgress(0)
    try {
      if (videoUploadTab === 'FILE' && selectedVideoFile) {
        if (selectedVideoFile.size > MAX_VIDEO_SIZE_BYTES) {
          setVideoFileError('حجم الملف يتجاوز الحد الأقصى المسموح (20 MB). نوصي باستخدام رابط Google Drive أو YouTube.')
          setIsUploadingVideo(false)
          return
        }

        const safeDuration = Math.min(180, Math.max(0, Number(videoDurationSecondsInput) || 0))
        let publicVideoUrl: string | null = null
        // لحماية الخصوصية (FR-09)، يُوجَّه الفيديو الخاص PRIVATE مباشرة عبر بوابة الخادم المحمية وليس الحاوية العامة
        if (isSupabaseStorageConfigured() && videoVisibilityInput !== 'PRIVATE') {
          try {
            publicVideoUrl = await uploadVideoToSupabase(
              selectedVideoFile,
              undefined,
              (percent) => setUploadProgress(percent)
            )
          } catch {
            publicVideoUrl = null
          }
        }

        if (publicVideoUrl) {
          const res = await api.updateGraduateVideo({
            video_cv_url: publicVideoUrl,
            video_visibility: videoVisibilityInput,
            video_duration_seconds: safeDuration,
          })
          setVideoInfo(res)
          showNotification('تم رفع وتخزين الفيديو التعريفي السحابي بنجاح ✓')
        } else {
          setUploadProgress(40)
          const djangoRes = await api.uploadGraduateVideo(
            selectedVideoFile,
            safeDuration,
            videoVisibilityInput
          )
          setUploadProgress(100)
          setVideoInfo({
            video_cv_url: djangoRes.video_cv_url || djangoRes.video_url,
            video_duration_seconds: djangoRes.duration_seconds,
            video_visibility:
              (djangoRes.video_visibility as VideoCVInfo['video_visibility']) || videoVisibilityInput,
            video_verified: Boolean(djangoRes.video_verified ?? true),
          })
          showNotification('تم رفع وتخزين الفيديو التعريفي عبر الخادم المحمي بنجاح ✓')
        }
      } else if (videoUploadTab === 'URL' && videoUrlInput.trim()) {
        const cleanUrl = videoUrlInput.trim()
        const safeDuration = Math.min(180, Math.max(0, Number(videoDurationSecondsInput) || 0))
        const res = await api.updateGraduateVideo({
          video_cv_url: cleanUrl,
          video_visibility: videoVisibilityInput,
          video_duration_seconds: safeDuration,
        })
        setVideoInfo(res)
        showNotification('تم حفظ واعتماد رابط الفيديو التعريفي بنجاح ✓')
      } else {
        const safeDuration = Math.min(180, Math.max(0, Number(videoDurationSecondsInput) || 0))
        const res = await api.updateGraduateVideo({
          video_cv_url: videoInfo.video_cv_url || undefined,
          video_visibility: videoVisibilityInput,
          video_duration_seconds: safeDuration,
        })
        setVideoInfo(res)
        showNotification('تم تحديث إعدادات وخصوصية الفيديو التعريفي بنجاح ✓')
      }
      setShowVideoModal(false)
      setSelectedVideoFile(null)
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message
      setVideoFileError(msg || 'فشل حفظ إعدادات الفيديو')
      showNotification(msg || 'فشل حفظ إعدادات الفيديو', 'error')
    } finally {
      setIsUploadingVideo(false)
    }
  }

  const handleDeleteVideo = async () => {
    if (!videoInfo.video_cv_url) return
    if (!window.confirm('هل تريد بالتأكيد حذف الفيديو التعريفي نهائياً من ملفك المهني؟')) return
    try {
      setIsDeletingVideo(true)
      const res = await api.deleteGraduateVideo()
      setVideoInfo({
        video_cv_url: res.video_cv_url || '',
        video_duration_seconds: res.video_duration_seconds ?? 0,
        video_visibility:
          (res.video_visibility as VideoCVInfo['video_visibility']) || videoInfo.video_visibility,
        video_verified: Boolean(res.video_verified ?? false),
      })
      setVideoUrlInput('')
      setSelectedVideoFile(null)
      setShowVideoModal(false)
      showNotification('تم حذف الفيديو التعريفي بنجاح')
      fetchData()
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message
      showNotification(msg || 'فشل حذف الفيديو التعريفي', 'error')
    } finally {
      setIsDeletingVideo(false)
    }
  }

  const techSkills = graduateSkills.filter((s) => !s.skill_category || s.skill_category === 'TECHNICAL')
  const softSkills = graduateSkills.filter((s) => s.skill_category === 'SOFT')
  const verifiedProjectsCount = projects.filter(
    (p) => Boolean(p.github_url?.trim() || p.project_url?.trim())
  ).length
  const hasUploadedVideo = Boolean(videoInfo.video_cv_url?.trim())
  const completionPercent = calculatePortfolioCompletion({
    name: profile.name,
    university: profile.university,
    major: profile.major,
    qualificationLevel: profile.qualification_level,
    bio: profile.bio,
    cvUrl: profile.cvUrl,
    techSkillsCount: techSkills.length,
    totalProjectsCount: projects.length,
    verifiedProjectsCount,
    experiencesCount,
    totalExperienceMonths: profile.totalExperienceMonths ?? 0,
    qualificationsCount,
    videoUrl: videoInfo.video_cv_url,
    videoVisibility: videoInfo.video_visibility,
  })

  return (
    <div className="min-h-screen bg-[#FDFBF7] dark:bg-[#0B1120] pb-16 font-['Cairo'] text-start text-[#0F172A] dark:text-slate-100 transition-colors duration-300" dir="rtl">
      <Navbar />

      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-6">
        {isLoading && (
          <div className="mb-4 p-3 bg-[#E0F2FE] dark:bg-sky-950/50 border border-[#BAE6FD] dark:border-sky-800 text-[#0284C7] dark:text-sky-300 rounded-xl text-xs font-bold flex items-center justify-between animate-pulse">
            <div className="flex items-center gap-2">
              <span className="w-3.5 h-3.5 border-2 border-[#0284C7] border-t-transparent rounded-full animate-spin" />
              <span>جاري تحميل بيانات المهارات والمشاريع المحدثة...</span>
            </div>
            <span className="text-[11px] text-[#0284C7] dark:text-sky-300">تحديث فوري من قاعدة البيانات</span>
          </div>
        )}

        {feedbackMsg && (
          <div
            className={`mb-4 p-4 rounded-xl text-[13px] font-bold flex items-center justify-between shadow-2xs transition ${
              feedbackMsg.type === 'success'
                ? 'bg-[#E0F2FE] dark:bg-sky-950/60 text-[#0284C7] dark:text-sky-300 border border-[#BAE6FD] dark:border-sky-800'
                : 'bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-900'
            }`}
          >
            <span>{feedbackMsg.text}</span>
            <button
              type="button"
              onClick={() => setFeedbackMsg(null)}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-sm font-bold ms-4"
            >
              ✕
            </button>
          </div>
        )}

        <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl p-6 sm:p-7 border border-[#E8DEC8] dark:border-slate-800 shadow-sm mb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-5 relative overflow-hidden transition-all">
          <div className="absolute top-0 start-0 w-2 h-full bg-gradient-to-b from-[#0284C7] via-[#0EA5E9] to-[#38BDF8]" />
          <div className="ps-2">
            <h1 className="text-[20px] sm:text-[22px] font-black text-[#0F172A] dark:text-white mb-1.5">
              محفظة المهارات والمشاريع البرمجية والفيديو التعريفي
            </h1>
            <p className="text-[13px] font-medium text-[#64748B] dark:text-slate-400">
              إدارة وتوثيق الكفاءات والخبرات المهنية والمشاريع التقنية ومقاطع الفيديو التعريفية
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={openAddProject}
              className="h-[44px] px-5 bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] hover:from-[#0369A1] hover:to-[#0284C7] text-white text-[13px] font-black rounded-xl shadow-sm transition flex items-center gap-2 cursor-pointer"
            >
              <span>+ إضافة مشروع جديد</span>
            </button>
            <button
              type="button"
              onClick={() => openAddSkill()}
              className="h-[44px] px-5 bg-[#FAF7F2] dark:bg-slate-800 hover:bg-[#E5D7C3]/50 dark:hover:bg-slate-700 text-[#0284C7] dark:text-sky-300 border border-[#E8DEC8] dark:border-slate-700 text-[13px] font-bold rounded-xl transition flex items-center gap-2 cursor-pointer"
            >
              <span>+ مهارة تقنية جديدة</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-6">
            <PortfolioSkillsSection
              graduateSkills={graduateSkills}
              techSkills={techSkills}
              softSkills={softSkills}
              onOpenAddSkill={openAddSkill}
              onOpenEditSkill={(sk) => {
                setEditingSkill(sk)
                setEditingSkillLevel(sk.proficiency_level)
              }}
              onUpdateSkillLevel={handleUpdateSkillLevel}
              onDeleteSkill={handleDeleteSkill}
            />

            <PortfolioProjectsSection
              projects={projects}
              onOpenAddProject={openAddProject}
              onOpenEditProject={openEditProject}
              onDeleteProject={handleDeleteProject}
            />
          </div>

          <PortfolioVideoSidebarCard
            videoInfo={videoInfo}
            completionPercent={completionPercent}
            techSkillsCount={techSkills.length}
            projectsCount={projects.length}
            verifiedProjectsCount={verifiedProjectsCount}
            hasUploadedVideo={hasUploadedVideo}
            isDeletingVideo={isDeletingVideo}
            onOpenVideoModal={() => {
              const currentUrl = videoInfo.video_cv_url || ''
              setVideoUrlInput(currentUrl)
              setVideoVisibilityInput(videoInfo.video_visibility || 'COMPANIES_ONLY')
              setVideoDurationSecondsInput(videoInfo.video_duration_seconds || 0)
              setSelectedVideoFile(null)
              setVideoFileError(null)
              setUploadProgress(0)
              setVideoUploadTab('FILE')
              setShowVideoModal(true)
            }}
            onDeleteVideo={handleDeleteVideo}
          />
        </div>
      </div>

      <PortfolioSkillAddModal
        isOpen={showSkillModal}
        selectedSkillsBatch={selectedSkillsBatch}
        graduateSkills={graduateSkills}
        modalSelectedTrack={modalSelectedTrack}
        batchDefaultProficiency={batchDefaultProficiency}
        isSubmittingSkills={isSubmittingSkills}
        skillSearchQuery={skillSearchQuery}
        skillSearchResults={skillSearchResults}
        isSearchingSkills={isSearchingSkills}
        onSkillSearchChange={setSkillSearchQuery}
        onClose={() => {
          setShowSkillModal(false)
          setSkillSearchQuery('')
          setSkillSearchResults([])
        }}
        onSubmit={handleAddSkill}
        onSelectTrack={setModalSelectedTrack}
        onToggleSkillInBatch={toggleSkillInBatch}
        onToggleAllTrackSkills={toggleAllTrackSkills}
        onSetSkillProficiencyInBatch={setSkillProficiencyInBatch}
        onRemoveSkillFromBatch={removeSkillFromBatch}
        onClearBatch={() => setSelectedSkillsBatch([])}
        onChangeDefaultProficiency={(newLevel) => {
          setBatchDefaultProficiency(newLevel)
          setSelectedSkillsBatch((prev) => prev.map((s) => ({ ...s, proficiency_level: newLevel })))
        }}
      />

      <PortfolioSkillEditModal
        editingSkill={editingSkill}
        editingSkillLevel={editingSkillLevel}
        onChangeLevel={setEditingSkillLevel}
        onClose={() => setEditingSkill(null)}
        onSave={async () => {
          if (!editingSkill) return
          await handleUpdateSkillLevel(editingSkill.id, editingSkillLevel, editingSkill.skill_name)
          setEditingSkill(null)
        }}
      />

      <PortfolioProjectModal
        isOpen={showProjectModal}
        editingProjectId={editingProjectId}
        projectTitle={projectTitle}
        projectDesc={projectDesc}
        projectTechs={projectTechs}
        projectTechsList={projectTechsList}
        projectModalTrack={projectModalTrack}
        projectGithub={projectGithub}
        projectLiveUrl={projectLiveUrl}
        isGraduationProject={isGraduationProject}
        projectFileError={projectFileError}
        selectedProjectImageFile={selectedProjectImageFile}
        projectImageUrl={projectImageUrl}
        isSavingProject={isSavingProject}
        onTitleChange={setProjectTitle}
        onDescChange={setProjectDesc}
        onTechsChange={(techsString, techsList) => {
          setProjectTechs(techsString)
          setProjectTechsList(techsList)
        }}
        onTrackChange={setProjectModalTrack}
        onGithubChange={setProjectGithub}
        onLiveUrlChange={setProjectLiveUrl}
        onGraduationProjectChange={setIsGraduationProject}
        onFileChange={handleProjectFileChange}
        onClose={() => {
          setShowProjectModal(false)
          setEditingProjectId(null)
          setProjectFileError(null)
          setSelectedProjectImageFile(null)
          setProjectImageUrl('')
        }}
        onSubmit={handleSaveProject}
      />

      <PortfolioVideoModal
        isOpen={showVideoModal}
        hasExistingVideo={hasUploadedVideo}
        videoFileError={videoFileError}
        videoUploadTab={videoUploadTab}
        videoUrlInput={videoUrlInput}
        videoVisibilityInput={videoVisibilityInput}
        videoDurationSecondsInput={videoDurationSecondsInput}
        selectedVideoFile={selectedVideoFile}
        uploadProgress={uploadProgress}
        isUploadingVideo={isUploadingVideo}
        isDeletingVideo={isDeletingVideo}
        onTabChange={setVideoUploadTab}
        onUrlChange={setVideoUrlInput}
        onVisibilityChange={setVideoVisibilityInput}
        onDurationChange={setVideoDurationSecondsInput}
        onFileChange={handleVideoFileChange}
        onClose={() => {
          setShowVideoModal(false)
          setVideoFileError(null)
          setSelectedVideoFile(null)
        }}
        onSubmit={handleUpdateVideo}
        onDeleteVideo={handleDeleteVideo}
      />
    </div>
  )
}

export default SkillsPortfolioPage
