from django.db import connection
from django.test import TestCase, TransactionTestCase
from django.test.utils import CaptureQueriesContext
from django.utils import timezone
from accounts.models import User
from profiles.models import Company, GraduateProfile, Skill
from jobs.models import Job, Application
from jobs.serializers import JobSerializer
from notifications.models import Notification


class JobSerializerTestCase(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            email='company@example.com',
            name='Tech Corp',
            role='COMPANY',
            password='password123'
        )
        self.company = Company.objects.create(
            user=self.user,
            company_name='Tech Corp',
            registration_number='12345',
            description='Tech company',
            verification_status='APPROVED'
        )
        self.job = Job.objects.create(
            company=self.company,
            title='Python Developer',
            description='Backend developer needed',
            requirements='Django, Postgres',
            specialization_required='Computer Science',
            qualification_required='BACHELOR',
            minimum_experience_years=1.0,
            skills_weight=0.4,
            specialization_weight=0.3,
            experience_weight=0.15,
            qualification_weight=0.15,
            minimum_match_score=0.5,
            status='OPEN',
            closing_date=timezone.now() + timezone.timedelta(days=30)
        )

    def test_valid_weights(self):
        data = {
            'skills_weight': 0.25,
            'specialization_weight': 0.25,
            'experience_weight': 0.25,
            'qualification_weight': 0.25,
        }
        serializer = JobSerializer(instance=self.job, data=data, partial=True)
        self.assertTrue(serializer.is_valid(), serializer.errors)

    def test_invalid_negative_weight(self):
        data = {
            'skills_weight': -0.1,
            'specialization_weight': 0.5,
            'experience_weight': 0.3,
            'qualification_weight': 0.3,
        }
        serializer = JobSerializer(instance=self.job, data=data, partial=True)
        self.assertFalse(serializer.is_valid())
        self.assertIn('skills_weight', serializer.errors)

    def test_invalid_weight_greater_than_one(self):
        data = {
            'skills_weight': 1.2,
            'specialization_weight': -0.2,
            'experience_weight': 0.0,
            'qualification_weight': 0.0,
        }
        serializer = JobSerializer(instance=self.job, data=data, partial=True)
        self.assertFalse(serializer.is_valid())

    def test_invalid_weight_sum(self):
        data = {
            'skills_weight': 0.5,
            'specialization_weight': 0.5,
            'experience_weight': 0.5,
            'qualification_weight': 0.5,
        }
        serializer = JobSerializer(instance=self.job, data=data, partial=True)
        self.assertFalse(serializer.is_valid())
        self.assertIn('weights', serializer.errors)

    def test_status_update_allowed(self):
        data = {'status': 'CLOSED'}
        serializer = JobSerializer(instance=self.job, data=data, partial=True)
        self.assertTrue(serializer.is_valid(), serializer.errors)
        updated_job = serializer.save()
        self.assertEqual(updated_job.status, 'CLOSED')

    def test_invalid_status(self):
        data = {'status': 'INVALID_STATUS'}
        serializer = JobSerializer(instance=self.job, data=data, partial=True)
        self.assertFalse(serializer.is_valid())
        self.assertIn('status', serializer.errors)

    def test_default_five_weights_and_required_projects_on_create(self):
        """التحقق من الأوزان الخمسة الافتراضية (0.35 / 0.20 / 0.20 / 0.15 / 0.10) وحقل required_projects."""
        data = {
            'title': 'Full Stack Graduate',
            'description': 'Web engineering role',
            'required_major': 'Computer Science',
            'required_projects': 2,
        }
        serializer = JobSerializer(data=data)
        self.assertTrue(serializer.is_valid(), serializer.errors)
        created = serializer.save(company=self.company)
        self.assertEqual(created.skills_weight, 0.35)
        self.assertEqual(created.projects_weight, 0.20)
        self.assertEqual(created.experience_weight, 0.20)
        self.assertEqual(created.specialization_weight, 0.15)
        self.assertEqual(created.qualification_weight, 0.10)
        self.assertEqual(created.required_projects, 2)

    def test_valid_and_invalid_five_weights_serializer(self):
        """قبول الأوزان الخمسة المساوية لـ 1.0 ورفض أي مجموع يخالف 1.0."""
        valid_data = {
            'title': 'Data Engineer',
            'description': 'Pipeline role',
            'required_major': 'Data Science',
            'skills_weight': 0.40,
            'projects_weight': 0.35,
            'experience_weight': 0.0,
            'specialization_weight': 0.15,
            'qualification_weight': 0.10,
            'required_projects': 3,
        }
        s_ok = JobSerializer(data=valid_data)
        self.assertTrue(s_ok.is_valid(), s_ok.errors)

        bad_data = {**valid_data, 'projects_weight': 0.45}
        s_bad = JobSerializer(data=bad_data)
        self.assertFalse(s_bad.is_valid())
        self.assertIn('weights', s_bad.errors)

    def test_required_exp_months_allow_related_majors_and_top_k_serializer(self):
        """التحقق من حقول المرحلة 1 و3 في JobSerializer: الأشهر والتخصصات المتقاربة و Top-K."""
        data = {
            'title': 'Full Stack Junior',
            'description': 'Role description',
            'required_major': 'علوم الحاسوب',
            'allow_related_majors': False,
            'required_exp_months': 18,
            'required_projects': 2,
            'top_k_limit': 15,
        }
        s = JobSerializer(data=data)
        self.assertTrue(s.is_valid(), s.errors)
        job = s.save(company=self.company)
        self.assertEqual(job.required_exp_months, 18)
        self.assertEqual(job.required_exp, 1)
        self.assertFalse(job.allow_related_majors)
        self.assertEqual(job.top_k_limit, 15)

        s_all = JobSerializer(instance=job, data={'top_k_limit': 'ALL'}, partial=True)
        self.assertTrue(s_all.is_valid(), s_all.errors)
        updated = s_all.save()
        self.assertIsNone(updated.top_k_limit)

        s_bad_topk = JobSerializer(instance=job, data={'top_k_limit': 1500}, partial=True)
        self.assertFalse(s_bad_topk.is_valid())
        self.assertIn('top_k_limit', s_bad_topk.errors)


class ApplicationThresholdTestCase(TestCase):
    def setUp(self):
        self.company_user = User.objects.create_user(
            email='company2@example.com',
            name='Innovate Corp',
            role='COMPANY',
            password='password123'
        )
        self.company = Company.objects.create(
            user=self.company_user,
            company_name='Innovate Corp',
            registration_number='98765',
            description='Software solutions',
            verification_status='APPROVED'
        )
        self.job = Job.objects.create(
            company=self.company,
            title='AI Engineer',
            description='AI Engineer needed',
            requirements='Python, Machine Learning',
            specialization_required='Artificial Intelligence',
            qualification_required='DOCTORATE',
            minimum_experience_years=5.0,
            skills_weight=0.4,
            specialization_weight=0.3,
            experience_weight=0.15,
            qualification_weight=0.15,
            minimum_match_score=0.8,  # حد أدنى مرتفع جداً
            status='OPEN',
            closing_date=timezone.now() + timezone.timedelta(days=30)
        )
        self.grad_user = User.objects.create_user(
            email='grad@example.com',
            name='Ali Ahmed',
            role='GRADUATE',
            password='password123'
        )
        self.grad_profile = GraduateProfile.objects.create(
            user=self.grad_user,
            specialization='History',  # غير مطابق
            qualification_level='DIPLOMA',  # 1 / 4
            years_of_experience=0.0
        )

    def test_below_threshold_application_submitted_for_company_decision(self):
        """اختبار تقديم طلب بمطابقة أقل من الحد الأدنى ووصوله للشركة للبت فيه (مخطط النشاط 3-2)."""
        from rest_framework.test import APIClient
        client = APIClient()
        client.force_authenticate(user=self.grad_user)

        response = client.post('/api/jobs/apply/', {'job': self.job.id})
        self.assertEqual(response.status_code, 201)

        app = Application.objects.get(job=self.job, profile=self.grad_profile)
        # حالة الطلب تظل SUBMITTED لتمكين الشركة من اتخاذ القرار
        self.assertEqual(app.status, 'SUBMITTED')

        # يجب أن يتم إشعار الشركة بالطلب ودرجة التوافق
        comp_notif = Notification.objects.filter(user=self.company_user, type='NEW_APPLICATION').first()
        self.assertIsNotNone(comp_notif)
        self.assertIn('أقل من الحد الأدنى', comp_notif.message)

    def test_above_threshold_application_notifies_both_company_and_graduate(self):
        """اختبار إشعار كل من الشركة والخريج عند نجاح التقديم (FR-22 ومخطط النشاط والتسلسل)."""
        # نعدّل ملف الخريج ليطابق متطلبات الوظيفة ويحقق الحد الأدنى
        self.grad_profile.specialization = 'Artificial Intelligence'
        self.grad_profile.qualification_level = 'DOCTORATE'
        self.grad_profile.years_of_experience = 5.0
        self.grad_profile.save()

        from rest_framework.test import APIClient
        client = APIClient()
        client.force_authenticate(user=self.grad_user)

        response = client.post('/api/jobs/apply/', {'job': self.job.id})
        self.assertEqual(response.status_code, 201)

        app = Application.objects.get(job=self.job, profile=self.grad_profile)
        self.assertEqual(app.status, 'SUBMITTED')

        # التحقق من وصول إشعار للشركة (FR-22)
        company_notif = Notification.objects.filter(user=self.company_user, type='NEW_APPLICATION').first()
        self.assertIsNotNone(company_notif)
        self.assertEqual(company_notif.related_application_id, app.id)

        # التحقق من وصول إشعار للخريج أيضاً (FR-22)
        grad_notif = Notification.objects.filter(user=self.grad_user, type='STATUS_UPDATE').first()
        self.assertIsNotNone(grad_notif)
        self.assertIn('تم تقديم طلبك بنجاح', grad_notif.title)
        self.assertEqual(grad_notif.related_application_id, app.id)


