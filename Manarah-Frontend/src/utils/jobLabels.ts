export const JOB_TYPE_LABELS: Record<string, string> = {
  FULL_TIME: 'دوام كامل',
  PART_TIME: 'دوام جزئي',
  HYBRID: 'عمل هجين',
  REMOTE: 'عن بُعد',
}

export function getJobTypeLabel(jobType?: string | null): string {
  if (!jobType) return 'دوام كامل'
  const normalized = jobType.trim().toUpperCase()
  return JOB_TYPE_LABELS[normalized] || jobType
}

export const SKILL_LEVEL_LABELS: Record<string, string> = {
  BEGINNER: 'مبتدئ',
  INTERMEDIATE: 'متوسط',
  ADVANCED: 'متقدم',
  EXPERT: 'خبير',
  '1': 'مبتدئ',
  '2': 'متوسط',
  '3': 'متقدم',
  '4': 'خبير',
}

export function getSkillLevelLabel(level?: string | null): string {
  if (!level) return 'متوسط'
  const normalized = String(level).trim().toUpperCase()
  return SKILL_LEVEL_LABELS[normalized] || level
}

export const JOB_STATUS_LABELS: Record<string, string> = {
  OPEN: 'مفتوح للتقديم',
  CLOSED: 'مغلق',
  HIDDEN: 'مخفي',
  DRAFT: 'مسودة',
}

export function getJobStatusLabel(status?: string | null): string {
  if (!status) return 'مفتوح للتقديم'
  const normalized = status.trim().toUpperCase()
  return JOB_STATUS_LABELS[normalized] || status
}

export interface JobApplyEligibility {
  allowed: boolean
  reason?: 'ALREADY_APPLIED' | 'CLOSED' | 'EXPIRED' | 'NOT_GRADUATE'
  label?: string
}

export function canApplyToJob(params: {
  jobStatus?: string | null
  deadline?: string | null
  isAuthenticated: boolean
  role: 'GRADUATE' | 'COMPANY' | 'ADMIN' | null
  hasExistingApplication: boolean
  todayIsoDate?: string
}): JobApplyEligibility {
  if (params.hasExistingApplication) {
    return { allowed: false, reason: 'ALREADY_APPLIED' }
  }

  const normalizedStatus = (params.jobStatus || 'OPEN').trim().toUpperCase()
  if (normalizedStatus !== 'OPEN') {
    return {
      allowed: false,
      reason: 'CLOSED',
      label:
        normalizedStatus === 'DRAFT'
          ? 'هذا الشاغر ما يزال مسودة ولم يُنشر بعد للتقديم.'
          : 'التقديم مغلق حالياً على هذا الشاغر الوظيفي.',
    }
  }

  if (params.deadline) {
    const deadlineDay = String(params.deadline).slice(0, 10)
    const todayDay = params.todayIsoDate || new Date().toISOString().slice(0, 10)
    if (/^\d{4}-\d{2}-\d{2}$/.test(deadlineDay) && deadlineDay < todayDay) {
      return {
        allowed: false,
        reason: 'EXPIRED',
        label: 'انتهى آخر موعد للتقديم على هذا الشاغر الوظيفي.',
      }
    }
  }

  if (params.isAuthenticated && params.role && params.role !== 'GRADUATE') {
    return {
      allowed: false,
      reason: 'NOT_GRADUATE',
      label: 'التقديم على الوظائف متاح لحسابات الخريجين فقط.',
    }
  }

  return { allowed: true }
}
