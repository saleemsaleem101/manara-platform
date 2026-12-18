/**
 * Manara Platform - Types Definition (Sprint 1)
 * الحقول المعتمدة لسبرنت 1 (US-01 / FR-01, FR-03, FR-24, FR-26)
 */

export class ApiError extends Error {
  status?: number
  data?: unknown

  constructor(message: string, status?: number, data?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.data = data
    Object.setPrototypeOf(this, ApiError.prototype)
  }
}

export function getErrorMessage(err: unknown, fallback = 'حدث خطأ غير متوقع'): string {
  if (err instanceof Error && err.message) return err.message
  if (typeof err === 'object' && err !== null && 'message' in err) {
    const msg = (err as { message: unknown }).message
    if (typeof msg === 'string' && msg.trim()) return msg
  }
  return fallback
}

export interface AuthUser {
  id: number
  name: string
  email: string
  phone?: string
  role: 'GRADUATE' | 'COMPANY' | 'ADMIN'
  is_active?: boolean
  email_verified: boolean
  created_at?: string
}

export interface ExperienceItem {
  id?: number
  job_title: string
  company_name: string
  experience_type: 'WORK' | 'INTERNSHIP'
  experience_type_display?: string
  start_date?: string | null
  end_date?: string | null
  duration_months?: number | null
  months_count?: number
  certificate_url?: string | null
  is_verified?: boolean
  description?: string
}

export type ApplicationStatus =
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'SHORTLISTED'
  | 'ACCEPTED'
  | 'HIRED'
  | 'REJECTED'
  | 'WITHDRAWN'

export interface ApplicationMessage {
  id: number
  message_id?: number
  application: number
  sender: number
  sender_name: string
  sender_role: 'GRADUATE' | 'COMPANY' | 'ADMIN'
  receiver: number
  receiver_name: string
  content: string
  is_read: boolean
  created_at: string
  sent_at?: string
}

export interface ApplicationMessagesResponse {
  application_id: number
  status: ApplicationStatus
  job_title: string
  company_name: string
  applicant_name: string
  messaging_unlocked: boolean
  unread_count: number
  messages: ApplicationMessage[]
}

export interface HiringFunnelJobSummary {
  job_id: number
  title: string
  company_name?: string
  total_applications: number
  active_applications: number
  under_review_count: number
  shortlisted_count: number
  accepted_count: number
  hired_count: number
  rejected_count: number
  shortlist_rate: number
  hire_conversion_rate: number
}

export interface HiringFunnelReport {
  total_applications: number
  active_applications: number
  submitted_count: number
  under_review_count: number
  shortlisted_count: number
  accepted_count: number
  hired_count: number
  rejected_count: number
  withdrawn_count: number
  progressed_shortlisted_count: number
  effective_hired_count: number
  shortlist_rate: number
  hire_conversion_rate: number
  shortlist_to_hire_rate: number
  jobs?: HiringFunnelJobSummary[]
  companies?: Array<HiringFunnelJobSummary & { company_id: number; jobs_count: number }>
}

export type QualificationLevel = 'HIGH_SCHOOL' | 'DIPLOMA' | 'BACHELOR' | 'MASTER' | 'DOCTORATE'

export interface GraduateProfile {
  name: string
  email: string
  phone: string
  city: string
  university: string
  major: string
  qualification_level?: QualificationLevel
  graduationYear: number
  gpa: string
  experienceYears: string
  workExperienceMonths?: number
  internshipMonths?: number
  totalExperienceMonths?: number
  bio: string
  isVerified: boolean
  profileImage?: string | null
  cvUrl?: string | null
}

export interface QualificationItem {
  id?: number
  degree: QualificationLevel
  major?: number | null
  major_name?: string | null
  university: string
  graduation_year: number
  gpa?: string | null
}

export interface MajorItem {
  id: number
  major_name: string
  college?: string
  major_family?: 'COMPUTING' | 'OTHER'
  parent_major?: number | null
  parent_major_name?: string | null
  is_computing_major?: boolean
}

