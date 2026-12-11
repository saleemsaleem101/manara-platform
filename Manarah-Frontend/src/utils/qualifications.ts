import type { QualificationLevel } from '../types'

export const QUALIFICATION_LABELS: Record<string, string> = {
  HIGH_SCHOOL: 'ثانوية عامة',
  DIPLOMA: 'دبلوم',
  BACHELOR: 'بكالوريوس',
  MASTER: 'ماجستير',
  DOCTORATE: 'دكتوراه',
}

export const QUALIFICATION_OPTIONS: ReadonlyArray<{
  value: QualificationLevel
  label: string
  detailedLabel: string
}> = [
  { value: 'HIGH_SCHOOL', label: 'ثانوية عامة', detailedLabel: 'ثانوية عامة' },
  { value: 'DIPLOMA', label: 'دبلوم', detailedLabel: 'دبلوم متوسط' },
  { value: 'BACHELOR', label: 'بكالوريوس', detailedLabel: 'بكالوريوس' },
  { value: 'MASTER', label: 'ماجستير', detailedLabel: 'ماجستير' },
  { value: 'DOCTORATE', label: 'دكتوراه', detailedLabel: 'دكتوراه' },
]

export function getQualificationLabel(level?: string | null, detailed = false): string {
  if (!level) return 'بكالوريوس'
  const normalized = level.trim().toUpperCase()
  if (detailed && normalized === 'DIPLOMA') return 'دبلوم متوسط'
  return QUALIFICATION_LABELS[normalized] || level
}

export interface PortfolioCompletionInput {
  name?: string
  university?: string
  major?: string
  qualificationLevel?: string
  bio?: string
  cvUrl?: string | null
  techSkillsCount: number
  totalProjectsCount: number
  verifiedProjectsCount: number
  experiencesCount: number
  totalExperienceMonths: number
  qualificationsCount: number
  videoUrl?: string | null
  videoVisibility?: string | null
}

export function calculatePortfolioCompletion(input: PortfolioCompletionInput): number {
  let score = 0

  // 1. البيانات الأساسية والأكاديمية (20%)
  const hasCoreIdentity = Boolean(
    input.name?.trim() &&
      input.university?.trim() &&
      input.major?.trim() &&
      input.qualificationLevel?.trim()
  )
  if (hasCoreIdentity) score += 10
  if (input.bio?.trim() || input.cvUrl?.trim()) score += 10

  // 2. المهارات التقنية (حتى 25% — 5% لكل مهارة بحد أقصى 5 مهارات)
  score += Math.min(Math.max(input.techSkillsCount, 0), 5) * 5

  // 3. المشاريع البرمجية الموثقة (حتى 25%)
  if (input.totalProjectsCount > 0) score += 15
  if (input.verifiedProjectsCount > 0) score += 10

  // 4. الخبرات العملية / التدريب أو المؤهلات الإضافية (15%)
  if (input.experiencesCount > 0 || input.totalExperienceMonths > 0) {
    score += 15
  } else if (input.qualificationsCount > 0) {
    score += 10
  }

  // 5. الفيديو التعريفي (15% للمتاح للشركات/العامة، 10% للخاص)
  if (input.videoUrl?.trim()) {
    score += input.videoVisibility === 'PRIVATE' ? 10 : 15
  }

  return Math.min(100, Math.max(0, Math.round(score)))
}