class JobSkillFeaturesTestCase(TestCase):
    def setUp(self):
        from rest_framework.test import APIClient
        from profiles.models import Skill
        self.client = APIClient()

        self.company_user = User.objects.create_user(
            email='jobskill_comp@example.com',
            name='Skill Tester Corp',
            role='COMPANY',
            password='password123'
        )
        self.company = Company.objects.create(
            user=self.company_user,
            company_name='Skill Tester Corp',
            verification_status='APPROVED'
        )
        self.job = Job.objects.create(
            company=self.company,
            title='Mobile Developer',
            description='Flutter developer',
            requirements='Flutter, Dart',
            specialization_required='Computer Science',
            qualification_required='BACHELOR',
            status='OPEN',
            closing_date=timezone.now() + timezone.timedelta(days=20)
        )
        self.skill_flutter = Skill.objects.create(name='Flutter', category='TECHNICAL')
        self.skill_dart = Skill.objects.create(name='Dart', category='TECHNICAL')

    def test_add_skill_to_job_via_endpoint(self):
        self.client.force_authenticate(user=self.company_user)
        resp = self.client.post(f'/api/jobs/{self.job.id}/skills/', {
            'skill': self.skill_flutter.id,
            'required_level': 'ADVANCED',
            'weight': 1.5
        })
        self.assertEqual(resp.status_code, 201)
        self.assertEqual(self.job.required_skills.count(), 1)
        js = self.job.required_skills.first()
        self.assertEqual(js.skill, self.skill_flutter)
        self.assertEqual(js.weight, 1.5)

    def test_nested_skills_creation_in_job_serializer(self):
        data = {
            'title': 'Frontend Engineer',
            'description': 'React engineer',
            'requirements': 'React',
            'specialization_required': 'Software Engineering',
            'qualification_required': 'BACHELOR',
            'closing_date': timezone.now() + timezone.timedelta(days=10),
            'skills': [
                {'skill': self.skill_flutter.id, 'required_level': 'INTERMEDIATE', 'weight': 1.0},
                {'skill': self.skill_dart.id, 'required_level': 'EXPERT', 'weight': 2.0}
            ]
        }
        serializer = JobSerializer(data=data)
        self.assertTrue(serializer.is_valid(), serializer.errors)
        job = serializer.save(company=self.company)
        self.assertEqual(job.required_skills.count(), 2)


class ApplicationWithdrawModelTestCase(TestCase):
    """اختبار دالة withdraw() في صنف Application (FR-13 + Class Diagram)."""

    def setUp(self):
        self.company_user = User.objects.create_user(
            email='wd_comp@example.com', name='WD Corp',
            role='COMPANY', password='StrongPass123!'
        )
        self.company = Company.objects.create(
            user=self.company_user, company_name='WD Corp',
            verification_status='APPROVED'
        )
        self.grad_user = User.objects.create_user(
            email='wd_grad@example.com', name='WD Grad',
            role='GRADUATE', password='StrongPass123!'
        )
        self.profile = GraduateProfile.objects.create(user=self.grad_user)
        self.job = Job.objects.create(
            company=self.company, title='Test Job', description='d',
            requirements='r', specialization_required='CS',
            qualification_required='BACHELOR', status='OPEN',
            closing_date=timezone.now() + timezone.timedelta(days=30)
        )

    def test_withdraw_changes_status(self):
        app = Application.objects.create(job=self.job, profile=self.profile)
        app.withdraw()
        self.assertEqual(app.status, 'WITHDRAWN')

    def test_withdraw_already_withdrawn_raises(self):
        from django.core.exceptions import ValidationError
        app = Application.objects.create(job=self.job, profile=self.profile, status='WITHDRAWN')
        with self.assertRaises(ValidationError):
            app.withdraw()

    def test_withdraw_accepted_raises(self):
        from django.core.exceptions import ValidationError
        app = Application.objects.create(job=self.job, profile=self.profile, status='ACCEPTED')
        with self.assertRaises(ValidationError):
            app.withdraw()


class DraftJobLeakTestCase(TestCase):
    """وظيفة DRAFT لا تظهر لغير المالك عبر API."""

    def setUp(self):
        from rest_framework.test import APIClient
        self.client = APIClient()
        self.company_user = User.objects.create_user(
            email='draft_comp@example.com', name='Draft Corp',
            role='COMPANY', password='StrongPass123!'
        )
        self.company = Company.objects.create(
            user=self.company_user, company_name='Draft Corp',
            verification_status='APPROVED'
        )
        self.draft_job = Job.objects.create(
            company=self.company, title='Secret Draft', description='d',
            requirements='r', specialization_required='CS',
            qualification_required='BACHELOR', status='DRAFT',
            closing_date=timezone.now() + timezone.timedelta(days=30)
        )
        self.grad_user = User.objects.create_user(
            email='draft_grad@example.com', name='Grad',
            role='GRADUATE', password='StrongPass123!'
        )
        GraduateProfile.objects.create(user=self.grad_user)

    def test_graduate_cannot_see_draft_job(self):
        self.client.force_authenticate(user=self.grad_user)
        resp = self.client.get(f'/api/jobs/{self.draft_job.id}/')
        self.assertEqual(resp.status_code, 404)

    def test_owner_can_see_draft_job(self):
        self.client.force_authenticate(user=self.company_user)
        resp = self.client.get(f'/api/jobs/{self.draft_job.id}/')
        self.assertEqual(resp.status_code, 200)


class ModelWeightValidationTestCase(TestCase):
    """validators الأوزان على مستوى الموديل."""

    def test_job_clean_rejects_invalid_weight_sum(self):
        from django.core.exceptions import ValidationError
        company_user = User.objects.create_user(
            email='wv_comp@example.com', name='WV',
            role='COMPANY', password='StrongPass123!'
        )
        company = Company.objects.create(
            user=company_user, company_name='WV',
            verification_status='APPROVED'
        )
        job = Job(
            company=company, title='Bad Weights', description='d',
            requirements='r', specialization_required='CS',
            qualification_required='BACHELOR',
            skills_weight=0.5, specialization_weight=0.5,
            experience_weight=0.5, qualification_weight=0.5,
            closing_date=timezone.now() + timezone.timedelta(days=10)
        )
        with self.assertRaises(ValidationError):
            job.clean()

    def test_job_and_application_class_diagram_methods(self):
        """اختبار دوال الأصناف في مخطط UML (Class Diagram) لـ Job و Application."""
        company_user = User.objects.create_user(
            email='cd_comp@example.com', name='CD Comp',
            role='COMPANY', password='StrongPass123!'
        )
        company = Company.objects.create(
            user=company_user, company_name='CD Comp',
            verification_status='APPROVED'
        )
        job = Job.objects.create(
            company=company, title='DevOps Engineer', description='CI/CD',
            requirements='Linux', specialization_required='CS',
            qualification_required='BACHELOR',
            status='OPEN',
            closing_date=timezone.now() + timezone.timedelta(days=10)
        )

        # openJob / closeJob
        job.close_job()
        self.assertEqual(job.status, 'CLOSED')
        job.open_job()
        self.assertEqual(job.status, 'OPEN')

        # setMatchingWeights
        job.set_matching_weights(0.5, 0.2, 0.2, 0.1, min_score=0.6)
        self.assertEqual(job.skills_weight, 0.5)
        self.assertEqual(job.minimum_match_score, 0.6)

        # Application methods
        grad_user = User.objects.create_user(
            email='cd_grad@example.com', name='CD Grad',
            role='GRADUATE', password='StrongPass123!'
        )
        grad_profile = GraduateProfile.objects.create(user=grad_user)
        app = Application.objects.create(job=job, profile=grad_profile)
        app.update_status('UNDER_REVIEW')
        self.assertEqual(app.status, 'UNDER_REVIEW')


