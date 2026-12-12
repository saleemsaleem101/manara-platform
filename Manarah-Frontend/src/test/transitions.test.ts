import { describe, it, expect } from 'vitest'
import {
  canTransitionApplicationStatus,
  isTerminalApplicationStatus,
} from '../utils/applicationTransitions'

describe('Application Status Transition Matrix', () => {
  it('allows valid workflow transitions from SUBMITTED, UNDER_REVIEW, and SHORTLISTED', () => {
    expect(canTransitionApplicationStatus('SUBMITTED', 'UNDER_REVIEW')).toBe(true)
    expect(canTransitionApplicationStatus('SUBMITTED', 'SHORTLISTED')).toBe(true)
    expect(canTransitionApplicationStatus('UNDER_REVIEW', 'SHORTLISTED')).toBe(true)
    expect(canTransitionApplicationStatus('SHORTLISTED', 'UNDER_REVIEW')).toBe(true)
    expect(canTransitionApplicationStatus('SHORTLISTED', 'HIRED')).toBe(true)
  })

  it('restricts ACCEPTED to HIRED only and locks terminal statuses', () => {
    expect(canTransitionApplicationStatus('ACCEPTED', 'HIRED')).toBe(true)
    expect(canTransitionApplicationStatus('ACCEPTED', 'UNDER_REVIEW')).toBe(false)
    expect(canTransitionApplicationStatus('ACCEPTED', 'SHORTLISTED')).toBe(false)
    expect(canTransitionApplicationStatus('ACCEPTED', 'REJECTED')).toBe(false)

    for (const terminal of ['HIRED', 'REJECTED', 'WITHDRAWN'] as const) {
      expect(isTerminalApplicationStatus(terminal)).toBe(true)
      expect(canTransitionApplicationStatus(terminal, 'UNDER_REVIEW')).toBe(false)
      expect(canTransitionApplicationStatus(terminal, 'HIRED')).toBe(false)
      expect(canTransitionApplicationStatus(terminal, 'REJECTED')).toBe(false)
    }
    expect(isTerminalApplicationStatus('ACCEPTED')).toBe(false)
  })
})
