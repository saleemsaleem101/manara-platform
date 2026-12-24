import React from 'react'
import { MAX_BIO_WORDS } from '../../utils/validators'

interface ProfileBioResumeSectionProps {
  bio: string
  wordCount: number
  onBioChange: (bio: string) => void
}

export const ProfileBioResumeSection: React.FC<ProfileBioResumeSectionProps> = ({
  bio,
  wordCount,
  onBioChange,
}) => {
  const isOverLimit = wordCount > MAX_BIO_WORDS

  return (
    <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl border border-[#E8DEC8] dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-4 transition-all">
      <div className="flex items-center justify-between border-b border-[#E8DEC8]/60 dark:border-slate-800 pb-3.5">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[#0284C7]" />
          <h2 className="text-[15px] font-black text-[#0F172A] dark:text-white">
            3. النبذة التعريفية والهدف الوظيفي
            <span className="ms-1.5 text-[11px] font-semibold text-[#64748B] dark:text-slate-400">(اختياري)</span>
          </h2>
        </div>
        <span
          className={`px-3 py-1 rounded-lg border text-[11px] font-bold font-mono transition ${
            isOverLimit
              ? 'bg-rose-50 dark:bg-rose-950/60 border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300'
              : 'bg-[#FAF7F2] dark:bg-slate-800 border-[#E8DEC8] dark:border-slate-700 text-[#475569] dark:text-slate-300'
          }`}
        >
          <bdi dir="ltr">{wordCount}</bdi> / {MAX_BIO_WORDS} كلمة
        </span>
      </div>

      <textarea
        rows={4}
        id="input-bio"
        value={bio}
        onChange={(e) => onBioChange(e.target.value)}
        aria-invalid={isOverLimit}
        className={`w-full p-4 rounded-xl border bg-[#FAF7F2] dark:bg-slate-800 text-[13px] text-[#0F172A] dark:text-white leading-relaxed focus:outline-none transition ${
          isOverLimit
            ? 'border-rose-400 dark:border-rose-600 focus:border-rose-500'
            : 'border-[#E8DEC8] dark:border-slate-700 focus:border-[#38BDF8]'
        }`}
        placeholder="اكتب نبذة مختصرة عن مهاراتك وشغفك وأهدافك الوظيفية (حتى 150 كلمة)..."
      />
      {isOverLimit && (
        <p className="text-xs font-bold text-rose-700 dark:text-rose-300 text-start">
          ⚠️ تجاوزت النبذة التعريفية الحد الأقصى المسموح ({MAX_BIO_WORDS} كلمة) بمقدار{' '}
          <bdi dir="ltr">{wordCount - MAX_BIO_WORDS}</bdi> كلمة. يرجى الاختصار قبل الحفظ.
        </p>
      )}
    </div>
  )
}
