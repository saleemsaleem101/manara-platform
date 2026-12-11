import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Navbar } from '../components/Navbar'
import { useProfile } from '../context/ProfileContext'
import { useTheme } from '../context/ThemeContext'
import { api } from '../services/api'
import { validatePassword } from '../utils/validators'
import { getErrorMessage } from '../types'

export const AccountSettingsPage: React.FC = () => {
  const { profile, role, logout } = useProfile()
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPasswords, setShowPasswords] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [feedback, setFeedback] = useState<{ msg: string; type: 'success' | 'error' } | null>(null)

  const pwdValidation = validatePassword(newPassword)
  const passwordsMatch = Boolean(newPassword) && newPassword === confirmPassword

  const roleArabic =
    role === 'COMPANY'
      ? 'حساب شركة / جهة توظيف'
      : role === 'ADMIN'
      ? 'مدير النظام'
      : 'حساب خريج'

  const quickManagePath =
    role === 'COMPANY' ? '/company/profile' : role === 'ADMIN' ? '/admin' : '/profile/edit'

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFeedback(null)
    if (!currentPassword.trim()) {
      setFeedback({ msg: 'يرجى إدخال كلمة المرور الحالية.', type: 'error' })
      return
    }
    if (!pwdValidation.isValid) {
      setFeedback({ msg: pwdValidation.errorMessage || 'كلمة المرور الجديدة لا تستوفي الشروط الأمنية.', type: 'error' })
      return
    }
    if (!passwordsMatch) {
      setFeedback({ msg: 'كلمة المرور الجديدة وتأكيدها غير متطابقين.', type: 'error' })
      return
    }

    try {
      setIsSaving(true)
      const res = await api.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setFeedback({
        msg: res.message || 'تم تحديث كلمة المرور بنجاح وتحديث رمز جلستك.',
        type: 'success',
      })
    } catch (err) {
      setFeedback({ msg: getErrorMessage(err, 'تعذر تغيير كلمة المرور.'), type: 'error' })
    } finally {
      setIsSaving(false)
    }
  }

  const handleLogoutClick = async () => {
    try {
      setIsLoggingOut(true)
      await logout()
      navigate('/login')
    } finally {
      setIsLoggingOut(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#FDFBF7] dark:bg-[#0B1120] font-['Cairo'] text-[#0F172A] dark:text-slate-100 flex flex-col transition-colors duration-300" dir="rtl">
      <Navbar />

      <main className="max-w-4xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 space-y-6 flex-1">
        {/* Header Card */}
        <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl p-6 sm:p-8 border border-[#E8DEC8] dark:border-slate-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="inline-block px-3 py-1 rounded-full bg-[#E0F2FE] dark:bg-sky-950/60 border border-[#BAE6FD] dark:border-sky-800 text-[#0284C7] dark:text-[#38BDF8] text-[11px] font-black mb-2">
              إعدادات الحساب والأمان (6.9.3)
            </span>
            <h1 className="text-xl sm:text-2xl font-black text-[#0F172A] dark:text-white">
              إعدادات الحساب وتسجيل الخروج
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400 mt-1">
              إدارة كلمة المرور، تفضيلات العرض، والتحكم بجلسة الدخول النشطة في منصة منارة.
            </p>
          </div>
          <Link
            to={quickManagePath}
            className="px-4 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-slate-800 border border-[#E8DEC8] dark:border-slate-700 text-xs font-black hover:border-[#38BDF8] transition self-start sm:self-center"
          >
            {role === 'COMPANY' ? 'تعديل ملف المنشأة' : role === 'ADMIN' ? 'لوحة الإدارة' : 'تعديل الملف المهني'} ←
          </Link>
        </div>

        {/* Account Summary */}
        <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl p-6 border border-[#E8DEC8] dark:border-slate-800 shadow-sm space-y-4">
          <h2 className="text-base font-black text-[#0F172A] dark:text-white border-b border-[#E8DEC8]/70 dark:border-slate-800 pb-3">
            بيانات الحساب المسجّلة
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="p-3.5 rounded-2xl bg-[#FAF7F2] dark:bg-slate-800/60 border border-[#E8DEC8] dark:border-slate-700">
              <span className="text-[#64748B] dark:text-slate-400 block mb-1 font-semibold">الاسم المعروض</span>
              <span className="font-black text-sm">{profile.name || 'مستخدم منارة'}</span>
            </div>
            <div className="p-3.5 rounded-2xl bg-[#FAF7F2] dark:bg-slate-800/60 border border-[#E8DEC8] dark:border-slate-700">
              <span className="text-[#64748B] dark:text-slate-400 block mb-1 font-semibold">البريد الإلكتروني</span>
              <span className="font-bold font-mono break-all"><bdi dir="ltr">{profile.email || '—'}</bdi></span>
            </div>
            <div className="p-3.5 rounded-2xl bg-[#FAF7F2] dark:bg-slate-800/60 border border-[#E8DEC8] dark:border-slate-700">
              <span className="text-[#64748B] dark:text-slate-400 block mb-1 font-semibold">نوع الصلاحية</span>
              <span className="font-black text-[#0284C7] dark:text-[#38BDF8]">{roleArabic}</span>
            </div>
          </div>
        </div>

        {/* Change Password Form */}
        <form
          onSubmit={handlePasswordSubmit}
          className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl p-6 border border-[#E8DEC8] dark:border-slate-800 shadow-sm space-y-5"
        >
          <div className="flex items-center justify-between border-b border-[#E8DEC8]/70 dark:border-slate-800 pb-3">
            <h2 className="text-base font-black text-[#0F172A] dark:text-white">
              تغيير كلمة المرور
            </h2>
            <button
              type="button"
              onClick={() => setShowPasswords((v) => !v)}
              className="text-xs font-bold text-[#0284C7] dark:text-[#38BDF8] hover:underline cursor-pointer"
            >
              {showPasswords ? 'إخفاء الأحرف' : 'إظهار الأحرف'}
            </button>
          </div>

          {feedback && (
            <div
              className={`p-3.5 rounded-2xl border text-xs font-bold ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800'
                  : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-200 border-rose-200 dark:border-rose-800'
              }`}
            >
              {feedback.msg}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold mb-1.5">كلمة المرور الحالية *</label>
              <input
                type={showPasswords ? 'text' : 'password'}
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-xs font-semibold focus:outline-none focus:border-[#38BDF8]"
                dir="ltr"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1.5">كلمة المرور الجديدة *</label>
              <input
                type={showPasswords ? 'text' : 'password'}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-xs font-semibold focus:outline-none focus:border-[#38BDF8]"
                dir="ltr"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1.5">تأكيد كلمة المرور الجديدة *</label>
              <input
                type={showPasswords ? 'text' : 'password'}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-xs font-semibold focus:outline-none focus:border-[#38BDF8]"
                dir="ltr"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-3 text-[11px] font-bold text-[#64748B] dark:text-slate-400">
            <span className={pwdValidation.hasMinLength ? 'text-emerald-600 dark:text-emerald-400' : ''}>
              {pwdValidation.hasMinLength ? '✓' : '•'} 8 أحرف على الأقل
            </span>
            <span className={pwdValidation.hasLetter && pwdValidation.hasNumber ? 'text-emerald-600 dark:text-emerald-400' : ''}>
              {pwdValidation.hasLetter && pwdValidation.hasNumber ? '✓' : '•'} أحرف وأرقام معاً
            </span>
            <span className={passwordsMatch ? 'text-emerald-600 dark:text-emerald-400' : ''}>
              {passwordsMatch ? '✓' : '•'} تطابق كلمة المرور الجديدة
            </span>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isSaving}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] text-white font-black text-xs shadow-sm hover:brightness-105 transition cursor-pointer disabled:opacity-60"
            >
              {isSaving ? 'جاري التحديث...' : 'حفظ كلمة المرور الجديدة'}
            </button>
          </div>
        </form>

        {/* Preferences & Logout */}
        <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl p-6 border border-[#E8DEC8] dark:border-slate-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-black text-[#0F172A] dark:text-white">المظهر العام وإدارة الجلسة</h2>
            <p className="text-xs text-[#64748B] dark:text-slate-400">
              المظهر الحالي: <span className="font-bold text-[#0F172A] dark:text-white">{theme === 'dark' ? 'الوضع الداكن' : 'الوضع الفاتح'}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={toggleTheme}
              className="px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-xs font-black hover:border-[#38BDF8] transition cursor-pointer"
            >
              {theme === 'dark' ? '☀️ التبديل للوضع الفاتح' : '🌙 التبديل للوضع الداكن'}
            </button>
            <button
              type="button"
              disabled={isLoggingOut}
              onClick={handleLogoutClick}
              className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black shadow-sm transition cursor-pointer flex items-center gap-2 disabled:opacity-60"
            >
              <span>🚪</span>
              <span>{isLoggingOut ? 'جاري إنهاء الجلسة...' : 'تسجيل الخروج من الحساب'}</span>
            </button>
          </div>
        </div>
      </main>
    </div>
  )
}

export default AccountSettingsPage
