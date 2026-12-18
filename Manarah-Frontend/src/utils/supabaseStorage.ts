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

function bytesStartWith(bytes: Uint8Array, prefix: readonly number[]): boolean {
  if (bytes.length < prefix.length) return false
  for (let i = 0; i < prefix.length; i += 1) {
    if (bytes[i] !== prefix[i]) return false
  }
  return true
}

function isImageMagicBytes(bytes: Uint8Array): boolean {
  const isJpeg = bytesStartWith(bytes, [0xff, 0xd8, 0xff])
  const isPng = bytesStartWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  const isGif87 = bytesStartWith(bytes, [0x47, 0x49, 0x46, 0x38, 0x37, 0x61])
  const isGif89 = bytesStartWith(bytes, [0x47, 0x49, 0x46, 0x38, 0x39, 0x61])
  const isRiff = bytesStartWith(bytes, [0x52, 0x49, 0x46, 0x46])
  const isWebp =
    isRiff &&
    bytes.length >= 12 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  return isJpeg || isPng || isGif87 || isGif89 || isWebp
}

function isPdfMagicBytes(bytes: Uint8Array): boolean {
  return bytesStartWith(bytes, [0x25, 0x50, 0x44, 0x46]) // %PDF
}

function isOfficeDocMagicBytes(bytes: Uint8Array): boolean {
  const isZipDocx = bytesStartWith(bytes, [0x50, 0x4b, 0x03, 0x04]) // PK\x03\x04
  const isOleDoc = bytesStartWith(bytes, [0xd0, 0xcf, 0x11, 0xe0]) // DOC
  return isZipDocx || isOleDoc
}

function isVideoMagicBytes(bytes: Uint8Array): boolean {
  const isMp4OrMov =
    bytes.length >= 8 &&
    bytes[4] === 0x66 && // f
    bytes[5] === 0x74 && // t
    bytes[6] === 0x79 && // y
    bytes[7] === 0x70 // p
  const isWebmOrMkv = bytesStartWith(bytes, [0x1a, 0x45, 0xdf, 0xa3])
  const isAvi =
    bytesStartWith(bytes, [0x52, 0x49, 0x46, 0x46]) &&
    bytes.length >= 12 &&
    bytes[8] === 0x41 &&
    bytes[9] === 0x56 &&
    bytes[10] === 0x49 &&
    bytes[11] === 0x20
  return isMp4OrMov || isWebmOrMkv || isAvi
}

export function validateMagicBytes(bytes: Uint8Array, category: SupabaseAssetCategory): boolean {
  switch (category) {
    case 'profile_image':
    case 'project_image':
    case 'company_logo':
      return isImageMagicBytes(bytes)
    case 'cv_file':
      return isPdfMagicBytes(bytes) || isOfficeDocMagicBytes(bytes)
    case 'cr_document':
      return isPdfMagicBytes(bytes) || isImageMagicBytes(bytes)
    case 'video_cv':
      return isVideoMagicBytes(bytes)
  }
}

export async function validateFileForSupabaseUpload(
  file: File,
  category: SupabaseAssetCategory
): Promise<{ ok: boolean; ext?: string; error?: string }> {
  const rule = ASSET_RULES[category]
  if (file.size > rule.maxSizeBytes) {
    const limitMb = Math.round(rule.maxSizeBytes / (1024 * 1024))
    return { ok: false, error: `حجم الملف يتجاوز الحد الأقصى المسموح (${limitMb} MB).` }
  }

  const parts = file.name.split('.')
  const rawExt = parts.length > 1 ? (parts.pop()?.toLowerCase() || '') : ''
  if (!rawExt || !rule.allowedExtensions.includes(rawExt)) {
    return {
      ok: false,
      error: `امتداد الملف غير مدعوم. الامتدادات المسموحة: ${rule.allowedExtensions.join(', ').toUpperCase()}.`,
    }
  }

  try {
    const headerBuffer = await file.slice(0, 16).arrayBuffer()
    const headerBytes = new Uint8Array(headerBuffer)
    if (!validateMagicBytes(headerBytes, category)) {
      return {
        ok: false,
        error: 'التوقيع الرقمي لمحتوى الملف لا يطابق نوع الملف المسموح به (FR-27).',
      }
    }
  } catch {
    return { ok: false, error: 'تعذر قراءة الملف والتحقق من سلامته الرقمية.' }
  }

  return { ok: true, ext: rawExt }
}

async function uploadToSupabaseObject(
  file: File,
  category: SupabaseAssetCategory,
  userId?: number | string,
  onProgress?: UploadProgressCallback
): Promise<string> {
  if (!isSupabaseStorageConfigured()) {
    throw new Error('إعدادات التخزين السحابي غير مفعلة في هذه البيئة.')
  }
  const rule = ASSET_RULES[category]
  const validation = await validateFileForSupabaseUpload(file, category)
  if (!validation.ok || !validation.ext) {
    throw new Error(validation.error || 'الملف غير صالح للرفع السحابي.')
  }

  const cleanExt = validation.ext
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
  return uploadToSupabaseObject(file, category, userId, onProgress)
}

/**
 * رفع ملف فيديو مباشرة من المتصفح إلى حاوية التخزين في Supabase
 */
export async function uploadVideoToSupabase(
  file: File,
  userId?: number | string,
  onProgress?: UploadProgressCallback
): Promise<string> {
  return uploadToSupabaseObject(file, 'video_cv', userId, onProgress)
}
