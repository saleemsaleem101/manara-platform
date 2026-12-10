import React, { useState, useEffect, useRef } from 'react'
import { Navbar } from '../components/Navbar'
import { api } from '../services/api'
import type { Skill, GraduateSkill, ProjectItem, VideoCVInfo } from '../types'
import { getEmbedVideoInfo, getVideoSourceUrl } from '../utils/video'
import { uploadVideoToSupabase } from '../utils/supabaseStorage'

export const SkillsPortfolioPage: React.FC = () => {
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current)
    }
  }, [])
  const [availableSkills, setAvailableSkills] = useState<Skill[]>([])
  const [graduateSkills, setGraduateSkills] = useState<GraduateSkill[]>([])
  const [projects, setProjects] = useState<ProjectItem[]>([])
  const [videoInfo, setVideoInfo] = useState<VideoCVInfo>({
    video_cv_url: '',
    video_duration_seconds: 90,
    video_visibility: 'COMPANIES_ONLY',
    video_verified: true,
  })

  const [isLoading, setIsLoading] = useState(true)
  const [feedbackMsg, setFeedbackMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null)

  // Modals state
  const [showSkillModal, setShowSkillModal] = useState(false)
  const [showProjectModal, setShowProjectModal] = useState(false)
  const [showVideoModal, setShowVideoModal] = useState(false)
  const [editingProjectId, setEditingProjectId] = useState<number | null>(null)
  const [editingSkill, setEditingSkill] = useState<GraduateSkill | null>(null)
  const [editingSkillLevel, setEditingSkillLevel] = useState<string>('ADVANCED')

  // Skill Form State (Multi-selection & batch save)
  interface BatchSkillItem {
    id?: number | string
    name: string
    proficiency_level: string
  }
  const [selectedSkillsBatch, setSelectedSkillsBatch] = useState<BatchSkillItem[]>([])
  const [batchDefaultProficiency, setBatchDefaultProficiency] = useState<string>('ADVANCED')
  const [isSubmittingSkills, setIsSubmittingSkills] = useState(false)
  const [selectedTaxonomyTab, setSelectedTaxonomyTab] = useState<string | null>(null)
  const [showFullTaxonomyExplorer, setShowFullTaxonomyExplorer] = useState(false)
  const [modalSelectedTrack, setModalSelectedTrack] = useState<string | null>(null)
  const [projectModalTrack, setProjectModalTrack] = useState<string | null>(null)
  const [projectTechsList, setProjectTechsList] = useState<string[]>([])

  const TAXONOMY_TRACKS = [
    {
      id: 'LANGUAGES' as const,
      name: 'لغات البرمجة والأنظمة',
      badge: '22 لغة',
      icon: '💻',
      desc: 'لغات البرمجة المعتمدة في كليات الحاسبات والهندسة للأنظمة والخوارزميات والتطبيقات',
      skills: [
        'Python', 'Java', 'C', 'C++', 'C# (.NET)', 'JavaScript', 'TypeScript', 'Go (Golang)', 'Rust',
        'PHP', 'Kotlin', 'Swift', 'Dart', 'Ruby', 'R Language', 'MATLAB', 'Scala',
        'Shell Scripting (Bash / PowerShell)', 'Assembly (x86 / ARM)', 'VHDL & Verilog (Hardware Description)',
        'SQL (Structured Query Language)', 'HTML5 & CSS3'
      ]
    },
    {
      id: 'SOFTWARE' as const,
      name: 'هندسة البرمجيات والويب',
      badge: '23 تقنية',
      icon: '🌐',
      desc: 'أطر العمل وتطوير النظم وبنيات المايكروسيرفس وضمان الجودة واختبار البرمجيات',
      skills: [
        'React.js', 'Next.js', 'Vue.js', 'Angular', 'Node.js & Express', 'Django & DRF',
        'FastAPI', 'Flask', 'ASP.NET Core', 'Spring Boot', 'Laravel (PHP)', 'Tailwind CSS',
        'Bootstrap', 'GraphQL', 'RESTful APIs', 'WebSockets', 'Microservices Architecture',
        'Design Patterns & SOLID Principles', 'Clean Code & Software Architecture',
        'Software Testing & QA (Unit/Integration)', 'Automated Testing (Selenium / Cypress)',
        'Agile & Scrum Methodologies', 'Git & GitHub Version Control'
      ]
    },
    {
      id: 'AI_DATA' as const,
      name: 'الذكاء الاصطناعي وعلم البيانات',
      badge: '12 مجال',
      icon: '🤖',
      desc: 'تعلم الآلة والتعلم العميق وتحليل البيانات الضخمة والرؤية الحاسوبية ونماذج LLM',
      skills: [
        'Machine Learning (ML)', 'Deep Learning (DL)', 'Artificial Intelligence (AI)',
        'Natural Language Processing (NLP)', 'Computer Vision (OpenCV)', 'TensorFlow & PyTorch',
        'Scikit-Learn', 'Data Analysis (Pandas & NumPy)', 'Big Data Analytics (Spark & Hadoop)',
        'Business Intelligence & Power BI', 'Data Mining & Warehousing', 'Large Language Models (LLMs) & Prompting'
      ]
    },
    {
      id: 'CYBER_NET' as const,
      name: 'الأمن السيبراني والشبكات',
      badge: '14 تخصص',
      icon: '🛡️',
      desc: 'اختبار الاختراق والتحقيق الجنائي وأمن السيرفرات وشبكات سيسكو والبروتوكولات الأمنية',
      skills: [
        'Cybersecurity & InfoSec', 'Penetration Testing & Ethical Hacking', 'Network Security & Firewalls',
        'Web Application Security (OWASP Top 10)', 'Cryptography & Encryption Protocols',
        'SOC & Incident Response', 'Vulnerability Assessment & Nessus', 'Digital Forensics',
        'Kali Linux & Penetration Tools', 'Computer Networking (TCP/IP & OSI)',
        'Cisco Networking (CCNA / CCNP Routing & Switching)', 'Network Administration & Wireshark',
        'VPN & Remote Access Technologies', 'VoIP & Telecommunication Systems'
      ]
    },
    {
      id: 'EMBEDDED_IOT' as const,
      name: 'هندسة الحاسوب والأنظمة المدمجة و IoT',
      badge: '11 مجال',
      icon: '⚙️',
      desc: 'المتحكمات الدقيقة وإنترنت الأشياء وتصميم الدوائر الرقمية ومعمارية الحاسوب والروبوتات والتحكم الصناعي',
      skills: [
        'Embedded Systems & Embedded C/C++', 'Internet of Things (IoT & Protocols MQTT/CoAP)',
        'Microcontrollers (Arduino, STM32, PIC, ESP32)', 'Single-Board Computers (Raspberry Pi)',
        'RTOS (Real-Time Operating Systems)', 'Digital Logic Design & Circuits',
        'Computer Organization & Architecture', 'FPGA & Digital Systems Design',
        'Robotics & Control Systems (ROS)', 'Industrial Automation (PLC & SCADA)',
        'Sensors, Actuators & Signal Processing'
      ]
    },
    {
      id: 'DATABASES_CLOUD' as const,
      name: 'قواعد البيانات والحوسبة السحابية و DevOps',
      badge: '22 أداة',
      icon: '☁️',
      desc: 'إدارة قواعد البيانات ونظم الكاش والحاويات والحوسبة السحابية وأتمتة النشر والتطبيقات الهجينة',
      skills: [
        'PostgreSQL', 'MySQL', 'Microsoft SQL Server', 'Oracle Database', 'SQLite',
        'MongoDB (NoSQL)', 'Redis (In-Memory Cache)', 'Firebase & Supabase',
        'Database Design & Normalization', 'DevOps & Automation', 'Docker & Containerization',
        'Kubernetes (K8s)', 'CI/CD Pipelines (GitHub Actions / GitLab CI)', 'Linux System Administration',
        'AWS Cloud Services', 'Microsoft Azure', 'Google Cloud Platform (GCP)',
        'Infrastructure as Code (Terraform)', 'Nginx & Reverse Proxy Architecture', 'Flutter & Dart',
        'React Native', 'Android Native (Kotlin)', 'iOS Native (Swift)'
      ]
    },
    {
      id: 'SOFT' as const,
      name: 'المهارات الشخصية والهندسية القيادية',
      badge: '10 مهارات',
      icon: '🌟',
      desc: 'القدرات القيادية والهندسية وإدارة المشاريع الرشيقة وحل المشكلات المعقدة والتواصل الفني',
      skills: [
        'حل المشكلات والخوارزميات (Problem Solving)', 'العمل الجماعي والتعاون البرمجي (Teamwork)',
        'إدارة المشاريع الهندسية والتقنية (Project Management)', 'التفكير التحليلي والمنطقي (Analytical Thinking)',
        'التواصل الفعال وعرض المشاريع (Effective Communication)', 'القيادة وتحمل المسؤولية (Leadership & Initiative)',
        'كتابة التوثيق والتقارير الفنية (Technical Writing)', 'إدارة الوقت والمهام (Time Management)',
        'التفكير النقدي واتخاذ القرار (Critical Thinking)', 'أخلاقيات مهنة الهندسة والحاسوب (Engineering Ethics)'
      ]
    }
  ]

  // Project Form State
  const [projectTitle, setProjectTitle] = useState('')
  const [projectDesc, setProjectDesc] = useState('')
  const [projectTechs, setProjectTechs] = useState('')
  const [projectGithub, setProjectGithub] = useState('')
  const [projectLiveUrl, setProjectLiveUrl] = useState('')
  const [isGraduationProject, setIsGraduationProject] = useState(false)
  const [projectFileError, setProjectFileError] = useState<string | null>(null)

  // Video Form State
  const [videoUrlInput, setVideoUrlInput] = useState('')
  const [videoVisibilityInput, setVideoVisibilityInput] = useState<'PUBLIC' | 'COMPANIES_ONLY' | 'PRIVATE'>('COMPANIES_ONLY')
  const [videoDurationSecondsInput, setVideoDurationSecondsInput] = useState<number>(90)
  const [selectedVideoFile, setSelectedVideoFile] = useState<File | null>(null)
  const [videoUploadTab, setVideoUploadTab] = useState<'FILE' | 'URL'>('FILE')
  const [uploadProgress, setUploadProgress] = useState<number>(0)
  const [isUploadingVideo, setIsUploadingVideo] = useState(false)
  const [videoFileError, setVideoFileError] = useState<string | null>(null)

  const showNotification = (text: string, type: 'success' | 'error' = 'success') => {
    setFeedbackMsg({ text, type })
    if (timeoutRef.current) clearTimeout(timeoutRef.current)
    timeoutRef.current = setTimeout(() => setFeedbackMsg(null), 4000)
  }

  const fetchData = async () => {
    try {
      const [skillsList, gradSkills, projs, vid] = await Promise.all([
        api.getSkills().catch(() => []),
        api.getGraduateSkills().catch(() => []),
        api.getGraduateProjects().catch(() => []),
        api.getGraduateVideo().catch(() => null),
      ])

      setAvailableSkills(skillsList)
      setGraduateSkills(gradSkills)
      setProjects(projs)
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

  const toggleSkillInBatch = (skName: string) => {
    setSelectedSkillsBatch(prev => {
      const exists = prev.find(s => s.name.toLowerCase() === skName.toLowerCase())
      if (exists) {
        return prev.filter(s => s.name.toLowerCase() !== skName.toLowerCase())
      } else {
        const found = availableSkills.find(s => s.name.toLowerCase() === skName.toLowerCase() || s.name.includes(skName))
        return [...prev, {
          id: found ? found.id : skName,
          name: skName,
          proficiency_level: batchDefaultProficiency,
        }]
      }
    })
  }

  const setSkillProficiencyInBatch = (skName: string, level: string) => {
    setSelectedSkillsBatch(prev => prev.map(s => s.name.toLowerCase() === skName.toLowerCase() ? { ...s, proficiency_level: level } : s))
  }

  const removeSkillFromBatch = (skName: string) => {
    setSelectedSkillsBatch(prev => prev.filter(s => s.name.toLowerCase() !== skName.toLowerCase()))
  }

  const toggleAllTrackSkills = (trackSkills: string[]) => {
    const allSelected = trackSkills.every(sk => selectedSkillsBatch.some(s => s.name.toLowerCase() === sk.toLowerCase()))
    if (allSelected) {
      setSelectedSkillsBatch(prev => prev.filter(s => !trackSkills.some(tsk => tsk.toLowerCase() === s.name.toLowerCase())))
    } else {
      setSelectedSkillsBatch(prev => {
        const result = [...prev]
        for (const sk of trackSkills) {
          if (!result.some(s => s.name.toLowerCase() === sk.toLowerCase())) {
            const found = availableSkills.find(s => s.name.toLowerCase() === sk.toLowerCase() || s.name.includes(sk))
            result.push({
              id: found ? found.id : sk,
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
    if (presetSkillName) {
      const found = availableSkills.find(s => s.name.toLowerCase() === presetSkillName.toLowerCase() || s.name.includes(presetSkillName))
      setSelectedSkillsBatch([{
        id: found ? found.id : presetSkillName,
        name: presetSkillName,
        proficiency_level: batchDefaultProficiency,
      }])
      const track = TAXONOMY_TRACKS.find(t => t.skills.includes(presetSkillName))
      if (track) setModalSelectedTrack(track.id)
      else setModalSelectedTrack(null)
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
    setShowProjectModal(true)
  }

  // Handle Add Skill (Batch Save)
  const handleAddSkill = async (e: React.FormEvent) => {
    e.preventDefault()
    if (selectedSkillsBatch.length === 0) {
      showNotification('يرجى تحديد مهارة واحدة على الأقل للحفظ', 'error')
      return
    }
    setIsSubmittingSkills(true)
    try {
      const payloadList = selectedSkillsBatch.map(item => {
        const isNum = typeof item.id === 'number' || (typeof item.id === 'string' && /^\d+$/.test(item.id))
        return isNum
          ? { skill: Number(item.id), proficiency_level: item.proficiency_level }
          : { skill_name: item.name, proficiency_level: item.proficiency_level }
      })

      // تحقق استباقي من سقف 15 مهارة تقنية أساسية لمنع تضخيم المهارات (Skill Stuffing)
      const softTrackSkills = new Set(
        (TAXONOMY_TRACKS.find(t => t.id === 'SOFT')?.skills || []).map(s => s.toLowerCase())
      )
      const existingTechCount = graduateSkills.filter(gs => gs.skill_category !== 'SOFT').length
      const existingNames = new Set(graduateSkills.map(gs => (gs.skill_name || '').toLowerCase()))
      const newTechAdditions = selectedSkillsBatch.filter(item => {
        const matchedAvail = availableSkills.find(s => String(s.id) === String(item.id) || s.name.toLowerCase() === item.name.toLowerCase())
        const isSoft = matchedAvail ? matchedAvail.category === 'SOFT' : softTrackSkills.has(item.name.toLowerCase())
        const alreadyOwned = existingNames.has(item.name.toLowerCase())
        return !isSoft && !alreadyOwned
      }).length

      if (existingTechCount + newTechAdditions > 15) {
        showNotification(`الحد الأقصى للمهارات التقنية هو 15 مهارة فقط منعاً لتضخيم الملف (لديك ${existingTechCount} حالياً).`, 'error')
        setIsSubmittingSkills(false)
        return
      }

      await api.addGraduateSkillsBatch(payloadList as any)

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

  // Handle Update Skill Proficiency Level (Inline & Modal)
  const handleUpdateSkillLevel = async (id: number, newLevel: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | 'EXPERT' | string, skillName?: string) => {
    try {
      const levelLabels: Record<string, string> = {
        BEGINNER: 'مبتدئ',
        INTERMEDIATE: 'متوسط',
        ADVANCED: 'متقدم',
        EXPERT: 'خبير',
      }
      const label = levelLabels[newLevel] || newLevel
      // Optimistic UI update
      setGraduateSkills(prev => prev.map(s => s.id === id ? { ...s, proficiency_level: newLevel as 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | 'EXPERT', proficiency_level_display: label } : s))
      await api.updateGraduateSkill(id, { proficiency_level: newLevel })
      showNotification(`تم تحديث مستوى مهارة ${skillName ? `(${skillName})` : ''} إلى (${label}) بنجاح ✓`)
      fetchData()
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message
      showNotification(msg || 'فشل تحديث مستوى المهارة', 'error')
      fetchData()
    }
  }

  // Handle Delete Skill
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

  // Handle Add / Edit Project
  const handleSaveProject = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!projectTitle || !projectDesc) return
    try {
      const payload = {
        title: projectTitle,
        description: projectDesc,
        technologies: projectTechs,
        github_url: projectGithub,
        project_url: projectLiveUrl,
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
      fetchData()
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message
      showNotification(msg || 'فشل حفظ المشروع', 'error')
    }
  }

  const openEditProject = (proj: ProjectItem) => {
    setEditingProjectId(proj.id || null)
    setProjectTitle(proj.title)
    setProjectDesc(proj.description)
    setProjectTechs(proj.technologies || '')
    const list = (proj.technologies || '').split(',').map(t => t.trim()).filter(Boolean)
    setProjectTechsList(list)
    setProjectModalTrack(null)
    setProjectGithub(proj.github_url || '')
    setProjectLiveUrl(proj.project_url || '')
    setIsGraduationProject(Boolean(proj.is_graduation_project))
    setProjectFileError(null)
    setShowProjectModal(true)
  }

  // Handle Project Image Attachment Validation (5MB max)
  const handleProjectFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    setProjectFileError(null)
    if (!file) return
    const maxSizeBytes = 5 * 1024 * 1024
    if (file.size > maxSizeBytes) {
      setProjectFileError('حجم الملف يتجاوز الحد المسموح به: 5 ميجابايت كحد أقصى.')
      e.target.value = ''
      return
    }
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
    if (!allowedTypes.includes(file.type)) {
      setProjectFileError('نوع الملف غير مدعوم. الصيغ المسموحة: JPG, PNG, WEBP, PDF فقط.')
      e.target.value = ''
      return
    }
    showNotification('تم فحص الملف: الحجم والصيغة مطابقة للشروط ✓')
  }

  // Handle Video File Validation & Selection (50MB limit via Supabase Storage)
  const handleVideoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    setVideoFileError(null)
    setUploadProgress(0)
    if (!file) {
      setSelectedVideoFile(null)
      return
    }
    const maxSizeBytes = 50 * 1024 * 1024 // 50MB (Supabase Storage max)
    const fileSizeMB = (file.size / (1024 * 1024)).toFixed(2)

    if (file.size > maxSizeBytes) {
      setVideoFileError(
        `حجم ملف الفيديو (${fileSizeMB} ميجابايت) يتجاوز الحد الأقصى المسموح به (50 ميجابايت). يمكنك ضغط الملف أو استخدام خيار "رابط سحابي" لرفعه عبر Google Drive بدون أي قيود على الحجم.`
      )
      setSelectedVideoFile(null)
      e.target.value = ''
      return
    }
    const allowedTypes = ['video/mp4', 'video/webm', 'video/quicktime']
    if (!allowedTypes.includes(file.type)) {
      setVideoFileError('صيغة الفيديو غير مدعومة. الصيغ المعتمدة: MP4, WebM فقط.')
      setSelectedVideoFile(null)
      e.target.value = ''
      return
    }
    setSelectedVideoFile(file)
    showNotification(`تم فحص وتأكيد جاهزية الملف: ${file.name} (${fileSizeMB} MB) ✓`)
  }

  // Handle Delete Project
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

  // Handle Update / Upload Video
  const handleUpdateVideo = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsUploadingVideo(true)
    setVideoFileError(null)
    setUploadProgress(0)
    try {
      if (videoUploadTab === 'FILE' && selectedVideoFile) {
        if (selectedVideoFile.size > 50 * 1024 * 1024) {
          throw new Error('حجم الملف يتجاوز الحد الأقصى المسموح (50 MB). نوصي باستخدام رابط Google Drive أو YouTube.')
        }

        // 1. الرفع السحابي المباشر من المتصفح إلى Supabase Storage (بوابة مستقلة تتجاوز Vercel 4.5MB تماماً)
        const publicVideoUrl = await uploadVideoToSupabase(
          selectedVideoFile,
          undefined,
          (percent) => setUploadProgress(percent)
        )

        // 2. توثيق وحفظ الرابط السحابي الناتج في قاعدة البيانات
        const res = await api.updateGraduateVideo({
          video_cv_url: publicVideoUrl,
          video_visibility: videoVisibilityInput,
          video_duration_seconds: videoDurationSecondsInput || 90,
        })
        setVideoInfo(res)
        showNotification('تم رفع وتخزين الفيديو التعريفي السحابي بنجاح ✓')
      } else if (videoUploadTab === 'URL' && videoUrlInput.trim()) {
        const cleanUrl = videoUrlInput.trim()
        const res = await api.updateGraduateVideo({
          video_cv_url: cleanUrl,
          video_visibility: videoVisibilityInput,
          video_duration_seconds: videoDurationSecondsInput || 90,
        })
        setVideoInfo(res)
        showNotification('تم حفظ واعتماد رابط الفيديو التعريفي بنجاح ✓')
      } else {
        // Just updating privacy / duration
        const res = await api.updateGraduateVideo({
          video_cv_url: videoInfo.video_cv_url || undefined,
          video_visibility: videoVisibilityInput,
          video_duration_seconds: videoDurationSecondsInput || 90,
        })
        setVideoInfo(res)
        showNotification('تم تحديث إعدادات وخصوصية الفيديو التعريفي بنجاح ✓')
      }
      setShowVideoModal(false)
      setSelectedVideoFile(null)
      setUploadProgress(0)
      await fetchData()
    } catch (err: unknown) {
      let msg = (err as { message?: string })?.message || ''
      if (msg.includes('Failed to fetch') || msg.includes('NetworkError') || msg.includes('Load failed')) {
        msg = 'تعذر الاتصال بالخادم السحابي بسبب ضعف الاتصال. نوصي بلصق رابط الفيديو من Google Drive أو YouTube لرفعه فوراً دون أي قيود على الحجم.'
      }
      setVideoFileError(msg || 'فشل حفظ إعدادات الفيديو')
      showNotification(msg || 'فشل حفظ إعدادات الفيديو', 'error')
    } finally {
      setIsUploadingVideo(false)
    }
  }

  const techSkills = graduateSkills.filter((s) => !s.skill_category || s.skill_category === 'TECHNICAL')
  const softSkills = graduateSkills.filter((s) => s.skill_category === 'SOFT')

  return (
    <div className="min-h-screen bg-[#FDFBF7] dark:bg-[#0B1120] pb-16 font-['Cairo'] text-start text-[#0F172A] dark:text-slate-100 transition-colors duration-300" dir="rtl">
      <Navbar />

      {/* Main Container */}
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

        {/* Feedback Alert */}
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
              onClick={() => setFeedbackMsg(null)}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-sm font-bold ms-4"
            >
              ✕
            </button>
          </div>
        )}

        {/* Hero Title Card */}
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

          {/* Quick Action Buttons */}
          <div className="flex items-center gap-3">
            <button
              onClick={openAddProject}
              className="h-[44px] px-5 bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] hover:from-[#0369A1] hover:to-[#0284C7] text-white text-[13px] font-black rounded-xl shadow-sm transition flex items-center gap-2 cursor-pointer"
            >
              <span>+ إضافة مشروع جديد</span>
            </button>
            <button
              onClick={() => openAddSkill()}
              className="h-[44px] px-5 bg-[#FAF7F2] dark:bg-slate-800 hover:bg-[#E5D7C3]/50 dark:hover:bg-slate-700 text-[#0284C7] dark:text-sky-300 border border-[#E8DEC8] dark:border-slate-700 text-[13px] font-bold rounded-xl transition flex items-center gap-2 cursor-pointer"
            >
              <span>+ مهارة تقنية جديدة</span>
            </button>
          </div>
        </div>

        {/* 2-Columns Grid Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* RIGHT COLUMN: Skills & Projects (8 Cols) */}
          <div className="lg:col-span-8 space-y-6">
            {/* 1. المهارات المعتمدة */}
            <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl p-6 sm:p-7 border border-[#E8DEC8] dark:border-slate-800 shadow-sm transition-all">
              <div className="flex items-center justify-between pb-4 border-b border-[#E8DEC8]/60 dark:border-slate-800 mb-5">
                <div className="flex items-center gap-2.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#38BDF8]" />
                  <h2 className="text-[16px] font-black text-[#0F172A] dark:text-white">
                    1. المهارات المعتمدة (التقنية والشخصية)
                  </h2>
                </div>
                <span className="px-3.5 py-1 rounded-full text-[11px] font-bold bg-[#E0F2FE] dark:bg-sky-950/60 text-[#0284C7] dark:text-sky-300 border border-[#BAE6FD] dark:border-sky-800">
                  بيانات المهارات مكتملة ✓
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
                        149 مهارة ولغة برمجية معتمدة تغطي كافة مسارات وأقسام كلية الحاسبات والهندسة بالكامل
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowFullTaxonomyExplorer(!showFullTaxonomyExplorer)}
                    className="self-start sm:self-auto px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-[11px] font-bold text-[#0284C7] dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-slate-700 transition cursor-pointer flex items-center gap-1.5 shadow-xs"
                  >
                    <span>{showFullTaxonomyExplorer ? 'إخفاء تفاصيل الدليل ▲' : 'استعراض تصنيفات الدليل الشامل (149 مهارة) ▼'}</span>
                  </button>
                </div>

                <p className="text-[#475569] dark:text-slate-300 text-[11.5px] leading-relaxed mt-2.5">
                  تعتمد المنصة دليلاً مهيكلاً شاملاً لكافة أقسام كلية الحاسبات والهندسة يمنع تباين المسميات اللغوية العشوائية ويوفر مدخلات قياسية ذات معرفات فريدة لخوارزمية المطابقة الموزونة (معامل تغطية المهارات التقنية غير المتماثل بدون عقوبة للإضافات وبسقف أقصى 15 مهارة تقنية). يشمل الدليل: 22 لغة برمجة وأنظمة أساسية، 23 تقنية لهندسة البرمجيات والويب، 12 مجالاً للذكاء الاصطناعي وعلم البيانات، 14 تخصصاً للأمن السيبراني والشبكات، 11 مجالاً لهندسة الحاسوب والأنظمة المدمجة و IoT، 22 أداة لقواعد البيانات والسحابة و DevOps، و 10 مهارات قيادية وهندسية.
                </p>

                {/* Categorized Track Chips with Specialization-First Navigation */}
                {showFullTaxonomyExplorer && (
                  <div className="mt-4 pt-3.5 border-t border-sky-200/50 dark:border-slate-800">
                    {selectedTaxonomyTab === null ? (
                      /* الخطوة 1: عرض بطاقات التخصصات للاختيار منها */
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
                      /* الخطوة 2: عرض مهارات ولغات التخصص المختار مع زر العودة */
                      (() => {
                        const activeTrack = TAXONOMY_TRACKS.find(t => t.id === selectedTaxonomyTab)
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
                              <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                                {activeTrack.desc}
                              </p>
                            </div>

                            <div className="flex flex-wrap gap-1.5 max-h-56 overflow-y-auto pt-1">
                              {activeTrack.skills.map((skillName) => {
                                const existing = graduateSkills.find(gs => (gs.skill_name || '').toLowerCase() === skillName.toLowerCase())
                                return (
                                  <button
                                    key={skillName}
                                    type="button"
                                    onClick={() => {
                                      if (existing) {
                                        setEditingSkill(existing)
                                        setEditingSkillLevel(existing.proficiency_level)
                                      } else {
                                        openAddSkill(skillName)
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
                                        {existing.proficiency_level === 'EXPERT' ? '🏆 خبير' : existing.proficiency_level === 'ADVANCED' ? '🚀 متقدم' : existing.proficiency_level === 'INTERMEDIATE' ? '⚡ متوسط' : '🌱 مبتدئ'} ✏️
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
                    onClick={() => openAddSkill()}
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
                  <div className="flex flex-wrap gap-2.5">
                    {techSkills.map((sk) => (
                      <div
                        key={sk.id}
                        className="px-3 py-1.5 rounded-2xl bg-white dark:bg-slate-800/90 border border-sky-200/90 dark:border-slate-700 text-[#0F172A] dark:text-slate-100 text-[12px] font-bold flex items-center gap-2 group transition hover:border-[#0284C7] shadow-2xs"
                      >
                        {/* Skill Name with Edit Click */}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSkill(sk)
                            setEditingSkillLevel(sk.proficiency_level)
                          }}
                          className="font-['Plus_Jakarta_Sans'] font-black text-[#0F172A] dark:text-white hover:text-[#0284C7] dark:hover:text-sky-300 transition cursor-pointer flex items-center gap-1.5 text-start"
                          title="انقر لتعديل مستوى المهارة"
                        >
                          <span>{sk.skill_name}</span>
                          <span className="text-[10px] text-slate-400 group-hover:text-[#0284C7] transition">✏️</span>
                        </button>

                        {/* Interactive Inline Level Selector */}
                        <select
                          value={sk.proficiency_level}
                          onChange={(e) => handleUpdateSkillLevel(sk.id, e.target.value as 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | 'EXPERT', sk.skill_name)}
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

                        {/* Delete Button */}
                        <button
                          type="button"
                          onClick={() => handleDeleteSkill(sk.id)}
                          className="text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-full w-5 h-5 flex items-center justify-center transition text-[11px] font-bold cursor-pointer"
                          title="حذف المهارة من ملفك"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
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
                  <div className="flex flex-wrap gap-2.5">
                    {softSkills.map((sk) => (
                      <div
                        key={sk.id}
                        className="px-3 py-1.5 rounded-2xl bg-white dark:bg-slate-800/90 border border-[#E8DEC8] dark:border-slate-700 text-[#0F172A] dark:text-slate-200 text-[12px] font-bold flex items-center gap-2 group transition hover:border-[#0284C7] shadow-2xs"
                      >
                        {/* Skill Name with Edit Click */}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSkill(sk)
                            setEditingSkillLevel(sk.proficiency_level)
                          }}
                          className="font-black text-[#0F172A] dark:text-white hover:text-[#0284C7] dark:hover:text-sky-300 transition cursor-pointer flex items-center gap-1.5 text-start"
                          title="انقر لتعديل مستوى المهارة"
                        >
                          <span>{sk.skill_name}</span>
                          <span className="text-[10px] text-slate-400 group-hover:text-[#0284C7] transition">✏️</span>
                        </button>

                        {/* Interactive Inline Level Selector */}
                        <select
                          value={sk.proficiency_level}
                          onChange={(e) => handleUpdateSkillLevel(sk.id, e.target.value as 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | 'EXPERT', sk.skill_name)}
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

                        {/* Delete Button */}
                        <button
                          type="button"
                          onClick={() => handleDeleteSkill(sk.id)}
                          className="text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-full w-5 h-5 flex items-center justify-center transition text-[11px] font-bold cursor-pointer"
                          title="حذف المهارة من ملفك"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* 2. المشاريع البرمجية المنجزة */}
            <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl p-6 sm:p-7 border border-[#E8DEC8] dark:border-slate-800 shadow-sm transition-all">
              <div className="flex items-center justify-between pb-4 border-b border-[#E8DEC8]/60 dark:border-slate-800 mb-5">
                <div className="flex items-center gap-2.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#0284C7]" />
                  <h2 className="text-[16px] font-black text-[#0F172A] dark:text-white">
                    2. المشاريع البرمجية الموثقة
                  </h2>
                </div>
                <button
                  onClick={openAddProject}
                  className="text-[12px] font-bold text-[#0284C7] dark:text-sky-400 hover:underline cursor-pointer"
                >
                  + إضافة مشروع جديد
                </button>
              </div>

              {/* Killer Feature Note for Projects & GitHub */}
              <div className="mb-5 p-3.5 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/50 flex items-start gap-3">
                <span className="text-base">🚀</span>
                <div className="text-xs">
                  <span className="font-black text-amber-900 dark:text-amber-300 block mb-0.5">
                    معيار المشاريع البرمجية الموثقة (20% مستقل):
                  </span>
                  <p className="text-amber-800/90 dark:text-amber-200/80 text-[11px] leading-relaxed">
                    لضمان الشفافية ومنع التلاعب، يُحتسب المشروع ضمن درجة المطابقة (وزن افتراضي 20%) فقط عندما يكون موثقاً برابط مستودع GitHub أو رابط معاينة تشغيل مباشرة (Live Demo).
                  </p>
                </div>
              </div>

              {projects.length === 0 ? (
                <div className="text-center py-10 bg-[#FAF7F2] dark:bg-slate-800/40 rounded-2xl border border-dashed border-[#E8DEC8] dark:border-slate-700">
                  <p className="text-[13px] font-bold text-[#475569] dark:text-slate-300 mb-2">لا توجد مشاريع مضافة حتى الآن</p>
                  <p className="text-[12px] text-[#64748B] dark:text-slate-400 mb-4">
                    أضف مشاريعك البرمجية ومشاريع التخرج لرفع درجة التوافق في المطابقة الموزونة للوظائف.
                  </p>
                  <button
                    onClick={openAddProject}
                    className="px-5 py-2.5 bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] text-white text-[12px] font-black rounded-xl shadow-xs"
                  >
                    + إضافة أول مشروع
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {projects.map((proj) => (
                    <div
                      key={proj.id}
                      className="p-5 rounded-2xl bg-[#FAF7F2] dark:bg-slate-800/70 border border-[#E8DEC8] dark:border-slate-700 hover:border-[#BAE6FD] dark:hover:border-sky-800 transition shadow-2xs"
                    >
                      <div className="flex items-start justify-between gap-4 mb-2.5">
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-[15px] font-bold text-[#0F172A] dark:text-white">{proj.title}</h3>
                            {proj.is_graduation_project && (
                              <span className="text-[10px] px-2.5 py-0.5 rounded-full font-black bg-[#FEF3C7] dark:bg-amber-950/60 text-[#92400E] dark:text-amber-300 border border-[#FDE68A] dark:border-amber-800 flex items-center gap-1">
                                <span>🎓</span>
                                <span>مشروع تخرج نوعي موثق</span>
                              </span>
                            )}
                          </div>
                          <p className="text-[12px] font-medium text-[#475569] dark:text-slate-300 mt-1.5 leading-relaxed">
                            {proj.description}
                          </p>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => openEditProject(proj)}
                            className="text-[#0284C7] dark:text-sky-400 hover:text-[#0369A1] transition text-[12px] font-bold px-2.5 py-1 rounded-lg hover:bg-[#E0F2FE] dark:hover:bg-sky-950/40 cursor-pointer"
                            title="تعديل المشروع"
                          >
                            تعديل
                          </button>
                          <button
                            onClick={() => proj.id && handleDeleteProject(proj.id)}
                            className="text-rose-400 hover:text-rose-600 transition text-[12px] font-bold px-2 py-1 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                            title="حذف المشروع"
                          >
                            حذف
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E8DEC8]/60 dark:border-slate-700/60 mt-3 text-[12px]">
                        <div className="text-[11px] font-bold text-[#64748B] dark:text-slate-400">
                          التقنيات: <span className="text-[#0F172A] dark:text-slate-200 font-semibold">{proj.technologies}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          {proj.github_url && (
                            <a
                              href={proj.github_url}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[12px] font-bold text-[#0284C7] dark:text-sky-400 hover:underline flex items-center gap-1"
                            >
                              <span>مستودع GitHub ↗</span>
                            </a>
                          )}
                          {proj.project_url && (
                            <a
                              href={proj.project_url}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[12px] font-bold text-[#0284C7] dark:text-sky-400 hover:underline flex items-center gap-1"
                            >
                              <span>معاينة حية ↗</span>
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* LEFT COLUMN: Video CV & Match Readiness (4 Cols) */}
          <div className="lg:col-span-4 space-y-6">
            {/* 3. الفيديو التعريفي المهني */}
            <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl p-6 border border-[#E8DEC8] dark:border-slate-800 shadow-sm transition-all">
              <div className="flex items-center justify-between pb-3.5 border-b border-[#E8DEC8]/60 dark:border-slate-800 mb-4">
                <h2 className="text-[15px] font-black text-[#0F172A] dark:text-white">3. الفيديو التعريفي المهني</h2>
                <span className="text-[11px] font-bold text-[#0284C7] dark:text-sky-300 bg-[#E0F2FE] dark:bg-sky-950/60 px-2.5 py-0.5 rounded-full border border-[#BAE6FD] dark:border-sky-800">
                  معتمد وموثق ✓
                </span>
              </div>

              {/* Video Player Card Preview */}
              {videoInfo.video_cv_url ? (
                <div className="w-full aspect-video rounded-2xl bg-black overflow-hidden mb-4 shadow-md border border-[#E8DEC8] dark:border-slate-800">
                  {(() => {
                    const embedInfo = getEmbedVideoInfo(videoInfo.video_cv_url)
                    if (embedInfo?.type === 'iframe') {
                      return (
                        <iframe
                          src={embedInfo.src}
                          title="الفيديو التعريفي Video CV"
                          className="w-full h-full border-0"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                          allowFullScreen
                        />
                      )
                    }
                    return (
                      <video
                        controls
                        className="w-full h-full object-cover"
                        src={embedInfo?.src || getVideoSourceUrl(videoInfo.video_cv_url)}
                      >
                        متصفحك لا يدعم تشغيل الفيديو.
                      </video>
                    )
                  })()}
                </div>
              ) : (
                <div className="w-full aspect-video rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 flex flex-col items-center justify-center relative overflow-hidden mb-4 shadow-inner text-white text-center p-4 border border-slate-700/50">
                  <div className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center mb-2 backdrop-blur-xs">
                    <div className="w-0 h-0 border-y-8 border-y-transparent border-e-12 border-e-white me-1" />
                  </div>
                  <span className="text-[12px] font-bold">فيديو تعريفي احترافي (60 - 90 ثانية)</span>
                  <span className="text-[10px] text-slate-300 mt-1">
                    لم يتم رفع فيديو تعريفي بعد • اضغط للتحديث والرفع
                  </span>
                </div>
              )}

              {/* Video Info Meta */}
              <div className="space-y-2.5 text-[12px] text-[#475569] dark:text-slate-300 mb-4">
                <div className="flex justify-between items-center py-1 border-b border-[#E8DEC8]/60 dark:border-slate-800">
                  <span className="font-bold text-[#0F172A] dark:text-white">مستوى الخصوصية:</span>
                  <span className="font-semibold text-[#0284C7] dark:text-sky-300">
                    {videoInfo.video_visibility === 'PUBLIC'
                      ? 'عام للجميع'
                      : videoInfo.video_visibility === 'COMPANIES_ONLY'
                      ? 'للشركات المعتمدة فقط'
                      : 'خاص'}
                  </span>
                </div>
                <div className="flex justify-between items-center py-1 border-b border-[#E8DEC8]/60 dark:border-slate-800">
                  <span className="font-bold text-[#0F172A] dark:text-white">حالة الاعتماد والأثر:</span>
                  <span className="font-semibold text-[#0284C7] dark:text-sky-300">اختياري للعرض (0% أثر في الدرجة)</span>
                </div>
              </div>

              <button
                onClick={() => {
                  const currentUrl = videoInfo.video_cv_url || ''
                  setVideoUrlInput(currentUrl)
                  setVideoVisibilityInput(videoInfo.video_visibility || 'COMPANIES_ONLY')
                  setVideoDurationSecondsInput(videoInfo.video_duration_seconds || 90)
                  setSelectedVideoFile(null)
                  setVideoFileError(null)
                  setUploadProgress(0)
                  setVideoUploadTab('FILE')
                  setShowVideoModal(true)
                }}
                className="w-full h-11 bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] hover:opacity-95 text-white font-bold text-[12px] rounded-xl transition shadow-sm cursor-pointer flex items-center justify-center gap-2"
              >
                <span>{videoInfo.video_cv_url ? '🎥 تغيير الفيديو أو تعديل الخصوصية' : '➕ رفع فيديو تعريفي جديد (Video CV)'}</span>
              </button>
            </div>

            {/* 4. مؤشر اكتمال الملف المهني */}
            <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl p-6 border border-[#E8DEC8] dark:border-slate-800 shadow-sm transition-all">
              <div className="flex items-center justify-between pb-3.5 border-b border-[#E8DEC8]/60 dark:border-slate-800 mb-4">
                <h2 className="text-[15px] font-black text-[#0F172A] dark:text-white">مؤشر اكتمال الملف المهني</h2>
                <span className="text-[16px] font-black font-['Plus_Jakarta_Sans'] text-[#0284C7] dark:text-sky-400">
                  <bdi dir="ltr">96%</bdi>
                </span>
              </div>

              {/* Progress Bar */}
              <div className="w-full bg-[#FAF7F2] dark:bg-slate-800 h-2.5 rounded-full overflow-hidden mb-4 border border-[#E8DEC8]/60 dark:border-slate-700">
                <div className="bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] h-full rounded-full transition-all duration-500 w-[96%]" />
              </div>

              <p className="text-[11px] text-[#64748B] dark:text-slate-400 leading-relaxed mb-3">
                ملفك المهني يستوفي كافة معايير خوارزمية المطابقة الموزونة للشركات المعتمدة في منصة منارة.
              </p>

              <div className="space-y-2 text-[11px] font-medium text-[#475569] dark:text-slate-300">
                <div className="flex items-center gap-2">
                  <span className="text-[#0284C7] dark:text-sky-400 font-bold">✓</span>
                  <span>المهارات التقنية: {techSkills.length} مهارات مسجلة</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[#0284C7] dark:text-sky-400 font-bold">✓</span>
                  <span>المشاريع المنجزة: {projects.length} مشاريع برمجية</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[#0284C7] dark:text-sky-400 font-bold">✓</span>
                  <span>الفيديو التعريفي: معتمد ومتاح لأصحاب العمل</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* MODAL 1: Add Skills (Multi-Selection & Batch Save) */}
      {showSkillModal && (
        <div className="fixed inset-0 bg-slate-900/60 dark:bg-black/70 backdrop-blur-md z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="glass-silk-card bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl rounded-3xl max-w-[620px] w-full max-h-[90vh] flex flex-col p-5 sm:p-7 shadow-2xl border border-[#E8DEC8] dark:border-slate-800 transition-all">
            {/* Header */}
            <div className="flex items-start justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-3.5">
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
                onClick={() => setShowSkillModal(false)}
                className="w-7 h-7 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-white flex items-center justify-center cursor-pointer transition text-xs"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddSkill} className="flex-1 flex flex-col overflow-hidden">
              <div className="flex-1 overflow-y-auto pr-1 space-y-3.5">
                {/* 1. Selected Skills Tray (سلة المهارات المحددة للحفظ) */}
                {selectedSkillsBatch.length > 0 ? (
                  <div className="p-3.5 rounded-2xl bg-gradient-to-r from-sky-50 via-blue-50/50 to-indigo-50/40 dark:from-sky-950/40 dark:via-slate-900 dark:to-slate-900/50 border border-sky-200/90 dark:border-sky-800 shadow-2xs">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[12px] font-black text-[#0284C7] dark:text-sky-300 flex items-center gap-1.5">
                        <span>✨</span>
                        <span>المهارات المحددة للحفظ ({selectedSkillsBatch.length}):</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedSkillsBatch([])}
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
                            onChange={(e) => setSkillProficiencyInBatch(item.name, e.target.value)}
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
                            onClick={() => removeSkillFromBatch(item.name)}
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

                {/* 2. Specialization Selection & Multi-Skill Toggle Chips */}
                <div className="p-3.5 rounded-2xl bg-[#FAF7F2] dark:bg-slate-800/80 border border-[#E8DEC8] dark:border-slate-700">
                  {modalSelectedTrack === null ? (
                    /* الخطوة 1: اختيار التخصص */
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
                        {TAXONOMY_TRACKS.map(t => {
                          const countInTrack = selectedSkillsBatch.filter(s => t.skills.includes(s.name)).length
                          return (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => setModalSelectedTrack(t.id)}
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
                    /* الخطوة 2: اختيار المهارات بالنقر المتعدد */
                    (() => {
                      const trackObj = TAXONOMY_TRACKS.find(t => t.id === modalSelectedTrack)
                      const allTrackSelected = trackObj?.skills.every(sk => selectedSkillsBatch.some(s => s.name.toLowerCase() === sk.toLowerCase()))
                      return (
                        <div>
                          <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-slate-200 dark:border-slate-700">
                            <button
                              type="button"
                              onClick={() => setModalSelectedTrack(null)}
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
                                onClick={() => trackObj && toggleAllTrackSkills(trackObj.skills)}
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
                              const isSelected = selectedSkillsBatch.some(s => s.name.toLowerCase() === skName.toLowerCase())
                              const alreadyInProfile = graduateSkills.some(gs => (gs.skill_name || '').toLowerCase() === skName.toLowerCase())
                              return (
                                <button
                                  key={skName}
                                  type="button"
                                  onClick={() => toggleSkillInBatch(skName)}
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
                                    <span className="text-[9.5px] px-1 rounded bg-emerald-200 dark:bg-emerald-900 text-emerald-900 dark:text-emerald-100 font-normal">في ملفك</span>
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

                {/* 3. Default Proficiency Setting */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                  <label className="text-[11.5px] font-bold text-[#0F172A] dark:text-slate-200">
                    مستوى الإتقان الافتراضي للمهارات المحددة:
                  </label>
                  <select
                    value={batchDefaultProficiency}
                    onChange={(e) => {
                      const newLevel = e.target.value
                      setBatchDefaultProficiency(newLevel)
                      setSelectedSkillsBatch(prev => prev.map(s => ({ ...s, proficiency_level: newLevel })))
                    }}
                    className="h-9 px-3 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-white dark:bg-slate-800 text-[12px] font-bold text-[#0F172A] dark:text-white focus:outline-none focus:border-[#38BDF8] cursor-pointer"
                  >
                    <option value="BEGINNER">مبتدئ (Beginner)</option>
                    <option value="INTERMEDIATE">متوسط (Intermediate)</option>
                    <option value="ADVANCED">متقدم (Advanced)</option>
                    <option value="EXPERT">خبير ومحترف (Expert)</option>
                  </select>
                </div>
              </div>

              {/* Footer Action Buttons */}
              <div className="flex items-center justify-between gap-3 pt-3 mt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowSkillModal(false)}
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
                    <>
                      <span>✓ حفظ كافة المهارات المحددة ({selectedSkillsBatch.length})</span>
                    </>
                  ) : (
                    <span>حدد مهارة واحدة على الأقل للحفظ</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Edit Skill Proficiency (Visual Selector) */}
      {editingSkill && (
        <div className="fixed inset-0 bg-slate-900/60 dark:bg-black/70 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="glass-silk-card bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl rounded-3xl max-w-[460px] w-full p-6 shadow-2xl border border-[#E8DEC8] dark:border-slate-800 transition-all">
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
                onClick={() => setEditingSkill(null)}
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
              ].map(opt => {
                const isSelected = editingSkillLevel === opt.level
                return (
                  <button
                    key={opt.level}
                    type="button"
                    onClick={() => setEditingSkillLevel(opt.level)}
                    className={`w-full p-3 rounded-2xl border text-start transition cursor-pointer flex items-center justify-between ${
                      isSelected
                        ? 'border-[#0284C7] bg-sky-50 dark:bg-sky-950/50 shadow-2xs ring-2 ring-sky-300 dark:ring-sky-700'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 hover:border-sky-300 dark:hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="text-xl">{opt.icon}</span>
                      <div>
                        <span className={`text-[12.5px] font-black block ${isSelected ? 'text-[#0284C7] dark:text-sky-300' : 'text-[#0F172A] dark:text-white'}`}>
                          {opt.label}
                        </span>
                        <span className="text-[10.5px] text-[#64748B] dark:text-slate-400">
                          {opt.desc}
                        </span>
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
                onClick={() => setEditingSkill(null)}
                className="px-4 py-2.5 rounded-xl text-[12px] font-bold text-[#475569] dark:text-slate-400 hover:bg-[#FAF7F2] dark:hover:bg-slate-800 transition cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!editingSkill) return
                  await handleUpdateSkillLevel(editingSkill.id, editingSkillLevel, editingSkill.skill_name)
                  setEditingSkill(null)
                }}
                className="px-5 py-2.5 rounded-xl text-[12px] font-black bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] hover:from-[#0369A1] hover:to-[#0284C7] text-white shadow-sm transition cursor-pointer"
              >
                حفظ التعديل ✓
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: Add/Edit Project */}
      {showProjectModal && (
        <div className="fixed inset-0 bg-slate-900/60 dark:bg-black/70 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="glass-silk-card bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl rounded-3xl max-w-[560px] w-full p-6 sm:p-7 shadow-2xl border border-[#E8DEC8] dark:border-slate-800 transition-all">
            <h3 className="text-[17px] font-black text-[#0F172A] dark:text-white mb-3">
              {editingProjectId ? 'تعديل بيانات المشروع البرمجي' : 'إضافة مشروع برمجي جديد'}
            </h3>

            {projectFileError && (
              <div className="mb-3 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-300 text-[12px] font-bold flex items-center gap-2">
                <span>⚠️</span>
                <span>{projectFileError}</span>
              </div>
            )}

            <form onSubmit={handleSaveProject} className="space-y-3.5">
              <div>
                <label className="block text-[12px] font-bold text-[#0F172A] dark:text-slate-200 mb-1">عنوان المشروع *</label>
                <input
                  type="text"
                  required
                  value={projectTitle}
                  onChange={(e) => setProjectTitle(e.target.value)}
                  placeholder=""
                  className="w-full h-10 px-3 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-[13px] font-semibold text-[#0F172A] dark:text-white focus:outline-none focus:border-[#38BDF8]"
                />
              </div>

              <div>
                <label className="block text-[12px] font-bold text-[#0F172A] dark:text-slate-200 mb-1">وصف المشروع ومميزاته *</label>
                <textarea
                  required
                  rows={3}
                  value={projectDesc}
                  onChange={(e) => setProjectDesc(e.target.value)}
                  placeholder=""
                  className="w-full p-3 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-[12px] font-medium text-[#0F172A] dark:text-white focus:outline-none focus:border-[#38BDF8]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-[12px] font-bold text-[#0F172A] dark:text-slate-200">
                    التقنيات المستخدمة في المشروع (من الدليل المهيكل المعتمد) *
                  </label>
                  <span className="text-[11px] text-[#0284C7] dark:text-sky-400 font-bold">
                    {projectTechsList.length} تقنيات محددة
                  </span>
                </div>

                {/* Selected technologies tags */}
                {projectTechsList.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5 p-2 rounded-xl bg-sky-50/70 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-900/60 mb-2">
                    {projectTechsList.map((tech) => (
                      <span
                        key={tech}
                        className="px-2.5 py-1 rounded-lg bg-[#0284C7] text-white text-[11px] font-bold flex items-center gap-1.5 shadow-2xs"
                      >
                        <span>{tech}</span>
                        <button
                          type="button"
                          onClick={() => {
                            const updated = projectTechsList.filter(t => t !== tech)
                            setProjectTechsList(updated)
                            setProjectTechs(updated.join(', '))
                          }}
                          className="text-white/80 hover:text-white hover:bg-white/20 rounded-full w-4 h-4 flex items-center justify-center cursor-pointer text-[10px]"
                          title="إزالة"
                        >
                          ✕
                        </button>
                      </span>
                    ))}
                  </div>
                ) : (
                  <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/50 mb-2">
                    <p className="text-[11px] text-amber-900 dark:text-amber-300 font-medium">
                      ⚠️ اضغط على التخصص أدناه لاختيار التقنيات المستخدمة في المشروع مباشرة دون كتابة يدوية.
                    </p>
                  </div>
                )}

                {/* Hidden input to ensure HTML5 required validation passes */}
                <input
                  type="text"
                  required
                  value={projectTechs}
                  onChange={(e) => {
                    setProjectTechs(e.target.value)
                    setProjectTechsList(e.target.value.split(',').map(t => t.trim()).filter(Boolean))
                  }}
                  className="sr-only"
                  tabIndex={-1}
                />

                {/* Specialization selector & skill toggles for project */}
                <div className="p-3 rounded-2xl bg-[#FAF7F2] dark:bg-slate-800/80 border border-[#E8DEC8] dark:border-slate-700">
                  {projectModalTrack === null ? (
                    <div>
                      <span className="text-[11.5px] font-black text-slate-700 dark:text-slate-300 block mb-2">
                        👇 اضغط على تخصص لاختيار تقنياته للمشروع:
                      </span>
                      <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
                        {TAXONOMY_TRACKS.map(t => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => setProjectModalTrack(t.id)}
                            className="px-2.5 py-1.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:border-[#0284C7] hover:bg-sky-50 dark:hover:bg-slate-700 transition cursor-pointer flex items-center gap-1.5 shadow-2xs"
                          >
                            <span>{t.icon}</span>
                            <span>{t.name}</span>
                            <span className="text-[10px] text-sky-600 font-bold">➔</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-slate-200 dark:border-slate-700">
                        <button
                          type="button"
                          onClick={() => setProjectModalTrack(null)}
                          className="text-[11px] font-bold text-[#0284C7] dark:text-sky-300 hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          <span>←</span>
                          <span>العودة لاختيار تخصص آخر</span>
                        </button>
                        <span className="text-[11px] font-black text-slate-700 dark:text-slate-300">
                          {TAXONOMY_TRACKS.find(t => t.id === projectModalTrack)?.name}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto p-1 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
                        {TAXONOMY_TRACKS.find(t => t.id === projectModalTrack)?.skills.map(skName => {
                          const isAdded = projectTechsList.includes(skName)
                          return (
                            <button
                              key={skName}
                              type="button"
                              onClick={() => {
                                let updated: string[]
                                if (isAdded) {
                                  updated = projectTechsList.filter(t => t !== skName)
                                } else {
                                  updated = [...projectTechsList, skName]
                                }
                                setProjectTechsList(updated)
                                setProjectTechs(updated.join(', '))
                              }}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer border flex items-center gap-1 ${
                                isAdded
                                  ? 'bg-[#0284C7] text-white border-[#0284C7] shadow-2xs font-black'
                                  : 'bg-[#FAF7F2] dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-[#E8DEC8] dark:border-slate-700 hover:border-[#0284C7]'
                              }`}
                            >
                              <span>{skName}</span>
                              <span className="text-[10px] font-black">{isAdded ? '✓' : '+'}</span>
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[12px] font-bold text-[#0F172A] dark:text-slate-200">
                      رابط مستودع GitHub
                    </label>
                    <span className="text-[10px] font-bold text-[#0284C7] dark:text-sky-400">
                      مطلوب للتوثيق (أو Live Demo)
                    </span>
                  </div>
                  <input
                    type="url"
                    value={projectGithub}
                    onChange={(e) => setProjectGithub(e.target.value)}
                    placeholder="https://github.com/username/project"
                    className="w-full h-10 px-3 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-[12px] text-[#0F172A] dark:text-white focus:outline-none focus:border-[#38BDF8]"
                  />
                  <p className="text-[10px] text-[#64748B] dark:text-slate-400 mt-1">
                    إرفاق رابط GitHub أو رابط المعاينة شرط لاحتساب المشروع في معيار المشاريع (20%).
                  </p>
                </div>
                <div>
                  <label className="block text-[12px] font-bold text-[#0F172A] dark:text-slate-200 mb-1">رابط المعاينة المباشرة (Live Demo)</label>
                  <input
                    type="url"
                    value={projectLiveUrl}
                    onChange={(e) => setProjectLiveUrl(e.target.value)}
                    placeholder="https://my-app.vercel.app"
                    className="w-full h-10 px-3 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-[12px] text-[#0F172A] dark:text-white focus:outline-none focus:border-[#38BDF8]"
                  />
                  <p className="text-[10px] text-[#64748B] dark:text-slate-400 mt-1">
                    رابط تشغيل المشروع الحي على الويب (اختياري).
                  </p>
                </div>
              </div>

              {/* Project Image Attachment with 5MB validation */}
              <div>
                <label className="block text-[12px] font-bold text-[#0F172A] dark:text-slate-200 mb-1">
                  صورة توضيحية أو ملخص المشروع (اختياري - أقصى حد 5MB)
                </label>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,application/pdf"
                  onChange={handleProjectFileChange}
                  className="w-full text-[12px] text-slate-600 dark:text-slate-400 file:ms-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-[11px] file:font-black file:bg-gradient-to-r file:from-[#0284C7] file:via-[#0EA5E9] file:to-[#38BDF8] file:text-white hover:file:opacity-90"
                />
              </div>

              {/* Graduation / Capstone Project Trust Badge Checkbox */}
              <div className="p-3.5 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/60 flex items-start gap-3">
                <input
                  type="checkbox"
                  id="gradProj"
                  checked={isGraduationProject}
                  onChange={(e) => setIsGraduationProject(e.target.checked)}
                  className="w-4 h-4 mt-0.5 rounded text-[#0284C7] focus:ring-[#0284C7] cursor-pointer"
                />
                <label htmlFor="gradProj" className="text-[12px] font-bold text-[#0F172A] dark:text-slate-200 cursor-pointer">
                  <span className="text-amber-900 dark:text-amber-300 font-black block">
                    🎓 هذا المشروع هو مشروع التخرج الجامعي (Capstone / Graduation Project)
                  </span>
                  <span className="text-[11px] font-medium text-amber-800/80 dark:text-amber-200/70 block mt-0.5 leading-relaxed">
                    يُبرز مشروعك التخرجي بشارة توثيق مميزة أمام جهات التوظيف ضمن معيار المشاريع الموثقة (20%).
                  </span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowProjectModal(false)
                    setEditingProjectId(null)
                    setProjectFileError(null)
                  }}
                  className="px-4 py-2.5 rounded-xl text-[12px] font-bold text-[#475569] dark:text-slate-400 hover:bg-[#FAF7F2] dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl text-[12px] font-black bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] hover:from-[#0369A1] hover:to-[#0284C7] text-white shadow-sm transition cursor-pointer"
                >
                  {editingProjectId ? 'تحديث المشروع' : 'حفظ ونشر المشروع'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: Update / Upload Video */}
      {showVideoModal && (
        <div className="fixed inset-0 bg-slate-900/60 dark:bg-black/70 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="glass-silk-card bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl rounded-3xl max-w-[560px] w-full p-6 sm:p-7 shadow-2xl border border-[#E8DEC8] dark:border-slate-800 transition-all max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#E8DEC8]/60 dark:border-slate-800 mb-4">
              <div className="flex items-center gap-2.5">
                <span className="text-2xl">🎥</span>
                <div>
                  <h3 className="text-[17px] font-black text-[#0F172A] dark:text-white">إدارة ورفع الفيديو التعريفي (Video CV)</h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">فيديو مدته 60-90 ثانية يقدمك بشكل مميز لأصحاب العمل</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowVideoModal(false)
                  setVideoFileError(null)
                  setSelectedVideoFile(null)
                }}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-white flex items-center justify-center text-sm font-bold transition"
              >
                ✕
              </button>
            </div>

            {videoFileError && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-300 text-[12px] font-bold flex items-start gap-2">
                <span className="mt-0.5">⚠️</span>
                <span>{videoFileError}</span>
              </div>
            )}

            {/* TAB SELECTOR */}
            <div className="grid grid-cols-2 gap-2 p-1.5 bg-[#FAF7F2] dark:bg-slate-800 rounded-2xl mb-4 border border-[#E8DEC8] dark:border-slate-700">
              <button
                type="button"
                onClick={() => setVideoUploadTab('FILE')}
                className={`py-2 px-3 rounded-xl text-[12px] font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  videoUploadTab === 'FILE'
                    ? 'bg-white dark:bg-slate-900 text-[#0284C7] dark:text-sky-300 shadow-sm border border-sky-100 dark:border-slate-700'
                    : 'text-[#6C4F3D] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white'
                }`}
              >
                <span>⚡ رفع ملف سحابي مباشر (حتى 50 MB)</span>
              </button>
              <button
                type="button"
                onClick={() => setVideoUploadTab('URL')}
                className={`py-2 px-3 rounded-xl text-[12px] font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  videoUploadTab === 'URL'
                    ? 'bg-white dark:bg-slate-900 text-[#0284C7] dark:text-sky-300 shadow-sm border border-sky-100 dark:border-slate-700'
                    : 'text-[#6C4F3D] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white'
                }`}
              >
                <span>🔗 رابط Google Drive / YouTube</span>
              </button>
            </div>

            <form onSubmit={handleUpdateVideo} className="space-y-4">
              {videoUploadTab === 'URL' ? (
                <div className="p-4 rounded-2xl border border-sky-200 dark:border-sky-900/60 bg-[#F0F9FF]/60 dark:bg-sky-950/20 space-y-3">
                  <div>
                    <label className="block text-[13px] font-black text-[#0369A1] dark:text-sky-300 mb-1">
                      رابط الفيديو السحابي (Google Drive, YouTube, Loom, Vimeo)
                    </label>
                    <input
                      type="url"
                      placeholder="https://drive.google.com/file/d/... أو https://youtu.be/..."
                      value={videoUrlInput}
                      onChange={(e) => setVideoUrlInput(e.target.value)}
                      disabled={isUploadingVideo}
                      className="w-full h-11 px-3.5 rounded-xl border border-sky-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[13px] font-medium text-[#0F172A] dark:text-white focus:outline-none focus:border-[#38BDF8]"
                      dir="ltr"
                    />
                  </div>

                  <div className="p-3 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-sky-100 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-300 space-y-1.5">
                    <p className="font-bold text-[#0369A1] dark:text-sky-300">💡 تعليمات إضافة الرابط بسهولة وبدون أي حد للحجم:</p>
                    <p>• <span className="font-bold">Google Drive:</span> ارفع الفيديو إلى Google Drive، ثم اضغط مشاركة (Share) واضبط الإذن على &quot;أي شخص لديه الرابط&quot; والصق الرابط هنا.</p>
                    <p>• <span className="font-bold">YouTube:</span> يمكنك رفع الفيديو وضبط خياره كـ &quot;غير مدرج&quot; (Unlisted) ليظل خاصاً بالشركات دون ظهوره في نتائج البحث العامة.</p>
                    <p>• يدعم أيضاً روابط Loom و Vimeo وملفات MP4 المباشرة.</p>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-2xl border-2 border-dashed border-[#BAE6FD] dark:border-sky-900/80 bg-[#F0F9FF]/70 dark:bg-sky-950/20 text-center">
                  <label className="block text-[13px] font-black text-[#0369A1] dark:text-sky-300 mb-1.5 cursor-pointer">
                    اختر ملف الفيديو التعريفي من جهازك
                  </label>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-3">
                    الصيغ المعتمدة: MP4 أو WebM • الحجم المسموح به: حتى 50MB • رفع سحابي مباشر فائق السرعة
                  </p>

                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime"
                    onChange={handleVideoFileChange}
                    disabled={isUploadingVideo}
                    className="w-full text-[12px] text-slate-600 dark:text-slate-400 file:ms-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-[11px] file:font-black file:bg-gradient-to-r file:from-[#0284C7] file:via-[#0EA5E9] file:to-[#38BDF8] file:text-white hover:file:opacity-90 cursor-pointer"
                  />

                  {selectedVideoFile && (
                    <div className="mt-3 p-3 rounded-xl bg-white dark:bg-slate-800 border border-sky-200 dark:border-sky-800 text-start flex flex-col gap-2 text-[11px]">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-emerald-500 font-bold">✓</span>
                          <div>
                            <span className="font-bold text-[#0F172A] dark:text-white block truncate max-w-[240px]">{selectedVideoFile.name}</span>
                            <span className="text-slate-500">{(selectedVideoFile.size / (1024 * 1024)).toFixed(2)} MB • جاهز للرفع السحابي</span>
                          </div>
                        </div>
                        <span className="text-xs bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-md font-bold">
                          محدد للرفع
                        </span>
                      </div>

                      {/* Progress Bar when uploading */}
                      {isUploadingVideo && (
                        <div className="w-full mt-1.5">
                          <div className="flex justify-between text-[11px] font-bold text-[#0284C7] dark:text-sky-300 mb-1">
                            <span>جاري الرفع المباشر إلى السحابة...</span>
                            <span dir="ltr">{uploadProgress}%</span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-[#0284C7] to-[#38BDF8] transition-all duration-200 rounded-full"
                              style={{ width: `${uploadProgress}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="mt-3 text-[11px] text-sky-800 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/40 p-2.5 rounded-xl border border-sky-200 dark:border-sky-900/60 text-start">
                    ℹ️ يتم رفع الفيديو مباشرة عبر حاوية التخزين السحابي السريعة حتى 50MB. للفيديوهات الأكبر، يمكنك استخدام تبويب &quot;رابط Google Drive&quot; بدون أي حدود للحجم.
                  </div>
                </div>
              )}

              {/* Video Duration Input */}
              <div>
                <label className="block text-[12px] font-bold text-[#0F172A] dark:text-slate-200 mb-1">
                  المدة التقريبية للفيديو (بالثواني)
                </label>
                <input
                  type="number"
                  min="10"
                  max="180"
                  value={videoDurationSecondsInput}
                  onChange={(e) => setVideoDurationSecondsInput(Number(e.target.value) || 90)}
                  disabled={isUploadingVideo}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-[13px] font-bold text-[#0F172A] dark:text-white focus:outline-none focus:border-[#38BDF8]"
                />
                <span className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 block">
                  الحد الأقصى المعتمد في المنصة: 180 ثانية (3 دقائق).
                </span>
              </div>

              {/* Privacy Level Select */}
              <div>
                <label className="block text-[12px] font-bold text-[#0F172A] dark:text-slate-200 mb-1">
                  مستوى خصوصية ورؤية الفيديو *
                </label>
                <select
                  value={videoVisibilityInput}
                  onChange={(e) => setVideoVisibilityInput(e.target.value as 'PUBLIC' | 'COMPANIES_ONLY' | 'PRIVATE')}
                  disabled={isUploadingVideo}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-[13px] font-bold text-[#0F172A] dark:text-white focus:outline-none focus:border-[#38BDF8]"
                >
                  <option value="COMPANIES_ONLY">🔒 للشركات المعتمدة فقط (موصى به لحماية الخصوصية)</option>
                  <option value="PUBLIC">🌐 عام لجميع الزوار والشركات</option>
                  <option value="PRIVATE">🛡️ خاص ومحمي (أنت فقط)</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  disabled={isUploadingVideo}
                  onClick={() => {
                    setShowVideoModal(false)
                    setVideoFileError(null)
                    setSelectedVideoFile(null)
                  }}
                  className="px-4 py-2.5 rounded-xl text-[12px] font-bold text-[#475569] dark:text-slate-400 hover:bg-[#FAF7F2] dark:hover:bg-slate-800 transition cursor-pointer disabled:opacity-50"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isUploadingVideo}
                  className="px-6 py-2.5 rounded-xl text-[12px] font-black bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] hover:from-[#0369A1] hover:to-[#0284C7] text-white shadow-md transition cursor-pointer flex items-center gap-2 disabled:opacity-50"
                >
                  {isUploadingVideo ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>{uploadProgress > 0 ? `جاري الرفع السحابي (${uploadProgress}%)...` : 'جاري معالجة وحفظ الفيديو...'}</span>
                    </>
                  ) : videoUploadTab === 'FILE' && selectedVideoFile ? (
                    <>
                      <span>🚀</span>
                      <span>رفع وحفظ الفيديو الآن</span>
                    </>
                  ) : videoUploadTab === 'URL' && videoUrlInput.trim() ? (
                    <>
                      <span>💾</span>
                      <span>حفظ واعتماد رابط الفيديو</span>
                    </>
                  ) : (
                    <>
                      <span>💾</span>
                      <span>حفظ الإعدادات والخصوصية</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
