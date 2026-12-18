import React from 'react'
import type { VideoCVInfo } from '../../types'
import { getEmbedVideoInfo, getVideoSourceUrl } from '../../utils/video'

interface PortfolioVideoSidebarCardProps {
  videoInfo: VideoCVInfo
  completionPercent: number
  techSkillsCount: number
  projectsCount: number
  verifiedProjectsCount: number
  hasUploadedVideo: boolean
  isDeletingVideo: boolean
  onOpenVideoModal: () => void
  onDeleteVideo: () => Promise<void>
}

export const PortfolioVideoSidebarCard: React.FC<PortfolioVideoSidebarCardProps> = ({
  videoInfo,
  completionPercent,
  techSkillsCount,
  projectsCount,
  verifiedProjectsCount,
  hasUploadedVideo,
  isDeletingVideo,
  onOpenVideoModal,
  onDeleteVideo,
}) => {
  return (
    <div className="lg:col-span-4 space-y-6">
      {/* 3. الفيديو التعريفي المهني */}
      <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl p-6 border border-[#E8DEC8] dark:border-slate-800 shadow-sm transition-all">
        <div className="flex items-center justify-between pb-3.5 border-b border-[#E8DEC8]/60 dark:border-slate-800 mb-4">
          <h2 className="text-[15px] font-black text-[#0F172A] dark:text-white">3. الفيديو التعريفي المهني</h2>
          <span
            className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
              hasUploadedVideo && videoInfo.video_verified
                ? 'text-[#0284C7] dark:text-sky-300 bg-[#E0F2FE] dark:bg-sky-950/60 border-[#BAE6FD] dark:border-sky-800'
                : hasUploadedVideo
                  ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800'
                  : 'text-[#64748B] dark:text-slate-400 bg-[#FAF7F2] dark:bg-slate-800 border-[#E8DEC8] dark:border-slate-700'
            }`}
          >
            {hasUploadedVideo && videoInfo.video_verified
              ? 'معتمد وموثق ✓'
              : hasUploadedVideo
                ? 'مرفق (رابط خارجي)'
                : 'اختياري — لم يُرفق بعد'}
          </span>
        </div>

        {/* Video Player Card Preview */}
        {videoInfo.video_cv_url ? (
          <div className="w-full aspect-video rounded-2xl bg-black overflow-hidden mb-4 shadow-md border border-[#E8DEC8] dark:border-slate-800">
            {(() => {
              const embedInfo = getEmbedVideoInfo(videoInfo.video_cv_url)
              if (embedInfo?.type === 'iframe') {
                return (
                  <iframe
                    src={embedInfo.src}
                    title="الفيديو التعريفي Video CV"
                    className="w-full h-full border-0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                  />
                )
              }
              return (
                <video
                  controls
                  className="w-full h-full object-cover"
                  src={embedInfo?.src || getVideoSourceUrl(videoInfo.video_cv_url)}
                >
                  متصفحك لا يدعم تشغيل الفيديو.
                </video>
              )
            })()}
          </div>
        ) : (
          <div className="w-full aspect-video rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 flex flex-col items-center justify-center relative overflow-hidden mb-4 shadow-inner text-white text-center p-4 border border-slate-700/50">
            <div className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center mb-2 backdrop-blur-xs">
              <div className="w-0 h-0 border-y-8 border-y-transparent border-e-12 border-e-white me-1" />
            </div>
            <span className="text-[12px] font-bold">فيديو تعريفي احترافي (60 - 90 ثانية)</span>
            <span className="text-[10px] text-slate-300 mt-1">
              لم يتم رفع فيديو تعريفي بعد • اضغط للتحديث والرفع
            </span>
          </div>
        )}

        {/* Video Info Meta */}
        <div className="space-y-2.5 text-[12px] text-[#475569] dark:text-slate-300 mb-4">
          <div className="flex justify-between items-center py-1 border-b border-[#E8DEC8]/60 dark:border-slate-800">
            <span className="font-bold text-[#0F172A] dark:text-white">مستوى الخصوصية:</span>
            <span className="font-semibold text-[#0284C7] dark:text-sky-300">
              {videoInfo.video_visibility === 'PUBLIC'
                ? 'عام للجميع'
                : videoInfo.video_visibility === 'COMPANIES_ONLY'
                ? 'للشركات المعتمدة فقط'
                : 'خاص'}
            </span>
          </div>
          <div className="flex justify-between items-center py-1 border-b border-[#E8DEC8]/60 dark:border-slate-800">
            <span className="font-bold text-[#0F172A] dark:text-white">حالة الاعتماد والأثر:</span>
            <span className="font-semibold text-[#0284C7] dark:text-sky-300">اختياري للعرض (0% أثر في الدرجة)</span>
          </div>
        </div>

        <div className="space-y-2">
          <button
            type="button"
            onClick={onOpenVideoModal}
            className="w-full h-11 bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] hover:opacity-95 text-white font-bold text-[12px] rounded-xl transition shadow-sm cursor-pointer flex items-center justify-center gap-2"
          >
            <span>{videoInfo.video_cv_url ? '🎥 تغيير الفيديو أو تعديل الخصوصية' : '➕ رفع فيديو تعريفي جديد (Video CV)'}</span>
          </button>

          {videoInfo.video_cv_url && (
            <button
              type="button"
              disabled={isDeletingVideo}
              onClick={onDeleteVideo}
              className="w-full py-2.5 px-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-950/70 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-300 font-bold text-[12px] transition cursor-pointer disabled:opacity-50"
            >
              {isDeletingVideo ? 'جاري حذف الفيديو...' : '🗑️ حذف الفيديو التعريفي نهائياً'}
            </button>
          )}
        </div>
      </div>

      {/* 4. مؤشر اكتمال الملف المهني */}
      <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl rounded-3xl p-6 border border-[#E8DEC8] dark:border-slate-800 shadow-sm transition-all">
        <div className="flex items-center justify-between pb-3.5 border-b border-[#E8DEC8]/60 dark:border-slate-800 mb-4">
          <h2 className="text-[15px] font-black text-[#0F172A] dark:text-white">مؤشر اكتمال الملف المهني</h2>
          <span className="text-[16px] font-black font-['Plus_Jakarta_Sans'] text-[#0284C7] dark:text-sky-400">
            <bdi dir="ltr">{completionPercent}%</bdi>
          </span>
        </div>

        {/* Progress Bar */}
        <div className="w-full bg-[#FAF7F2] dark:bg-slate-800 h-2.5 rounded-full overflow-hidden mb-4 border border-[#E8DEC8]/60 dark:border-slate-700">
          <div
            className="bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] h-full rounded-full transition-all duration-500"
            style={{ width: `${completionPercent}%` }}
          />
        </div>

        <p className="text-[11px] text-[#64748B] dark:text-slate-400 leading-relaxed mb-3">
          {completionPercent >= 85
            ? 'ملفك المهني مكتمل وجاهز لخوارزمية المطابقة الموزونة لدى الشركات المعتمدة.'
            : completionPercent >= 50
            ? 'مستوى جيد! أضف المزيد من المهارات التقنية أو مشروعاً موثقاً برابط لرفع جاهزيتك.'
            : 'استكمل بيانات ملفك وأضف مهاراتك التقنية ومشاريعك الموثقة لتحسين فرص ترشيحك.'}
        </p>

        <div className="space-y-2 text-[11px] font-medium text-[#475569] dark:text-slate-300">
          <div className="flex items-center gap-2">
            <span className={`font-bold ${techSkillsCount > 0 ? 'text-[#0284C7] dark:text-sky-400' : 'text-amber-500'}`}>
              {techSkillsCount > 0 ? '✓' : '•'}
            </span>
            <span>المهارات التقنية: {techSkillsCount} مهارة مسجلة</span>
          </div>
          <div className="flex items-center gap-2">
            <span className={`font-bold ${verifiedProjectsCount > 0 ? 'text-[#0284C7] dark:text-sky-400' : 'text-amber-500'}`}>
              {verifiedProjectsCount > 0 ? '✓' : '•'}
            </span>
            <span>
              المشاريع المنجزة: {projectsCount} ({verifiedProjectsCount} موثق برابط)
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className={`font-bold ${hasUploadedVideo ? 'text-[#0284C7] dark:text-sky-400' : 'text-slate-400'}`}>
              {hasUploadedVideo ? '✓' : '○'}
            </span>
            <span>
              {!hasUploadedVideo
                ? 'الفيديو التعريفي: لم يُضف بعد (اختياري للعرض فقط)'
                : videoInfo.video_visibility === 'PRIVATE'
                ? 'الفيديو التعريفي: مرفوع (بوضع خاص PRIVATE)'
                : videoInfo.video_visibility === 'PUBLIC'
                ? 'الفيديو التعريفي: مرفوع ومتاح للجميع (PUBLIC)'
                : 'الفيديو التعريفي: مرفوع ومتاح للشركات المعتمدة'}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
