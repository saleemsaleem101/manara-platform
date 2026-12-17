export type JobMatchBadgeState =
  | { kind: 'score'; pct: number; label: string; tier: 'high' | 'medium' | 'low' }
  | { kind: 'hidden' }
  | { kind: 'guest_cta'; label: string; to: '/login' }
  | { kind: 'complete_profile_cta'; label: string; to: '/portfolio' }

export interface ResolveJobMatchBadgeParams {
  score?: number | null
  isAuthenticated: boolean
  authLoading?: boolean
  role: 'GRADUATE' | 'COMPANY' | 'ADMIN' | null
}

/**
 * Resolves the match badge display state on the jobs browse page so guests and
 * non-graduate roles never see a misleading "غير محسوب بعد" status.
 */
export function resolveJobMatchBadgeState({
  score,
  isAuthenticated,
  authLoading = false,
  role,
}: ResolveJobMatchBadgeParams): JobMatchBadgeState {
  if (role === 'COMPANY' || role === 'ADMIN') {
    return { kind: 'hidden' }
  }

  if (typeof score === 'number' && Number.isFinite(score)) {
    const pct = Math.round(score * 100)
    if (pct >= 80) {
      return { kind: 'score', pct, label: 'توافق ممتاز', tier: 'high' }
    }
    if (pct >= 60) {
      return { kind: 'score', pct, label: 'توافق مرتفع', tier: 'medium' }
    }
    return { kind: 'score', pct, label: 'توافق موزون', tier: 'low' }
  }

  if (authLoading && !isAuthenticated) {
    return { kind: 'hidden' }
  }

  if (!isAuthenticated) {
    return { kind: 'guest_cta', label: 'سجّل كخريج لحساب توافقك', to: '/login' }
  }

  return { kind: 'complete_profile_cta', label: 'أكمل ملفك لحساب التوافق', to: '/portfolio' }
}
