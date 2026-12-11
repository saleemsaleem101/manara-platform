import React, { Suspense, lazy } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { ProfileProvider, useProfile } from './context/ProfileContext'

// شاشة تحميل أنيقة متوافقة مع تصميم منارة أثناء تحميل الحزم الجزئية (Code-Splitting Fallback)
const PageLoadingFallback: React.FC = () => (
  <div className="min-h-screen bg-[#FDFBF7] dark:bg-[#0B1120] flex items-center justify-center p-6 transition-colors" dir="rtl">
    <div className="flex flex-col items-center gap-3">
      <span className="w-8 h-8 border-3 border-[#0284C7] border-t-transparent rounded-full animate-spin" />
      <span className="text-xs font-bold text-[#64748B] dark:text-slate-400">جاري تحميل الصفحة...</span>
    </div>
  </div>
)

// استيراد الصفحات بتقنية التحميل الكسول (Dynamic Lazy Loading & Code-Splitting)
// Core & Auth
const LandingPage = lazy(() => import('./pages/LandingPage').then(m => ({ default: m.LandingPage })))
const RegisterPage = lazy(() => import('./pages/RegisterPage').then(m => ({ default: m.RegisterPage })))
const CompanyRegisterPage = lazy(() => import('./pages/CompanyRegisterPage').then(m => ({ default: m.CompanyRegisterPage })))
const LoginPage = lazy(() => import('./pages/LoginPage').then(m => ({ default: m.LoginPage })))
const VerifyEmailPage = lazy(() => import('./pages/VerifyEmailPage').then(m => ({ default: m.VerifyEmailPage })))
const AuthPasswordResetRequestPage = lazy(() => import('./pages/AuthPasswordResetRequestPage').then(m => ({ default: m.AuthPasswordResetRequestPage })))
const AuthPasswordResetConfirmPage = lazy(() => import('./pages/AuthPasswordResetConfirmPage').then(m => ({ default: m.AuthPasswordResetConfirmPage })))
const NotFoundPage = lazy(() => import('./pages/NotFoundPage').then(m => ({ default: m.NotFoundPage })))

// Graduate Suite
const ProfileViewPage = lazy(() => import('./pages/ProfileViewPage').then(m => ({ default: m.ProfileViewPage })))
const ProfileEditPage = lazy(() => import('./pages/ProfileEditPage').then(m => ({ default: m.ProfileEditPage })))
const SkillsPortfolioPage = lazy(() => import('./pages/SkillsPortfolioPage').then(m => ({ default: m.SkillsPortfolioPage })))
const JobsBrowsePage = lazy(() => import('./pages/JobsBrowsePage').then(m => ({ default: m.JobsBrowsePage })))
const JobDetailsApplyPage = lazy(() => import('./pages/JobDetailsApplyPage').then(m => ({ default: m.JobDetailsApplyPage })))
const ApplicationsTrackingPage = lazy(() => import('./pages/ApplicationsTrackingPage').then(m => ({ default: m.ApplicationsTrackingPage })))

// Company Suite
const CompanyVerificationStatusPage = lazy(() => import('./pages/CompanyVerificationStatusPage').then(m => ({ default: m.CompanyVerificationStatusPage })))
const CompanyProfilePage = lazy(() => import('./pages/CompanyProfilePage').then(m => ({ default: m.CompanyProfilePage })))
const CompanyJobsPage = lazy(() => import('./pages/CompanyJobsPage').then(m => ({ default: m.CompanyJobsPage })))
const JobPostPage = lazy(() => import('./pages/JobPostPage').then(m => ({ default: m.JobPostPage })))
const CompanyApplicantsMatchingPage = lazy(() => import('./pages/CompanyApplicantsMatchingPage').then(m => ({ default: m.CompanyApplicantsMatchingPage })))
const CompanyCandidateProfilePage = lazy(() => import('./pages/CompanyCandidateProfilePage').then(m => ({ default: m.CompanyCandidateProfilePage })))
const CompanyGraduatesBrowsePage = lazy(() => import('./pages/CompanyGraduatesBrowsePage').then(m => ({ default: m.CompanyGraduatesBrowsePage })))

// Admin Suite
const AdminDashboardReportsPage = lazy(() => import('./pages/AdminDashboardReportsPage').then(m => ({ default: m.AdminDashboardReportsPage })))
const AdminUsersManagementPage = lazy(() => import('./pages/AdminUsersManagementPage').then(m => ({ default: m.AdminUsersManagementPage })))
const AdminJobsManagementPage = lazy(() => import('./pages/AdminJobsManagementPage').then(m => ({ default: m.AdminJobsManagementPage })))
const AdminTaxonomyManagementPage = lazy(() => import('./pages/AdminTaxonomyManagementPage').then(m => ({ default: m.AdminTaxonomyManagementPage })))

