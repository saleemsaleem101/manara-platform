import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, it, expect } from 'vitest'
import { PortfolioProjectModal } from '../components/portfolio/PortfolioProjectModal'
import { PortfolioSkillAddModal, PortfolioSkillEditModal } from '../components/portfolio/PortfolioSkillModals'
import { PortfolioVideoModal } from '../components/portfolio/PortfolioVideoModal'
import { ApplyConfirmationModal } from '../components/ApplyConfirmationModal'
import { ConfirmDialog } from '../components/ConfirmDialog'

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
})
