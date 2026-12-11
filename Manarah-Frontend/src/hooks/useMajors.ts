import { useEffect, useState } from 'react'
import { api } from '../services/api'
import { DEFAULT_CANONICAL_MAJORS } from '../constants/skillsTaxonomy'
import type { MajorItem } from '../types'

/**
 * خطاف مشترك لجلب قائمة التخصصات المعيارية من /api/profiles/majors/
 * مع دمج احتياطي آمن لضمان توافق الأسماء في النماذج والبحث.
 */
export function useMajors() {
  const [majors, setMajors] = useState<MajorItem[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    let active = true
    api
      .getMajors()
      .then((rows) => {
        if (active) setMajors(rows)
      })
      .catch(() => {
        // fallback handled cleanly below via DEFAULT_CANONICAL_MAJORS
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const selectableMajors = majors.filter(
    (m) => m.major_name !== 'الحوسبة وتقنية المعلومات'
  )

  const majorNames = Array.from(
    new Set([
      ...selectableMajors.map((m) => m.major_name),
      ...DEFAULT_CANONICAL_MAJORS,
    ])
  )

  return {
    majors: selectableMajors,
    allMajors: majors,
    majorNames,
    isLoading,
  }
}
