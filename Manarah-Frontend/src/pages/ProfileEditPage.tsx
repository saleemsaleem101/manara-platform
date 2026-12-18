import React, { useState, useEffect, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Navbar } from '../components/Navbar'
import { ProfilePersonalSection } from '../components/profile/ProfilePersonalSection'
import { ProfileQualificationsSection } from '../components/profile/ProfileQualificationsSection'
import { ProfileBioResumeSection } from '../components/profile/ProfileBioResumeSection'
import { ProfileExperiencesSection } from '../components/profile/ProfileExperiencesSection'
import { useProfile } from '../context/ProfileContext'
import { useMajors } from '../hooks/useMajors'
import { api } from '../services/api'
import { validateBioWordCount } from '../utils/validators'
import type { ExperienceItem, QualificationItem, QualificationLevel } from '../types'

export const ProfileEditPage: React.FC = () => {
  const navigate = useNavigate()
  const { profile, updateProfile, refreshProfile } = useProfile()
  const { majors, majorNames } = useMajors()
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current)
    }
  }, [])

  const [form, setForm] = useState({
    name: profile.name,
    email: profile.email,
    phone: profile.phone,
    city: profile.city,
    university: profile.university,
    major: profile.major,
    qualification_level: profile.qualification_level || 'BACHELOR',
    graduationYear: profile.graduationYear,
    gpa: profile.gpa || '',
    experienceYears: profile.experienceYears || '0',
    bio: profile.bio || '',
  })
  const [isDirty, setIsDirty] = useState(false)

  const [experiences, setExperiences] = useState<ExperienceItem[]>([])
  const [expLoading, setExpLoading] = useState(false)
  const [expAdding, setExpAdding] = useState(false)
  const [expUpdating, setExpUpdating] = useState(false)

  const [profileImagePreview, setProfileImagePreview] = useState<string>(profile.profileImage || '')
  const [photoUploading, setPhotoUploading] = useState(false)
  const [cvUrl, setCvUrl] = useState<string>(profile.cvUrl || '')
  const [cvLinkInput, setCvLinkInput] = useState('')
  const [cvBusy, setCvBusy] = useState(false)

  const [qualifications, setQualifications] = useState<QualificationItem[]>([])
  const [qualAdding, setQualAdding] = useState(false)
  const [qualUpdating, setQualUpdating] = useState(false)
  const [qualDeletingId, setQualDeletingId] = useState<number | null>(null)

  const [savedSuccess, setSavedSuccess] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    setProfileImagePreview(profile.profileImage || '')
    setCvUrl(profile.cvUrl || '')
  }, [profile.profileImage, profile.cvUrl])

  // مزامنة حقول النموذج تلقائياً عند وصول بيانات الملف من الخادم مع حماية تعديلات المستخدم الجارية
  useEffect(() => {
    if (isDirty) return
    setForm({
      name: profile.name,
      email: profile.email,
      phone: profile.phone,
      city: profile.city,
      university: profile.university,
      major: profile.major,
      qualification_level: profile.qualification_level || 'BACHELOR',
      graduationYear: profile.graduationYear,
      gpa: profile.gpa || '',
      experienceYears: profile.experienceYears || '0',
      bio: profile.bio || '',
    })
  }, [
    isDirty,
    profile.name,
    profile.email,
    profile.phone,
    profile.city,
    profile.university,
    profile.major,
    profile.qualification_level,
    profile.graduationYear,
    profile.gpa,
    profile.experienceYears,
    profile.bio,
  ])

  useEffect(() => {
    api.getGraduateExperiences()
      .then((list) => setExperiences(list))
      .catch(() => {})
    api.getGraduateQualifications()
      .then((list) => setQualifications(list))
      .catch(() => {})
  }, [])

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (file.size > 5 * 1024 * 1024) {
      setError('حجم الصورة الشخصية يتجاوز الحد المسموح (5 ميجابايت).')
      return
    }
    try {
      setPhotoUploading(true)
      setError('')
      const res = await api.uploadImageWithCloudFallback(file, 'profile')
      setProfileImagePreview(res.image_url)
      await refreshProfile()
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message
      setError(msg || 'فشل رفع الصورة الشخصية.')
    } finally {
      setPhotoUploading(false)
    }
  }

  const handleCvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (file.size > 10 * 1024 * 1024) {
      setError('حجم ملف السيرة الذاتية يتجاوز الحد الأقصى (10 ميجابايت).')
      return
    }
    try {
      setCvBusy(true)
      setError('')
      const res = await api.uploadGraduateCVWithCloudFallback(file)
      setCvUrl(res.cv_url || res.cv_file_url || res.cv_file || '')
      await refreshProfile()
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message
      setError(msg || 'فشل رفع ملف السيرة الذاتية (PDF/DOCX).')
    } finally {
      setCvBusy(false)
    }
  }

  const handleSaveCvLink = async () => {
    const url = cvLinkInput.trim()
    if (!url || (!url.startsWith('http://') && !url.startsWith('https://'))) {
      setError('يرجى إدخال رابط سيرة ذاتية صحيح يبدأ بـ http:// أو https://')
      return
    }
    try {
      setCvBusy(true)
      setError('')
      const res = await api.saveGraduateCVUrl(url)
      setCvUrl(res.cv_url || res.cv_file_url || url)
      setCvLinkInput('')
      await refreshProfile()
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message
      setError(msg || 'تعذّر حفظ رابط السيرة الذاتية.')
    } finally {
      setCvBusy(false)
    }
  }

  const handleDeleteCv = async () => {
    try {
      setCvBusy(true)
      setError('')
      await api.deleteGraduateCV()
      setCvUrl('')
      await refreshProfile()
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message
      setError(msg || 'تعذّر حذف السيرة الذاتية.')
    } finally {
      setCvBusy(false)
    }
  }

  const handleAddQualification = async (payload: Partial<QualificationItem>): Promise<boolean> => {
    if (!payload.university?.trim()) {
      setError('يرجى إدخال اسم الجامعة لإضافة المؤهل الأكاديمي.')
      return false
    }
    try {
      setQualAdding(true)
      setError('')
      const created = await api.createGraduateQualification(payload)
      setQualifications((prev) => [created, ...prev])
      return true
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message
      setError(msg || 'فشل إضافة المؤهل الأكاديمي.')
      return false
    } finally {
      setQualAdding(false)
    }
  }

  const handleUpdateQualification = async (qualId: number, payload: Partial<QualificationItem>): Promise<boolean> => {
    if (!payload.university?.trim()) {
      setError('يرجى إدخال اسم الجامعة لتحديث المؤهل الأكاديمي.')
      return false
    }
    try {
      setQualUpdating(true)
      setError('')
      const updated = await api.updateGraduateQualification(qualId, payload)
      setQualifications((prev) => prev.map((q) => (q.id === updated.id ? updated : q)))
      await refreshProfile()
      return true
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message
      setError(msg || 'فشل تحديث بيانات المؤهل الأكاديمي.')
      return false
    } finally {
      setQualUpdating(false)
    }
  }

  const handleDeleteQualification = async (qualId?: number) => {
    if (!qualId) return
    try {
      setQualDeletingId(qualId)
      await api.deleteGraduateQualification(qualId)
      setQualifications((prev) => prev.filter((q) => q.id !== qualId))
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message
      setError(msg || 'تعذّر حذف المؤهل الأكاديمي.')
    } finally {
      setQualDeletingId(null)
    }
  }

  const handleAddExperience = async (payload: Partial<ExperienceItem>): Promise<boolean> => {
    if (!payload.job_title?.trim() || !payload.company_name?.trim() || (payload.duration_months ?? 0) < 1) {
      setError('يرجى إدخال المسمى واسم الجهة وعدد الأشهر (1 شهر فأكثر) لإضافة الخبرة أو التدريب الميداني.')
      return false
    }
    try {
      setExpAdding(true)
      setError('')
      const created = await api.createGraduateExperience(payload)
      setExperiences((prev) => [created, ...prev])
      return true
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message
      setError(msg || 'فشل إضافة سجل الخبرة أو التدريب الميداني.')
      return false
    } finally {
      setExpAdding(false)
    }
  }

  const handleUpdateExperience = async (expId: number, payload: Partial<ExperienceItem>): Promise<boolean> => {
    if (!payload.job_title?.trim() || !payload.company_name?.trim() || (payload.duration_months ?? 0) < 1) {
      setError('يرجى إدخال المسمى واسم الجهة وعدد الأشهر (1 شهر فأكثر) لتحديث السجل.')
      return false
    }
    try {
      setExpUpdating(true)
      setError('')
      const updated = await api.updateGraduateExperience(expId, payload)
      setExperiences((prev) => prev.map((item) => (item.id === updated.id ? updated : item)))
      await refreshProfile()
      return true
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message
      setError(msg || 'فشل تحديث سجل الخبرة أو التدريب الميداني.')
      return false
    } finally {
      setExpUpdating(false)
    }
  }

  const handleDeleteExperience = async (expId?: number) => {
    if (!expId) return
    try {
      setExpLoading(true)
      await api.deleteGraduateExperience(expId)
      setExperiences((prev) => prev.filter((item) => item.id !== expId))
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message
      setError(msg || 'تعذر حذف السجل المحدد.')
    } finally {
      setExpLoading(false)
    }
  }

  const bioCheck = validateBioWordCount(form.bio)
  const wordCount = bioCheck.wordCount

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!bioCheck.isValid) {
      setError(bioCheck.errorMessage || 'يجب ألا تتجاوز النبذة التعريفية 150 كلمة.')
      return
    }
    setIsSaving(true)
    setError('')
    try {
      await updateProfile(form)
      setIsDirty(false)
      setSavedSuccess(true)
      timeoutRef.current = setTimeout(() => {
        navigate('/profile')
      }, 800)
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message
      setError(msg || 'فشل حفظ وتحديث البيانات الأساسية للخريج.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#FDFBF7] dark:bg-[#0B1120] flex flex-col font-['Cairo'] text-[#0F172A] dark:text-slate-100 transition-colors duration-300" dir="rtl">
      <Navbar />

      <main className="max-w-[1120px] mx-auto w-full px-4 sm:px-6 py-6 space-y-6 flex-1">
        {savedSuccess && (
          <div className="p-4 bg-[#E0F2FE] dark:bg-sky-950/60 border border-[#BAE6FD] dark:border-sky-800 text-[#0284C7] dark:text-sky-300 rounded-2xl text-xs sm:text-sm font-bold flex items-center justify-between shadow-2xs transition-all duration-200">
            <span>✓ تم حفظ وتحديث بيانات الملف المهني بنجاح! جاري تحويلك...</span>
          </div>
        )}

        {error && (
          <div className="p-4 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-300 rounded-2xl text-xs sm:text-sm font-bold flex items-center gap-2 shadow-2xs">
            <span>⚠️</span>
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-6">
          <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl border border-[#E8DEC8] dark:border-slate-800 p-6 sm:p-7 rounded-3xl shadow-sm text-center transition-all">
            <h1 className="text-[18px] sm:text-[20px] font-black text-[#0F172A] dark:text-white">
              تعديل واستكمال البيانات الأساسية للخريج
            </h1>
            <p className="text-[12px] sm:text-[13px] text-[#64748B] dark:text-slate-400 mt-1.5">
              قم بتحديث وتدقيق بياناتك الشخصية والأكاديمية ونبذتك المهنية لزيادة فرص مطابقتك مع الوظائف
            </p>
          </div>

          <ProfilePersonalSection
            name={form.name}
            email={form.email}
            phone={form.phone}
            city={form.city}
            profileImagePreview={profileImagePreview}
            photoUploading={photoUploading}
            onFieldChange={(field, value) => {
              setIsDirty(true)
              setForm((prev) => ({ ...prev, [field]: value }))
            }}
            onPhotoUpload={handlePhotoUpload}
          />

          <ProfileQualificationsSection
            university={form.university}
            major={form.major}
            qualificationLevel={form.qualification_level}
            graduationYear={form.graduationYear}
            gpa={form.gpa}
            experienceYears={form.experienceYears}
            majorNames={majorNames}
            majors={majors}
            qualifications={qualifications}
            qualAdding={qualAdding}
            qualUpdating={qualUpdating}
            qualDeletingId={qualDeletingId}
            onFieldChange={(field, value) => {
              setIsDirty(true)
              setForm((prev) => ({
                ...prev,
                [field]: field === 'qualification_level' ? (value as QualificationLevel) : value,
              }))
            }}
            onAddQualification={handleAddQualification}
            onUpdateQualification={handleUpdateQualification}
            onDeleteQualification={handleDeleteQualification}
          />

          <ProfileBioResumeSection
            bio={form.bio}
            wordCount={wordCount}
            cvUrl={cvUrl}
            cvLinkInput={cvLinkInput}
            cvBusy={cvBusy}
            onBioChange={(val) => {
              setIsDirty(true)
              setForm((prev) => ({ ...prev, bio: val }))
            }}
            onCvUpload={handleCvUpload}
            onCvLinkInputChange={setCvLinkInput}
            onSaveCvLink={handleSaveCvLink}
            onDeleteCv={handleDeleteCv}
          />

          <ProfileExperiencesSection
            experiences={experiences}
            expLoading={expLoading}
            expAdding={expAdding}
            expUpdating={expUpdating}
            onAddExperience={handleAddExperience}
            onUpdateExperience={handleUpdateExperience}
            onDeleteExperience={handleDeleteExperience}
          />

          <div className="flex items-center justify-end gap-3 pt-3 pb-8">
            <button
              type="submit"
              id="submit-save-profile"
              disabled={isSaving}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] hover:from-[#0369A1] hover:to-[#0284C7] disabled:opacity-60 text-white text-[13px] font-black shadow-sm transition transform active:scale-[0.99] cursor-pointer flex items-center gap-2"
            >
              {isSaving ? (
                <>
                  <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>جاري الحفظ في الخادم...</span>
                </>
              ) : (
                <>
                  <span>حفظ البيانات الأساسية</span>
                  <span>✓</span>
                </>
              )}
            </button>
            <Link
              to="/profile"
              className="px-5 py-3 rounded-xl bg-[#FAF7F2] dark:bg-slate-800 border border-[#E8DEC8] dark:border-slate-700 text-[#475569] dark:text-slate-300 text-[12px] font-bold hover:bg-[#E5D7C3]/50 dark:hover:bg-slate-700 transition"
            >
              إلغاء التغييرات
            </Link>
          </div>
        </form>
      </main>
    </div>
  )
}

export default ProfileEditPage
