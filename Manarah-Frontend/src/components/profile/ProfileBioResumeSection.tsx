import React from 'react'
import { MAX_BIO_WORDS } from '../../utils/validators'

interface ProfileBioResumeSectionProps {
  bio: string
  wordCount: number
  cvUrl: string
  cvLinkInput: string
  cvBusy: boolean
  onBioChange: (bio: string) => void
  onCvUpload: (e: React.ChangeEvent<HTMLInputElement>) => void
  onCvLinkInputChange: (val: string) => void
  onSaveCvLink: () => void
  onDeleteCv: () => void
}

export const ProfileBioResumeSection: React.FC<ProfileBioResumeSectionProps> = ({
  bio,
  wordCount,
  cvUrl,
  cvLinkInput,
  cvBusy,
  onBioChange,
  onCvUpload,
  onCvLinkInputChange,
  onSaveCvLink,
  onDeleteCv,
}) => {
  const isOverLimit = wordCount > MAX_BIO_WORDS

  return (
    <>
      {/* ================= SECTION 3: BIO & OBJECTIVE ================= */}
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

      {/* ================= SECTION 3B: RESUME / CV UPLOAD (FR-05) ================= */}
      <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl border border-[#E8DEC8] dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-4 transition-all">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8DEC8]/60 dark:border-slate-800 pb-3.5">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#0EA5E9]" />
            <h2 className="text-[15px] font-black text-[#0F172A] dark:text-white">
              السيرة الذاتية (PDF / DOCX أو رابط خارجي)
            </h2>
          </div>
          {cvUrl ? (
            <div className="flex items-center gap-2">
              <a
                href={cvUrl}
                target="_blank"
                rel="noreferrer"
                className="px-3 py-1 rounded-xl bg-[#E0F2FE] dark:bg-sky-950/60 border border-[#BAE6FD] dark:border-sky-800 text-[#0284C7] dark:text-sky-300 text-xs font-black hover:underline"
              >
                عرض السيرة الحالية ↗
              </a>
              <button
                type="button"
                disabled={cvBusy}
                onClick={onDeleteCv}
                className="px-3 py-1 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-600 text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                إزالة
              </button>
            </div>
          ) : (
            <span className="text-[11px] font-bold text-slate-400">لم تُرفق سيرة ذاتية بعد</span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-4">
            <label className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#0284C7] to-[#0EA5E9] hover:from-[#0369A1] hover:to-[#0284C7] text-white text-xs font-black flex items-center justify-center gap-2 cursor-pointer transition shadow-xs">
              <span>📄</span>
              <span>{cvBusy ? 'جاري المعالجة...' : 'رفع ملف سيرة ذاتية (حتى 10 MB)'}</span>
              <input
                type="file"
                accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                disabled={cvBusy}
                onChange={onCvUpload}
                className="hidden"
              />
            </label>
          </div>
          <div className="md:col-span-6">
            <label className="block text-[11px] font-bold text-[#0F172A] dark:text-slate-200 mb-1">
              أو إدخال رابط مباشر للسيرة الذاتية (Google Drive / LinkedIn / PDF URL)
            </label>
            <input
              type="url"
              dir="ltr"
              value={cvLinkInput}
              onChange={(e) => onCvLinkInputChange(e.target.value)}
              placeholder="https://drive.google.com/file/..."
              className="w-full px-3 py-2 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-xs font-medium"
            />
          </div>
          <div className="md:col-span-2">
            <button
              type="button"
              disabled={cvBusy}
              onClick={onSaveCvLink}
              className="w-full py-2.5 px-3 rounded-xl bg-[#FAF7F2] dark:bg-slate-800 border border-[#E8DEC8] dark:border-slate-700 hover:border-[#0284C7] text-[#0284C7] dark:text-sky-300 text-xs font-black cursor-pointer disabled:opacity-50"
            >
              حفظ الرابط
            </button>
          </div>
        </div>
      </div>
    </>
  )
}