export interface BackendProfile {
  id?: number
  user?: number
  full_name?: string
  first_name?: string
  last_name?: string
  user_name?: string
  email?: string
  phone?: string
  city?: string
  university?: string
  specialization?: string
  qualification_level?: QualificationLevel
  graduation_year?: number
  gpa?: string
  years_of_experience?: string
  work_experience_months?: number
  internship_months?: number
  total_experience_months?: number
  experiences?: ExperienceItem[]
  qualifications?: QualificationItem[]
  skills?: GraduateSkill[]
  projects?: ProjectItem[]
  bio?: string
  cv_file?: string | null
  cv_file_url?: string | null
  cv_url?: string | null
  profile_image?: string | null
  email_verified?: boolean
  video_cv_url?: string
  video_duration_seconds?: number
  video_visibility?: string
  video_verified?: boolean
}

export interface AuthState {
  isAuthenticated: boolean
  user: GraduateProfile | null
}

export interface Skill {
  id: number
  name: string
  category: 'TECHNICAL' | 'SOFT'
  category_display?: string
}

export interface GraduateSkill {
  id: number
  skill: number
  skill_name: string
  skill_category: 'TECHNICAL' | 'SOFT'
  skill_category_display?: string
  proficiency_level: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | 'EXPERT'
  proficiency_level_display?: string
  created_at?: string
}

export interface ProjectItem {
  id?: number
  title: string
  description: string
  technologies: string
  project_url?: string
  github_url?: string
  image_url?: string | null
  is_graduation_project: boolean
  project_date?: string | null
  created_at?: string
}

export interface VideoCVInfo {
  video_cv_url?: string | null
  video_duration_seconds: number
  video_visibility: 'PUBLIC' | 'COMPANIES_ONLY' | 'PRIVATE'
  video_verified: boolean
}

export interface CompanyProfile {
  id: number
  user_email: string
  user_name: string
  user_phone: string
  company_name: string
  commercial_reg: string
  registration_number?: string
  industry: string
  sector?: string
  location: string
  address?: string
  website?: string
  logo_url?: string
  logo?: string
  description: string
  company_size: string
  cr_document_url?: string
  verification_doc_url?: string | null
  verification_status: 'PENDING' | 'APPROVED' | 'REJECTED'
  rejection_reason?: string
  verified_at?: string | null
  created_at?: string
  updated_at?: string
}

export interface CompanyRegisterPayload {
  name: string
  email: string
  phone: string
  password: string
  role: 'COMPANY'
  company_name: string
  commercial_reg: string
  industry: string
  location: string
  website?: string
  description?: string
  cr_document_url?: string
  privacy_accepted?: boolean
}

export interface JobSkillRequirement {
  id: number
  skill: number
  skill_name: string
  skill_category: string
  is_required: boolean
  required_level: string
  weight: number
}

export interface MatchSkillDetail {
  skill_id: number
  name: string
  required_level?: string
  graduate_level?: string
  is_required?: boolean
  level_factor?: number
  status?: 'MET' | 'PARTIAL_LEVEL'
}

export interface MatchDetailsBreakdown {
  skills?: {
    score: number
    weight?: number
    required_count: number
    matched: MatchSkillDetail[]
    missing_required: MatchSkillDetail[]
    missing_optional: MatchSkillDetail[]
    extra?: MatchSkillDetail[]
    extra_count: number
    mandatory_total?: number
    mandatory_matched?: number
    meets_mandatory?: boolean
    mandatory_missing_count?: number
    capped_applied?: boolean
    status?: string
  }
  projects?: {
    score: number
    weight?: number
    required_projects: number
    verified_count: number
    total_submitted_count: number
    verified_projects: { id?: number; title: string; has_github: boolean; has_demo: boolean }[]
    unverified_count: number
    missing_count: number
    status?: string
  }
  experience?: {
    score: number
    weight?: number
    required_months: number
    work_months: number
    internship_months: number
    total_months: number
    missing_months: number
    status?: string
  }
  specialization?: {
    score: number
    weight?: number
    required_major: string
    graduate_major: string
    allow_related_majors: boolean
    match_type: 'EXACT' | 'RELATED' | 'RELATED_DISABLED' | 'MISMATCH' | 'MISSING' | 'NOT_SPECIFIED'
    status?: string
  }
  qualification?: {
    score: number
    weight?: number
    required_level: string
    graduate_level: string
    status?: 'MET' | 'NOT_MET'
  }
  video_impact?: number
  final_score?: number
  minimum_match_score?: number
  is_eligible?: boolean
}