// Shared
const NotificationsCenterPage = lazy(() => import('./pages/NotificationsCenterPage').then(m => ({ default: m.NotificationsCenterPage })))
const AccountSettingsPage = lazy(() => import('./pages/AccountSettingsPage').then(m => ({ default: m.AccountSettingsPage })))

interface RoleRouteProps {
  children: React.ReactNode
  allowedRoles: ('GRADUATE' | 'COMPANY' | 'ADMIN')[]
}

/**
 * حماية المسارات وفق الدور ونوع الحساب بدقة تامة (FR-03 & NFR-02)
 * الخريج للخريج فقط، الشركة للشركة فقط، والأدمن لإدارة النظام فقط.
 */
function RoleRoute({ children, allowedRoles }: RoleRouteProps) {
  const { isAuthenticated, isLoading, role } = useProfile()

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#FDFBF7] dark:bg-[#0B1120] flex items-center justify-center transition-colors">
        <div className="flex flex-col items-center gap-3">
          <span className="w-8 h-8 border-3 border-[#0284C7] border-t-transparent rounded-full animate-spin" />
          <span className="text-xs font-bold text-[#64748B] dark:text-slate-400">جاري التحقق من الجلسة والصلاحيات...</span>
        </div>
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  const effectiveRole =
    role ||
    (localStorage.getItem('manarah_user_role') as 'GRADUATE' | 'COMPANY' | 'ADMIN' | null) ||
    'GRADUATE'

  if (!allowedRoles.includes(effectiveRole)) {
    if (effectiveRole === 'ADMIN') return <Navigate to="/admin" replace />
    if (effectiveRole === 'COMPANY') return <Navigate to="/company/jobs" replace />
    return <Navigate to="/profile" replace />
  }

  return <>{children}</>
}

/**
 * منع المستخدم المسجل من زيارة شاشات الدخول والتسجيل وإعادة توجيهه لواجهته الرئيسية
 */
function PublicOnlyRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading, role } = useProfile()

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#FDFBF7] dark:bg-[#0B1120] flex items-center justify-center transition-colors">
        <div className="flex flex-col items-center gap-3">
          <span className="w-8 h-8 border-3 border-[#0284C7] border-t-transparent rounded-full animate-spin" />
          <span className="text-xs font-bold text-[#64748B] dark:text-slate-400">جاري التحقق من الجلسة...</span>
        </div>
      </div>
    )
  }

  if (isAuthenticated) {
    const effectiveRole =
      role ||
      (localStorage.getItem('manarah_user_role') as 'GRADUATE' | 'COMPANY' | 'ADMIN' | null) ||
      'GRADUATE'
    if (effectiveRole === 'ADMIN') return <Navigate to="/admin" replace />
    if (effectiveRole === 'COMPANY') return <Navigate to="/company/jobs" replace />
    return <Navigate to="/profile" replace />
  }
  return <>{children}</>
}

interface ErrorBoundaryProps {
  children: React.ReactNode
}

interface ErrorBoundaryState {
  hasError: boolean
}

