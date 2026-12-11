/**
 * Supabase Storage Client-to-Storage Direct Uploader
 * رفع الملفات (الفيديو، صور المشاريع والملف الشخصي، السيرة الذاتية، والسجل التجاري)
 * مباشرة إلى Supabase Storage لتجاوز قيود نظام الملفات المؤقت على Vercel Serverless،
 * مع دعم الرجوع التلقائي للرفع عبر Django في البيئة المحلية عند تعذر السحابة.
 */

export const MAX_VIDEO_SIZE_BYTES = 20 * 1024 * 1024 // 20MB per 2.4.3 / FR-08

const SUPABASE_URL =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_SUPABASE_URL) || ''

const SUPABASE_ANON_KEY =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_SUPABASE_ANON_KEY) || ''

const DEFAULT_ASSETS_BUCKET =
  (typeof import.meta !== 'undefined' &&
    (import.meta.env?.VITE_SUPABASE_ASSETS_BUCKET || import.meta.env?.VITE_SUPABASE_BUCKET)) ||
  'videos'

export type SupabaseAssetCategory =
  | 'video_cv'
  | 'profile_image'
  | 'project_image'
  | 'company_logo'
  | 'cv_file'
  | 'cr_document'

interface AssetRule {
  folder: string
  prefix: string
  maxSizeBytes: number
  allowedExtensions: readonly string[]
  defaultExtension: string
  defaultMimeType: string
  bucket: string
}

const ASSET_RULES: Record<SupabaseAssetCategory, AssetRule> = {
  video_cv: {
    folder: '',
    prefix: 'video_cv',
    maxSizeBytes: MAX_VIDEO_SIZE_BYTES,
    allowedExtensions: ['mp4', 'webm', 'mov'],
    defaultExtension: 'mp4',
    defaultMimeType: 'video/mp4',
    bucket: DEFAULT_ASSETS_BUCKET,
  },
  profile_image: {
    folder: 'profiles',
    prefix: 'img',
    maxSizeBytes: 5 * 1024 * 1024,
    allowedExtensions: ['png', 'jpg', 'jpeg', 'webp', 'gif'],
    defaultExtension: 'png',
    defaultMimeType: 'image/png',
    bucket: DEFAULT_ASSETS_BUCKET,
  },
  project_image: {
    folder: 'projects',
    prefix: 'proj',
    maxSizeBytes: 5 * 1024 * 1024,
    allowedExtensions: ['png', 'jpg', 'jpeg', 'webp', 'gif'],
    defaultExtension: 'png',
    defaultMimeType: 'image/png',
    bucket: DEFAULT_ASSETS_BUCKET,
  },
  company_logo: {
    folder: 'logos',
    prefix: 'logo',
    maxSizeBytes: 5 * 1024 * 1024,
    allowedExtensions: ['png', 'jpg', 'jpeg', 'webp', 'gif'],
    defaultExtension: 'png',
    defaultMimeType: 'image/png',
    bucket: DEFAULT_ASSETS_BUCKET,
  },
  cv_file: {
    folder: 'cvs',
    prefix: 'cv',
    maxSizeBytes: 10 * 1024 * 1024,
    allowedExtensions: ['pdf', 'doc', 'docx'],
    defaultExtension: 'pdf',
    defaultMimeType: 'application/pdf',
    bucket: DEFAULT_ASSETS_BUCKET,
  },
  cr_document: {
    folder: 'cr_docs',
    prefix: 'cr',
    maxSizeBytes: 10 * 1024 * 1024,
    allowedExtensions: ['pdf', 'png', 'jpg', 'jpeg', 'webp'],
    defaultExtension: 'pdf',
    defaultMimeType: 'application/pdf',
    bucket: DEFAULT_ASSETS_BUCKET,
  },
}

export interface UploadProgressCallback {
  (percentage: number): void
}

export function isSupabaseStorageConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY && typeof XMLHttpRequest !== 'undefined')
}

async function uploadToSupabaseObject(
  file: File,
  rule: AssetRule,
  userId?: number | string,
  onProgress?: UploadProgressCallback
): Promise<string> {
  if (!isSupabaseStorageConfigured()) {
    throw new Error('إعدادات التخزين السحابي غير مفعلة في هذه البيئة.')
  }
  if (file.size > rule.maxSizeBytes) {
    const limitMb = Math.round(rule.maxSizeBytes / (1024 * 1024))
    throw new Error(`حجم الملف يتجاوز الحد الأقصى المسموح (${limitMb} MB).`)
  }

  const rawExt = file.name.split('.').pop()?.toLowerCase() || ''
  const cleanExt = rule.allowedExtensions.includes(rawExt) ? rawExt : rule.defaultExtension
  const uniqueSlug = `${rule.prefix}_${userId || 'usr'}_${Date.now()}_${Math.random().toString(36).substring(2, 8)}.${cleanExt}`
  const objectPath = rule.folder ? `${rule.folder}/${uniqueSlug}` : uniqueSlug
  const baseUrl = SUPABASE_URL.replace(/\/+$/, '')
  const targetUrl = `${baseUrl}/storage/v1/object/${rule.bucket}/${objectPath}`

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', targetUrl)
    xhr.setRequestHeader('apikey', SUPABASE_ANON_KEY)
    xhr.setRequestHeader('Authorization', `Bearer ${SUPABASE_ANON_KEY}`)
    xhr.setRequestHeader('Content-Type', file.type || rule.defaultMimeType)
    xhr.setRequestHeader('x-upsert', 'true')

    if (xhr.upload && onProgress) {
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          onProgress(Math.round((event.loaded / event.total) * 100))
        }
      }
    }

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(`${baseUrl}/storage/v1/object/public/${rule.bucket}/${objectPath}`)
      } else {
        try {
          const errData = JSON.parse(xhr.responseText)
          reject(new Error(errData.message || errData.error || `فشل الرفع: رمز ${xhr.status}`))
        } catch {
          reject(new Error(`فشل رفع الملف إلى التخزين السحابي (رمز الخطأ: ${xhr.status})`))
        }
      }
    }

    xhr.onerror = () => {
      reject(new Error('انقطع الاتصال أثناء الرفع إلى السحابة.'))
    }

    xhr.send(file)
  })
}

/**
 * رفع ملف وسائط أو وثيقة مباشرة إلى Supabase Storage (FR-07 / FR-08 / FR-23)
 */
export async function uploadAssetToSupabase(
  file: File,
  category: SupabaseAssetCategory,
  userId?: number | string,
  onProgress?: UploadProgressCallback
): Promise<string> {
  return uploadToSupabaseObject(file, ASSET_RULES[category], userId, onProgress)
}

/**
 * رفع ملف فيديو مباشرة من المتصفح إلى حاوية التخزين في Supabase
 */
export async function uploadVideoToSupabase(
  file: File,
  userId?: number | string,
  onProgress?: UploadProgressCallback
): Promise<string> {
  return uploadToSupabaseObject(file, ASSET_RULES.video_cv, userId, onProgress)
}
