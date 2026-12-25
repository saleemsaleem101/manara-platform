import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const SRC_ROOT = path.resolve(__dirname, '..')

describe('Chapter 4 UI polish & company verification gating regressions', () => {
  it('gates company role badge and publish job CTA by companyStatus === APPROVED', () => {
    const userMenu = fs.readFileSync(path.join(SRC_ROOT, 'components/UserMenu.tsx'), 'utf-8')
    const navbar = fs.readFileSync(path.join(SRC_ROOT, 'components/Navbar.tsx'), 'utf-8')
    const companyJobs = fs.readFileSync(path.join(SRC_ROOT, 'pages/CompanyJobsPage.tsx'), 'utf-8')

    expect(userMenu).toContain('companyStatus')
    expect(userMenu).toContain('طلب الاعتماد مرفوض')
    expect(userMenu).toContain('منشأة قيد التدقيق')
    expect(navbar).toContain("companyStatus === 'APPROVED'")
    expect(navbar).toContain('{isApprovedCompany && (')
    expect(companyJobs).toContain("companyStatus === 'APPROVED'")
  })

  it('isolates BiDi formula with <bdi dir="ltr"> and distinguishes SUBMITTED/WITHDRAWN in status history', () => {
    const candidatePage = fs.readFileSync(
      path.join(SRC_ROOT, 'pages/CompanyCandidateProfilePage.tsx'),
      'utf-8'
    )

    expect(candidatePage).toContain('<bdi dir="ltr">|A∩B|_w / |B|_w</bdi>')
    expect(candidatePage).toContain("item.new_status === 'SUBMITTED'")
    expect(candidatePage).toContain("'تم التقديم'")
    expect(candidatePage).toContain("item.new_status === 'WITHDRAWN'")
    expect(candidatePage).toContain("'تم سحب الطلب'")
    expect(candidatePage).not.toContain('توافق عكسي')
  })

  it('removes internal Word diagram badge and markdown backticks from AdminTaxonomyManagementPage', () => {
    const taxonomyPage = fs.readFileSync(
      path.join(SRC_ROOT, 'pages/AdminTaxonomyManagementPage.tsx'),
      'utf-8'
    )

    expect(taxonomyPage).not.toContain('مخطط الأصناف')
    expect(taxonomyPage).not.toContain('manageSkillDictionary')
    expect(taxonomyPage).not.toContain('`Skill`')
    expect(taxonomyPage).toContain('إدارة القاموس المعياري والتخصصات')
  })

  it('sets dir="ltr" on the native date input in JobDetailsFormFields and keeps all 6 admin report cards', () => {
    const jobFields = fs.readFileSync(
      path.join(SRC_ROOT, 'components/jobs/JobDetailsFormFields.tsx'),
      'utf-8'
    )
    const adminDashboard = fs.readFileSync(
      path.join(SRC_ROOT, 'pages/AdminDashboardReportsPage.tsx'),
      'utf-8'
    )

    expect(jobFields).toContain('placeholder="سنة / شهر / يوم (اختياري)"')
    expect(jobFields).toContain("type={isDeadlineDateMode ? 'date' : 'text'}")
    expect(jobFields).toContain("dir={isDeadlineDateMode ? 'ltr' : 'rtl'}")
    for (const reportType of [
      "'jobs'",
      "'match_scores'",
      "'specializations'",
      "'skills'",
      "'companies'",
      "'hiring_funnel'",
    ]) {
      expect(adminDashboard).toContain(`handleExportReport(${reportType}`)
    }
  })
})
