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
            cr_document_url='https://cdn.manara.ye/reg_100.pdf',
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

        # رفض اعتماد شركة لديها سجل تجاري لكن بدون إرفاق وثيقة السجل التجاري (cr_document_url)
        no_doc_user = User.objects.create_user(
            email='nodoc@example.com',
            name='No Doc Comp',
            role='COMPANY',
            password='password123'
        )
        no_doc_comp = Company.objects.create(
            user=no_doc_user,
            company_name='No Doc Inc',
            commercial_reg='REG-NO-DOC',
            description='Has reg without doc',
            verification_status='PENDING'
        )
        no_doc_resp = self.client.patch(f'/api/admin-panel/companies/{no_doc_comp.id}/verify/', {
            'verification_status': 'APPROVED'
        })
        self.assertEqual(no_doc_resp.status_code, 400)
        self.assertIn('وثيقة السجل التجاري', no_doc_resp.data['error'])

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


class AdminDictionaryAndMethodsTestCase(TestCase):
    """اختبارات المرحلة 1–5: إدارة قاموس المهارات والمترادفات والتخصصات + دوال Administrator (الشكل 3-8)."""

    def setUp(self):
        self.client = APIClient()
        self.admin = User.objects.create_user(
            email='dict_admin@manara.edu.ye',
            name='مدير القاموس المعرفي',
            role='ADMIN',
            password='AdminPassword@2026',
            email_verified=True,
        )
        self.grad = User.objects.create_user(
            email='dict_grad@manara.edu.ye',
            name='خريج غير مخول للإدارة',
            role='GRADUATE',
            password='GradPassword@2026',
            email_verified=True,
        )
        self.comp_user = User.objects.create_user(
            email='dict_comp@manara.edu.ye',
            name='شركة قيد الاعتماد',
            role='COMPANY',
            password='CompPassword@2026',
            email_verified=True,
        )
        self.company = Company.objects.create(
            user=self.comp_user,
            company_name='شركة اختبار الاعتماد',
            commercial_reg='CR-DICT-01',
            cr_document_url='https://cdn.manara.ye/cr_dict_01.pdf',
            verification_status='PENDING',
        )

    def test_administrator_class_diagram_methods(self):
        """التحقق من دوال manageSkillDictionary() و verifyCompany() على Administrator (الشكل 3-8)."""
        from django.core.exceptions import ValidationError
        from admin_panel.models import Administrator
        from profiles.models import Skill, SkillAlias, Major

        skill = Skill.objects.create(name='Rust Systems', category='TECHNICAL')
        SkillAlias.objects.create(skill=skill, alias_name='Rust Lang')
        Major.objects.create(major_name='هندسة الأنظمة المدمجة', college='الحاسوب وتقنية المعلومات')

        admin_proxy = Administrator.objects.get(pk=self.admin.pk)
        dictionary_summary = admin_proxy.manageSkillDictionary()
        self.assertEqual(dictionary_summary['skills_count'], 1)
        self.assertEqual(dictionary_summary['aliases_count'], 1)
        self.assertEqual(dictionary_summary['majors_count'], 1)

        # رفض الاعتماد دون وثيقة CR في approveRejectCompany أيضاً
        missing_doc_user = User.objects.create_user(
            email='nodoc_proxy@manara.edu.ye', name='شركة ناقصة', role='COMPANY', password='CompPassword@2026'
        )
        missing_doc_comp = Company.objects.create(
            user=missing_doc_user,
            company_name='شركة بلا وثيقة',
            commercial_reg='CR-NODOC-PROXY',
            verification_status='PENDING',
        )
        with self.assertRaises(ValidationError):
            admin_proxy.verifyCompany(missing_doc_comp, 'APPROVED')

        admin_proxy.verifyCompany(self.company, 'APPROVED')
        self.company.refresh_from_db()
        self.assertEqual(self.company.verification_status, 'APPROVED')
        self.assertTrue(self.company.is_verified)

    def test_admin_taxonomy_skills_aliases_and_majors_crud(self):
        """التحقق من CRUD المهارات والمترادفات والتخصصات لمدير النظام وحظر غير المصرح لهم."""
        # حظر غير الأدمن
        self.client.force_authenticate(user=self.grad)
        self.assertEqual(self.client.get('/api/admin-panel/skills/').status_code, 403)
        self.assertEqual(self.client.get('/api/admin-panel/skill-aliases/').status_code, 403)
        self.assertEqual(self.client.get('/api/admin-panel/majors/').status_code, 403)

        self.client.force_authenticate(user=self.admin)

        # 1. Skills CRUD
        sk_create = self.client.post('/api/admin-panel/skills/', {
            'name': 'FastAPI',
            'category': 'TECHNICAL',
        }, format='json')
        self.assertEqual(sk_create.status_code, 201)
        skill_id = sk_create.data['id']

        sk_list = self.client.get('/api/admin-panel/skills/')
        self.assertEqual(sk_list.status_code, 200)
        self.assertIsInstance(sk_list.data, list)
        self.assertTrue(any(item['id'] == skill_id for item in sk_list.data))

        sk_patch = self.client.patch(f'/api/admin-panel/skills/{skill_id}/', {
            'name': 'FastAPI Framework',
        }, format='json')
        self.assertEqual(sk_patch.status_code, 200)
        self.assertEqual(sk_patch.data['name'], 'FastAPI Framework')

        # 2. SkillAliases CRUD
        al_create = self.client.post('/api/admin-panel/skill-aliases/', {
            'skill': skill_id,
            'alias_name': 'Fast API Python',
        }, format='json')
        self.assertEqual(al_create.status_code, 201)
        alias_id = al_create.data['id']
        self.assertEqual(al_create.data['skill_name'], 'FastAPI Framework')

        al_list = self.client.get('/api/admin-panel/skill-aliases/')
        self.assertEqual(al_list.status_code, 200)
        self.assertIsInstance(al_list.data, list)
        self.assertEqual(len(al_list.data), 1)

        al_patch = self.client.patch(f'/api/admin-panel/skill-aliases/{alias_id}/', {
            'alias_name': 'FastAPI ASGI',
        }, format='json')
        self.assertEqual(al_patch.status_code, 200)
        self.assertEqual(al_patch.data['alias_name'], 'FastAPI ASGI')

        # 3. Majors CRUD
        root_major = self.client.post('/api/admin-panel/majors/', {
            'major_name': 'الحوسبة وتقنية المعلومات',
            'college': 'الحاسوب وتقنية المعلومات',
            'major_family': 'COMPUTING',
        }, format='json')
        self.assertEqual(root_major.status_code, 201)
        child_major = self.client.post('/api/admin-panel/majors/', {
            'major_name': 'هندسة السحابة',
            'college': 'الحاسوب وتقنية المعلومات',
            'major_family': 'COMPUTING',
            'parent_major': root_major.data['id'],
        }, format='json')
        self.assertEqual(child_major.status_code, 201)
        self.assertEqual(child_major.data['parent_major_name'], 'الحوسبة وتقنية المعلومات')

        # Delete resources cleanly
        self.assertEqual(self.client.delete(f'/api/admin-panel/skill-aliases/{alias_id}/').status_code, 204)
        self.assertEqual(self.client.delete(f'/api/admin-panel/skills/{skill_id}/').status_code, 204)
        self.assertEqual(self.client.delete(f"/api/admin-panel/majors/{child_major.data['id']}/").status_code, 204)

    def test_phase2_real_skills_demand_specializations_and_match_scores_reports(self):
        """المرحلة 2: تقارير المهارات والتخصصات/الجامعات الفعلية وتوافق PDF/Excel/CSV دون أرقام صورية."""
        from jobs.models import Job, JobSkill
        from matching.models import MatchingResult
        from profiles.models import Company, GraduateProfile, GraduateSkill, Skill

        comp_user = User.objects.create_user(
            email='rep2_comp@manara.edu.ye', name='شركة تقارير', role='COMPANY', password='Password@123'
        )
        comp = Company.objects.create(
            user=comp_user, company_name='شركة تقارير', commercial_reg='CR-REP2', verification_status='APPROVED'
        )
        job = Job.objects.create(
            company=comp,
            title='مهندس بايثون',
            description='وصف',
            required_major='هندسة البرمجيات',
            status='OPEN',
        )
        sk_py = Skill.objects.create(name='Python Rep2', category='TECHNICAL')
        JobSkill.objects.create(job=job, skill=sk_py, required_level='ADVANCED', weight=1.0)

        gp = GraduateProfile.objects.create(
            user=self.grad,
            university='جامعة صنعاء',
            specialization='هندسة البرمجيات',
            qualification_level='BACHELOR',
        )
        GraduateSkill.objects.create(profile=gp, skill=sk_py, proficiency_level='ADVANCED')
        MatchingResult.objects.create(job=job, graduate=gp, skills_score=1.0, final_score=0.9)

        self.client.force_authenticate(user=self.admin)

        # 1. تقرير skills يحمل أرقام قاعدة البيانات الفعلية (دون أرقام 70+idx*2 الصورية)
        skills_res = self.client.get('/api/admin-panel/reports/?type=skills')
        self.assertEqual(skills_res.status_code, 200)
        rows = skills_res.data['data']
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]['job_demand_count'], 1)
        self.assertEqual(rows[0]['demand_share_percent'], 100.0)
        self.assertEqual(rows[0]['coverage_percent'], 100.0)

        skills_csv = self.client.get('/api/admin-panel/reports/?type=skills&format=csv').content.decode('utf-8-sig')
        self.assertIn('100.0%', skills_csv)
        self.assertNotIn('72%', skills_csv)

        # 2. تقرير specializations الجديد يرجع التخصصات والجامعات الحقيقية بكل الصيغ
        spec_res = self.client.get('/api/admin-panel/reports/?type=specializations')
        self.assertEqual(spec_res.status_code, 200)
        spec_data = spec_res.data['data']
        self.assertEqual(spec_data['specializations'][0]['specialization'], 'هندسة البرمجيات')
        self.assertEqual(spec_data['specializations'][0]['graduates_count'], 1)
        self.assertEqual(spec_data['specializations'][0]['jobs_count'], 1)
        self.assertEqual(spec_data['universities'][0]['university'], 'جامعة صنعاء')

        for rtype in ('skills', 'match_scores', 'specializations'):
            for fmt, ctype in (
                ('csv', 'text/csv; charset=utf-8-sig'),
                ('pdf', 'application/pdf'),
                ('excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'),
            ):
                exp = self.client.get(f'/api/admin-panel/reports/?type={rtype}&format={fmt}')
                self.assertEqual(exp.status_code, 200, f'Export failed for {rtype}/{fmt}')
                self.assertEqual(exp['Content-Type'], ctype)

    def test_admin_job_update_recalculates_matches_and_delete_with_apps_returns_400(self):
        """إعادة حساب التوافق عند تعديل الوظيفة من لوحة الإدارة ومنع حذف وظيفة مرتبطة بطلبات بـ 400."""
        from jobs.models import Application, Job
        from matching.models import MatchingResult
        from profiles.models import GraduateProfile

        self.company.verification_status = 'APPROVED'
        self.company.save(update_fields=['verification_status'])
        job = Job.objects.create(
            company=self.company,
            title='مهندس برمجيات للإدارة',
            description='وصف',
            required_major='علوم الحاسوب',
            qualification_required='BACHELOR',
            status='OPEN',
        )
        gp = GraduateProfile.objects.create(
            user=self.grad,
            specialization='هندسة البرمجيات',
            qualification_level='BACHELOR',
        )
        app = Application.objects.create(job=job, profile=gp, status='SUBMITTED')
        mr = MatchingResult.objects.create(
            application=app,
            job=job,
            graduate=gp,
            skills_score=0.0,
            projects_score=0.0,
            experience_score=0.0,
            specialization_score=0.0,
            qualification_score=0.0,
            final_score=0.0,
        )

        self.client.force_authenticate(user=self.admin)
        patch_res = self.client.patch(
            f'/api/admin-panel/jobs/{job.id}/',
            {'required_major': 'هندسة البرمجيات'},
            format='json',
        )
        self.assertEqual(patch_res.status_code, 200)
        mr.refresh_from_db()
        app.refresh_from_db()
        self.assertGreater(mr.final_score, 0.0)
        self.assertGreater(app.match_score, 0.0)

        del_res = self.client.delete(f'/api/admin-panel/jobs/{job.id}/')
        self.assertEqual(del_res.status_code, 400)
        self.assertIn('CLOSED', del_res.data.get('error', ''))
        self.assertTrue(Job.objects.filter(id=job.id).exists())

    def test_openapi_schema_and_docs_endpoints_nfr08(self):
        """التحقق من توفر مخطط OpenAPI 3.0.3 وصفحة التوثيق التفاعلية (/api/schema/ و/api/docs/)."""
        anon = APIClient()
        schema_res = anon.get('/api/schema/')
        self.assertEqual(schema_res.status_code, 200)
        self.assertEqual(schema_res.data.get('openapi'), '3.0.3')
        paths = schema_res.data.get('paths', {})
        self.assertIn('/api/auth/login/', paths)
        self.assertIn('/api/jobs/', paths)
        self.assertIn('/api/admin-panel/reports/', paths)

        docs_res = anon.get('/api/docs/')
        self.assertEqual(docs_res.status_code, 200)
        self.assertIn('text/html', docs_res['Content-Type'])
        self.assertIn('/api/schema/', docs_res.content.decode('utf-8'))


