import React from 'react'

interface TermsPrivacyModalProps {
  isOpen: boolean
  onClose: () => void
  onAccept?: () => void
}

export const TermsPrivacyModal: React.FC<TermsPrivacyModalProps> = ({
  isOpen,
  onClose,
  onAccept,
}) => {
  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F172A]/60 backdrop-blur-sm flex items-center justify-center p-4"
      dir="rtl"
    >
      <div className="glass-silk-card bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl rounded-3xl border border-[#E8DEC8] dark:border-slate-800 max-w-xl w-full max-h-[85vh] flex flex-col p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E8DEC8] dark:border-slate-800 pb-3 mb-4">
          <div>
            <h3 className="text-base sm:text-lg font-black text-[#0F172A] dark:text-white">
              الشروط والأحكام وسياسة الخصوصية وحماية البيانات
            </h3>
            <p className="text-[11px] text-[#64748B] dark:text-slate-400 mt-0.5">
              ضوابط استخدام منصة منارة وحوكمة الصلاحيات (المتطلب 5.4.3 و NFR-02)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة سياسة الخصوصية"
            className="w-8 h-8 rounded-full bg-[#FAF7F2] dark:bg-slate-800 border border-[#E8DEC8] dark:border-slate-700 hover:bg-[#E8DEC8]/30 text-[#6C4F3D] dark:text-slate-300 flex items-center justify-center text-xs font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="overflow-y-auto space-y-3.5 text-xs leading-relaxed text-[#334155] dark:text-slate-300 pe-1">
          <div className="p-3.5 rounded-2xl bg-[#FAF7F2] dark:bg-slate-800/60 border border-[#E8DEC8] dark:border-slate-700">
            <h4 className="font-black text-[#0F172A] dark:text-white mb-1">
              1. جمع البيانات والغرض الوظيفي
            </h4>
            <p>
              تقتصر البيانات المطلوبة في حساب الخريج والمنشأة (المؤهلات، المهارات التقنية، المشاريع الموثقة، الخبرات، والسجلات التجارية) على أغراض المطابقة الذكية الموزونة وإدارة طلبات التوظيف الرسمية.
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#FAF7F2] dark:bg-slate-800/60 border border-[#E8DEC8] dark:border-slate-700">
            <h4 className="font-black text-[#0F172A] dark:text-white mb-1">
              2. خصوصية بيانات الاتصال والفيديو التعريفي
            </h4>
            <p>
              تُحجب بيانات الاتصال المباشر (البريد الإلكتروني ورقم الهاتف) عن المنشآت قبل القبول أو التعيين النهائي، كما يتحكم الخريج في مستوى ظهور الفيديو التعريفي (خاص، أو للشركات المعتمدة فقط، أو عام)، ولا يُحسب الفيديو ضمن الدرجة الرقمية للمطابقة.
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#FAF7F2] dark:bg-slate-800/60 border border-[#E8DEC8] dark:border-slate-700">
            <h4 className="font-black text-[#0F172A] dark:text-white mb-1">
              3. مسؤولية المنشآت وموثوقية الحسابات
            </h4>
            <p>
              تلتزم جهات التوظيف بإرفاق سجل تجاري ساري المفعول للاعتماد الإداري، والحفاظ على سرية ملفات المتقدمين وعدم استخدامها خارج نطاق التقييم والتوظيف المباشر عبر المنصة.
            </p>
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-[#E8DEC8] dark:border-slate-800 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-[#E8DEC8] dark:border-slate-700 text-xs font-bold text-[#64748B] dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            إغلاق
          </button>
          {onAccept && (
            <button
              type="button"
              onClick={() => {
                onAccept()
                onClose()
              }}
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] text-white text-xs font-black shadow-sm cursor-pointer"
            >
              موافق على الشروط والخصوصية ✓
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
