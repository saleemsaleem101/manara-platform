import type { ApplicationStatus } from '../types'

export const ALLOWED_APPLICATION_TRANSITIONS: Record<
  ApplicationStatus,
  readonly ApplicationStatus[]
> = {
  SUBMITTED: ['UNDER_REVIEW', 'SHORTLISTED', 'ACCEPTED', 'HIRED', 'REJECTED'],
  UNDER_REVIEW: ['SHORTLISTED', 'ACCEPTED', 'HIRED', 'REJECTED'],
  SHORTLISTED: ['UNDER_REVIEW', 'ACCEPTED', 'HIRED', 'REJECTED'],
  ACCEPTED: ['HIRED'],
  HIRED: [],
  REJECTED: [],
  WITHDRAWN: [],
}

export function isTerminalApplicationStatus(status?: string | null): boolean {
  return status === 'HIRED' || status === 'REJECTED' || status === 'WITHDRAWN'
}

export function canTransitionApplicationStatus(
  currentStatus: string | undefined | null,
  targetStatus: ApplicationStatus
): boolean {
  const normalized = (currentStatus || 'SUBMITTED') as ApplicationStatus
  const allowed = ALLOWED_APPLICATION_TRANSITIONS[normalized] || []
  return allowed.includes(targetStatus)
}