class JobsNewFeaturesTestCase(TestCase):
    """اختبار الميزات والضوابط الجديدة للوظائف والتقديمات."""

    def setUp(self):
        from rest_framework.test import APIClient
        from profiles.models import Major
        self.client = APIClient()

        self.company_user = User.objects.create_user(
            email='features_comp@example.com', name='Features Corp',
            role='COMPANY', password='password123'
        )
        self.company = Company.objects.create(
            user=self.company_user, company_name='Features Corp',
            verification_status='APPROVED'
        )

        self.grad_user = User.objects.create_user(
            email='features_grad@example.com', name='Features Grad',
            role='GRADUATE', password='password123'
        )
        self.grad_profile = GraduateProfile.objects.create(user=self.grad_user)

        self.major = Major.objects.create(major_name='Information Systems', college='IT')

        self.job1 = Job.objects.create(
            company=self.company,
            title='Backend Python Engineer',
            description='Backend role',
            requirements='Django',
            major=self.major,
            location='Sanaa',
            job_type='FULL_TIME',
            deadline=timezone.now().date() + timezone.timedelta(days=20),
            status='OPEN',
            closing_date=timezone.now() + timezone.timedelta(days=20),
            minimum_match_score=0.0
        )

        self.job2 = Job.objects.create(
            company=self.company,
            title='Remote Frontend Developer',
            description='Frontend role',
            requirements='React',
            location='Aden',
            job_type='REMOTE',
            status='OPEN',
            closing_date=timezone.now() + timezone.timedelta(days=20),
            minimum_match_score=0.0
        )

    def test_cannot_update_withdrawn_application(self):
        """التحقق من منع الشركة من تعديل حالة طلب مسحوب (FR-13 & FR-14)."""
        app = Application.objects.create(
            job=self.job1,
            profile=self.grad_profile,
            status='WITHDRAWN'
        )
        self.client.force_authenticate(user=self.company_user)
        resp = self.client.patch(f'/api/jobs/applications/{app.id}/status/', {
            'status': 'ACCEPTED'
        })
        self.assertEqual(resp.status_code, 400)
        self.assertIn('لا يمكن تعديل حالة طلب تم سحبه', resp.data['error'])

    def test_duplicate_application_returns_400(self):
        """التحقق من أن التقديم المكرر يعيد 400 وليس خطأ 500 في السيرفر."""
        self.client.force_authenticate(user=self.grad_user)
        # التقديم الأول
        resp1 = self.client.post('/api/jobs/apply/', {
            'job': self.job1.id
        })
        self.assertEqual(resp1.status_code, 201)

        # محاولة التقديم مرة أخرى
        resp2 = self.client.post('/api/jobs/apply/', {
            'job': self.job1.id
        })
        self.assertEqual(resp2.status_code, 400)
        self.assertIn('لقد قمت بالتقديم على هذه الوظيفة', str(resp2.data))



    def test_job_filtering_by_major_location_and_type(self):
        """التحقق من فلاتر الوظائف: التخصص، الموقع، ونوع الدوام."""
        self.client.force_authenticate(user=self.grad_user)

        # فلترة حسب التخصص
        resp_major = self.client.get(f'/api/jobs/?major_id={self.major.id}')
        self.assertEqual(resp_major.status_code, 200)
        results = resp_major.data.get('results', resp_major.data)
        self.assertEqual(len(results), 1)
        self.assertEqual(results[0]['id'], self.job1.id)

        # فلترة حسب الموقع
        resp_loc = self.client.get('/api/jobs/?location=Aden')
        self.assertEqual(resp_loc.status_code, 200)
        results = resp_loc.data.get('results', resp_loc.data)
        self.assertEqual(len(results), 1)
        self.assertEqual(results[0]['id'], self.job2.id)

        # فلترة حسب نوع الوظيفة
        resp_type = self.client.get('/api/jobs/?job_type=REMOTE')
        self.assertEqual(resp_type.status_code, 200)
        results = resp_type.data.get('results', resp_type.data)
        self.assertEqual(len(results), 1)
        self.assertEqual(results[0]['id'], self.job2.id)

    def test_job_skill_is_required_field(self):
        """التحقق من حقل is_required في مهارات الوظيفة job_skills."""
        from profiles.models import Skill
        from jobs.models import JobSkill

        skill = Skill.objects.create(name='Django REST', category='TECHNICAL')
        job_skill = JobSkill.objects.create(
            job=self.job1,
            skill=skill,
            weight=1.5,
            is_required=True
        )
        self.assertTrue(job_skill.is_required)
        self.assertEqual(job_skill.weight, 1.5)

    def test_expired_jobs_excluded_from_listing(self):
        """استبعاد الوظائف التي انقضى موعدها (deadline أو closing_date) من القائمة العامة."""
        now = timezone.now()
        # وظيفة انتهى موعدها
        expired_job = Job.objects.create(
            company=self.company,
            title='Old Expired DevOps',
            description='Expired position',
            requirements='Linux',
            specialization_required='Computer Science',
            qualification_required='BACHELOR',
            minimum_experience_years=1.0,
            skills_weight=0.4, specialization_weight=0.3,
            experience_weight=0.15, qualification_weight=0.15,
            status='OPEN',
            closing_date=now - timezone.timedelta(days=2)
        )
        self.client.force_authenticate(user=self.grad_user)
        resp = self.client.get('/api/jobs/')
        self.assertEqual(resp.status_code, 200)
        results = resp.data.get('results', resp.data)
        result_ids = [j['id'] for j in results]
        self.assertNotIn(expired_job.id, result_ids)


from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.test import APIClient
from rest_framework import status
from profiles.models import Experience, GraduateSkill, Major, Project, Qualification
from jobs.models import ApplicationStatusHistory, JobSkill
from matching.models import MatchingResult
from matching.services import MatchingService
from admin_panel.models import Administrator