export interface MatchWeightsSummary {
  skills_weight?: number
  projects_weight?: number
  specialization_weight?: number
  experience_weight?: number
  qualification_weight?: number
  min_score?: number
  required_projects?: number
  required_exp_months?: number
  allow_related_majors?: boolean
  top_k_limit?: number | null
}

export interface ScoreBreakdown {
  skills_score: number
  projects_score?: number
  specialization_score: number
  experience_score: number
  qualification_score: number
  final_score: number
  match_breakdown?: MatchDetailsBreakdown
}

export interface Job {
  id: number
  title: string
  description: string
  requirements?: string
  company: number
  company_name: string
  location: string
  job_type: 'FULL_TIME' | 'PART_TIME' | 'REMOTE' | 'HYBRID'
  required_major: string
  allow_related_majors?: boolean
  required_qualification: QualificationLevel
  required_exp: number
  required_exp_months?: number
  required_projects?: number
  top_k_limit?: number | null
  status: 'OPEN' | 'CLOSED' | 'DRAFT'
  deadline?: string
  skills_weight?: number
  projects_weight?: number
  specialization_weight?: number
  experience_weight?: number
  qualification_weight?: number
  minimum_match_score?: number
  required_skills?: JobSkillRequirement[]
  match_score?: number
  created_at: string
}

export interface ApplicationStatusHistoryItem {
  history_id: number
  application: number
  previous_status: string
  new_status: string
  changed_at: string
  changed_by?: number
  changed_by_name?: string
}

export interface JobApplication {
  id: number
  job: number
  job_title: string
  company_name: string
  company_email?: string
  company_phone?: string
  profile: number
  applicant_name: string
  applicant_email: string
  applicant_specialization: string
  applicant_university: string
  applicant_qualification: string
  applicant_experience: string
  applicant_work_months?: number
  applicant_internship_months?: number
  applicant_total_months?: number
  applicant_city?: string
  applicant_gpa?: string
  applicant_graduation_year?: string
  has_video_cv?: boolean
  projects_count?: number
  has_graduation_project?: boolean
  graduation_project_title?: string | null
  has_github?: boolean
  github_url?: string | null
  applicant_phone?: string
  contact_unlocked?: boolean
  messaging_unlocked?: boolean
  unread_messages_count?: number
  status: ApplicationStatus
  match_score?: number
  matching_score?: number
  score_breakdown?: ScoreBreakdown
  match_breakdown?: MatchDetailsBreakdown
  weights?: MatchWeightsSummary
  status_history?: ApplicationStatusHistoryItem[]
  applied_at: string
  updated_at?: string
}

export interface CreateJobPayload {
  title: string
  description: string
  requirements?: string
  required_major: string
  allow_related_majors?: boolean
  required_qualification?: QualificationLevel
  required_exp: number
  required_exp_months?: number
  required_projects?: number
  top_k_limit?: number | null
  location?: string
  job_type?: 'FULL_TIME' | 'PART_TIME' | 'REMOTE' | 'HYBRID'
  skills_weight: number
  projects_weight: number
  specialization_weight: number
  experience_weight: number
  qualification_weight: number
  minimum_match_score: number
  skills?: (string | { skill?: number; name?: string; is_required?: boolean; required_level?: string; weight?: number })[]
  deadline?: string
  status?: 'OPEN' | 'CLOSED' | 'DRAFT'
}

export interface AdminDashboardStats {
  users: {
    total: number
    graduates: number
    companies: number
    admins: number
    active: number
    inactive: number
  }
  companies_verification: {
    pending: number
    approved: number
    rejected: number
  }
  jobs: {
    total: number
    open: number
    closed: number
    draft: number
    hidden?: number
  }
  applications: {
    total: number
    submitted: number
    under_review: number
    shortlisted?: number
    accepted: number
    hired?: number
    rejected: number
    withdrawn: number
  }
  matching: {
    average_score: number | null
    total_results: number
  }
}

