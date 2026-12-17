import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, it, expect } from 'vitest'
import { PortfolioProjectModal } from '../components/portfolio/PortfolioProjectModal'
import { PortfolioSkillAddModal, PortfolioSkillEditModal } from '../components/portfolio/PortfolioSkillModals'
import { PortfolioVideoModal } from '../components/portfolio/PortfolioVideoModal'
import { ApplyConfirmationModal } from '../components/ApplyConfirmationModal'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { GraduateDirectoryDetailModal } from '../components/company/GraduateDirectoryDetailModal'
import { ApplicationMessagesModal } from '../components/ApplicationMessagesModal'

const noop = () => {}

describe('Responsive Modal Scroll & Viewport Contracts', () => {
  it('renders PortfolioProjectModal with constrained height, scrollable body, and pinned header/footer', () => {
    const html = renderToStaticMarkup(
      React.createElement(PortfolioProjectModal, {
        isOpen: true,
        editingProjectId: null,
        projectTitle: 'مشروع اختبار',
        projectDesc: 'وصف اختبار',
        projectTechs: 'React',
        projectTechsList: ['React'],
        projectModalTrack: null,
        projectGithub: '',
        projectLiveUrl: '',
        isGraduationProject: false,
        projectFileError: null,
        selectedProjectImageFile: null,
        projectImageUrl: '',
        isSavingProject: false,
        onTitleChange: noop,
        onDescChange: noop,
        onTechsChange: noop,
        onTrackChange: noop,
        onGithubChange: noop,
        onLiveUrlChange: noop,
        onGraduationProjectChange: noop,
        onFileChange: noop,
        onClose: noop,
        onSubmit: noop,
      }),
    )

    expect(html).toContain('overflow-y-auto overscroll-contain')
    expect(html).toContain('max-h-[92dvh]')
    expect(html).toContain('flex-1 min-h-0 overflow-y-auto overscroll-contain')
    expect(html).toContain('إغلاق نافذة المشروع')
    expect(html).toContain('حفظ ونشر المشروع')
  })

  it('renders ApplyConfirmationModal and ConfirmDialog with responsive max-dvh and scrolling', () => {
    const applyHtml = renderToStaticMarkup(
      React.createElement(ApplyConfirmationModal, {
        isOpen: true,
        onClose: noop,
        onConfirm: noop,
        jobTitle: 'مهندس برمجيات',
        companyName: 'شركة منارة',
        matchScore: 0.85,
      }),
    )
    expect(applyHtml).toContain('max-h-[92dvh]')
    expect(applyHtml).toContain('overflow-y-auto overscroll-contain')
    expect(applyHtml).toContain('تأكيد وإرسال طلب التوظيف')

    const confirmHtml = renderToStaticMarkup(
      React.createElement(ConfirmDialog, {
        isOpen: true,
        title: 'حذف السجل',
        message: 'هل أنت متأكد؟',
        onConfirm: noop,
        onCancel: noop,
      }),
    )
    expect(confirmHtml).toContain('max-h-[92dvh]')
    expect(confirmHtml).toContain('overflow-y-auto overscroll-contain')
  })

  it('renders PortfolioSkillModals and PortfolioVideoModal with dynamic viewport constraints', () => {
    const addSkillHtml = renderToStaticMarkup(
      React.createElement(PortfolioSkillAddModal, {
        isOpen: true,
        selectedSkillsBatch: [],
        graduateSkills: [],
        modalSelectedTrack: null,
        batchDefaultProficiency: 'INTERMEDIATE',
        isSubmittingSkills: false,
        onClose: noop,
        onSubmit: noop,
        onSelectTrack: noop,
        onToggleSkillInBatch: noop,
        onToggleAllTrackSkills: noop,
        onSetSkillProficiencyInBatch: noop,
        onRemoveSkillFromBatch: noop,
        onClearBatch: noop,
        onChangeDefaultProficiency: noop,
      }),
    )
    expect(addSkillHtml).toContain('max-h-[92dvh]')
    expect(addSkillHtml).toContain('flex-1 min-h-0 overflow-y-auto overscroll-contain')

    const editSkillHtml = renderToStaticMarkup(
      React.createElement(PortfolioSkillEditModal, {
        editingSkill: {
          id: 1,
          skill_id: 1,
          skill_name: 'Python',
          category: 'TECHNICAL',
          proficiency_level: 'ADVANCED',
        },
        editingSkillLevel: 'ADVANCED',
        onChangeLevel: noop,
        onClose: noop,
        onSave: async () => {},
      }),
    )
    expect(editSkillHtml).toContain('max-h-[92dvh]')
    expect(editSkillHtml).toContain('overflow-y-auto overscroll-contain')

    const videoHtml = renderToStaticMarkup(
      React.createElement(PortfolioVideoModal, {
        isOpen: true,
        videoFileError: null,
        videoUploadTab: 'FILE',
        videoUrlInput: '',
        selectedVideoFile: null,
        videoDurationSecondsInput: 90,
        videoVisibilityInput: 'COMPANIES_ONLY',
        isUploadingVideo: false,
        uploadProgress: 0,
        isDeletingVideo: false,
        hasExistingVideo: false,
        onClose: noop,
        onTabChange: noop,
        onUrlChange: noop,
        onFileChange: noop,
        onDurationChange: noop,
        onVisibilityChange: noop,
        onDeleteVideo: async () => {},
        onSubmit: noop,
      }),
    )
    expect(videoHtml).toContain('max-h-[92dvh]')
    expect(videoHtml).toContain('overflow-y-auto overscroll-contain')
  })

  it('renders GraduateDirectoryDetailModal with skills, qualifications, project details, contact privacy, and scroll constraints', () => {
    const singleProjectHtml = renderToStaticMarkup(
      React.createElement(GraduateDirectoryDetailModal, {
        graduate: {
          id: 11,
          name: 'عبد الرحمن النقيب',
          full_name: 'عبد الرحمن فيصل النقيب',
          specialization: 'هندسة البرمجيات',
          university: 'جامعة العلوم والتكنولوجيا',
          qualification_level: 'BACHELOR',
          graduation_year: 2025,
          city: 'صنعاء',
          gpa: '91%',
          work_experience_months: 6,
          internship_months: 3,
          total_experience_months: 9,
          bio: 'مصمم أنظمة وتطوير ويب',
          profile_image: 'https://cdn.example.com/avatar.jpg',
          cv_url: 'https://cdn.example.com/cv.pdf',
          github_url: 'https://github.com/grad-test',
          linkedin_url: 'https://linkedin.com/in/grad-test',
          skills: [
            {
              id: 1,
              skill: 10,
              skill_name: 'Python',
              skill_category: 'TECHNICAL',
              proficiency_level: 'ADVANCED',
            },
            {
              id: 2,
              skill: 11,
              skill_name: 'Leadership',
              skill_category: 'SOFT',
              proficiency_level: 'INTERMEDIATE',
            },
          ],
          qualifications: [
            {
              id: 5,
              degree: 'BACHELOR',
              major_name: 'هندسة البرمجيات',
              university: 'جامعة العلوم والتكنولوجيا',
              graduation_year: 2025,
              gpa: '91%',
            },
          ],
          experiences: [
            {
              id: 7,
              job_title: 'متدرب تطوير ويب',
              company_name: 'يمن دلحين',
              experience_type: 'INTERNSHIP',
              months_count: 3,
              description: 'تطوير واجهات React وAPIs',
              certificate_url: 'https://cdn.example.com/cert.pdf',
            },
          ],
          projects: [
            {
              id: 9,
              title: 'منصة منارة',
              description: 'نظام ربط الخريجين بسوق العمل',
              technologies: 'Python, Django, React',
              github_url: 'https://github.com/grad-test/manara',
              project_url: 'https://manara-demo.example.com',
              image_url: 'https://cdn.example.com/proj.png',
              is_graduation_project: true,
              project_date: '2025-06-01',
            },
          ],
        },
        onClose: noop,
      }),
    )

    expect(singleProjectHtml).toContain('max-h-[92dvh]')
    expect(singleProjectHtml).toContain('overflow-y-auto overscroll-contain')
    expect(singleProjectHtml).toContain('flex-1 min-h-0 overflow-y-auto overscroll-contain')
    expect(singleProjectHtml).toContain('Python')
    expect(singleProjectHtml).toContain('متقدم')
    expect(singleProjectHtml).toContain('Leadership')
    expect(singleProjectHtml).toContain('متوسط')
    expect(singleProjectHtml).toContain('المؤهلات العلمية')
    expect(singleProjectHtml).toContain('91%')
    expect(singleProjectHtml).toContain('مشروع التخرج')
    expect(singleProjectHtml).toContain('Django')
    expect(singleProjectHtml).toContain('React')
    expect(singleProjectHtml).toContain('تطوير واجهات React وAPIs')
    expect(singleProjectHtml).toContain('عرض الشهادة ↗')
    expect(singleProjectHtml).toContain('فتح السيرة الذاتية (CV) ↗')
    expect(singleProjectHtml).toContain('https://github.com/grad-test')
    expect(singleProjectHtml).toContain('https://linkedin.com/in/grad-test')
    expect(singleProjectHtml).toContain('بيانات التواصل المباشر (البريد والهاتف) محمية')
    expect(singleProjectHtml).not.toContain('grid-cols-1 sm:grid-cols-2')

    const unlockedHtml = renderToStaticMarkup(
      React.createElement(GraduateDirectoryDetailModal, {
        graduate: {
          id: 12,
          name: 'مقبول للتعيين',
          email: 'accepted@manara.edu.ye',
          phone: '777123456',
          projects: [
            { id: 1, title: 'P1', description: 'D1', technologies: 'TS', is_graduation_project: false },
            { id: 2, title: 'P2', description: 'D2', technologies: 'Go', is_graduation_project: false },
          ],
        },
        onClose: noop,
      }),
    )

    expect(unlockedHtml).toContain('mailto:accepted@manara.edu.ye')
    expect(unlockedHtml).toContain('tel:777123456')
    expect(unlockedHtml).toContain('grid-cols-1 sm:grid-cols-2')
  })

  it('renders ApplicationMessagesModal with safe scroll constraints, fallback job title, and closed state', () => {
    const closedHtml = renderToStaticMarkup(
      React.createElement(ApplicationMessagesModal, {
        isOpen: false,
        onClose: noop,
        applicationId: 3,
        counterpartName: 'عبد الرحمن فيصل النقيب',
        viewerRole: 'COMPANY',
      }),
    )
    expect(closedHtml).toBe('')

    const openNoTitleHtml = renderToStaticMarkup(
      React.createElement(ApplicationMessagesModal, {
        isOpen: true,
        onClose: noop,
        applicationId: 3,
        counterpartName: 'عبد الرحمن فيصل النقيب',
        viewerRole: 'COMPANY',
        onUnreadCleared: noop,
      }),
    )
    expect(openNoTitleHtml).toContain('max-h-[92dvh]')
    expect(openNoTitleHtml).toContain('overflow-y-auto overscroll-contain')
    expect(openNoTitleHtml).toContain('flex-1 min-h-[220px] overflow-y-auto overscroll-contain')
    expect(openNoTitleHtml).toContain('المراسلات الداخلية — عبد الرحمن فيصل النقيب')
    expect(openNoTitleHtml).toContain('طلب التوظيف #3')
    expect(openNoTitleHtml).toContain('تحديث تلقائي كل 8 ثوانٍ')
    expect(openNoTitleHtml).toContain('إغلاق نافذة المراسلات الداخلية')

    const openWithTitleHtml = renderToStaticMarkup(
      React.createElement(ApplicationMessagesModal, {
        isOpen: true,
        onClose: noop,
        applicationId: 7,
        jobTitle: 'مطور React',
        counterpartName: 'شركة منارة',
        viewerRole: 'GRADUATE',
        onUnreadCleared: noop,
      }),
    )
    expect(openWithTitleHtml).toContain('حول شاغر: مطور React')
    expect(openWithTitleHtml).toContain('المراسلات الداخلية — شركة منارة')
  })
})
