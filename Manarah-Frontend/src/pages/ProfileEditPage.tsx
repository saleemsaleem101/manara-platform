import React, { useState, useEffect, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Navbar } from '../components/Navbar'
import { useProfile } from '../context/ProfileContext'
import { api } from '../services/api'
import type { ExperienceItem } from '../types'

export const ProfileEditPage: React.FC = () => {
  const navigate = useNavigate()
  const { profile, updateProfile } = useProfile()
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

  // Work Experiences & Field Training (INTERNSHIP) records in months
  const [experiences, setExperiences] = useState<ExperienceItem[]>([])
  const [expLoading, setExpLoading] = useState(false)
  const [expAdding, setExpAdding] = useState(false)
  const [newExpTitle, setNewExpTitle] = useState('')
  const [newExpCompany, setNewExpCompany] = useState('')
  const [newExpType, setNewExpType] = useState<'WORK' | 'INTERNSHIP'>('INTERNSHIP')
  const [newExpMonths, setNewExpMonths] = useState<number>(3)
  const [newExpCertificateUrl, setNewExpCertificateUrl] = useState('')
  const [newExpDesc, setNewExpDesc] = useState('')

  useEffect(() => {
    api.getGraduateExperiences()
      .then((list) => setExperiences(list))
      .catch(() => {})
  }, [])

  const handleAddExperience = async () => {
    if (!newExpTitle.trim() || !newExpCompany.trim() || newExpMonths < 1) {
      setError('يرجى إدخال المسمى واسم الجهة وعدد الأشهر (1 شهر فأكثر) لإضافة الخبرة أو التدريب الميداني.')
      return
    }
    try {
      setExpAdding(true)
      setError('')
      const created = await api.createGraduateExperience({
        job_title: newExpTitle.trim(),
        company_name: newExpCompany.trim(),
        experience_type: newExpType,
        duration_months: Number(newExpMonths),
        certificate_url: newExpCertificateUrl.trim() || undefined,
        description: newExpDesc.trim(),
      })
      setExperiences((prev) => [created, ...prev])
      setNewExpTitle('')
      setNewExpCompany('')
      setNewExpMonths(3)
      setNewExpCertificateUrl('')
      setNewExpDesc('')
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message
      setError(msg || 'فشل إضافة سجل الخبرة أو التدريب الميداني.')
    } finally {
      setExpAdding(false)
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

  const [savedSuccess, setSavedSuccess] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState('')

  const wordCount = form.bio.trim() ? form.bio.trim().split(/\s+/).length : 0

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSaving(true)
    setError('')
    try {
      await updateProfile(form)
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
        {/* Saved Success Toast */}
        {savedSuccess && (
          <div className="p-4 bg-[#E0F2FE] dark:bg-sky-950/60 border border-[#BAE6FD] dark:border-sky-800 text-[#0284C7] dark:text-sky-300 rounded-2xl text-xs sm:text-sm font-bold flex items-center justify-between shadow-2xs transition-all duration-200">
            <span>✓ تم حفظ وتحديث بيانات الملف المهني بنجاح! جاري تحويلك...</span>
          </div>
        )}

        {/* Error Banner */}
        {error && (
          <div className="p-4 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-300 rounded-2xl text-xs sm:text-sm font-bold flex items-center gap-2 shadow-2xs">
            <span>⚠️</span>
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-6">
          {/* ================= TOP ACTION BAR ================= */}
          <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl border border-[#E8DEC8] dark:border-slate-800 p-6 sm:p-7 rounded-3xl shadow-sm text-center transition-all">
            <h1 className="text-[18px] sm:text-[20px] font-black text-[#0F172A] dark:text-white">
              تعديل واستكمال البيانات الأساسية للخريج
            </h1>
            <p className="text-[12px] sm:text-[13px] text-[#64748B] dark:text-slate-400 mt-1.5">
              قم بتحديث وتدقيق بياناتك الشخصية والأكاديمية ونبذتك المهنية لزيادة فرص مطابقتك مع الوظائف
            </p>
          </div>

          {/* ================= SECTION 1: PERSONAL DETAILS ================= */}
          <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl border border-[#E8DEC8] dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-5 transition-all">
            <div className="flex items-center gap-2 border-b border-[#E8DEC8]/60 dark:border-slate-800 pb-3.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#0284C7]" />
              <h2 className="text-[15px] font-black text-[#0F172A] dark:text-white">
                1. البيانات الشخصية ومعلومات الاتصال
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {/* Name */}
              <div className="text-start">
                <label className="block text-[12px] font-bold text-[#0F172A] dark:text-slate-200 mb-1.5">
                  الاسم الكامل (رباعي) *
                </label>
                <input
                  type="text"
                  required
                  id="input-fullname"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-[13px] font-bold text-[#0F172A] dark:text-white focus:outline-none focus:border-[#38BDF8] transition"
                />
              </div>

              {/* Email (Readonly) */}
              <div className="text-start">
                <label className="block text-[12px] font-bold text-[#0F172A] dark:text-slate-200 mb-1.5">
                  البريد الإلكتروني 🔒
                </label>
                <input
                  type="email"
                  disabled
                  value={form.email}
                  className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2]/60 dark:bg-slate-800/60 text-[13px] font-semibold text-[#64748B] dark:text-slate-400 font-mono cursor-not-allowed"
                />
              </div>

              {/* Phone */}
              <div className="text-start">
                <label className="block text-[12px] font-bold text-[#0F172A] dark:text-slate-200 mb-1.5">
                  رقم الهاتف / واتساب *
                </label>
                <input
                  type="text"
                  required
                  id="input-phone"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-[13px] font-semibold text-[#0F172A] dark:text-white font-mono focus:outline-none focus:border-[#38BDF8] transition"
                />
              </div>

              {/* City */}
              <div className="text-start">
                <label className="block text-[12px] font-bold text-[#0F172A] dark:text-slate-200 mb-1.5">
                  المدينة والإقامة الحالية *
                </label>
                <select
                  required
                  id="input-city"
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-[13px] font-semibold text-[#0F172A] dark:text-white focus:outline-none focus:border-[#38BDF8] transition"
                >
                  <option value="">اختر المدينة</option>
                  <option value="صنعاء">صنعاء</option>
                  <option value="عدن">عدن</option>
                  <option value="تعز">تعز</option>
                  <option value="الحديدة">الحديدة</option>
                  <option value="حضرموت (المكلا)">حضرموت (المكلا)</option>
                  <option value="إب">إب</option>
                  <option value="ذمار">ذمار</option>
                  <option value="مأرب">مأرب</option>
                  <option value="أخرى">أخرى</option>
                </select>
              </div>
            </div>
          </div>

          {/* ================= SECTION 2: ACADEMIC QUALIFICATIONS ================= */}
          <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl border border-[#E8DEC8] dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-5 transition-all">
            <div className="flex items-center gap-2 border-b border-[#E8DEC8]/60 dark:border-slate-800 pb-3.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#38BDF8]" />
              <h2 className="text-[15px] font-black text-[#0F172A] dark:text-white">
                2. المؤهل الأكاديمي والجامعة
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="text-start">
                <label className="block text-[12px] font-bold text-[#0F172A] dark:text-slate-200 mb-1.5">الجامعة *</label>
                <select
                  required
                  id="input-university"
                  value={form.university}
                  onChange={(e) => setForm({ ...form, university: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-[13px] font-bold text-[#0F172A] dark:text-white focus:outline-none focus:border-[#38BDF8] transition"
                >
                  <option value="">اختر الجامعة</option>
                  <option value="جامعة صنعاء">جامعة صنعاء</option>
                  <option value="جامعة عدن">جامعة عدن</option>
                  <option value="جامعة تعز">جامعة تعز</option>
                  <option value="جامعة ذمار">جامعة ذمار</option>
                  <option value="جامعة العلوم والتكنولوجيا">جامعة العلوم والتكنولوجيا</option>
                  <option value="الجامعة اللبنانية الدولية">الجامعة اللبنانية الدولية</option>
                  <option value="جامعة سبأ">جامعة سبأ</option>
                  <option value="جامعة إب">جامعة إب</option>
                  <option value="جامعة حضرموت">جامعة حضرموت</option>
                  <option value="أخرى">جامعة أخرى</option>
                </select>
              </div>

              <div className="text-start">
                <label className="block text-[12px] font-bold text-[#0F172A] dark:text-slate-200 mb-1.5">
                  التخصص الأكاديمي *
                </label>
                <select
                  required
                  id="input-major"
                  value={form.major}
                  onChange={(e) => setForm({ ...form, major: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-[13px] font-bold text-[#0F172A] dark:text-white focus:outline-none focus:border-[#38BDF8] transition"
                >
                  <option value="">اختر التخصص الأكاديمي</option>
                  <option value="هندسة البرمجيات">هندسة البرمجيات</option>
                  <option value="علوم الحاسوب">علوم الحاسوب</option>
                  <option value="تقنية المعلومات">تقنية المعلومات</option>
                  <option value="نظم المعلومات الحاسوبية">نظم المعلومات الحاسوبية</option>
                  <option value="الأمن السيبراني">الأمن السيبراني</option>
                  <option value="هندسة الحاسوب">هندسة الحاسوب والشبكات</option>
                  <option value="علوم البيانات">علوم البيانات والتحليل الرقمي</option>
                  <option value="أخرى">تخصص آخر</option>
                  {form.major &&
                    ![
                      'هندسة البرمجيات',
                      'علوم الحاسوب',
                      'تقنية المعلومات',
                      'نظم المعلومات الحاسوبية',
                      'الأمن السيبراني',
                      'هندسة الحاسوب',
                      'علوم البيانات',
                      'أخرى',
                    ].includes(form.major) && (
                      <option value={form.major}>{form.major}</option>
                    )}
                </select>
              </div>
            </div>

            {/* Qualification Degree Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 pt-1">
              <div className="text-start">
                <label className="block text-[12px] font-bold text-[#0F172A] dark:text-slate-200 mb-1.5">المؤهل العلمي *</label>
                <select
                  required
                  id="input-qualification"
                  value={form.qualification_level}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      qualification_level: e.target.value as 'DIPLOMA' | 'BACHELOR' | 'MASTER' | 'DOCTORATE',
                    })
                  }
                  className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-[13px] font-bold text-[#0F172A] dark:text-white focus:outline-none focus:border-[#38BDF8] transition"
                >
                  <option value="DIPLOMA">دبلوم متوسط</option>
                  <option value="BACHELOR">بكالوريوس</option>
                  <option value="MASTER">ماجستير</option>
                  <option value="DOCTORATE">دكتوراه</option>
                </select>
              </div>
              <div className="text-start">
                <label className="block text-[12px] font-bold text-[#0F172A] dark:text-slate-200 mb-1.5">سنة التخرج *</label>
                <select
                  required
                  id="input-gradyear"
                  value={form.graduationYear}
                  onChange={(e) =>
                    setForm({ ...form, graduationYear: parseInt(e.target.value) || 2026 })
                  }
                  className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-[13px] font-bold text-[#0F172A] dark:text-white font-mono focus:outline-none focus:border-[#38BDF8] transition"
                >
                  {[2027, 2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018].map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </select>
              </div>

              <div className="text-start">
                <label className="block text-[12px] font-bold text-[#0F172A] dark:text-slate-200 mb-1.5">
                  المعدل التراكمي (%) *
                </label>
                <input
                  type="number"
                  min="50"
                  max="100"
                  step="0.1"
                  required
                  id="input-gpa"
                  placeholder=""
                  value={form.gpa ? form.gpa.toString().replace(/[^0-9.]/g, '') : ''}
                  onChange={(e) => setForm({ ...form, gpa: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-[13px] font-bold text-[#0F172A] dark:text-white font-mono focus:outline-none focus:border-[#38BDF8] transition"
                />
              </div>

              <div className="text-start">
                <label className="block text-[12px] font-bold text-[#0F172A] dark:text-slate-200 mb-1.5">
                  سنوات الخبرة السابقة (أو 0)
                </label>
                <input
                  type="number"
                  min="0"
                  max="20"
                  required
                  id="input-experience"
                  placeholder="0 للحديث التخرج"
                  value={form.experienceYears}
                  onChange={(e) => setForm({ ...form, experienceYears: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-[13px] font-semibold text-[#0F172A] dark:text-white font-mono focus:outline-none focus:border-[#38BDF8] transition"
                />
              </div>
            </div>
          </div>

          {/* ================= SECTION 3: BIO & OBJECTIVE ================= */}
          <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl border border-[#E8DEC8] dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-4 transition-all">
            <div className="flex items-center justify-between border-b border-[#E8DEC8]/60 dark:border-slate-800 pb-3.5">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#0284C7]" />
                <h2 className="text-[15px] font-black text-[#0F172A] dark:text-white">
                  3. النبذة التعريفية والهدف الوظيفي
                </h2>
              </div>
              <span className="px-3 py-1 rounded-lg bg-[#FAF7F2] dark:bg-slate-800 border border-[#E8DEC8] dark:border-slate-700 text-[#475569] dark:text-slate-300 text-[11px] font-bold font-mono">
                <bdi dir="ltr">{wordCount}</bdi> / 150 كلمة
              </span>
            </div>

            <textarea
              rows={4}
              required
              id="input-bio"
              value={form.bio}
              onChange={(e) => setForm({ ...form, bio: e.target.value })}
              className="w-full p-4 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-[13px] text-[#0F172A] dark:text-white leading-relaxed focus:outline-none focus:border-[#38BDF8] transition"
              placeholder="اكتب نبذة مختصرة عن مهاراتك وشغفك وأهدافك الوظيفية..."
            />
          </div>

          {/* ================= SECTION 4: WORK EXPERIENCE & FIELD TRAINING (MONTHS) ================= */}
          <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl border border-[#E8DEC8] dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-5 transition-all">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8DEC8]/60 dark:border-slate-800 pb-3.5">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                <h2 className="text-[15px] font-black text-[#0F172A] dark:text-white">
                  4. سجلات الخبرة العملية والتدريب الميداني (بالأشهر — FR-05)
                </h2>
              </div>
              <span className="text-[11px] font-bold text-[#0284C7] dark:text-sky-300 bg-[#E0F2FE]/60 dark:bg-sky-950/60 px-3 py-1 rounded-xl border border-[#BAE6FD] dark:border-sky-800">
                تُجمع أشهر العمل + أشهر التدريب الميداني آلياً في المطابقة
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 bg-[#FAF7F2] dark:bg-slate-800/70 p-4 rounded-2xl border border-[#E8DEC8] dark:border-slate-700">
              <div className="sm:col-span-3">
                <label className="block text-[11px] font-bold text-[#0F172A] dark:text-slate-200 mb-1">نوع السجل</label>
                <select
                  value={newExpType}
                  onChange={(e) => setNewExpType(e.target.value as 'WORK' | 'INTERNSHIP')}
                  className="w-full px-3 py-2 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
                >
                  <option value="INTERNSHIP">تدريب ميداني / عملي</option>
                  <option value="WORK">خبرة عمل وظيفية</option>
                </select>
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[11px] font-bold text-[#0F172A] dark:text-slate-200 mb-1">المسمى / البرنامج</label>
                <input
                  type="text"
                  value={newExpTitle}
                  onChange={(e) => setNewExpTitle(e.target.value)}
                  placeholder="مثال: متدرب تطوير ويب"
                  className="w-full px-3 py-2 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[11px] font-bold text-[#0F172A] dark:text-slate-200 mb-1">الجهة / الشركة</label>
                <input
                  type="text"
                  value={newExpCompany}
                  onChange={(e) => setNewExpCompany(e.target.value)}
                  placeholder="مثال: شركة يمن سوفت"
                  className="w-full px-3 py-2 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[11px] font-bold text-[#0F172A] dark:text-slate-200 mb-1">المدة بالأشهر</label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={1}
                    max={240}
                    value={newExpMonths}
                    onChange={(e) => setNewExpMonths(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full px-3 py-2 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono font-bold"
                  />
                  <button
                    type="button"
                    disabled={expAdding}
                    onClick={handleAddExperience}
                    className="px-3.5 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-black shrink-0 cursor-pointer disabled:opacity-60"
                  >
                    {expAdding ? '...' : '+ إضافة'}
                  </button>
                </div>
              </div>
              <div className="sm:col-span-12">
                <label className="block text-[11px] font-bold text-[#0F172A] dark:text-slate-200 mb-1">
                  رابط شهادة التدريب الميداني أو إثبات الخبرة (اختياري — certificate_url)
                </label>
                <input
                  type="url"
                  value={newExpCertificateUrl}
                  onChange={(e) => setNewExpCertificateUrl(e.target.value)}
                  placeholder="https://drive.google.com/... أو رابط الشهادة الموثقة"
                  dir="ltr"
                  className="w-full px-3 py-2 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
                />
              </div>
            </div>

            {experiences.length > 0 && (
              <div className="space-y-2.5">
                {experiences.map((item) => (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-2xl bg-[#FAF7F2] dark:bg-slate-800/80 border border-[#E8DEC8] dark:border-slate-700 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-black text-[#0F172A] dark:text-white">{item.job_title}</span>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold border ${
                          item.experience_type === 'INTERNSHIP'
                            ? 'bg-[#E0F2FE] dark:bg-sky-950/60 text-[#0284C7] dark:text-sky-300 border-[#BAE6FD]'
                            : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200'
                        }`}>
                          {item.experience_type === 'INTERNSHIP' ? 'تدريب ميداني' : 'خبرة عمل'}
                        </span>
                      </div>
                      <span className="text-[11px] text-[#64748B] dark:text-slate-400">
                        {item.company_name} • <bdi dir="ltr">{item.months_count ?? item.duration_months ?? 0} شهر</bdi>
                        {item.certificate_url ? (
                          <>
                            {' • '}
                            <a
                              href={item.certificate_url}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[#0284C7] dark:text-sky-400 font-bold hover:underline"
                            >
                              شهادة موثقة ↗
                            </a>
                          </>
                        ) : null}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={expLoading}
                      onClick={() => handleDeleteExperience(item.id)}
                      className="text-xs font-bold text-rose-600 hover:text-rose-700 px-2.5 py-1 rounded-lg border border-rose-200 dark:border-rose-800 cursor-pointer"
                    >
                      حذف
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* ================= BOTTOM ACTION BUTTONS ================= */}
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