export interface AdminCompanyItem {
  id: number
  user_name: string
  user_email: string
  user_phone?: string
  company_name: string
  commercial_reg: string
  registration_number?: string
  industry: string
  location: string
  description?: string
  website?: string
  logo_url?: string
  cr_document_url?: string
  verification_doc_url?: string | null
  verification_status: 'PENDING' | 'APPROVED' | 'REJECTED'
  rejection_reason?: string
  verified_by?: number
  verified_at?: string
}

export interface AppNotification {
  id: number
  type: 'NEW_APPLICATION' | 'STATUS_UPDATE' | 'COMPANY_VERIFIED' | 'NEW_MESSAGE' | 'SYSTEM'
  title: string
  message: string
  is_read: boolean
  related_application_id?: number | null
  created_at: string
}

export interface CompanyJob extends Job {
  applicants_count?: number
}

export interface CandidateProfile {
  id: number
  application_id?: number
  graduate_id?: number
  full_name: string
  email: string
  phone: string
  city: string
  university: string
  major: string
  graduation_year: number
  gpa: string
  experience_years: string
  work_experience_months?: number
  internship_months?: number
  total_experience_months?: number
  bio: string
  skills: {
    id: number
    name: string
    category: 'TECHNICAL' | 'SOFT'
    proficiency_level?: string
  }[]
  projects: ProjectItem[]
  experiences?: ExperienceItem[]
  video_cv_url?: string | null
  video_duration_seconds?: number
  video_visibility?: 'PUBLIC' | 'COMPANIES_ONLY' | 'PRIVATE'
  match_score?: number
  score_breakdown?: ScoreBreakdown
  match_breakdown?: MatchDetailsBreakdown
  weights?: MatchWeightsSummary
  github_url?: string | null
  linkedin_url?: string | null
  cv_url?: string | null
  qualifications?: QualificationItem[]
  contact_unlocked?: boolean
  messaging_unlocked?: boolean
  unread_messages_count?: number
  status: ApplicationStatus
  status_history?: ApplicationStatusHistoryItem[]
  applied_at: string
}

export interface AdminSkillItem {
  id: number
  name: string
  category: 'TECHNICAL' | 'SOFT'
  aliases_count?: number
  graduates_count?: number
  jobs_count?: number
  aliases_preview?: string[]
}

export interface AdminSkillAliasItem {
  id: number
  skill: number
  skill_name: string
  alias_name: string
  normalized_alias?: string
  created_at?: string
}

export interface GraduateDirectoryItem {
  id: number
  name: string
  full_name?: string
  email?: string
  user_email?: string
  phone?: string
  user_phone?: string
  university?: string
  specialization?: string
  major?: string
  qualification_level?: string
  graduation_year?: number
  city?: string
  gpa?: string
  work_experience_months?: number
  internship_months?: number
  total_experience_months?: number
  bio?: string
  github_url?: string | null
  linkedin_url?: string | null
  profile_image?: string | null
  cv_url?: string | null
  cv_file_url?: string | null
  cv_file?: string | null
  video_cv_url?: string | null
  video_visibility?: 'PUBLIC' | 'COMPANIES_ONLY' | 'PRIVATE'
  skills?: GraduateSkill[]
  projects?: ProjectItem[]
  experiences?: ExperienceItem[]
  qualifications?: QualificationItem[]
}

export interface AdminUser {
  id: number
  name: string
  email: string
  phone?: string
  role: 'GRADUATE' | 'COMPANY' | 'ADMIN'
  is_active: boolean
  email_verified: boolean
  created_at: string
  company_name?: string
  verification_status?: 'PENDING' | 'APPROVED' | 'REJECTED'
}

export interface AdminJobItem {
  id: number
  title: string
  company_id: number
  company_name: string
  company_verified: boolean
  required_major: string
  allow_related_majors?: boolean
  required_exp: number
  required_exp_months?: number
  top_k_limit?: number | null
  status: 'OPEN' | 'CLOSED' | 'HIDDEN'
  applicants_count: number
  minimum_match_score: number
  created_at: string
}
