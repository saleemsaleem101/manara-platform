import React from 'react'
import { YEMEN_CITIES, isCustomOptionValue } from '../../utils/universities'

interface ProfilePersonalSectionProps {
  name: string
  email: string
  phone: string
  city: string
  profileImagePreview: string
  photoUploading: boolean
  onFieldChange: (field: 'name' | 'phone' | 'city', value: string) => void
  onPhotoUpload: (e: React.ChangeEvent<HTMLInputElement>) => void
  onPhotoDelete: () => void
}

export const ProfilePersonalSection: React.FC<ProfilePersonalSectionProps> = ({
  name,
  email,
  phone,
  city,
  profileImagePreview,
  photoUploading,
  onFieldChange,
  onPhotoUpload,
  onPhotoDelete,
}) => {
  return (
    <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl border border-[#E8DEC8] dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-5 transition-all">
      <div className="flex items-center gap-2 border-b border-[#E8DEC8]/60 dark:border-slate-800 pb-3.5">
        <span className="w-2.5 h-2.5 rounded-full bg-[#0284C7]" />
        <h2 className="text-[15px] font-black text-[#0F172A] dark:text-white">
          1. البيانات الشخصية ومعلومات الاتصال
        </h2>
      </div>

      {/* Profile Photo Upload */}
      <div className="flex flex-wrap items-center gap-4 p-4 rounded-2xl bg-[#FAF7F2] dark:bg-slate-800/70 border border-[#E8DEC8] dark:border-slate-700">
        <div className="w-16 h-16 rounded-2xl overflow-hidden bg-gradient-to-br from-[#0284C7] to-[#38BDF8] text-white flex items-center justify-center font-black text-xl shrink-0 border border-[#BAE6FD]">
          {profileImagePreview ? (
            <img src={profileImagePreview} alt={name || 'صورة الخريج'} className="w-full h-full object-cover" />
          ) : (
            <span>{(name || 'خ').trim().slice(0, 2)}</span>
          )}
        </div>
        <div className="flex-1 min-w-[200px]">
          <div className="text-xs font-black text-[#0F172A] dark:text-white">الصورة الشخصية الرسمية</div>
          <div className="text-[11px] text-[#64748B] dark:text-slate-400 mt-0.5">
            صيغ PNG أو JPG أو WEBP بحد أقصى 5 ميجابايت (تُضغط الصور الكبيرة تلقائياً) — تظهر للشركات المعتمدة
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <label className="px-4 py-2 rounded-xl bg-white dark:bg-slate-900 border border-[#E8DEC8] dark:border-slate-700 hover:border-[#0284C7] text-xs font-black text-[#0284C7] dark:text-sky-300 cursor-pointer transition">
            <span>{photoUploading ? 'جاري المعالجة...' : profileImagePreview ? 'تغيير الصورة' : 'رفع الصورة'}</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              disabled={photoUploading}
              onChange={onPhotoUpload}
              className="hidden"
            />
          </label>
          {profileImagePreview && (
            <button
              type="button"
              disabled={photoUploading}
              onClick={onPhotoDelete}
              className="px-3.5 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-xs font-black text-rose-700 dark:text-rose-300 transition cursor-pointer disabled:opacity-50"
            >
              إزالة الصورة
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div className="text-start">
          <label className="block text-[12px] font-bold text-[#0F172A] dark:text-slate-200 mb-1.5">
            الاسم الكامل (رباعي) *
          </label>
          <input
            type="text"
            required
            id="input-fullname"
            value={name}
            onChange={(e) => onFieldChange('name', e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-[13px] font-bold text-[#0F172A] dark:text-white focus:outline-none focus:border-[#38BDF8] transition"
          />
        </div>

        <div className="text-start">
          <label className="block text-[12px] font-bold text-[#0F172A] dark:text-slate-200 mb-1.5">
            البريد الإلكتروني 🔒
          </label>
          <input
            type="email"
            disabled
            value={email}
            className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2]/60 dark:bg-slate-800/60 text-[13px] font-semibold text-[#64748B] dark:text-slate-400 font-mono cursor-not-allowed"
          />
        </div>

        <div className="text-start">
          <label className="block text-[12px] font-bold text-[#0F172A] dark:text-slate-200 mb-1.5">
            رقم الهاتف / واتساب *
          </label>
          <input
            type="text"
            required
            id="input-phone"
            value={phone}
            onChange={(e) => onFieldChange('phone', e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-[13px] font-semibold text-[#0F172A] dark:text-white font-mono focus:outline-none focus:border-[#38BDF8] transition"
          />
        </div>

        <div className="text-start">
          <label className="block text-[12px] font-bold text-[#0F172A] dark:text-slate-200 mb-1.5">
            المدينة والإقامة الحالية *
          </label>
          <select
            required
            id="input-city"
            value={city}
            onChange={(e) => onFieldChange('city', e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-[13px] font-semibold text-[#0F172A] dark:text-white focus:outline-none focus:border-[#38BDF8] transition"
          >
            <option value="">اختر المدينة</option>
            {YEMEN_CITIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
            <option value="أخرى">أخرى</option>
            {isCustomOptionValue(city, YEMEN_CITIES) && (
              <option value={city}>{city}</option>
            )}
          </select>
        </div>
      </div>
    </div>
  )
}
