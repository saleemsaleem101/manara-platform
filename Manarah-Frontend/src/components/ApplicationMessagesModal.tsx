import React, { useState, useEffect, useCallback, useRef } from 'react'
import { api } from '../services/api'
import { getErrorMessage } from '../types'
import type { ApplicationMessage } from '../types'

interface ApplicationMessagesModalProps {
  isOpen: boolean
  onClose: () => void
  applicationId: number
  jobTitle?: string
  counterpartName?: string
  viewerRole: 'GRADUATE' | 'COMPANY' | 'ADMIN'
  onUnreadCleared?: (applicationId: number) => void
}

export const ApplicationMessagesModal: React.FC<ApplicationMessagesModalProps> = ({
  isOpen,
  onClose,
  applicationId,
  jobTitle,
  counterpartName,
  viewerRole,
  onUnreadCleared,
}) => {
  const [messages, setMessages] = useState<ApplicationMessage[]>([])
  const [appStatus, setAppStatus] = useState<string>('')
  const [resolvedJobTitle, setResolvedJobTitle] = useState<string>('')
  const [messagingUnlocked, setMessagingUnlocked] = useState<boolean>(true)
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [isSending, setIsSending] = useState<boolean>(false)
  const [draft, setDraft] = useState<string>('')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const listEndRef = useRef<HTMLDivElement | null>(null)
  const onUnreadClearedRef = useRef(onUnreadCleared)
  const sessionCounterRef = useRef<number>(0)
  const hasLoadedOnceRef = useRef<boolean>(false)

  useEffect(() => {
    onUnreadClearedRef.current = onUnreadCleared
  }, [onUnreadCleared])

  const fetchThread = useCallback(
    async (silent: boolean = false, sessionId?: number) => {
      if (!applicationId) return
      const activeSession = sessionId ?? sessionCounterRef.current
      try {
        if (!silent && !hasLoadedOnceRef.current) setIsLoading(true)
        const res = await api.getApplicationMessages(applicationId, true)
        if (activeSession !== sessionCounterRef.current) return
        hasLoadedOnceRef.current = true
        setMessages(res.messages || [])
        setAppStatus(res.status || '')
        if (res.job_title) setResolvedJobTitle(res.job_title)
        setMessagingUnlocked(Boolean(res.messaging_unlocked))
        setErrorMsg(null)
        onUnreadClearedRef.current?.(applicationId)
      } catch (err: unknown) {
        if (activeSession !== sessionCounterRef.current) return
        if (!silent || !hasLoadedOnceRef.current) {
          setErrorMsg(getErrorMessage(err, 'تعذر تحميل سجل المحادثة الداخلية.'))
        }
      } finally {
        if (activeSession === sessionCounterRef.current) {
          setIsLoading(false)
        }
      }
    },
    [applicationId]
  )

  useEffect(() => {
    if (!isOpen || !applicationId) return
    const sessionId = ++sessionCounterRef.current
    hasLoadedOnceRef.current = false
    setMessages([])
    setResolvedJobTitle('')
    setErrorMsg(null)
    setIsLoading(true)

    fetchThread(false, sessionId)
    const pollId = setInterval(() => {
      fetchThread(true, sessionId)
    }, 8000)

    return () => {
      sessionCounterRef.current += 1
      clearInterval(pollId)
    }
  }, [isOpen, applicationId, fetchThread])

  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  useEffect(() => {
    if (isOpen && messages.length > 0) {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [isOpen, messages.length])

  if (!isOpen) return null

  const displayJobTitle = jobTitle || resolvedJobTitle
  const isWithdrawn = appStatus === 'WITHDRAWN'
  const isLockedForGrad = viewerRole === 'GRADUATE' && !messagingUnlocked
  const canSend = viewerRole !== 'ADMIN' && !isWithdrawn && !isLockedForGrad

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault()
    const text = draft.trim()
    if (!text || !canSend || isSending) return
    try {
      setIsSending(true)
      setErrorMsg(null)
      const res = await api.sendApplicationMessage(applicationId, text)
      setDraft('')
      if (res.data) {
        setMessages((prev) =>
          prev.some((m) => m.id === res.data.id) ? prev : [...prev, res.data]
        )
      } else {
        await fetchThread(true, sessionCounterRef.current)
      }
    } catch (err: unknown) {
      setErrorMsg(getErrorMessage(err, 'تعذر إرسال الرسالة.'))
    } finally {
      setIsSending(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F172A]/60 backdrop-blur-sm flex justify-center p-2 sm:p-4 overflow-y-auto overscroll-contain"
      dir="rtl"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="glass-silk-card bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl rounded-2xl sm:rounded-3xl border border-[#E8DEC8] dark:border-slate-800 max-w-2xl w-full flex flex-col max-h-[92dvh] my-auto shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 p-4 sm:px-6 sm:py-5 border-b border-[#E8DEC8] dark:border-slate-800 flex items-center justify-between gap-3 bg-[#FAF7F2]/70 dark:bg-slate-900">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-lg">💬</span>
              <h3 className="text-base font-black text-[#0F172A] dark:text-white truncate">
                المراسلات الداخلية — {counterpartName || 'الطرف المقابل'}
              </h3>
            </div>
            <p className="text-[11px] text-[#64748B] dark:text-slate-400 font-medium mt-0.5 truncate">
              {displayJobTitle ? `حول شاغر: ${displayJobTitle}` : `طلب التوظيف #${applicationId}`} • تحديث تلقائي كل 8 ثوانٍ
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة المراسلات الداخلية"
            className="w-8 h-8 rounded-full bg-white dark:bg-slate-800 border border-[#E8DEC8] dark:border-slate-700 text-[#6C4F3D] dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white flex items-center justify-center text-xs font-bold cursor-pointer shrink-0"
          >
            ✕
          </button>
        </div>

        {/* Rule / Status Notices (FR-32) */}
        {isLockedForGrad && (
          <div className="shrink-0 mx-5 mt-4 p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 font-bold flex items-start gap-2">
            <span>🔒</span>
            <span>
              المراسلة الداخلية مغلقة حالياً حتى تقوم الشركة بترقية طلبك إلى «مُختار مبدئياً للمقابلة (Shortlisted)» أو تبادر بفتح المحادثة معك (FR-32).
            </span>
          </div>
        )}

        {isWithdrawn && (
          <div className="shrink-0 mx-5 mt-4 p-3 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 font-bold">
            تم سحب هذا الطلب؛ المحادثة للعرض فقط.
          </div>
        )}

        {errorMsg && (
          <div className="shrink-0 mx-5 mt-4 p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 font-bold">
            {errorMsg}
          </div>
        )}

        {/* Messages Thread */}
        <div className="flex-1 min-h-[220px] overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-3">
          {isLoading ? (
            <div className="py-12 text-center text-xs font-bold text-[#64748B] dark:text-slate-400">
              جاري تحميل سجل الرسائل...
            </div>
          ) : messages.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <div className="text-3xl">✉️</div>
              <p className="text-xs font-bold text-[#475569] dark:text-slate-300">
                لا توجد رسائل بعد في هذه المحادثة.
              </p>
              {canSend && (
                <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                  يمكنك إرسال أول رسالة الآن لتنسيق تفاصيل المقابلة والاستفسارات.
                </p>
              )}
            </div>
          ) : (
            messages.map((m) => {
              const isMine = m.sender_role === viewerRole
              const timeStr = new Date(m.created_at).toLocaleTimeString('ar-YE', {
                hour: '2-digit',
                minute: '2-digit',
              })
              return (
                <div
                  key={m.id}
                  className={`flex flex-col ${isMine ? 'items-start' : 'items-end'}`}
                >
                  <div
                    className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-xs shadow-2xs space-y-1 ${
                      isMine
                        ? 'bg-gradient-to-l from-[#0284C7] to-[#0EA5E9] text-white'
                        : 'bg-[#FAF7F2] dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 border border-[#E8DEC8] dark:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3 text-[10px] opacity-85 font-bold">
                      <span>
                        {m.sender_name} ({m.sender_role === 'COMPANY' ? 'الشركة' : 'الخريج'})
                      </span>
                      <bdi dir="ltr">{timeStr}</bdi>
                    </div>
                    <p className="leading-relaxed whitespace-pre-wrap">{m.content}</p>
                    {isMine && (
                      <div className="text-[9.5px] opacity-80 text-end font-mono">
                        {m.is_read ? '✓✓ مقروءة' : '✓ مُرسلة'}
                      </div>
                    )}
                  </div>
                </div>
              )
            })
          )}
          <div ref={listEndRef} />
        </div>

        {/* Compose Bar */}
        <form
          onSubmit={handleSend}
          className="shrink-0 p-4 sm:px-6 border-t border-[#E8DEC8] dark:border-slate-800 bg-[#FAF7F2]/70 dark:bg-slate-900 flex items-center gap-2.5"
        >
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            disabled={!canSend || isSending}
            placeholder={
              isLockedForGrad
                ? 'تُفتح الكتابة بعد اختيارك مبدئياً (Shortlisted)...'
                : isWithdrawn
                ? 'المحادثة مغلقة'
                : 'اكتب رسالتك لتنسيق المقابلة أو الاستفسار...'
            }
            className="flex-1 px-4 py-2.5 rounded-xl border border-[#E8DEC8] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-[#0F172A] dark:text-white focus:outline-none focus:border-[#38BDF8] disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={!canSend || isSending || !draft.trim()}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] hover:from-[#0369A1] hover:to-[#0284C7] disabled:opacity-50 text-white text-xs font-black transition cursor-pointer shrink-0 shadow-sm"
          >
            {isSending ? 'جاري الإرسال...' : 'إرسال ➔'}
          </button>
        </form>
      </div>
    </div>
  )
}

export default ApplicationMessagesModal
