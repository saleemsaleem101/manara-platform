/**
 * Unified list of Yemeni universities and cities shared across registration and profile forms.
 */

export const YEMEN_UNIVERSITIES: readonly string[] = [
  'جامعة صنعاء',
  'جامعة العلوم والتكنولوجيا',
  'جامعة عدن',
  'جامعة تعز',
  'جامعة ذمار',
  'جامعة إب',
  'جامعة حضرموت',
  'الجامعة اللبنانية الدولية',
  'جامعة الرازي',
  'جامعة سبأ',
] as const

export const YEMEN_CITIES: readonly string[] = [
  'صنعاء',
  'عدن',
  'تعز',
  'الحديدة',
  'حضرموت (المكلا)',
  'إب',
  'ذمار',
  'مأرب',
] as const

export const COMPANY_INDUSTRIES: readonly string[] = [
  'تقنية المعلومات والبرمجيات',
  'الاتصالات وتقنية الشبكات',
  'الخدمات المالية والمصرفية',
  'التجارة الإلكترونية واللوجستيات',
  'الاستشارات والحلول المؤسسية',
  'التسويق والإعلام الرقمي',
  'التعليم والتدريب',
] as const

export function isCustomOptionValue(
  value: string | undefined | null,
  options: readonly string[]
): boolean {
  const trimmed = (value || '').trim()
  return Boolean(trimmed && trimmed !== 'أخرى' && !options.includes(trimmed))
}