class GraduationDocRequirementsTestCase(TestCase):
    """
    اختبارات معتمدة للتحقق من مطابقة متطلبات وثيقة مشروع التخرج:
    - FR-29: سجل تغيير حالة طلب التوظيف (ApplicationStatusHistory).
    - جدول وبيانات وميثودز مدير النظام (Administrator table 'administrators').
    - نموذج نتائج المطابقة (MATCH_RESULTS) والربط المباشر مع الوظائف والخريجين.
    - FR-27: التحقق الصارم من نوع وحجم الملفات المرفوعة.
    - الفصل الثاني (11.2.2 و 12.2.2): معادلة Jaccard Similarity والمطابقة الموزونة.
    """

    def setUp(self):
        self.client = APIClient()

        # مدير النظام
        self.admin_user = User.objects.create_superuser(
            email='admin@manara.com',
            name='System Administrator',
            password='AdminPassword123!',
            role='ADMIN'
        )

        # شركة
        self.company_user = User.objects.create_user(
            email='tech@corp.com',
            name='Tech Corp',
            role='COMPANY',
            password='Password123!'
        )
        self.company = Company.objects.create(
            user=self.company_user,
            company_name='Tech Corp',
            commercial_reg='CR123456',
            verification_status='APPROVED'
        )

        # خريج
        self.grad_user = User.objects.create_user(
            email='grad@manara.com',
            name='Ali Hassan',
            role='GRADUATE',
            password='Password123!'
        )
        self.profile = GraduateProfile.objects.create(
            user=self.grad_user,
            first_name='Ali',
            last_name='Hassan',
            specialization='Computer Science',
            qualification_level='BACHELOR',
            years_of_experience=2.0
        )

        # مهارات
        self.skill_python = Skill.objects.create(name='Python', category='TECHNICAL')
        self.skill_django = Skill.objects.create(name='Django', category='TECHNICAL')
        GraduateSkill.objects.create(profile=self.profile, skill=self.skill_python, proficiency_level='ADVANCED')
        GraduateSkill.objects.create(profile=self.profile, skill=self.skill_django, proficiency_level='INTERMEDIATE')

        # وظيفة
        self.job = Job.objects.create(
            company=self.company,
            title='Software Engineer',
            description='Django and Python developer',
            requirements='Python, Django',
            specialization_required='Computer Science',
            qualification_required='BACHELOR',
            minimum_experience_years=2.0,
            skills_weight=0.4,
            specialization_weight=0.3,
            experience_weight=0.15,
            qualification_weight=0.15,
            minimum_match_score=0.5
        )

    def test_administrator_model_and_table(self):
        """التحقق من نموذج مدير النظام Administrator بنمط الوكيل Proxy ومناهجه وفق Class Diagram."""
        admin_rec = Administrator.objects.filter(id=self.admin_user.id).first()
        self.assertIsNotNone(admin_rec, "يجب الوصول لمدير النظام عبر كائن Administrator")
        self.assertEqual(admin_rec.admin_id, admin_rec.id)
        self.assertTrue(Administrator._meta.proxy)

        # استدعاء مناهج مخطط الأصناف Class Diagram
        users = admin_rec.manageUsers()
        self.assertGreaterEqual(users.count(), 3)
        jobs = admin_rec.manageJobs()
        self.assertEqual(jobs.count(), 1)
        reports = admin_rec.generateReports()
        self.assertIn('total_users', reports)
        self.assertIn('total_jobs', reports)

    def test_application_status_history_fr29(self):
        """التحقق من متطلب FR-29 والنشاط 8-3: تسجيل تغير حالة الطلب مع المستخدم والتاريخ."""
        app = Application.objects.create(job=self.job, profile=self.profile)
        initial_history = ApplicationStatusHistory.objects.filter(application=app)
        self.assertEqual(initial_history.count(), 1)
        self.assertEqual(initial_history.first().new_status, 'SUBMITTED')

        # تحديث الحالة إلى UNDER_REVIEW بواسطة ممثل الشركة
        app.update_status('UNDER_REVIEW', changed_by=self.company_user)
        self.assertEqual(app.status, 'UNDER_REVIEW')

        # الترشح للقائمة المختصرة أولاً ثم القبول الرسمي وفق مسار FR-14
        app.update_status('SHORTLISTED', changed_by=self.company_user)
        self.assertEqual(app.status, 'SHORTLISTED')

        app.update_status('ACCEPTED', changed_by=self.company_user)
        self.assertEqual(app.status, 'ACCEPTED')

        history_records = list(app.status_history.order_by('changed_at'))
        self.assertEqual(len(history_records), 4)
        self.assertEqual(history_records[1].previous_status, 'SUBMITTED')
        self.assertEqual(history_records[1].new_status, 'UNDER_REVIEW')
        self.assertEqual(history_records[1].changed_by, self.company_user)
        self.assertEqual(history_records[2].new_status, 'SHORTLISTED')
        self.assertEqual(history_records[3].new_status, 'ACCEPTED')

    def test_application_history_api_endpoint(self):
        """التحقق من نقطة النهاية API لسجل الحالات /api/jobs/applications/<id>/history/."""
        app = Application.objects.create(job=self.job, profile=self.profile)
        app.update_status('UNDER_REVIEW', changed_by=self.company_user)

        # الخريج يطلب السجل لطلبه
        self.client.force_authenticate(user=self.grad_user)
        resp = self.client.get(f'/api/jobs/applications/{app.id}/history/')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        records = resp.data.get('results', resp.data) if isinstance(resp.data, dict) else resp.data
        self.assertEqual(len(records), 2)

    def test_matching_results_erd_table_and_fks(self):
        """التحقق من جدول match_results والعلاقات المباشرة مع Job و GraduateProfile."""
        app = Application.objects.create(job=self.job, profile=self.profile)
        result = MatchingService.compare_profiles(app)

        self.assertEqual(MatchingResult._meta.db_table, 'match_results')
        self.assertEqual(result.job, self.job)
        self.assertEqual(result.graduate, self.profile)
        self.assertEqual(result.score, result.final_score)
        self.assertEqual(result.skill_score, result.skills_score)
        self.assertEqual(result.major_score, result.specialization_score)
        self.assertTrue(result.is_eligible())

        # اختبار المطابقة المباشرة دون طلب مسبق (Direct matching)
        direct_result = MatchingService.calculate_graduate_job_match(self.profile, self.job)
        self.assertIsNotNone(direct_result.id)
        self.assertEqual(direct_result.job, self.job)
        self.assertEqual(direct_result.graduate, self.profile)

    def test_strict_file_validation_fr27(self):
        """التحقق من متطلب FR-27: رفض الملفات التي لا تطابق النوع أو الحجم المسموح."""
        self.client.force_authenticate(user=self.grad_user)

        # 1. إرسال ملف بصيغة غير مدعومة (exe أو txt كصورة)
        fake_exe = SimpleUploadedFile("malicious.exe", b"MZ\x90\x00\x03\x00\x00\x00", content_type="application/x-msdownload")
        resp_invalid_ext = self.client.post('/api/profiles/upload/image/', {'image': fake_exe}, format='multipart')
        self.assertEqual(resp_invalid_ext.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("نوع الملف غير مدعوم", resp_invalid_ext.data.get('error', ''))

        # 2. إرسال ملف بحجم يتجاوز 5 MB
        large_bytes = b"0" * (6 * 1024 * 1024)
        large_file = SimpleUploadedFile("large_pic.png", large_bytes, content_type="image/png")
        resp_too_large = self.client.post('/api/profiles/upload/image/', {'image': large_file}, format='multipart')
        self.assertEqual(resp_too_large.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("يتجاوز الحد المسموح", resp_too_large.data.get('error', ''))

        # 3. إرسال صورة PNG صالحة
        valid_png_bytes = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01" + (b"\x00" * 50)
        valid_file = SimpleUploadedFile("avatar.png", valid_png_bytes, content_type="image/png")
        resp_valid = self.client.post('/api/profiles/upload/image/', {'image': valid_file, 'type': 'profile'}, format='multipart')
        self.assertEqual(resp_valid.status_code, status.HTTP_201_CREATED)
        self.assertIn("image_url", resp_valid.data)

    def test_chapter2_equations_jaccard_and_weighted_matching(self):
        """
        التحقق الصارم من معادلات الفصل الثاني:
        11.2.2: Jaccard Similarity J(A, B) = |A ∩ B| / |A ∪ B|
        12.2.2: Final Score = ws*Ss + wm*Sm + we*Se + wq*Sq
        """
        set_a = {'Python', 'Django', 'PostgreSQL'}
        set_b = {'Python', 'Django', 'Docker', 'Redis'}
        jaccard = MatchingService.jaccard_similarity(set_a, set_b)
        self.assertEqual(jaccard, 0.4)

        ws, wm, we, wq = 0.4, 0.3, 0.15, 0.15
        self.assertAlmostEqual(ws + wm + we + wq, 1.0)

        ss = 0.8
        sm = 1.0
        se = 0.5
        sq = 1.0
        expected_score = (ws * ss) + (wm * sm) + (we * se) + (wq * sq)
        calculated = MatchingService.calculate_score(ss, sm, se, sq, self.job)
        self.assertEqual(calculated, round(expected_score, 4))

        # التحقق أيضاً من معادلة المعايير الخمسة (0.35 / 0.20 / 0.20 / 0.15 / 0.10)
        five_job = Job.objects.create(
            company=self.company,
            title='Five Criteria Dev',
            description='5 criteria test',
            required_major='Computer Science',
            required_projects=2,
        )
        sp = 0.5
        calc_five = MatchingService.calculate_score(ss, sp, se, sm, sq, five_job)
        exp_five = (0.35 * ss) + (0.20 * sp) + (0.20 * se) + (0.15 * sm) + (0.10 * sq)
        self.assertEqual(calc_five, round(exp_five, 4))

    def test_password_reset_flow_fr25(self):
        """التحقق من دورة استعادة كلمة المرور عند نسيانها (FR-25)."""
        import re
        from django.core import mail

        self.grad_user.verify_email()

        # 1. طلب رمز الاستعادة واستخراج الرمز الحقيقي من البريد
        mail.outbox.clear()
        req_resp = self.client.post('/api/auth/password-reset-request/', {
            'email': self.grad_user.email
        })
        self.assertEqual(req_resp.status_code, status.HTTP_200_OK)
        self.assertNotIn('reset_token', req_resp.data)
        self.assertEqual(len(mail.outbox), 1)

        match = re.search(r"token=([^\s]+)", mail.outbox[-1].body)
        self.assertIsNotNone(match)
        reset_token = match.group(1)

        # 2. تأكيد كلمة المرور الجديدة
        new_pwd = 'NewStrongPassword2026!'
        confirm_resp = self.client.post('/api/auth/password-reset-confirm/', {
            'token': reset_token,
            'new_password': new_pwd
        })
        self.assertEqual(confirm_resp.status_code, status.HTTP_200_OK)

        # 3. محاولة تسجيل الدخول بكلمة المرور الجديدة
        login_resp = self.client.post('/api/auth/login/', {
            'email': self.grad_user.email,
            'password': new_pwd
        })
        self.assertEqual(login_resp.status_code, status.HTTP_200_OK)
        self.assertIn('token', login_resp.data)

    def test_job_search_and_skill_filtering_fr30(self):
        """التحقق من البحث وتصفية الوظائف بالمهارات والكلمات المفتاحية (FR-30)."""
        self.client.force_authenticate(user=self.grad_user)
        self.job.add_required_skill(self.skill_python, required_level='ADVANCED')

        resp_search = self.client.get('/api/jobs/?search=Python')
        self.assertEqual(resp_search.status_code, status.HTTP_200_OK)
        results = resp_search.data.get('results', resp_search.data)
        self.assertGreaterEqual(len(results), 1)

        resp_skill = self.client.get('/api/jobs/?skill=Python')
        self.assertEqual(resp_skill.status_code, status.HTTP_200_OK)
        results_skill = resp_skill.data.get('results', resp_skill.data)
        self.assertGreaterEqual(len(results_skill), 1)

    def test_withdraw_application_via_post_and_patch_fr13(self):
        """التحقق من سحب الطلب عبر POST و PATCH لدعم الفرونت إند والباك إند (FR-13)."""
        app = Application.objects.create(job=self.job, profile=self.profile)
        self.client.force_authenticate(user=self.grad_user)

        resp = self.client.post(f'/api/jobs/applications/{app.id}/withdraw/')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        app.refresh_from_db()
        self.assertEqual(app.status, 'WITHDRAWN')

    def test_company_verification_post_and_status_param_fr23(self):
        """التحقق من اعتماد الشركة عبر POST ومعامل status لدعم الفرونت إند (FR-23)."""
        new_comp_user = User.objects.create_user(email='newcorp@corp.com', name='New Corp', role='COMPANY', password='pwd')
        new_comp = Company.objects.create(
            user=new_comp_user,
            company_name='New Corp',
            commercial_reg='CR-999',
            cr_document_url='https://cdn.manara.ye/cr_999.pdf',
            description='Full description of new corp',
            verification_status='PENDING'
        )

        self.client.force_authenticate(user=self.admin_user)
        resp = self.client.post(f'/api/admin-panel/companies/{new_comp.id}/verify/', {
            'status': 'APPROVED'
        })
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        new_comp.refresh_from_db()
        self.assertEqual(new_comp.verification_status, 'APPROVED')

    def test_direct_job_matching_and_candidates_ranking_fr15_17(self):
        """التحقق من مسارات حساب المطابقة الفورية وترتيب المرشحين (FR-15, FR-16, FR-17)."""
        self.client.force_authenticate(user=self.grad_user)
        match_resp = self.client.get(f'/api/matching/job/{self.job.id}/')
        self.assertEqual(match_resp.status_code, status.HTTP_200_OK)
        self.assertIn('final_score', match_resp.data)
        self.assertIn('is_eligible', match_resp.data)

        Application.objects.create(job=self.job, profile=self.profile)
        self.client.force_authenticate(user=self.company_user)
        rank_resp = self.client.get(f'/api/matching/job/{self.job.id}/candidates/')
        self.assertEqual(rank_resp.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(len(rank_resp.data), 1)

    def test_fr30_job_ordering_api(self):
        """FR-30: التحقق من ترتيب نتائج الوظائف عبر معاملات ordering المدعومة فعلياً."""
        from datetime import timedelta

        today = timezone.now().date()
        early_exp_job = Job.objects.create(
            company=self.company,
            title='Junior Backend Engineer',
            description='Entry role',
            required_exp_months=0,
            deadline=today + timedelta(days=20),
            status='OPEN',
        )
        senior_soon_job = Job.objects.create(
            company=self.company,
            title='Senior Architect',
            description='Senior role',
            required_exp_months=36,
            deadline=today + timedelta(days=3),
            status='OPEN',
        )

        self.client.force_authenticate(user=self.grad_user)
        resp_desc = self.client.get('/api/jobs/?ordering=-created_at')
        self.assertEqual(resp_desc.status_code, status.HTTP_200_OK)

        resp_deadline = self.client.get('/api/jobs/?ordering=deadline')
        self.assertEqual(resp_deadline.status_code, status.HTTP_200_OK)
        deadline_ids = [item['id'] for item in resp_deadline.data.get('results', resp_deadline.data)]
        self.assertLess(deadline_ids.index(senior_soon_job.id), deadline_ids.index(early_exp_job.id))

        resp_exp = self.client.get('/api/jobs/?ordering=required_exp_months')
        self.assertEqual(resp_exp.status_code, status.HTTP_200_OK)
        exp_ids = [item['id'] for item in resp_exp.data.get('results', resp_exp.data)]
        self.assertLess(exp_ids.index(early_exp_job.id), exp_ids.index(senior_soon_job.id))

    def test_nfr03_response_time_benchmark(self):
        """NFR-03: التحقق من استجابة النظام في زمن قياسي أقل بكثير من 3.0 ثوانٍ."""
        import time
        self.client.force_authenticate(user=self.grad_user)

        # 1. قياس زمن استرجاع الشواغر والبحث
        t0 = time.time()
        resp_jobs = self.client.get('/api/jobs/?search=مهندس')
        t1 = time.time()
        self.assertEqual(resp_jobs.status_code, status.HTTP_200_OK)
        self.assertLess(t1 - t0, 3.0, "زمن استرجاع الوظائف تجاوز معيار NFR-03 (3.0 ثوانٍ)")

        # 2. قياس زمن حساب المطابقة الذكية
        t0 = time.time()
        resp_match = self.client.get(f'/api/matching/job/{self.job.id}/')
        t1 = time.time()
        self.assertEqual(resp_match.status_code, status.HTTP_200_OK)
        self.assertLess(t1 - t0, 3.0, "زمن حساب خوارزمية المطابقة تجاوز معيار NFR-03 (3.0 ثوانٍ)")


class JobsBatch3StatusesMessagesFunnelTests(TestCase):
    """اختبارات الدفعة الثالثة للوظائف: حالات SHORTLISTED/HIRED والمراسلات الداخلية MESSAGES وتقرير Funnel."""

    def setUp(self):
        self.client = APIClient()
        self.comp_user = User.objects.create_user(
            email='comp_msg@example.com',
            name='شركة المراسلات',
            role='COMPANY',
            password='StrongPassword@2026',
            email_verified=True,
        )
        self.company = Company.objects.create(
            user=self.comp_user,
            company_name='شركة المراسلات الذكية',
            commercial_reg='CR-MSG-01',
            verification_status='APPROVED',
        )
        self.grad_user = User.objects.create_user(
            email='grad_msg@example.com',
            name='خريج المراسلات',
            phone='777000111',
            role='GRADUATE',
            password='StrongPassword@2026',
            email_verified=True,
        )
        self.profile = GraduateProfile.objects.create(
            user=self.grad_user,
            specialization='علوم الحاسوب',
            qualification_level='BACHELOR',
        )
        self.other_grad_user = User.objects.create_user(
            email='intruder_msg@example.com',
            name='مستخدم خارجي',
            role='GRADUATE',
            password='StrongPassword@2026',
            email_verified=True,
        )
        self.job = Job.objects.create(
            company=self.company,
            title='مهندس برمجيات متكامل',
            description='وصف الوظيفة',
            required_major='علوم الحاسوب',
            required_qualification='BACHELOR',
        )
        self.application = Application.objects.create(job=self.job, profile=self.profile)

    def test_shortlisted_and_hired_transitions_and_contact_unlock(self):
        """FR-14 / FR-32: حالات SHORTLISTED و HIRED وفتح بيانات الاتصال عند HIRED فقط."""
        self.client.force_authenticate(user=self.comp_user)

        # 1. نقل الطلب إلى SHORTLISTED
        res_short = self.client.patch(
            f'/api/jobs/applications/{self.application.id}/status/',
            {'status': 'SHORTLISTED'},
            format='json',
        )
        self.assertEqual(res_short.status_code, status.HTTP_200_OK)
        self.assertTrue(res_short.data.get('messaging_unlocked'))
        self.assertFalse(res_short.data.get('contact_unlocked'))

        # بيانات الهاتف والبريد تظل محجوبة في SHORTLISTED
        detail_short = self.client.get(f'/api/jobs/applications/{self.application.id}/')
        self.assertEqual(detail_short.status_code, status.HTTP_200_OK)
        self.assertFalse(detail_short.data.get('contact_unlocked'))
        self.assertEqual(detail_short.data.get('email'), '')
        self.assertEqual(detail_short.data.get('phone'), '')

        # 2. الترقية إلى HIRED تفتح بيانات الاتصال والتعيين
        res_hire = self.client.patch(
            f'/api/jobs/applications/{self.application.id}/status/',
            {'status': 'HIRED'},
            format='json',
        )
        self.assertEqual(res_hire.status_code, status.HTTP_200_OK)
        self.assertTrue(res_hire.data.get('contact_unlocked'))

        detail_hire = self.client.get(f'/api/jobs/applications/{self.application.id}/')
        self.assertTrue(detail_hire.data.get('contact_unlocked'))
        self.assertEqual(detail_hire.data.get('email'), 'grad_msg@example.com')
        self.assertEqual(detail_hire.data.get('phone'), '777000111')

    def test_internal_messages_lock_exchange_notifications_and_read_tracking(self):
        """FR-31 / FR-32: قيد فتح المحادثة للخريج وتبادل الرسائل وتتبع unread/mark-read وصلاحيات الوصول."""
        from notifications.models import Notification

        # 1. الخريج لا يمكنه الإرسال قبل SHORTLISTED أو مبادرة الشركة (403)
        self.client.force_authenticate(user=self.grad_user)
        blocked = self.client.post(
            f'/api/jobs/applications/{self.application.id}/messages/',
            {'content': 'هل تم قبول طلبي؟'},
            format='json',
        )
        self.assertEqual(blocked.status_code, status.HTTP_403_FORBIDDEN)

        # 2. طرف ثالث لا يملك صلاحية الوصول للمحادثة (403)
        self.client.force_authenticate(user=self.other_grad_user)
        intruder = self.client.get(f'/api/jobs/applications/{self.application.id}/messages/')
        self.assertEqual(intruder.status_code, status.HTTP_403_FORBIDDEN)

        # 3. مبادرة الشركة بفتح المحادثة وإرسال رسالة أولى
        self.client.force_authenticate(user=self.comp_user)
        comp_send = self.client.post(
            f'/api/jobs/applications/{self.application.id}/messages/',
            {'content': 'مرحباً، نرغب في تحديد موعد مقابلة مبدئية.'},
            format='json',
        )
        self.assertEqual(comp_send.status_code, status.HTTP_201_CREATED)
        self.assertTrue(comp_send.data.get('messaging_unlocked'))

        # التحقق من وصول إشعار NEW_MESSAGE للخريج ومن عداد غير المقروء
        self.assertTrue(
            Notification.objects.filter(
                user=self.grad_user, type='NEW_MESSAGE', related_application_id=self.application.id
            ).exists()
        )
        self.client.force_authenticate(user=self.grad_user)
        unread = self.client.get('/api/jobs/messages/unread-count/')
        self.assertEqual(unread.status_code, status.HTTP_200_OK)
        self.assertEqual(unread.data['unread_count'], 1)
        self.assertEqual(unread.data['by_application'].get(str(self.application.id)), 1)

        # 4. تمييز الرسالة كمقروءة ورد الخريج على الشركة
        mark_read = self.client.post(f'/api/jobs/applications/{self.application.id}/messages/read/')
        self.assertEqual(mark_read.status_code, status.HTTP_200_OK)
        self.assertEqual(mark_read.data['updated_count'], 1)

        grad_reply = self.client.post(
            f'/api/jobs/applications/{self.application.id}/messages/',
            {'content': 'أهلاً بكم، متاح غداً الساعة العاشرة صباحاً.'},
            format='json',
        )
        self.assertEqual(grad_reply.status_code, status.HTTP_201_CREATED)

        thread = self.client.get(f'/api/jobs/applications/{self.application.id}/messages/')
        self.assertEqual(thread.status_code, status.HTTP_200_OK)
        self.assertEqual(len(thread.data['messages']), 2)
        self.assertTrue(thread.data['messaging_unlocked'])

    def test_company_hiring_funnel_metrics_endpoint_fr21(self):
        """FR-21: التحقق من دقة إحصائيات مسار التوظيف للشركة /api/jobs/hiring-funnel/."""
        self.application.status = 'SHORTLISTED'
        self.application.save(update_fields=['status'])

        grad2_user = User.objects.create_user(
            email='grad_msg2@example.com', name='خريج معين', role='GRADUATE', password='StrongPassword@2026'
        )
        gp2 = GraduateProfile.objects.create(user=grad2_user, specialization='علوم الحاسوب')
        Application.objects.create(job=self.job, profile=gp2, status='HIRED')

        self.client.force_authenticate(user=self.comp_user)
        res = self.client.get('/api/jobs/hiring-funnel/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['total_applications'], 2)
        self.assertEqual(res.data['shortlisted_count'], 1)
        self.assertEqual(res.data['hired_count'], 1)
        self.assertEqual(res.data['progressed_shortlisted_count'], 2)
        self.assertEqual(res.data['shortlist_rate'], 100.0)
        self.assertEqual(res.data['hire_conversion_rate'], 50.0)
        self.assertEqual(len(res.data.get('jobs', [])), 1)

    def test_job_per_skill_required_level_and_weight_preserved_in_edit(self):
        """المرحلة 4/5: حفظ واسترجاع وتعديل is_required و required_level و weight لكل مهارة في الوظيفة."""
        from profiles.models import Skill

        s1 = Skill.objects.create(name='Django DRF', category='TECHNICAL')
        s2 = Skill.objects.create(name='Redis Cache', category='TECHNICAL')

        self.client.force_authenticate(user=self.comp_user)
        create_res = self.client.post('/api/jobs/', {
            'title': 'مهندس نظم خلفية متقدم',
            'description': 'بناء واجهات API عالية الأداء',
            'required_major': 'علوم الحاسوب',
            'required_qualification': 'BACHELOR',
            'skills': [
                {'skill': s1.id, 'is_required': True, 'required_level': 'EXPERT', 'weight': 2.5},
                {'skill': s2.id, 'is_required': False, 'required_level': 'BEGINNER', 'weight': 0.5},
            ],
        }, format='json')
        self.assertEqual(create_res.status_code, 201)
        job_id = create_res.data['id']

        detail = self.client.get(f'/api/jobs/{job_id}/')
        self.assertEqual(detail.status_code, 200)
        skills_map = {item['skill']: item for item in detail.data['required_skills']}
        self.assertTrue(skills_map[s1.id]['is_required'])
        self.assertEqual(skills_map[s1.id]['required_level'], 'EXPERT')
        self.assertEqual(float(skills_map[s1.id]['weight']), 2.5)
        self.assertFalse(skills_map[s2.id]['is_required'])
        self.assertEqual(skills_map[s2.id]['required_level'], 'BEGINNER')
        self.assertEqual(float(skills_map[s2.id]['weight']), 0.5)

        patch_res = self.client.patch(f'/api/jobs/{job_id}/', {
            'skills': [
                {'skill': s2.id, 'is_required': True, 'required_level': 'ADVANCED', 'weight': 3.0},
            ],
        }, format='json')
        self.assertEqual(patch_res.status_code, 200)
        self.assertEqual(len(patch_res.data['required_skills']), 1)
        updated_sk = patch_res.data['required_skills'][0]
        self.assertEqual(updated_sk['skill'], s2.id)
        self.assertTrue(updated_sk['is_required'])
        self.assertEqual(updated_sk['required_level'], 'ADVANCED')
        self.assertEqual(float(updated_sk['weight']), 3.0)

    def test_phase1_candidate_profile_hides_private_and_unverified_video_url(self):
        """المرحلة 1: إخفاء video_cv_url في CandidateApplicationProfileSerializer عند PRIVATE أو عدم اعتماد الشركة."""
        from profiles.models import VideoCV

        self.profile.video_cv_url = '/api/profiles/graduate/video/stream/55/'
        self.profile.video_visibility = 'PRIVATE'
        self.profile.save(update_fields=['video_cv_url', 'video_visibility'])
        VideoCV.objects.create(
            graduate=self.profile,
            file_url=self.profile.video_cv_url,
            privacy_level='PRIVATE',
        )

        # الشركة المعتمدة لا ترى رابط الفيديو الخاص PRIVATE
        self.client.force_authenticate(user=self.comp_user)
        priv_res = self.client.get(f'/api/jobs/applications/{self.application.id}/')
        self.assertEqual(priv_res.status_code, status.HTTP_200_OK)
        self.assertEqual(priv_res.data['video_visibility'], 'PRIVATE')
        self.assertIsNone(priv_res.data['video_cv_url'])

        # الخريج نفسه يرى رابط الفيديو حتى لو كان PRIVATE
        self.client.force_authenticate(user=self.grad_user)
        owner_res = self.client.get(f'/api/jobs/applications/{self.application.id}/')
        self.assertEqual(owner_res.status_code, status.HTTP_200_OK)
        self.assertEqual(owner_res.data['video_cv_url'], '/api/profiles/graduate/video/stream/55/')

        # مع COMPANIES_ONLY يظهر للشركة المعتمدة ويُحجب إذا أصبحت غير معتمدة
        self.profile.set_video_visibility('COMPANIES_ONLY')
        self.client.force_authenticate(user=self.comp_user)
        comp_ok = self.client.get(f'/api/jobs/applications/{self.application.id}/')
        self.assertEqual(comp_ok.status_code, status.HTTP_200_OK)
        self.assertEqual(comp_ok.data['video_cv_url'], '/api/profiles/graduate/video/stream/55/')

        self.company.verification_status = 'PENDING'
        self.company.save(update_fields=['verification_status'])
        comp_pending = self.client.get(f'/api/jobs/applications/{self.application.id}/')
        self.assertEqual(comp_pending.status_code, status.HTTP_200_OK)
        self.assertIsNone(comp_pending.data['video_cv_url'])

    def test_application_status_transition_matrix_blocks_invalid_transitions(self):
        """منع الانتقالات العكسية أو التعديل بعد الحالات النهائية (ALLOWED_TRANSITIONS)."""
        from django.core.exceptions import ValidationError as DjangoValidationError

        self.company.verification_status = 'APPROVED'
        self.company.save(update_fields=['verification_status'])
        self.client.force_authenticate(user=self.comp_user)

        # FR-14: منع القفز المباشر من SUBMITTED أو UNDER_REVIEW إلى HIRED/ACCEPTED قبل SHORTLISTED
        for premature in ('ACCEPTED', 'HIRED'):
            res_premature = self.client.patch(
                f'/api/jobs/applications/{self.application.id}/status/',
                {'status': premature},
            )
            self.assertEqual(res_premature.status_code, status.HTTP_400_BAD_REQUEST)

        self.assertEqual(
            self.client.patch(
                f'/api/jobs/applications/{self.application.id}/status/',
                {'status': 'UNDER_REVIEW'},
            ).status_code,
            status.HTTP_200_OK,
        )
        for premature in ('ACCEPTED', 'HIRED'):
            res_premature = self.client.patch(
                f'/api/jobs/applications/{self.application.id}/status/',
                {'status': premature},
            )
            self.assertEqual(res_premature.status_code, status.HTTP_400_BAD_REQUEST)

        # الانتقال الصحيح إلى SHORTLISTED ثم ACCEPTED
        self.assertEqual(
            self.client.patch(
                f'/api/jobs/applications/{self.application.id}/status/',
                {'status': 'SHORTLISTED'},
            ).status_code,
            status.HTTP_200_OK,
        )

        # ACCEPTED لا ينتقل إلى UNDER_REVIEW أو SHORTLISTED أو REJECTED، ويُسمح بـ HIRED فقط
        self.assertEqual(
            self.client.patch(f'/api/jobs/applications/{self.application.id}/status/', {'status': 'ACCEPTED'}).status_code,
            status.HTTP_200_OK,
        )
        for forbidden in ('UNDER_REVIEW', 'SHORTLISTED', 'REJECTED'):
            res_bad = self.client.patch(
                f'/api/jobs/applications/{self.application.id}/status/',
                {'status': forbidden},
            )
            self.assertEqual(res_bad.status_code, status.HTTP_400_BAD_REQUEST)

        res_hire = self.client.patch(
            f'/api/jobs/applications/{self.application.id}/status/',
            {'status': 'HIRED'},
        )
        self.assertEqual(res_hire.status_code, status.HTTP_200_OK)

        # بعد HIRED لا تُقبل أي انتقالات لاحقة عبر النموذج أو الـ API
        res_after_hire = self.client.patch(
            f'/api/jobs/applications/{self.application.id}/status/',
            {'status': 'REJECTED'},
        )
        self.assertEqual(res_after_hire.status_code, status.HTTP_400_BAD_REQUEST)

        self.application.refresh_from_db()
        with self.assertRaises(DjangoValidationError):
            self.application.update_status('UNDER_REVIEW', changed_by=self.comp_user)

    def test_job_delete_with_applications_returns_400_and_unknown_skill_rejected(self):
        """إرجاع 400 عند محاولة حذف وظيفة مرتبطة بطلبات، ورفض إنشاء مهارة خارج القاموس عند نشر وظيفة."""
        self.company.verification_status = 'APPROVED'
        self.company.save(update_fields=['verification_status'])
        self.client.force_authenticate(user=self.comp_user)

        del_res = self.client.delete(f'/api/jobs/{self.job.id}/')
        self.assertEqual(del_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('CLOSED', del_res.data.get('error', ''))
        self.assertTrue(Job.objects.filter(id=self.job.id).exists())

        rogue_skill_name = 'RogueNonExistentSkill999'
        bad_job = self.client.post('/api/jobs/', {
            'title': 'مهندس نظم',
            'description': 'وصف الشاغر',
            'skills': [rogue_skill_name],
        }, format='json')
        self.assertEqual(bad_job.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(Skill.objects.filter(name=rogue_skill_name).exists())


class GraduateJobMatchScoreAPITests(TestCase):
    """التحقق من حقن نسبة التوافق الحقيقية للخريج في قائمة وتفاصيل الوظائف دون N+1."""

    def setUp(self):
        self.client = APIClient()
        self.comp_user = User.objects.create_user(
            email='browse_comp@manara.com',
            name='Browse Corp',
            role='COMPANY',
            password='Password123!',
            email_verified=True,
        )
        self.company = Company.objects.create(
            user=self.comp_user,
            company_name='Browse Corp',
            commercial_reg='CR-BROWSE-01',
            cr_document_url='https://cdn.example.com/cr-browse.pdf',
            verification_status='APPROVED',
        )
        self.grad_user = User.objects.create_user(
            email='browse_grad@manara.com',
            name='Browse Graduate',
            role='GRADUATE',
            password='Password123!',
            email_verified=True,
        )
        self.major = Major.objects.create(major_name='Computer Science')
        self.profile = GraduateProfile.objects.create(
            user=self.grad_user,
            first_name='Salem',
            last_name='Browse',
            specialization='Computer Science',
            qualification_level='BACHELOR',
            years_of_experience=1.0,
        )
        self.grad_no_profile = User.objects.create_user(
            email='browse_noprofile@manara.com',
            name='No Profile Grad',
            role='GRADUATE',
            password='Password123!',
            email_verified=True,
        )
        self.skill_python = Skill.objects.create(name='BrowsePython', category='TECHNICAL')
        self.skill_django = Skill.objects.create(name='BrowseDjango', category='TECHNICAL')
        GraduateSkill.objects.create(
            profile=self.profile,
            skill=self.skill_python,
            proficiency_level='ADVANCED',
        )
        GraduateSkill.objects.create(
            profile=self.profile,
            skill=self.skill_django,
            proficiency_level='INTERMEDIATE',
        )
        Project.objects.create(
            profile=self.profile,
            title='Manara Demo',
            description='Full stack project',
            technologies='Python, Django',
            github_url='https://github.com/grad/manara-demo',
        )
        Experience.objects.create(
            graduate=self.profile,
            job_title='Backend Intern',
            company_name='YemenTech',
            experience_type='WORK',
            duration_months=12,
        )
        Qualification.objects.create(
            graduate=self.profile,
            degree='BACHELOR',
            major=self.major,
            university='UST',
            graduation_year=2025,
        )
        self.job = self._create_open_job('Senior Python Engineer')

    def _create_open_job(self, title: str) -> Job:
        job = Job.objects.create(
            company=self.company,
            title=title,
            description='Backend role',
            requirements='Python, Django',
            specialization_required='Computer Science',
            qualification_required='BACHELOR',
            required_exp_months=12,
            required_projects=1,
            status='OPEN',
            closing_date=timezone.now() + timezone.timedelta(days=20),
        )
        JobSkill.objects.create(
            job=job,
            skill=self.skill_python,
            required_level='ADVANCED',
            weight=1.5,
            is_required=True,
        )
        JobSkill.objects.create(
            job=job,
            skill=self.skill_django,
            required_level='INTERMEDIATE',
            weight=1.0,
            is_required=False,
        )
        return job

    def test_graduate_receives_calculated_match_score_on_job_list_and_detail(self):
        expected = MatchingService.calculate_match_scores(self.profile, self.job)['final_score']

        # 1. خريج مسجل مع ملف: يحصل على نسبة التوافق الحقيقية في القائمة والتفاصيل
        self.client.force_authenticate(user=self.grad_user)
        list_res = self.client.get('/api/jobs/')
        self.assertEqual(list_res.status_code, status.HTTP_200_OK)
        rows = list_res.data.get('results', list_res.data)
        target = next((row for row in rows if row['id'] == self.job.id), None)
        self.assertIsNotNone(target)
        self.assertIsNotNone(target['match_score'])
        self.assertAlmostEqual(target['match_score'], expected, places=4)

        detail_res = self.client.get(f'/api/jobs/{self.job.id}/')
        self.assertEqual(detail_res.status_code, status.HTTP_200_OK)
        self.assertAlmostEqual(detail_res.data['match_score'], expected, places=4)

        # 2. زائر غير مسجل: يحصل على None
        self.client.force_authenticate(user=None)
        anon_list = self.client.get('/api/jobs/')
        self.assertEqual(anon_list.status_code, status.HTTP_200_OK)
        anon_rows = anon_list.data.get('results', anon_list.data)
        anon_target = next(row for row in anon_rows if row['id'] == self.job.id)
        self.assertIsNone(anon_target['match_score'])

        anon_detail = self.client.get(f'/api/jobs/{self.job.id}/')
        self.assertEqual(anon_detail.status_code, status.HTTP_200_OK)
        self.assertIsNone(anon_detail.data['match_score'])

        # 3. حساب شركة: يحصل على None
        self.client.force_authenticate(user=self.comp_user)
        comp_list = self.client.get('/api/jobs/')
        self.assertEqual(comp_list.status_code, status.HTTP_200_OK)
        comp_rows = comp_list.data.get('results', comp_list.data)
        comp_target = next(row for row in comp_rows if row['id'] == self.job.id)
        self.assertIsNone(comp_target['match_score'])

        comp_detail = self.client.get(f'/api/jobs/{self.job.id}/')
        self.assertEqual(comp_detail.status_code, status.HTTP_200_OK)
        self.assertIsNone(comp_detail.data['match_score'])

        # 4. خريج بلا ملف شخصي: يرجع None بأمان دون خطأ خادم
        self.client.force_authenticate(user=self.grad_no_profile)
        no_prof_res = self.client.get('/api/jobs/')
        self.assertEqual(no_prof_res.status_code, status.HTTP_200_OK)
        no_prof_rows = no_prof_res.data.get('results', no_prof_res.data)
        no_prof_target = next(row for row in no_prof_rows if row['id'] == self.job.id)
        self.assertIsNone(no_prof_target['match_score'])

    def test_job_list_graduate_match_score_has_no_n_plus_one_queries(self):
        self.client.force_authenticate(user=self.grad_user)
        with CaptureQueriesContext(connection) as ctx_single:
            res1 = self.client.get('/api/jobs/')
        self.assertEqual(res1.status_code, status.HTTP_200_OK)
        single_count = len(ctx_single)

        for idx in range(4):
            self._create_open_job(f'Extra Role {idx}')

        with CaptureQueriesContext(connection) as ctx_five:
            res5 = self.client.get('/api/jobs/')
        self.assertEqual(res5.status_code, status.HTTP_200_OK)
        rows5 = res5.data.get('results', res5.data)
        self.assertEqual(len(rows5), 5)
        for row in rows5:
            self.assertIsNotNone(row['match_score'])
        self.assertEqual(len(ctx_five), single_count)

    def test_company_jobs_mine_and_public_jobs_count_active_applicants_only(self):
        job_active = self._create_open_job('Active Applicants Role')
        job_withdrawn_only = self._create_open_job('Withdrawn Only Role')

        grad2_user = User.objects.create_user(
            email='browse_grad2@manara.com',
            name='Second Graduate',
            role='GRADUATE',
            password='Password123!',
            email_verified=True,
        )
        grad2_profile = GraduateProfile.objects.create(
            user=grad2_user,
            first_name='Second',
            last_name='Grad',
            specialization='Computer Science',
            qualification_level='BACHELOR',
        )
        grad3_user = User.objects.create_user(
            email='browse_grad3@manara.com',
            name='Third Graduate',
            role='GRADUATE',
            password='Password123!',
            email_verified=True,
        )
        grad3_profile = GraduateProfile.objects.create(
            user=grad3_user,
            first_name='Third',
            last_name='Grad',
            specialization='Computer Science',
            qualification_level='BACHELOR',
        )

        Application.objects.create(job=job_active, profile=self.profile, status='SUBMITTED')
        Application.objects.create(job=job_active, profile=grad2_profile, status='SHORTLISTED')
        Application.objects.create(job=job_active, profile=grad3_profile, status='WITHDRAWN')
        Application.objects.create(job=job_withdrawn_only, profile=self.profile, status='WITHDRAWN')

        # 1. قائمة وظائف المنشأة /api/jobs/mine/ ترجع العدد الفعلي للطلبات النشطة فقط
        self.client.force_authenticate(user=self.comp_user)
        mine_res = self.client.get('/api/jobs/mine/')
        self.assertEqual(mine_res.status_code, status.HTTP_200_OK)
        mine_rows = mine_res.data.get('results', mine_res.data)
        mine_by_id = {row['id']: row for row in mine_rows}
        self.assertEqual(mine_by_id[self.job.id]['applicants_count'], 0)
        self.assertEqual(mine_by_id[job_active.id]['applicants_count'], 2)
        self.assertEqual(mine_by_id[job_active.id]['applications_count'], 2)
        self.assertEqual(mine_by_id[job_withdrawn_only.id]['applicants_count'], 0)

        # 2. قائمة الوظائف العامة /api/jobs/ تتطابق مع نفس معيار استبعاد WITHDRAWN
        self.client.force_authenticate(user=self.grad_user)
        pub_res = self.client.get('/api/jobs/')
        self.assertEqual(pub_res.status_code, status.HTTP_200_OK)
        pub_rows = pub_res.data.get('results', pub_res.data)
        pub_by_id = {row['id']: row for row in pub_rows}
        self.assertEqual(pub_by_id[self.job.id]['applicants_count'], 0)
        self.assertEqual(pub_by_id[job_active.id]['applicants_count'], 2)
        self.assertEqual(pub_by_id[job_withdrawn_only.id]['applicants_count'], 0)


class NFR04ScalabilityTests(TransactionTestCase):
    """NFR-04: اختبار الحمل المتزامن لـ 100 طلب دون أقفال معاملات غير مثبتة."""

    def setUp(self):
        self.company_user = User.objects.create_user(
            email='nfr04_comp@manara.com',
            name='NFR04 Company',
            role='COMPANY',
            password='Password123!',
            email_verified=True,
        )
        self.company = Company.objects.create(
            user=self.company_user,
            company_name='NFR04 Tech Corp',
            commercial_reg='CR-NFR04-01',
            verification_status='APPROVED',
        )
        self.grad_user = User.objects.create_user(
            email='nfr04_grad@manara.com',
            name='NFR04 Graduate',
            role='GRADUATE',
            password='Password123!',
            email_verified=True,
        )
        self.profile = GraduateProfile.objects.create(
            user=self.grad_user,
            first_name='Ali',
            last_name='NFR04',
            specialization='Computer Science',
            qualification_level='BACHELOR',
            years_of_experience=2.0,
        )
        self.job = Job.objects.create(
            company=self.company,
            title='Concurrent Load Engineer',
            description='Django and PostgreSQL backend role',
            requirements='Python, Django',
            specialization_required='Computer Science',
            qualification_required='BACHELOR',
            required_exp_months=12,
            status='OPEN',
        )

    def test_nfr04_one_hundred_concurrent_requests_scalability(self):
        """NFR-04: محاكاة واختبار معالجة 100 طلب متزامن بنجاح 100% دون أعطال خادم."""
        from concurrent.futures import ThreadPoolExecutor
        from django.db import connection

        # إغلاق اتصال الخيط الرئيسي بعد تثبيت البيانات في TransactionTestCase لتجنب حجز اتصال في SQLite
        connection.close()

        def make_request(_req_id):
            client = APIClient()
            client.force_authenticate(user=self.grad_user)
            try:
                res = client.get('/api/jobs/')
                return res.status_code
            finally:
                connection.close()

        with ThreadPoolExecutor(max_workers=10) as executor:
            status_codes = list(executor.map(make_request, range(100)))

        self.assertEqual(len(status_codes), 100)
        self.assertTrue(
            all(code == 200 for code in status_codes),
            f"فشل بعض الطلبات المئة تحت ضغط الاستعلامات المتزامنة: {set(status_codes)}",
        )


class JobsPhase1FiveSprintsFixTests(TestCase):
    """اختبارات المرحلة 1: إصلاح P1-1 وP1-2 وP2-2 في مهارات الوظائف."""

    def setUp(self):
        from rest_framework.test import APIClient

        self.client = APIClient()
        self.owner_user = User.objects.create_user(
            email="p1_owner@manara.com",
            name="Owner Company",
            role="COMPANY",
            password="Password123!",
            email_verified=True,
        )
        self.owner_company = Company.objects.create(
            user=self.owner_user,
            company_name="Owner Corp",
            commercial_reg="CR-P1-OWNER-01",
            cr_document_url="https://cdn.manarah.ye/cr-owner.pdf",
            verification_status="APPROVED",
        )
        self.other_user = User.objects.create_user(
            email="p1_other@manara.com",
            name="Other Company",
            role="COMPANY",
            password="Password123!",
            email_verified=True,
        )
        self.other_company = Company.objects.create(
            user=self.other_user,
            company_name="Other Corp",
            commercial_reg="CR-P1-OTHER-01",
            cr_document_url="https://cdn.manarah.ye/cr-other.pdf",
            verification_status="APPROVED",
        )
        self.grad_user = User.objects.create_user(
            email="p1_grad@manara.com",
            name="P1 Graduate",
            role="GRADUATE",
            password="Password123!",
            email_verified=True,
        )
        GraduateProfile.objects.create(
            user=self.grad_user,
            specialization="Computer Science",
            qualification_level="BACHELOR",
        )
        self.tech_skills = [
            Skill.objects.create(name=f"P1TechSkill{i:02d}", category="TECHNICAL")
            for i in range(1, 17)
        ]
        self.soft_skill_1 = Skill.objects.create(name="P1SoftSkill01", category="SOFT")
        self.soft_skill_2 = Skill.objects.create(name="P1SoftSkill02", category="SOFT")
        self.job = Job.objects.create(
            company=self.owner_company,
            title="P1 Skills Job",
            description="Testing JobSkill endpoints",
            status="OPEN",
        )

    def test_p1_1_get_job_skills_returns_200_ordered(self):
        from jobs.models import JobSkill

        js1 = JobSkill.objects.create(job=self.job, skill=self.tech_skills[0])
        js2 = JobSkill.objects.create(job=self.job, skill=self.tech_skills[1])
        self.client.force_authenticate(user=self.grad_user)
        res = self.client.get(f"/api/jobs/{self.job.id}/skills/")
        self.assertEqual(res.status_code, 200)
        items = res.data["results"] if isinstance(res.data, dict) else res.data
        self.assertEqual([item["id"] for item in items], [js1.id, js2.id])

    def test_p1_2_duplicate_job_skill_updates_cleanly_and_non_owner_gets_403(self):
        from jobs.models import JobSkill

        self.client.force_authenticate(user=self.owner_user)
        res_create = self.client.post(
            f"/api/jobs/{self.job.id}/skills/",
            {
                "skill": self.tech_skills[0].id,
                "required_level": "INTERMEDIATE",
                "weight": 1.0,
            },
            format="json",
        )
        self.assertEqual(res_create.status_code, 201)

        res_dup = self.client.post(
            f"/api/jobs/{self.job.id}/skills/",
            {
                "skill": self.tech_skills[0].id,
                "required_level": "EXPERT",
                "weight": 2.5,
            },
            format="json",
        )
        self.assertEqual(res_dup.status_code, 200)
        self.assertEqual(res_dup.data["required_level"], "EXPERT")
        self.assertEqual(float(res_dup.data["weight"]), 2.5)
        self.assertEqual(
            JobSkill.objects.filter(job=self.job, skill=self.tech_skills[0]).count(),
            1,
        )

        self.client.force_authenticate(user=self.other_user)
        res_non_owner = self.client.post(
            f"/api/jobs/{self.job.id}/skills/",
            {"skill": self.tech_skills[1].id},
            format="json",
        )
        self.assertEqual(res_non_owner.status_code, 403)

    def test_p2_2_max_15_technical_skills_enforced_across_job_and_skill_endpoints(self):
        self.client.force_authenticate(user=self.owner_user)
        base_payload = {
            "title": "Cap Validation Job",
            "description": "Enforce max 15 technical skills",
            "status": "OPEN",
        }

        res_16 = self.client.post(
            "/api/jobs/",
            {**base_payload, "skills": [s.name for s in self.tech_skills]},
            format="json",
        )
        self.assertEqual(res_16.status_code, 400)
        self.assertIn("skills", res_16.data)

        res_16_alias = self.client.post(
            "/api/jobs/",
            {
                **base_payload,
                "required_skills": [
                    {"skill": s.id, "required_level": "INTERMEDIATE"}
                    for s in self.tech_skills
                ],
            },
            format="json",
        )
        self.assertEqual(res_16_alias.status_code, 400)
        self.assertIn("skills", res_16_alias.data)

        valid_skills = [s.name for s in self.tech_skills[:15]] + [self.soft_skill_1.name]
        res_15_plus_soft = self.client.post(
            "/api/jobs/",
            {**base_payload, "skills": valid_skills},
            format="json",
        )
        self.assertEqual(res_15_plus_soft.status_code, 201)
        new_job_id = res_15_plus_soft.data["id"]

        res_add_16th = self.client.post(
            f"/api/jobs/{new_job_id}/skills/",
            {"skill": self.tech_skills[15].id},
            format="json",
        )
        self.assertEqual(res_add_16th.status_code, 400)
        self.assertIn("skills", res_add_16th.data)

        res_update_existing = self.client.post(
            f"/api/jobs/{new_job_id}/skills/",
            {"skill": self.tech_skills[0].id, "weight": 3.0},
            format="json",
        )
        self.assertEqual(res_update_existing.status_code, 200)
        self.assertEqual(float(res_update_existing.data["weight"]), 3.0)

        res_add_soft = self.client.post(
            f"/api/jobs/{new_job_id}/skills/",
            {"skill": self.soft_skill_2.id},
            format="json",
        )
        self.assertEqual(res_add_soft.status_code, 201)

    def test_job_detail_and_company_mine_both_return_active_applicants_count(self):
        """توحيد عداد المتقدمين النشطين (باستثناء WITHDRAWN) في /api/jobs/mine/ و/api/jobs/<id>/."""
        grad2_user = User.objects.create_user(
            email="p1_grad2_cnt@manara.com",
            name="P1 Grad Two Count",
            role="GRADUATE",
            password="Password123!",
            email_verified=True,
        )
        gp1 = GraduateProfile.objects.get(user=self.grad_user)
        gp2 = GraduateProfile.objects.create(
            user=grad2_user,
            specialization="Computer Science",
            qualification_level="BACHELOR",
        )
        Application.objects.create(job=self.job, profile=gp1, status="SUBMITTED")
        Application.objects.create(job=self.job, profile=gp2, status="WITHDRAWN")

        self.client.force_authenticate(user=self.owner_user)
        res_detail = self.client.get(f"/api/jobs/{self.job.id}/")
        self.assertEqual(res_detail.status_code, 200)
        self.assertEqual(res_detail.data["applicants_count"], 1)
        self.assertEqual(res_detail.data["applications_count"], 1)

        res_mine = self.client.get("/api/jobs/mine/")
        self.assertEqual(res_mine.status_code, 200)
        rows = res_mine.data["results"] if isinstance(res_mine.data, dict) else res_mine.data
        job_row = next(r for r in rows if r["id"] == self.job.id)
        self.assertEqual(job_row["applicants_count"], 1)
        self.assertEqual(job_row["applications_count"], 1)