class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('ErrorBoundary caught:', error, errorInfo)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FDFBF7] dark:bg-[#0B1120] flex items-center justify-center p-6 text-start font-sans transition-colors" dir="rtl">
          <div className="max-w-[480px] w-full glass-silk-card bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border border-[#E8DEC8] dark:border-slate-800 rounded-3xl p-8 shadow-sm text-center space-y-5">
            <div className="w-16 h-16 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/50 flex items-center justify-center text-3xl mx-auto">
              ⚠️
            </div>
            <h1 className="text-xl font-black text-[#0F172A] dark:text-white">حدث خطأ غير متوقع في الواجهة</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium leading-relaxed">
              واجه التطبيق مشكلة أثناء عرض هذه الصفحة. يمكنك محاولة إعادة التحميل أو العودة للرئيسية.
            </p>
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="flex-1 h-11 rounded-xl bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] hover:from-[#0369A1] hover:to-[#0284C7] text-white font-black text-xs shadow-xs transition cursor-pointer"
              >
                إعادة المحاولة
              </button>
              <a
                href="/"
                className="flex-1 h-11 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 hover:bg-[#E5D7C3]/50 dark:hover:bg-slate-700 text-[#0F172A] dark:text-white font-bold text-xs flex items-center justify-center transition shadow-2xs"
              >
                الصفحة الرئيسية
              </a>
            </div>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

export function App() {
  return (
    <ProfileProvider>
      <Router>
        <ErrorBoundary>
          <Suspense fallback={<PageLoadingFallback />}>
            <Routes>
          {/* 00: الصفحة التعريفية الرئيسية */}
          <Route path="/" element={<LandingPage />} />

          {/* مصادقة عامة */}
          <Route
            path="/register"
            element={
              <PublicOnlyRoute>
                <RegisterPage />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/company/register"
            element={
              <PublicOnlyRoute>
                <CompanyRegisterPage />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/login"
            element={
              <PublicOnlyRoute>
                <LoginPage />
              </PublicOnlyRoute>
            }
          />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/forgot-password" element={<AuthPasswordResetRequestPage />} />
          <Route path="/reset-password" element={<AuthPasswordResetConfirmPage />} />
          <Route path="/password-reset" element={<AuthPasswordResetConfirmPage />} />
          <Route path="/password-reset-request" element={<AuthPasswordResetRequestPage />} />
          <Route path="/company/applicants" element={<Navigate to="/company/jobs" replace />} />
          <Route path="/admin/dashboard" element={<Navigate to="/admin" replace />} />
          <Route path="/admin-dashboard" element={<Navigate to="/admin" replace />} />
          <Route path="/admin-panel" element={<Navigate to="/admin" replace />} />
          <Route path="/admin-panel/*" element={<Navigate to="/admin" replace />} />

          {/* منظومة الخريج (07 - 12) - للخريج فقط */}
          <Route
            path="/profile"
            element={
              <RoleRoute allowedRoles={['GRADUATE']}>
                <ProfileViewPage />
              </RoleRoute>
            }
          />
          <Route
            path="/profile/edit"
            element={
              <RoleRoute allowedRoles={['GRADUATE']}>
                <ProfileEditPage />
              </RoleRoute>
            }
          />
          <Route
            path="/portfolio"
            element={
              <RoleRoute allowedRoles={['GRADUATE']}>
                <SkillsPortfolioPage />
              </RoleRoute>
            }
          />
          <Route path="/jobs" element={<JobsBrowsePage />} />
          <Route path="/jobs/:id" element={<JobDetailsApplyPage />} />
          <Route
            path="/applications"
            element={
              <RoleRoute allowedRoles={['GRADUATE']}>
                <ApplicationsTrackingPage />
              </RoleRoute>
            }
          />

          {/* منظومة الشركة (16 - 21) - للشركة فقط */}
          <Route
            path="/company/status"
            element={
              <RoleRoute allowedRoles={['COMPANY']}>
                <CompanyVerificationStatusPage />
              </RoleRoute>
            }
          />
          <Route
            path="/company/profile"
            element={
              <RoleRoute allowedRoles={['COMPANY']}>
                <CompanyProfilePage />
              </RoleRoute>
            }
          />
          <Route
            path="/company/jobs"
            element={
              <RoleRoute allowedRoles={['COMPANY']}>
                <CompanyJobsPage />
              </RoleRoute>
            }
          />
          <Route
            path="/company/jobs/new"
            element={
              <RoleRoute allowedRoles={['COMPANY']}>
                <JobPostPage />
              </RoleRoute>
            }
          />
          <Route
            path="/company/jobs/:id/edit"
            element={
              <RoleRoute allowedRoles={['COMPANY']}>
                <JobPostPage />
              </RoleRoute>
            }
          />
          <Route
            path="/company/jobs/:id/applicants"
            element={
              <RoleRoute allowedRoles={['COMPANY']}>
                <CompanyApplicantsMatchingPage />
              </RoleRoute>
            }
          />
          <Route
            path="/company/applications/:id"
            element={
              <RoleRoute allowedRoles={['COMPANY']}>
                <CompanyCandidateProfilePage />
              </RoleRoute>
            }
          />
          <Route
            path="/company/graduates"
            element={
              <RoleRoute allowedRoles={['COMPANY']}>
                <CompanyGraduatesBrowsePage />
              </RoleRoute>
            }
          />

          {/* منظومة الأدمن (22 - 24) - للأدمن فقط */}
          <Route
            path="/admin"
            element={
              <RoleRoute allowedRoles={['ADMIN']}>
                <AdminDashboardReportsPage />
              </RoleRoute>
            }
          />
          <Route
            path="/admin/users"
            element={
              <RoleRoute allowedRoles={['ADMIN']}>
                <AdminUsersManagementPage />
              </RoleRoute>
            }
          />
          <Route
            path="/admin/jobs"
            element={
              <RoleRoute allowedRoles={['ADMIN']}>
                <AdminJobsManagementPage />
              </RoleRoute>
            }
          />
          <Route
            path="/admin/skills"
            element={
              <RoleRoute allowedRoles={['ADMIN']}>
                <AdminTaxonomyManagementPage />
              </RoleRoute>
            }
          />

          {/* مركز الإشعارات وإعدادات الحساب (14 / 6.9.3) - لجميع الأدوار */}
          <Route
            path="/notifications"
            element={
              <RoleRoute allowedRoles={['GRADUATE', 'COMPANY', 'ADMIN']}>
                <NotificationsCenterPage />
              </RoleRoute>
            }
          />
          <Route
            path="/settings"
            element={
              <RoleRoute allowedRoles={['GRADUATE', 'COMPANY', 'ADMIN']}>
                <AccountSettingsPage />
              </RoleRoute>
            }
          />

          {/* مسار عام غير موجود */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
          </Suspense>
        </ErrorBoundary>
      </Router>
    </ProfileProvider>
  )
}

export default App
