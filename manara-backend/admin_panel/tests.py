from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient
from accounts.models import User
from profiles.models import Company
from jobs.models import Job


class AdminPanelTestCase(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = User.objects.create_user(
            email='admin@example.com',
            name='System Admin',
            role='ADMIN',
            password='password123'
        )
        self.company_user = User.objects.create_user(
            email='comp_admin_test@example.com',
            name='Test Company',
            role='COMPANY',
            password='password123'
        )
        self.company = Company.objects.create(
            user=self.company_user,
            company_name='Test Company',
            registration_number='REG-100',
            description='Test Company Description',
            verification_status='PENDING'
        )
        self.job = Job.objects.create(
            company=self.company,
            title='Web Developer',
            description='Django fullstack',
            requirements='Django, React',
            specialization_required='Computer Science',
            qualification_required='BACHELOR',
            status='OPEN',
            closing_date=timezone.now() + timezone.timedelta(days=15)
        )
        self.client.force_authenticate(user=self.admin)

    def test_company_verification(self):
        resp = self.client.patch(f'/api/admin-panel/companies/{self.company.id}/verify/', {
            'verification_status': 'APPROVED'
        })
        self.assertEqual(resp.status_code, 200)
        self.company.refresh_from_db()
        self.assertEqual(self.company.verification_status, 'APPROVED')
        self.assertEqual(self.company.verified_by, self.admin)

    def test_company_verification_incomplete_rejected(self):
        """اختبار منع اعتماد شركة غير مكتملة البيانات (UC-08)."""
        incomplete_user = User.objects.create_user(
            email='incomplete@example.com',
            name='Incomplete Comp',
            role='COMPANY',
            password='password123'
        )
        incomplete_comp = Company.objects.create(
            user=incomplete_user,
            company_name='Incomplete Inc',
            registration_number='',
            description='',
            verification_status='PENDING'
        )
        resp = self.client.patch(f'/api/admin-panel/companies/{incomplete_comp.id}/verify/', {
            'verification_status': 'APPROVED'
        })
        self.assertEqual(resp.status_code, 400)
        self.assertIn('لا يمكن اعتماد الشركة قبل اكتمال البيانات', resp.data['error'])

    def test_admin_jobs_list(self):
        resp = self.client.get('/api/admin-panel/jobs/')
        self.assertEqual(resp.status_code, 200)
        results = resp.data.get('results', resp.data)
        self.assertGreaterEqual(len(results), 1)
        self.assertEqual(results[0]['title'], 'Web Developer')

    def test_admin_job_close_and_delete(self):
        # إغلاق الوظيفة من قِبل الأدمن
        resp = self.client.patch(f'/api/admin-panel/jobs/{self.job.id}/', {
            'status': 'CLOSED'
        })
        self.assertEqual(resp.status_code, 200)
        self.job.refresh_from_db()
        self.assertEqual(self.job.status, 'CLOSED')

        # حذف الوظيفة
        del_resp = self.client.delete(f'/api/admin-panel/jobs/{self.job.id}/')
        self.assertEqual(del_resp.status_code, 204)
        self.assertFalse(Job.objects.filter(id=self.job.id).exists())

    def test_admin_dashboard_and_reports(self):
        dash_resp = self.client.get('/api/admin-panel/dashboard/')
        self.assertEqual(dash_resp.status_code, 200)
        self.assertIn('users', dash_resp.data)
        self.assertIn('jobs', dash_resp.data)

        rep_resp = self.client.get('/api/admin-panel/reports/?type=jobs')
        self.assertEqual(rep_resp.status_code, 200)
        self.assertEqual(rep_resp.data['type'], 'jobs')

    def test_admin_reports_csv_export(self):
        """اختبار تصدير التقارير كملف CSV (FR-21)."""
        resp = self.client.get('/api/admin-panel/reports/?type=jobs&format=csv')
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp['Content-Type'], 'text/csv; charset=utf-8-sig')
        self.assertIn('attachment; filename="report_jobs.csv"', resp['Content-Disposition'])
        content = resp.content.decode('utf-8-sig')
        self.assertTrue('Job Title' in content or 'عنوان الوظيفة' in content)
        self.assertIn('Web Developer', content)

        # فحص المعامل export=csv أيضاً
        resp2 = self.client.get('/api/admin-panel/reports/?type=jobs&export=csv')
        self.assertEqual(resp2.status_code, 200)
        self.assertEqual(resp2['Content-Type'], 'text/csv; charset=utf-8-sig')

    def test_admin_company_rejection_saves_and_exposes_reason(self):
        """FR-23: حفظ rejection_reason عند رفض الشركة وإظهاره للشركة في ملفها."""
        reason_text = 'السجل التجاري غير واضح أو منتهي الصلاحية، يرجى إعادة الرفع بصيغة PDF واضحة.'
        resp = self.client.patch(f'/api/admin-panel/companies/{self.company.id}/verify/', {
            'verification_status': 'REJECTED',
            'rejection_reason': reason_text,
        })
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data.get('rejection_reason'), reason_text)

        self.company.refresh_from_db()
        self.assertEqual(self.company.verification_status, 'REJECTED')
        self.assertEqual(self.company.rejection_reason, reason_text)

        # التحقق من وصول سبب الرفض لواجهة الشركة نفسها
        comp_client = APIClient()
        comp_client.force_authenticate(user=self.company_user)
        comp_me = comp_client.get('/api/profiles/company/me/')
        self.assertEqual(comp_me.status_code, 200)
        self.assertEqual(comp_me.data.get('rejection_reason'), reason_text)

    def test_admin_dashboard_and_hiring_funnel_reports_fr21(self):
        """FR-21: تضمين shortlisted/hired في لوحة التحكم وتصدير تقرير hiring_funnel بكل الصيغ."""
        from profiles.models import GraduateProfile
        from jobs.models import Application

        grad_u = User.objects.create_user(
            email='funnel_grad@example.com', name='Funnel Grad', role='GRADUATE', password='password123'
        )
        gp = GraduateProfile.objects.create(user=grad_u, specialization='Computer Science')
        grad_u2 = User.objects.create_user(
            email='funnel_grad2@example.com', name='Funnel Grad 2', role='GRADUATE', password='password123'
        )
        gp2 = GraduateProfile.objects.create(user=grad_u2, specialization='Computer Science')

        Application.objects.create(job=self.job, profile=gp, status='SHORTLISTED')
        Application.objects.create(job=self.job, profile=gp2, status='HIRED')

        dash = self.client.get('/api/admin-panel/dashboard/')
        self.assertEqual(dash.status_code, 200)
        self.assertEqual(dash.data['applications']['shortlisted'], 1)
        self.assertEqual(dash.data['applications']['hired'], 1)

        rep_json = self.client.get('/api/admin-panel/reports/?type=hiring_funnel')
        self.assertEqual(rep_json.status_code, 200)
        self.assertEqual(rep_json.data['type'], 'hiring_funnel')
        data_block = rep_json.data['data']
        self.assertEqual(data_block['total_applications'], 2)
        self.assertEqual(data_block['shortlisted_count'], 1)
        self.assertEqual(data_block['hired_count'], 1)
        self.assertEqual(data_block['shortlist_rate'], 100.0)
        self.assertEqual(data_block['hire_conversion_rate'], 50.0)

        for fmt, expected_ct in [
            ('csv', 'text/csv; charset=utf-8-sig'),
            ('pdf', 'application/pdf'),
            ('excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'),
        ]:
            export_res = self.client.get(f'/api/admin-panel/reports/?type=hiring_funnel&format={fmt}')
            self.assertEqual(export_res.status_code, 200, f"Failed export for {fmt}")
            self.assertEqual(export_res['Content-Type'], expected_ct)

