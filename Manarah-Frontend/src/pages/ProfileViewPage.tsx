import React, { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Navbar } from '../components/Navbar'
import { useProfile } from '../context/ProfileContext'
import { calculatePortfolioCompletion, getQualificationLabel } from '../utils/qualifications'

export const ProfileViewPage: React.FC = () => {
  const { profile, backendProfile, isLoading, refreshProfile } = useProfile()

  useEffect(() => {
    refreshProfile()
  }, [refreshProfile])

  const avatarUrl = backendProfile?.profile_image || profile.profileImage
  const cvLink = backendProfile?.cv_url || backendProfile?.cv_file_url || backendProfile?.cv_file || profile.cvUrl

  const skills = backendProfile?.skills ?? []
  const projects = backendProfile?.projects ?? []
  const experiences = backendProfile?.experiences ?? []
  const qualifications = backendProfile?.qualifications ?? []
  const techSkillsCount = skills.filter((s) => !s.skill_category || s.skill_category === 'TECHNICAL').length
  const verifiedProjectsCount = projects.filter(
    (p) => Boolean(p.github_url?.trim() || p.project_url?.trim())
  ).length

  const completionPercent = calculatePortfolioCompletion({
    name: profile.name,
    university: profile.university,
    major: profile.major,
    qualificationLevel: profile.qualification_level,
    bio: profile.bio,
    cvUrl: cvLink,
    techSkillsCount,
    totalProjectsCount: projects.length,
    verifiedProjectsCount,
    experiencesCount: experiences.length,
    totalExperienceMonths: profile.totalExperienceMonths ?? 0,
    qualificationsCount: qualifications.length,
    videoUrl: backendProfile?.video_cv_url || null,
    videoVisibility: backendProfile?.video_visibility || null,
  })

  const initials = profile.name
    ? profile.name
        .trim()
        .split(' ')
        .slice(0, 2)
        .map((w) => w[0])
        .join('.')
    : 'خ.م'

  return (
    <div className="min-h-screen bg-[#FDFBF7] dark:bg-[#0B1120] flex flex-col font-['Cairo'] text-[#0F172A] dark:text-slate-100 transition-colors duration-300" dir="rtl">
      <Navbar />

      <main className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 space-y-6 flex-1">
        {/* Loading Skeleton if backend fetching */}
        {isLoading && (
          <div className="w-full bg-[#E0F2FE] dark:bg-sky-950/50 border border-[#BAE6FD] dark:border-sky-800 text-[#0284C7] dark:text-sky-300 px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2">
            <span className="w-4 h-4 border-2 border-[#0284C7] border-t-transparent rounded-full animate-spin" />
            <span>جاري مزامنة بيانات الملف المهني من الخادم...</span>
          </div>
        )}

        {/* ================= HERO PROFILE CARD ================= */}
        <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl border border-[#E8DEC8] dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm relative overflow-hidden transition-all">
          {/* Subtle Top Gradient Banner */}
          <div className="absolute top-0 inset-x-0 h-10 bg-gradient-to-l from-[#BAE6FD]/40 via-[#E8DEC8]/30 to-transparent dark:from-sky-900/30 dark:via-slate-800/20 dark:to-transparent pointer-events-none" />

          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6 pt-4">
            {/* Right in RTL: Avatar & Identity Block */}
            <div className="flex flex-col sm:flex-row items-center sm:items-center gap-5">
              <div className="relative shrink-0">
                <div className="w-[85px] h-[85px] rounded-2xl overflow-hidden bg-gradient-to-br from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] text-white text-[28px] font-black flex items-center justify-center shadow-md shadow-sky-500/20 border border-[#BAE6FD]">
                  {avatarUrl ? (
                    <img src={avatarUrl} alt={profile.name || 'صورة الخريج'} className="w-full h-full object-cover" />
                  ) : (
                    initials
                  )}
                </div>
              </div>

              <div className="text-center sm:text-start space-y-2">
                {/* Line 1: Name */}
                <h1 className="text-[22px] font-black text-[#0F172A] dark:text-white leading-tight">
                  {profile.name || 'خريج جديد'}
                </h1>

                {/* Line 2: Role Badge & University */}
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
                  <span className="px-3.5 py-1 rounded-full bg-[#E0F2FE] dark:bg-sky-950/60 border border-[#BAE6FD] dark:border-sky-800 text-[#0284C7] dark:text-sky-300 text-[11px] font-bold">
                    {profile.major || 'هندسة البرمجيات'}
                  </span>
                  <span className="text-[12px] font-semibold text-[#475569] dark:text-slate-300">
                    {profile.university || 'الجامعة غير محددة'}
                  </span>
                </div>

                {/* Line 3: Meta Details */}
                <p className="text-[12px] font-medium text-[#64748B] dark:text-slate-400">
                  {profile.city || 'المدينة غير محددة'}  •  دفعة <bdi dir="ltr">{profile.graduationYear || '—'}</bdi>  •  المعدل التراكمي: <bdi dir="ltr">{profile.gpa || '—'}</bdi>  •  الخبرة والتدريب: <bdi dir="ltr">{profile.totalExperienceMonths ?? 0}</bdi> شهر
                </p>
              </div>
            </div>

            {/* Left in RTL: Actions */}
            <div className="flex flex-col sm:flex-row items-center gap-3 self-center md:self-center">
              <Link
                to="/portfolio"
                className="w-full sm:w-auto px-5 h-[44px] bg-[#FAF7F2] dark:bg-slate-800 hover:bg-[#E5D7C3]/50 dark:hover:bg-slate-700 text-[#0F172A] dark:text-white border border-[#E8DEC8] dark:border-slate-700 text-[12px] font-bold rounded-xl shadow-2xs transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>📂</span>
                <span>المهارات والمشاريع</span>
              </Link>
              <Link
                to="/profile/edit"
                className="w-full sm:w-auto px-5 h-[44px] bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] hover:from-[#0369A1] hover:to-[#0284C7] text-white text-[12px] font-black rounded-xl shadow-sm transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>✏️</span>
                <span>تعديل البيانات الأساسية</span>
              </Link>
            </div>
          </div>

          {/* Profile Completion Progress Bar (4.9.3) */}
          <div className="relative z-10 mt-6 pt-5 border-t border-[#E8DEC8]/70 dark:border-slate-800 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-[12px] font-black text-[#0F172A] dark:text-white">
                  مؤشر اكتمال الملف المهني
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-black font-mono border ${
                    completionPercent >= 80
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                      : completionPercent >= 50
                        ? 'bg-[#E0F2FE] dark:bg-sky-950/60 text-[#0284C7] dark:text-sky-300 border-[#BAE6FD] dark:border-sky-800'
                        : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                  }`}
                >
                  <bdi dir="ltr">{completionPercent}%</bdi>
                </span>
              </div>
              <span className="text-[11px] font-semibold text-[#64748B] dark:text-slate-400">
                {completionPercent >= 100
                  ? 'ملفك مكتمل وجاهز بالكامل للمطابقة الذكية مع الشواغر.'
                  : 'أكمل النبذة والمهارات التقنية والمشاريع الموثقة لرفع نسبة مطابقتك مع الشركات.'}
              </span>
            </div>
            <div
              role="progressbar"
              aria-label="نسبة اكتمال الملف المهني"
              aria-valuenow={completionPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              className="w-full h-2.5 rounded-full bg-[#FAF7F2] dark:bg-slate-800 border border-[#E8DEC8] dark:border-slate-700 overflow-hidden"
            >
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  completionPercent >= 80
                    ? 'bg-gradient-to-l from-emerald-500 to-teal-400'
                    : completionPercent >= 50
                      ? 'bg-gradient-to-l from-[#0284C7] to-[#38BDF8]'
                      : 'bg-gradient-to-l from-amber-500 to-amber-400'
                }`}
                style={{ width: `${completionPercent}%` }}
              />
            </div>
          </div>
        </div>

        {/* ================= BENTO GRID: 2 COLUMNS ================= */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* ================= RIGHT COLUMN (in RTL) ================= */}
          <div className="space-y-6">
            {/* Card 1: Bio & Career Objective */}
            <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl border border-[#E8DEC8] dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-4 transition-all">
              <div className="flex items-center justify-between border-b border-[#E8DEC8]/60 dark:border-slate-800 pb-3.5">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#38BDF8]" />
                  <h2 className="text-[15px] font-black text-[#0F172A] dark:text-white">النبذة المهنية والهدف الوظيفي</h2>
                </div>
              </div>

              <div className="text-[12px] font-medium text-[#475569] dark:text-slate-300 leading-relaxed text-start">
                <p className="whitespace-pre-line">{profile.bio || 'لم يتم إضافة نبذة مهنية بعد. يمكنك إضافة نبذة تعريفية من صفحة تعديل الملف.'}</p>
              </div>

              {/* Specialization Field */}
              {profile.major && (
                <div className="pt-2">
                  <div className="text-[11px] font-bold text-[#0F172A] dark:text-white mb-2 text-start">
                    مجال التخصص الأساسي:
                  </div>
                  <div className="flex flex-wrap gap-2 justify-start">
                    <span className="px-3.5 py-1.5 rounded-lg bg-[#E0F2FE] dark:bg-sky-950/60 border border-[#BAE6FD] dark:border-sky-800 text-[#0284C7] dark:text-sky-300 text-[11px] font-bold">
                      {profile.major}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Card 2: Academic Qualifications */}
            <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl border border-[#E8DEC8] dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-4 transition-all">
              <div className="flex items-center justify-between border-b border-[#E8DEC8]/60 dark:border-slate-800 pb-3.5">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#0284C7]" />
                  <h2 className="text-[15px] font-black text-[#0F172A] dark:text-white">المؤهل الأكاديمي والجامعة</h2>
                </div>
              </div>

              <div className="text-start">
                <div className="text-[14px] font-bold text-[#0F172A] dark:text-white">
                  {getQualificationLabel(profile.qualification_level)}{' '}
                  {profile.major || 'غير محدد'}
                </div>
                <div className="text-[12px] text-[#64748B] dark:text-slate-400 mt-0.5">
                  {profile.university || 'الجامعة غير محددة'}
                </div>
              </div>

              {/* Metrics Badges (3 items) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-2.5 rounded-xl bg-[#FAF7F2] dark:bg-slate-800/70 border border-[#E8DEC8] dark:border-slate-700 text-start">
                  <span className="text-[11px] text-[#64748B] dark:text-slate-400 font-semibold">سنة التخرج: </span>
                  <span className="text-[12px] text-[#0F172A] dark:text-white font-bold"><bdi dir="ltr">{profile.graduationYear || '—'}</bdi></span>
                </div>

                <div className="p-2.5 rounded-xl bg-[#E0F2FE] dark:bg-sky-950/50 border border-[#BAE6FD] dark:border-sky-800 text-start">
                  <span className="text-[11px] text-[#0284C7] dark:text-sky-300 font-bold">المعدل التراكمي: </span>
                  <span className="text-[12px] text-[#0284C7] dark:text-sky-300 font-black"><bdi dir="ltr">{profile.gpa || '—'}</bdi></span>
                </div>

                <div className="p-2.5 rounded-xl bg-[#FAF7F2] dark:bg-slate-800/70 border border-[#E8DEC8] dark:border-slate-700 text-start">
                  <span className="text-[11px] text-[#64748B] dark:text-slate-400 font-semibold">الخبرة والتدريب: </span>
                  <span className="text-[12px] text-[#0F172A] dark:text-white font-bold">
                    <bdi dir="ltr">{profile.totalExperienceMonths ?? 0}</bdi> شهر ({profile.internshipMonths ?? 0} تدريب)
                  </span>
                </div>
              </div>

              {backendProfile?.qualifications && backendProfile.qualifications.length > 0 && (
                <div className="pt-3 border-t border-[#E8DEC8]/60 dark:border-slate-800 space-y-2">
                  <div className="text-xs font-black text-[#0F172A] dark:text-white">المؤهلات العلمية المسجلة:</div>
                  <div className="space-y-2">
                    {backendProfile.qualifications.map((q) => (
                      <div
                        key={q.id}
                        className="p-2.5 rounded-xl bg-[#FAF7F2] dark:bg-slate-800/70 border border-[#E8DEC8] dark:border-slate-700 text-xs flex items-center justify-between"
                      >
                        <div>
                          <span className="font-bold text-[#0F172A] dark:text-white">
                            {getQualificationLabel(q.degree)}{' '}
                            {q.major_name || ''}
                          </span>
                          <span className="text-[#64748B] dark:text-slate-400 ms-2">
                            ({q.university} • <bdi dir="ltr">{q.graduation_year}</bdi>)
                          </span>
                        </div>
                        {q.gpa && (
                          <span className="font-mono font-black text-[#0284C7] dark:text-sky-300" dir="ltr">
                            {q.gpa}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Card 2B: Experiences & Internships (FR-05) */}
            <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl border border-[#E8DEC8] dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-4 transition-all">
              <div className="flex items-center justify-between border-b border-[#E8DEC8]/60 dark:border-slate-800 pb-3.5">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  <h2 className="text-[15px] font-black text-[#0F172A] dark:text-white">الخبرات العملية والتدريب الميداني</h2>
                </div>
                <Link to="/profile/edit" className="text-[11px] font-bold text-[#0284C7] dark:text-sky-400 hover:underline">
                  + تعديل / إضافة
                </Link>
              </div>
              {backendProfile?.experiences && backendProfile.experiences.length > 0 ? (
                <div className="space-y-3">
                  {backendProfile.experiences.map((exp) => (
                    <div
                      key={exp.id}
                      className="p-3.5 rounded-2xl bg-[#FAF7F2] dark:bg-slate-800/70 border border-[#E8DEC8] dark:border-slate-700 space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-black text-[#0F172A] dark:text-white">{exp.job_title}</span>
                        <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-[#E0F2FE] dark:bg-sky-950/60 text-[#0284C7] dark:text-sky-300 border border-[#BAE6FD] font-bold">
                          {exp.experience_type === 'INTERNSHIP' ? 'تدريب ميداني' : 'خبرة عمل'} • <bdi dir="ltr">{exp.months_count ?? exp.duration_months ?? 0}</bdi> شهر
                        </span>
                      </div>
                      <div className="text-[11px] text-[#64748B] dark:text-slate-400 font-semibold">{exp.company_name}</div>
                      {exp.description && (
                        <p className="text-[11px] text-[#475569] dark:text-slate-300 leading-relaxed">{exp.description}</p>
                      )}
                      {exp.certificate_url && (
                        <a
                          href={exp.certificate_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-black text-[#0284C7] dark:text-sky-400 hover:underline pt-1"
                        >
                          <span>عرض شهادة التدريب الموثقة ↗</span>
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#64748B] dark:text-slate-400">
                  لم تتم إضافة خبرات عملية أو تدريبات ميدانية بعد.
                </p>
              )}
            </div>
          </div>

          {/* ================= LEFT COLUMN (in RTL) ================= */}
          <div className="space-y-6">
            {/* Card 3: Contact Information */}
            <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl border border-[#E8DEC8] dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-4 transition-all">
              <div className="flex items-center justify-between border-b border-[#E8DEC8]/60 dark:border-slate-800 pb-3.5">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#0284C7]" />
                  <h2 className="text-[15px] font-black text-[#0F172A] dark:text-white">بيانات التواصل</h2>
                </div>
              </div>

              {/* Rows */}
              <div className="space-y-3">
                {/* Row 1: Email */}
                <div className="p-2.5 px-3.5 rounded-xl bg-[#FAF7F2] dark:bg-slate-800/70 border border-[#E8DEC8] dark:border-slate-700 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="text-[13px] font-bold text-[#0284C7]">@</span>
                    <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200 font-mono">{profile.email || 'لم يسجل بريد'}</span>
                  </div>
                </div>

                {/* Row 2: Phone */}
                <div className="p-2.5 px-3.5 rounded-xl bg-[#FAF7F2] dark:bg-slate-800/70 border border-[#E8DEC8] dark:border-slate-700 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="text-[13px] font-bold text-[#38BDF8]">📞</span>
                    {profile.phone ? (
                      <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200 font-mono" dir="ltr">{profile.phone}</span>
                    ) : (
                      <span className="text-[12px] font-medium text-slate-400 dark:text-slate-500">لم يسجل رقم هاتف</span>
                    )}
                  </div>
                  {!profile.phone && (
                    <Link to="/profile/edit" className="text-[11px] font-bold text-[#0284C7] dark:text-sky-400 hover:underline">
                      + إضافة
                    </Link>
                  )}
                </div>

                {/* Row 3: City */}
                <div className="p-2.5 px-3.5 rounded-xl bg-[#FAF7F2] dark:bg-slate-800/70 border border-[#E8DEC8] dark:border-slate-700 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="text-[13px] font-bold text-[#0284C7]">📍</span>
                    {profile.city ? (
                      <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">{profile.city}</span>
                    ) : (
                      <span className="text-[12px] font-medium text-slate-400 dark:text-slate-500">لم يسجل مكان السكن</span>
                    )}
                  </div>
                  {!profile.city && (
                    <Link to="/profile/edit" className="text-[11px] font-bold text-[#0284C7] dark:text-sky-400 hover:underline">
                      + إضافة
                    </Link>
                  )}
                </div>
              </div>

              {/* Privacy Note */}
              <div className="text-[11px] font-medium text-[#64748B] dark:text-slate-400 text-start pt-2 border-t border-[#E8DEC8]/60 dark:border-slate-800">
                🔒 تظل بيانات التواصل محجوبة عن الشركات ولا تُكشف إلا بعد قبول طلبك رسمياً (ACCEPTED / HIRED)
              </div>
            </div>

            {/* Quick Link Card to Portfolio */}
            <div className="bg-gradient-to-br from-[#FAF7F2] via-[#E0F2FE]/40 to-[#FDFBF7] dark:from-slate-900 dark:via-sky-950/40 dark:to-slate-900 border border-[#BAE6FD]/80 dark:border-sky-900/60 rounded-3xl p-6 shadow-sm space-y-3 text-start transition-all">
              <h3 className="text-[15px] font-black text-[#0F172A] dark:text-white">ملف المهارات والمشاريع والفيديو التعريفي</h3>
              <p className="text-[12px] text-[#475569] dark:text-slate-300 leading-relaxed">
                استكمل مهاراتك التقنية ومشاريعك البرمجية الموثقة لاحتساب نقاط المطابقة مع الشواغر، مع إمكانية إرفاق فيديو تعريفي اختياري للعرض والتواصل (لا يؤثر غيابه أو وجوده في الدرجة الرقمية).
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-2">
                <Link
                  to="/portfolio"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] hover:from-[#0369A1] hover:to-[#0284C7] text-white text-[12px] font-black transition shadow-xs"
                >
                  <span>إدارة المهارات والمشاريع</span>
                  <span>←</span>
                </Link>
                {cvLink ? (
                  <a
                    href={cvLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-[#E8DEC8] dark:border-slate-700 text-[#0284C7] dark:text-sky-300 text-[12px] font-black hover:underline"
                  >
                    <span>📄 السيرة الذاتية CV ↗</span>
                  </a>
                ) : (
                  <Link
                    to="/profile/edit"
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-[#E8DEC8] dark:border-slate-700 text-[#64748B] dark:text-slate-300 text-[12px] font-bold hover:text-[#0284C7]"
                  >
                    <span>📄 إرفاق السيرة الذاتية</span>
                  </Link>
                )}
              </div>
            </div>

            {/* Skills & Projects Snapshot */}
            <div className="glass-silk-card bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl border border-[#E8DEC8] dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-4 transition-all">
              <div className="flex items-center justify-between border-b border-[#E8DEC8]/60 dark:border-slate-800 pb-3">
                <h3 className="text-[14px] font-black text-[#0F172A] dark:text-white">المهارات والمشاريع البرمجية</h3>
                <Link to="/portfolio" className="text-[11px] font-bold text-[#0284C7] dark:text-sky-400 hover:underline">
                  فتح الحقيبة الكاملة ←
                </Link>
              </div>

              {backendProfile?.skills && backendProfile.skills.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {backendProfile.skills.map((sk) => (
                    <span
                      key={sk.id}
                      className="px-2.5 py-1 rounded-lg bg-[#FAF7F2] dark:bg-slate-800 border border-[#E8DEC8] dark:border-slate-700 text-[11px] font-bold text-[#0F172A] dark:text-slate-200"
                    >
                      {sk.skill_name}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#64748B] dark:text-slate-400">لم تُضف مهارات بعد.</p>
              )}

              {backendProfile?.projects && backendProfile.projects.length > 0 && (
                <div className="space-y-2.5 pt-2 border-t border-[#E8DEC8]/60 dark:border-slate-800">
                  {backendProfile.projects.map((proj) => (
                    <div
                      key={proj.id}
                      className="p-3 rounded-2xl bg-[#FAF7F2] dark:bg-slate-800/70 border border-[#E8DEC8] dark:border-slate-700 flex items-start gap-3"
                    >
                      {proj.image_url && (
                        <img
                          src={proj.image_url}
                          alt={proj.title}
                          className="w-16 h-16 rounded-xl object-cover shrink-0 border border-[#E8DEC8] dark:border-slate-700"
                        />
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-black text-[#0F172A] dark:text-white">{proj.title}</div>
                        <p className="text-[11px] text-[#475569] dark:text-slate-300 line-clamp-2 mt-0.5">{proj.description}</p>
                        <div className="flex flex-wrap gap-2 mt-1.5">
                          {proj.github_url && (
                            <a href={proj.github_url} target="_blank" rel="noreferrer" className="text-[10px] font-bold text-[#0284C7] hover:underline">
                              GitHub ↗
                            </a>
                          )}
                          {proj.project_url && (
                            <a href={proj.project_url} target="_blank" rel="noreferrer" className="text-[10px] font-bold text-emerald-600 hover:underline">
                              معاينة ↗
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
