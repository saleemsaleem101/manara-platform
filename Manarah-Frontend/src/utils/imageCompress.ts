/**
 * ضغط الصور الكبيرة تلقائياً في المتصفح قبل الرفع السحابي لتحسين السرعة على الشبكات البطيئة.
 * يحتفظ بالملف الأصلي كما هو إذا كان صغيراً أو بصيغة GIF أو خارج بيئة المتصفح.
 */

export interface ImageCompressOptions {
  /** لا يتم الضغط إذا كان حجم الصورة أصغر من أو يساوي هذا الحد (الافتراضي: 1.5 MB). */
  thresholdBytes?: number
  /** الحد الأقصى للعرض أو الارتفاع بالبكسل (الافتراضي: 1200px). */
  maxDimension?: number
  /** جودة الضغط بين 0.1 و 1.0 (الافتراضي: 0.82). */
  quality?: number
}

const DEFAULT_THRESHOLD_BYTES = 1.5 * 1024 * 1024
const DEFAULT_MAX_DIMENSION = 1200
const DEFAULT_QUALITY = 0.82

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('تعذر قراءة أبعاد الصورة لضغطها.'))
    img.src = src
  })
}

function canvasToBlob(canvas: HTMLCanvasElement, mimeType: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality)
  })
}

export async function compressImageIfNeeded(
  file: File,
  options: ImageCompressOptions = {}
): Promise<File> {
  const thresholdBytes = options.thresholdBytes ?? DEFAULT_THRESHOLD_BYTES
  const maxDimension = options.maxDimension ?? DEFAULT_MAX_DIMENSION
  const quality = options.quality ?? DEFAULT_QUALITY

  // تجاهل الصور الصغيرة، وصور GIF المتحركة، وبيئة Node/SSR
  if (
    !file ||
    file.size <= thresholdBytes ||
    file.type === 'image/gif' ||
    !file.type.startsWith('image/') ||
    typeof document === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    return file
  }

  let objectUrl = ''
  try {
    objectUrl = URL.createObjectURL(file)
    const img = await loadImageElement(objectUrl)
    const origW = img.naturalWidth || img.width
    const origH = img.naturalHeight || img.height
    if (!origW || !origH) return file

    let targetW = origW
    let targetH = origH
    const longest = Math.max(origW, origH)
    if (longest > maxDimension) {
      const ratio = maxDimension / longest
      targetW = Math.max(1, Math.round(origW * ratio))
      targetH = Math.max(1, Math.round(origH * ratio))
    }

    const canvas = document.createElement('canvas')
    canvas.width = targetW
    canvas.height = targetH
    const ctx = canvas.getContext('2d')
    if (!ctx) return file

    ctx.drawImage(img, 0, 0, targetW, targetH)

    // استخدام WebP عند دعمه (أخف حجماً)، وإلا الرجوع إلى JPEG
    const preferredMime = file.type === 'image/webp' ? 'image/webp' : 'image/jpeg'
    let blob = await canvasToBlob(canvas, preferredMime, quality)
    if (!blob && preferredMime !== 'image/jpeg') {
      blob = await canvasToBlob(canvas, 'image/jpeg', quality)
    }
    if (!blob || blob.size >= file.size) {
      return file
    }

    const outMime = blob.type || preferredMime
    const outExt = outMime === 'image/webp' ? 'webp' : 'jpg'
    const baseName = file.name.replace(/\.[^.]+$/, '') || 'image'
    return new File([blob], `${baseName}.${outExt}`, {
      type: outMime,
      lastModified: Date.now(),
    })
  } catch {
    // عند أي تعذر تقني في Canvas نُعيد الملف الأصلي بأمان
    return file
  } finally {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl)
    }
  }
}