class AdminPanelPhase2FiveSprintsFixTests(TestCase):
    """اختبارات المرحلة 2: P1-3 وP1-4 وP2-1 وP2-7 وP2-8 وP2-9 في لوحة الإدارة."""

    def setUp(self):
        from profiles.models import GraduateProfile

        self.client = APIClient()
        self.admin = User.objects.create_user(
            email='p2_admin@manara.com',
            name='Phase2 Admin',
            role='ADMIN',
            password='Password123!',
            email_verified=True,
        )
        self.company_user = User.objects.create_user(
            email='p2_company@manara.com',
            name='Phase2 Company User',
            role='COMPANY',
            password='Password123!',
            email_verified=True,
        )
        self.company = Company.objects.create(
            user=self.company_user,
            company_name='شركة الرواد التقنية',
            commercial_reg='CR-P2-ADMIN-01',
            cr_document_url='https://cdn.manarah.ye/cr-p2.pdf',
            verification_status='APPROVED',
        )
        self.grad_user = User.objects.create_user(
            email='p2_grad@manara.com',
            name='Phase2 Graduate',
            role='GRADUATE',
            password='Password123!',
            email_verified=True,
        )
        self.grad_profile = GraduateProfile.objects.create(
            user=self.grad_user,
            specialization='الأمن السيبراني',
            qualification_level='BACHELOR',
        )
        self.job_open = Job.objects.create(
            company=self.company,
            title='مهندس نظم سحابية',
            description='إدارة البنية التحتية السحابية',
            required_major='الأمن السيبراني',
            location='عدن',
            status='OPEN',
        )
        self.job_hidden = Job.objects.create(
            company=self.company,
            title='وظيفة مخفية للمراجعة',
            description='إعلان قيد المراجعة الإدارية',
            required_major='علوم الحاسوب',
            location='صنعاء',
            status='HIDDEN',
        )
        self.client.force_authenticate(user=self.admin)

    def test_p1_3_delete_used_skill_returns_400_and_major_handles_protected_error(self):
        from unittest.mock import patch
        from django.db.models.deletion import ProtectedError
        from jobs.models import JobSkill
        from profiles.models import Major, Skill

        sk_used = Skill.objects.create(name='P2UsedSkill', category='TECHNICAL')
        sk_unused = Skill.objects.create(name='P2UnusedSkill', category='TECHNICAL')
        JobSkill.objects.create(job=self.job_open, skill=sk_used)

        res_used = self.client.delete(f'/api/admin-panel/skills/{sk_used.id}/')
        self.assertEqual(res_used.status_code, 400)
        self.assertIn('P2UsedSkill', res_used.data.get('error', ''))
        self.assertTrue(Skill.objects.filter(pk=sk_used.id).exists())

        res_unused = self.client.delete(f'/api/admin-panel/skills/{sk_unused.id}/')
        self.assertEqual(res_unused.status_code, 204)
        self.assertFalse(Skill.objects.filter(pk=sk_unused.id).exists())

        major = Major.objects.create(major_name='تخصص اختبار P2', college='الحاسوب')
        with patch(
            'admin_panel.views.AdminMajorDetailView.perform_destroy',
            side_effect=ProtectedError('Protected major', set()),
        ):
            res_major_prot = self.client.delete(f'/api/admin-panel/majors/{major.id}/')
        self.assertEqual(res_major_prot.status_code, 400)
        self.assertIn('تخصص اختبار P2', res_major_prot.data.get('error', ''))

        res_major_ok = self.client.delete(f'/api/admin-panel/majors/{major.id}/')
        self.assertEqual(res_major_ok.status_code, 204)

    def test_p1_4_admin_skills_returns_accurate_graduates_and_jobs_counts(self):
        from jobs.models import JobSkill
        from profiles.models import GraduateSkill, Skill, SkillAlias

        sk = Skill.objects.create(name='P2CountedSkill', category='TECHNICAL')
        SkillAlias.objects.create(skill=sk, alias_name='p2cs')
        GraduateSkill.objects.create(profile=self.grad_profile, skill=sk)
        JobSkill.objects.create(job=self.job_open, skill=sk)

        res_list = self.client.get('/api/admin-panel/skills/?search=P2CountedSkill')
        self.assertEqual(res_list.status_code, 200)
        self.assertEqual(len(res_list.data), 1)
        row = res_list.data[0]
        self.assertEqual(row['graduates_count'], 1)
        self.assertEqual(row['jobs_count'], 1)
        self.assertEqual(row['aliases_count'], 1)

        res_detail = self.client.get(f'/api/admin-panel/skills/{sk.id}/')
        self.assertEqual(res_detail.status_code, 200)
        self.assertEqual(res_detail.data['graduates_count'], 1)
        self.assertEqual(res_detail.data['jobs_count'], 1)

    def test_p2_1_excel_report_excludes_ai_phrase_and_maps_hidden_status(self):
        import io
        import openpyxl

        res = self.client.get('/api/admin-panel/reports/?type=jobs&format=excel')
        self.assertEqual(res.status_code, 200)
        wb = openpyxl.load_workbook(io.BytesIO(res.content))
        ws = wb.active
        row2_text = str(ws['A2'].value or '')
        self.assertNotIn('للذكاء الاصطناعي', row2_text)
        self.assertIn('الموزونة', row2_text)

        statuses = [
            ws.cell(row=r, column=5).value
            for r in range(5, ws.max_row + 1)
        ]
        self.assertIn('مخفية', statuses)

    def test_p2_7_admin_jobs_search_matches_company_major_location_and_title(self):
        for query in ('الرواد', 'الأمن السيبراني', 'عدن', 'مهندس نظم'):
            res = self.client.get(f'/api/admin-panel/jobs/?search={query}')
            self.assertEqual(res.status_code, 200)
            items = res.data.get('results', res.data) if isinstance(res.data, dict) else res.data
            ids = [item['id'] for item in items]
            self.assertIn(self.job_open.id, ids, f'Search failed for query: {query}')

    def test_p2_8_admin_cannot_self_deactivate_or_self_delete(self):
        res_deact = self.client.patch(
            f'/api/admin-panel/users/{self.admin.id}/',
            {'is_active': False},
            format='json',
        )
        self.assertEqual(res_deact.status_code, 400)
        self.assertIn('error', res_deact.data)
        self.admin.refresh_from_db()
        self.assertTrue(self.admin.is_active)

        res_del = self.client.delete(f'/api/admin-panel/users/{self.admin.id}/')
        self.assertEqual(res_del.status_code, 400)
        self.assertTrue(User.objects.filter(pk=self.admin.id).exists())

        res_other = self.client.patch(
            f'/api/admin-panel/users/{self.company_user.id}/',
            {'is_active': False},
            format='json',
        )
        self.assertEqual(res_other.status_code, 200)
        self.company_user.refresh_from_db()
        self.assertFalse(self.company_user.is_active)

    def test_p2_9_dashboard_includes_hidden_jobs_count(self):
        res = self.client.get('/api/admin-panel/dashboard/')
        self.assertEqual(res.status_code, 200)
        jobs_stats = res.data['jobs']
        self.assertIn('hidden', jobs_stats)
        self.assertEqual(jobs_stats['hidden'], 1)
        self.assertEqual(jobs_stats['open'], 1)
        self.assertEqual(jobs_stats['total'], 2)

    def test_admin_cannot_create_skill_colliding_with_existing_alias(self):
        from profiles.models import Skill, SkillAlias

        sk = Skill.objects.create(name='React.js', category='TECHNICAL')
        SkillAlias.objects.create(skill=sk, alias_name='ReactJS')
        res = self.client.post(
            '/api/admin-panel/skills/',
            {'name': 'reactjs', 'category': 'TECHNICAL'},
            format='json',
        )
        self.assertEqual(res.status_code, 400)
        self.assertIn('name', res.data)


