/**
 * Shared validation rules for passwords and form fields
 * سبرنت 1: MNRA-48, MNRA-53
 */

export const MAX_BIO_WORDS = 150

export interface FullNameValidationResult {
  isValid: boolean
  partsCount: number
  errorMessage?: string
}

export function validateFullName(name: string): FullNameValidationResult {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  const partsCount = parts.length
  const isValid = partsCount >= 4
  return {
    isValid,
    partsCount,
    errorMessage: isValid
      ? undefined
      : 'يرجى إدخال الاسم الكامل (رباعي على الأقل: الاسم الأول، الأب، الجد، اللقب).',
  }
}

export function countWords(text: string): number {
  const trimmed = text.trim()
  return trimmed ? trimmed.split(/\s+/).length : 0
}

export interface BioValidationResult {
  isValid: boolean
  wordCount: number
  errorMessage?: string
}

export function validateBioWordCount(
  bio: string,
  maxWords: number = MAX_BIO_WORDS
): BioValidationResult {
  const wordCount = countWords(bio)
  const isValid = wordCount <= maxWords
  return {
    isValid,
    wordCount,
    errorMessage: isValid
      ? undefined
      : `يجب ألا تتجاوز النبذة التعريفية ${maxWords} كلمة (الحالي: ${wordCount} كلمة).`,
  }
}

export interface LoginErrorShape {
  message?: string
  status?: number
  data?: {
    email_verified?: boolean
    is_active?: boolean
    email?: string
  }
}

/**
 * Determines whether a login error specifically indicates an unverified email
 * (and NEVER treats a disabled account with is_active === false as unverified).
 */
export function isUnverifiedAccountError(err: unknown): boolean {
  const errorObj = err as LoginErrorShape | undefined
  if (!errorObj) return false
  if (errorObj.data?.is_active === false) return false
  if (errorObj.data?.email_verified === false) return true
  const msg = errorObj.message || ''
  return msg.includes('تأكيد بريدك') || msg.includes('تفعيل الحساب')
}

export interface PasswordValidationResult {
  isValid: boolean
  hasMinLength: boolean
  hasNumber: boolean
  hasLetter: boolean
  errorMessage?: string
}

export function validatePassword(password: string): PasswordValidationResult {
  const hasMinLength = password.length >= 8
  const hasNumber = /\d/.test(password)
  const hasLetter = /[a-zA-Z\u0600-\u06FF]/.test(password)

  let errorMessage: string | undefined
  if (!hasMinLength) {
    errorMessage = 'يجب ألا تقل كلمة المرور عن 8 خانات.'
  } else if (!hasNumber || !hasLetter) {
    errorMessage = 'يجب أن تشتمل كلمة المرور على أحرف وأرقام معاً.'
  }

  return {
    isValid: hasMinLength && hasNumber && hasLetter,
    hasMinLength,
    hasNumber,
    hasLetter,
    errorMessage,
  }
}
