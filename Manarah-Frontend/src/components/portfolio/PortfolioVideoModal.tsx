import React from 'react'

interface PortfolioVideoModalProps {
  isOpen: boolean
  hasExistingVideo: boolean
  videoFileError: string | null
  videoUploadTab: 'FILE' | 'URL'
  videoUrlInput: string
  videoVisibilityInput: 'PUBLIC' | 'COMPANIES_ONLY' | 'PRIVATE'
  videoDurationSecondsInput: number
  selectedVideoFile: File | null
  uploadProgress: number
  isUploadingVideo: boolean
  isDeletingVideo: boolean
  onTabChange: (tab: 'FILE' | 'URL') => void
  onUrlChange: (url: string) => void
  onVisibilityChange: (visibility: 'PUBLIC' | 'COMPANIES_ONLY' | 'PRIVATE') => void
  onDurationChange: (seconds: number) => void
  onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void
  onClose: () => void
  onSubmit: (e: React.FormEvent) => void
  onDeleteVideo: () => Promise<void>
}

export const PortfolioVideoModal: React.FC<PortfolioVideoModalProps> = ({
  isOpen,
  hasExistingVideo,
  videoFileError,
  videoUploadTab,
  videoUrlInput,
  videoVisibilityInput,
  videoDurationSecondsInput,
  selectedVideoFile,
  uploadProgress,
  isUploadingVideo,
  isDeletingVideo,
  onTabChange,
  onUrlChange,
  onVisibilityChange,
  onDurationChange,
  onFileChange,
  onClose,
  onSubmit,
  onDeleteVideo,
}) => {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-slate-900/60 dark:bg-black/70 backdrop-blur-md z-50 flex justify-center p-2 sm:p-4 overflow-y-auto overscroll-contain">
      <div className="glass-silk-card bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl rounded-2xl sm:rounded-3xl max-w-[560px] w-full p-4 sm:p-7 shadow-2xl border border-[#E8DEC8] dark:border-slate-800 transition-all max-h-[92dvh] my-auto overflow-y-auto overscroll-contain">
        <div className="flex items-center justify-between pb-3 border-b border-[#E8DEC8]/60 dark:border-slate-800 mb-4">
          <div className="flex items-center gap-2.5">
            <span className="text-2xl">🎥</span>
            <div>
              <h3 className="text-[17px] font-black text-[#0F172A] dark:text-white">إدارة ورفع الفيديو التعريفي (Video CV)</h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">فيديو مدته 60-90 ثانية يقدمك بشكل مميز لأصحاب العمل</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-white flex items-center justify-center text-sm font-bold transition cursor-pointer"
          >
            ✕
          </button>
        </div>

        {videoFileError && (
          <div className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-300 text-[12px] font-bold flex items-start gap-2">
            <span className="mt-0.5">⚠️</span>
            <span>{videoFileError}</span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 p-1.5 bg-[#FAF7F2] dark:bg-slate-800 rounded-2xl mb-4 border border-[#E8DEC8] dark:border-slate-700">
          <button
            type="button"
            onClick={() => onTabChange('FILE')}
            className={`py-2 px-3 rounded-xl text-[12px] font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              videoUploadTab === 'FILE'
                ? 'bg-white dark:bg-slate-900 text-[#0284C7] dark:text-sky-300 shadow-sm border border-sky-100 dark:border-slate-700'
                : 'text-[#6C4F3D] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white'
            }`}
          >
            <span>⚡ رفع ملف سحابي مباشر (حتى 20 MB)</span>
          </button>
          <button
            type="button"
            onClick={() => onTabChange('URL')}
            className={`py-2 px-3 rounded-xl text-[12px] font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              videoUploadTab === 'URL'
                ? 'bg-white dark:bg-slate-900 text-[#0284C7] dark:text-sky-300 shadow-sm border border-sky-100 dark:border-slate-700'
                : 'text-[#6C4F3D] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white'
            }`}
          >
            <span>🔗 رابط Google Drive / YouTube</span>
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          {videoUploadTab === 'URL' ? (
            <div className="p-4 rounded-2xl border border-sky-200 dark:border-sky-900/60 bg-[#F0F9FF]/60 dark:bg-sky-950/20 space-y-3">
              <div>
                <label className="block text-[13px] font-black text-[#0369A1] dark:text-sky-300 mb-1">
                  رابط الفيديو السحابي (Google Drive, YouTube, Loom, Vimeo)
                </label>
                <input
                  type="url"
                  placeholder="https://drive.google.com/file/d/... أو https://youtu.be/..."
                  value={videoUrlInput}
                  onChange={(e) => onUrlChange(e.target.value)}
                  disabled={isUploadingVideo}
                  className="w-full h-11 px-3.5 rounded-xl border border-sky-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[13px] font-medium text-[#0F172A] dark:text-white focus:outline-none focus:border-[#38BDF8]"
                  dir="ltr"
                />
              </div>

              <div className="p-3 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-sky-100 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-300 space-y-1.5">
                <p className="font-bold text-[#0369A1] dark:text-sky-300">💡 تعليمات إضافة الرابط بسهولة وبدون أي حد للحجم:</p>
                <p>• <span className="font-bold">Google Drive:</span> ارفع الفيديو إلى Google Drive، ثم اضغط مشاركة (Share) واضبط الإذن على &quot;أي شخص لديه الرابط&quot; والصق الرابط هنا.</p>
                <p>• <span className="font-bold">YouTube:</span> يمكنك رفع الفيديو وضبط خياره كـ &quot;غير مدرج&quot; (Unlisted) ليظل خاصاً بالشركات دون ظهوره في نتائج البحث العامة.</p>
                <p>• يدعم أيضاً روابط Loom و Vimeo وملفات MP4 المباشرة.</p>
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-2xl border-2 border-dashed border-[#BAE6FD] dark:border-sky-900/80 bg-[#F0F9FF]/70 dark:bg-sky-950/20 text-center">
              <label className="block text-[13px] font-black text-[#0369A1] dark:text-sky-300 mb-1.5 cursor-pointer">
                اختر ملف الفيديو التعريفي من جهازك
              </label>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-3">
                الصيغ المعتمدة: MP4 أو WebM • الحجم المسموح به: حتى 20MB • رفع سحابي مباشر فائق السرعة
              </p>

              <input
                type="file"
                accept="video/mp4,video/webm,video/quicktime"
                onChange={onFileChange}
                disabled={isUploadingVideo}
                className="w-full text-[12px] text-slate-600 dark:text-slate-400 file:ms-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-[11px] file:font-black file:bg-gradient-to-r file:from-[#0284C7] file:via-[#0EA5E9] file:to-[#38BDF8] file:text-white hover:file:opacity-90 cursor-pointer"
              />

              {selectedVideoFile && (
                <div className="mt-3 p-3 rounded-xl bg-white dark:bg-slate-800 border border-sky-200 dark:border-sky-800 text-start flex flex-col gap-2 text-[11px]">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-emerald-500 font-bold">✓</span>
                      <div>
                        <span className="font-bold text-[#0F172A] dark:text-white block truncate max-w-[240px]">{selectedVideoFile.name}</span>
                        <span className="text-slate-500">{(selectedVideoFile.size / (1024 * 1024)).toFixed(2)} MB • جاهز للرفع السحابي</span>
                      </div>
                    </div>
                    <span className="text-xs bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-md font-bold">
                      محدد للرفع
                    </span>
                  </div>

                  {isUploadingVideo && (
                    <div className="w-full mt-1.5">
                      <div className="flex justify-between text-[11px] font-bold text-[#0284C7] dark:text-sky-300 mb-1">
                        <span>جاري الرفع المباشر إلى السحابة...</span>
                        <span dir="ltr">{uploadProgress}%</span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-[#0284C7] to-[#38BDF8] transition-all duration-200 rounded-full"
                          style={{ width: `${uploadProgress}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="mt-3 text-[11px] text-sky-800 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/40 p-2.5 rounded-xl border border-sky-200 dark:border-sky-900/60 text-start">
                ℹ️ يتم رفع الفيديو مباشرة عبر حاوية التخزين السحابي السريعة حتى 20MB. للفيديوهات الأكبر، يمكنك استخدام تبويب &quot;رابط Google Drive&quot; بدون أي حدود للحجم.
              </div>
            </div>
          )}

          <div>
            <label className="block text-[12px] font-bold text-[#0F172A] dark:text-slate-200 mb-1">
              المدة التقريبية للفيديو (بالثواني)
            </label>
            <input
              type="number"
              min="10"
              max="180"
              value={videoDurationSecondsInput}
              onChange={(e) => onDurationChange(Number(e.target.value) || 90)}
              disabled={isUploadingVideo}
              className="w-full h-11 px-3.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-[13px] font-bold text-[#0F172A] dark:text-white focus:outline-none focus:border-[#38BDF8]"
            />
            <span className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 block">
              الحد الأقصى المعتمد في المنصة: 180 ثانية (3 دقائق).
            </span>
          </div>

          <div>
            <label className="block text-[12px] font-bold text-[#0F172A] dark:text-slate-200 mb-1">
              مستوى خصوصية ورؤية الفيديو *
            </label>
            <select
              value={videoVisibilityInput}
              onChange={(e) => onVisibilityChange(e.target.value as 'PUBLIC' | 'COMPANIES_ONLY' | 'PRIVATE')}
              disabled={isUploadingVideo}
              className="w-full h-11 px-3.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-800 text-[13px] font-bold text-[#0F172A] dark:text-white focus:outline-none focus:border-[#38BDF8]"
            >
              <option value="COMPANIES_ONLY">🔒 للشركات المعتمدة فقط (موصى به لحماية الخصوصية)</option>
              <option value="PUBLIC">🌐 عام لجميع الزوار والشركات</option>
              <option value="PRIVATE">🛡️ خاص ومحمي (أنت فقط)</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div>
              {hasExistingVideo && (
                <button
                  type="button"
                  disabled={isUploadingVideo || isDeletingVideo}
                  onClick={onDeleteVideo}
                  className="px-3.5 py-2 rounded-xl text-[12px] font-bold bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 transition cursor-pointer disabled:opacity-50"
                >
                  {isDeletingVideo ? 'جاري الحذف...' : '🗑️ حذف الفيديو'}
                </button>
              )}
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={isUploadingVideo}
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl text-[12px] font-bold text-[#475569] dark:text-slate-400 hover:bg-[#FAF7F2] dark:hover:bg-slate-800 transition cursor-pointer disabled:opacity-50"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={isUploadingVideo}
                className="px-6 py-2.5 rounded-xl text-[12px] font-black bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] hover:from-[#0369A1] hover:to-[#0284C7] text-white shadow-md transition cursor-pointer flex items-center gap-2 disabled:opacity-50"
              >
                {isUploadingVideo ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>{uploadProgress > 0 ? `جاري الرفع السحابي (${uploadProgress}%)...` : 'جاري معالجة وحفظ الفيديو...'}</span>
                  </>
                ) : videoUploadTab === 'FILE' && selectedVideoFile ? (
                  <>
                    <span>🚀</span>
                    <span>رفع وحفظ الفيديو الآن</span>
                  </>
                ) : videoUploadTab === 'URL' && videoUrlInput.trim() ? (
                  <>
                    <span>💾</span>
                    <span>حفظ واعتماد رابط الفيديو</span>
                  </>
                ) : (
                  <>
                    <span>💾</span>
                    <span>حفظ الإعدادات والخصوصية</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}
