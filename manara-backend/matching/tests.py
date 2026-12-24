from django.test import TestCase
from django.utils import timezone
from accounts.models import User
from profiles.models import Company, GraduateProfile, Skill, GraduateSkill
from jobs.models import Job, JobSkill, Application
from matching.services import calculate_application_match


class MatchingAlgorithmTestCase(TestCase):
    def setUp(self):
        # المستخدمون
        self.company_user = User.objects.create_user(
            email='match_company@example.com',
            name='Matching Solutions',
            role='COMPANY',
            password='password123'
        )
        self.company = Company.objects.create(
            user=self.company_user,
            company_name='Matching Solutions',
            registration_number='MATCH123',
            verification_status='APPROVED'
        )
        self.grad_user = User.objects.create_user(
            email='match_grad@example.com',
            name='Sami Al-Mutahar',
            role='GRADUATE',
            password='password123'
        )
        self.profile = GraduateProfile.objects.create(
            user=self.grad_user,
            specialization='Computer Science',
            qualification_level='BACHELOR',
            years_of_experience=2.0
        )

        # المهارات
        self.skill_python = Skill.objects.create(name='Python', category='TECHNICAL')
        self.skill_django = Skill.objects.create(name='Django', category='TECHNICAL')
        self.skill_docker = Skill.objects.create(name='Docker', category='TECHNICAL')

        # مهارات الخريج: Python و Django
        GraduateSkill.objects.create(profile=self.profile, skill=self.skill_python, proficiency_level='ADVANCED')
        GraduateSkill.objects.create(profile=self.profile, skill=self.skill_django, proficiency_level='INTERMEDIATE')

        # وظيفة تطلب: Python (وزن 1.5) و Docker (وزن 1.0)
        self.job = Job.objects.create(
            company=self.company,
            title='Backend Python Engineer',
            description='We need Python and Docker developer',
            requirements='Python, Docker',
            specialization_required='Computer Science',
            qualification_required='BACHELOR',
            minimum_experience_years=2.0,
            skills_weight=0.4,
            specialization_weight=0.3,
            experience_weight=0.15,
            qualification_weight=0.15,
            minimum_match_score=0.5,
            closing_date=timezone.now() + timezone.timedelta(days=30)
        )
        JobSkill.objects.create(job=self.job, skill=self.skill_python, required_level='ADVANCED', weight=1.5)
        JobSkill.objects.create(job=self.job, skill=self.skill_docker, required_level='INTERMEDIATE', weight=1.0)

    def test_weighted_jaccard_skills_score(self):
        """حساب معامل تغطية المهارات الموزون بمستوى الإتقان دون عقوبة مزدوجة، مع رصد الإلزاميات الناقصة."""
        app = Application.objects.create(job=self.job, profile=self.profile)
        result = calculate_application_match(app)

        # المطلوب: Python (1.5, ADVANCED, required) + Docker (1.0, INTERMEDIATE, required) = 2.5
        # الخريج لديه: Python (ADVANCED) + Django (INTERMEDIATE, مهارة إضافية = وزن 0.0 دون عقوبة)
        # التقاطع الموزون: 1.5 * 1.0 = 1.5 | مجموع أوزان الوظيفة: 2.5
        # معامل التغطية الصافي: 1.5 / 2.5 = 0.6 (دون ضرب في 1/2 لتفادي العقوبة المزدوجة)
        expected_skills = round(1.5 / 2.5, 4)
        self.assertAlmostEqual(result.skills_score, expected_skills, places=3)

        skills_bd = result.match_breakdown['skills']
        self.assertEqual([item['name'] for item in skills_bd['missing_required']], ['Docker'])
        self.assertEqual(skills_bd['mandatory_matched'], 1)
        self.assertEqual(skills_bd['mandatory_total'], 2)
        self.assertFalse(skills_bd['meets_mandatory'])
        self.assertEqual(skills_bd['mandatory_missing_count'], 1)

        # باقي المعايير: تخصص=1.0، خبرة=1.0، مؤهل=1.0
        self.assertEqual(result.specialization_score, 1.0)
        self.assertEqual(result.experience_score, 1.0)
        self.assertEqual(result.qualification_score, 1.0)

        # النتيجة الإجمالية الموزونة
        expected_final = round(
            (expected_skills * 0.4) +
            (1.0 * 0.3) +
            (1.0 * 0.15) +
            (1.0 * 0.15),
            4
        )
        self.assertAlmostEqual(result.final_score, expected_final, places=3)

    def test_proficiency_level_scaling(self):
        """اختبار معامل تطابق المستوى: level_factor = min(grad_level / req_level, 1.0)."""
        # نعدّل مستوى الخريج في بايثون إلى BEGINNER (1) بينما الوظيفة تطلب EXPERT (4)
        grad_python = GraduateSkill.objects.get(profile=self.profile, skill=self.skill_python)
        grad_python.proficiency_level = 'BEGINNER'
        grad_python.save()

        # نحذف المهارة الإضافية ونجعل الوظيفة تطلب بايثون فقط بدون مهارات أخرى
        GraduateSkill.objects.filter(profile=self.profile, skill=self.skill_django).delete()
        self.job.required_skills.filter(skill=self.skill_docker).delete()
        req_python = self.job.required_skills.get(skill=self.skill_python)
        req_python.required_level = 'EXPERT'
        req_python.weight = 1.0
        req_python.save()

        app = Application.objects.create(job=self.job, profile=self.profile)
        result = calculate_application_match(app)

        # level_factor = 1 / 4 = 0.25
        # Intersection = 1.0 * 0.25 = 0.25
        # Union = 1.0
        # skills_score = 0.25
        self.assertAlmostEqual(result.skills_score, 0.25, places=3)

    def test_full_match_scores_100_percent(self):
        """خريج يطابق جميع المتطلبات تماماً يحصل على 1.0."""
        GraduateSkill.objects.filter(profile=self.profile, skill=self.skill_django).delete()
        GraduateSkill.objects.create(profile=self.profile, skill=self.skill_docker, proficiency_level='EXPERT')

        app = Application.objects.create(job=self.job, profile=self.profile)
        result = calculate_application_match(app)

        self.assertEqual(result.skills_score, 1.0)
        self.assertEqual(result.specialization_score, 1.0)
        self.assertEqual(result.experience_score, 1.0)
        self.assertEqual(result.qualification_score, 1.0)
        self.assertEqual(result.final_score, 1.0)

    def test_empty_specialization_yields_zero(self):
        """تخصص فارغ → specialization_score = 0.0 لا 1.0."""
        self.profile.specialization = ''
        self.profile.save()

        app = Application.objects.create(job=self.job, profile=self.profile)
        result = calculate_application_match(app)
        self.assertEqual(result.specialization_score, 0.0)

    def test_null_qualification_defaults_to_bachelor(self):
        """مؤهل None → يستخدم BACHELOR (=2) كافتراضي."""
        self.profile.qualification_level = None
        self.profile.save()

        app = Application.objects.create(job=self.job, profile=self.profile)
        result = calculate_application_match(app)
        # BACHELOR(2) / BACHELOR(2) = 1.0
        self.assertEqual(result.qualification_score, 1.0)

    def test_no_required_skills_yields_full_score(self):
        """وظيفة بلا مهارات مطلوبة → skills_score = 1.0."""
        self.job.required_skills.all().delete()

        app = Application.objects.create(job=self.job, profile=self.profile)
        result = calculate_application_match(app)
        self.assertEqual(result.skills_score, 1.0)

    def test_no_double_penalization_four_mandatory_skills(self):
        """4 مهارات إلزامية متساوية الأوزان يمتلك الخريج 3 منها → 0.75 (لا 0.5625) مع meets_mandatory=False."""
        from matching.services import MatchingService

        self.job.required_skills.all().delete()
        s_react = Skill.objects.create(name='React_DP_Test', category='TECHNICAL')
        s_ts = Skill.objects.create(name='TS_DP_Test', category='TECHNICAL')
        GraduateSkill.objects.filter(profile=self.profile).delete()

        for sk in (self.skill_python, self.skill_django, s_react):
            GraduateSkill.objects.create(
                profile=self.profile, skill=sk, proficiency_level='INTERMEDIATE'
            )
        for sk in (self.skill_python, self.skill_django, s_react, s_ts):
            JobSkill.objects.create(
                job=self.job, skill=sk, required_level='INTERMEDIATE', weight=1.0, is_required=True
            )

        scores = MatchingService.calculate_match_scores(self.profile, self.job)
        skills_bd = scores['match_breakdown']['skills']

        self.assertEqual(scores['skills_score'], 0.75)
        self.assertNotAlmostEqual(scores['skills_score'], 0.5625, places=3)
        self.assertEqual(skills_bd['mandatory_total'], 4)
        self.assertEqual(skills_bd['mandatory_matched'], 3)
        self.assertFalse(skills_bd['meets_mandatory'])
        self.assertEqual(skills_bd['mandatory_missing_count'], 1)
        self.assertEqual([item['name'] for item in skills_bd['missing_required']], ['TS_DP_Test'])

    def test_zero_mandatory_and_empty_required_skills_no_zero_division(self):
        """عدم وجود مهارات إلزامية (M_total=0) أو مهارات مطلوبة أصلاً (B=0) لا يسبب قسمة على صفر."""
        from matching.services import MatchingService

        self.job.required_skills.all().delete()
        GraduateSkill.objects.filter(profile=self.profile).delete()
        GraduateSkill.objects.create(
            profile=self.profile, skill=self.skill_python, proficiency_level='INTERMEDIATE'
        )

        # الحالة 1: M_total = 0 مع مهارات تفضيلية غير إلزامية
        JobSkill.objects.create(
            job=self.job, skill=self.skill_python, required_level='INTERMEDIATE', weight=1.0, is_required=False
        )
        JobSkill.objects.create(
            job=self.job, skill=self.skill_docker, required_level='INTERMEDIATE', weight=1.0, is_required=False
        )
        opt_scores = MatchingService.calculate_match_scores(self.profile, self.job)
        opt_bd = opt_scores['match_breakdown']['skills']
        self.assertEqual(opt_scores['skills_score'], 0.5)
        self.assertEqual(opt_bd['mandatory_total'], 0)
        self.assertEqual(opt_bd['mandatory_matched'], 0)
        self.assertTrue(opt_bd['meets_mandatory'])
        self.assertEqual(opt_bd['mandatory_missing_count'], 0)

        # الحالة 2: B = 0 و M_total = 0 (الوظيفة بلا مهارات تقنية مطلوبة)
        self.job.required_skills.all().delete()
        empty_scores = MatchingService.calculate_match_scores(self.profile, self.job)
        empty_bd = empty_scores['match_breakdown']['skills']
        self.assertEqual(empty_scores['skills_score'], 1.0)
        self.assertEqual(empty_bd['required_count'], 0)
        self.assertEqual(empty_bd['mandatory_total'], 0)
        self.assertTrue(empty_bd['meets_mandatory'])
        self.assertEqual(empty_bd['mandatory_missing_count'], 0)


class MatchingServiceTestCase(TestCase):
    """اختبار دوال صنف MatchingService ونماذج الـ Class Diagram و ERD (الفصل الثالث)."""

    def setUp(self):
        from matching.services import MatchingService
        self.service = MatchingService

        self.company_user = User.objects.create_user(
            email='ms_comp@example.com', name='MS Corp',
            role='COMPANY', password='password123'
        )
        self.company = Company.objects.create(
            user=self.company_user, company_name='MS Corp',
            verification_status='APPROVED'
        )
        self.grad_user = User.objects.create_user(
            email='ms_grad@example.com', name='MS Grad',
            role='GRADUATE', password='password123'
        )
        self.profile = GraduateProfile.objects.create(user=self.grad_user)

        self.job = Job.objects.create(
            company=self.company,
            title='AI Engineer',
            description='Python & ML',
            requirements='Python',
            skills_weight=0.4,
            specialization_weight=0.3,
            experience_weight=0.15,
            qualification_weight=0.15,
            minimum_match_score=0.5
        )

    def test_jaccard_similarity(self):
        """اختبار دالة معامل Jaccard في MatchingService."""
        # مجموعتان متطابقتان -> 1.0
        self.assertEqual(self.service.jaccard_similarity({'a', 'b'}, {'a', 'b'}), 1.0)
        # مجموعتان متباعدتان -> 0.0
        self.assertEqual(self.service.jaccard_similarity({'a', 'b'}, {'c', 'd'}), 0.0)
        # تشابه جزئي: تقاطع=1، اتحاد=3 -> 1/3
        self.assertAlmostEqual(self.service.jaccardSimilarity({'a', 'b'}, {'b', 'c'}), 1 / 3, places=3)
        # مجموعتان فارغتان -> 1.0
        self.assertEqual(self.service.jaccard_similarity(set(), set()), 1.0)

    def test_calculate_score(self):
        """اختبار دالة حساب الدرجة الموزونة calculate_score."""
        score = self.service.calculate_score(1.0, 1.0, 1.0, 1.0, self.job)
        self.assertEqual(score, 1.0)

        score_half = self.service.calculateScore(0.5, 0.5, 0.5, 0.5, self.job)
        self.assertEqual(score_half, 0.5)

    def test_rank_candidates(self):
        """اختبار دالة ترتيب المرشحين rank_candidates وفق درجة التوافق."""
        grad2_user = User.objects.create_user(
            email='ms_grad2@example.com', name='MS Grad 2',
            role='GRADUATE', password='password123'
        )
        profile2 = GraduateProfile.objects.create(user=grad2_user)

        app1 = Application.objects.create(job=self.job, profile=self.profile)
        app2 = Application.objects.create(job=self.job, profile=profile2)

        # محاكاة درجات مختلفة
        from matching.models import MatchingResult
        MatchingResult.objects.create(
            application=app1, skills_score=0.5, specialization_score=0.5,
            experience_score=0.5, qualification_score=0.5, final_score=0.5
        )
        MatchingResult.objects.create(
            application=app2, skills_score=0.9, specialization_score=0.9,
            experience_score=0.9, qualification_score=0.9, final_score=0.9
        )

        ranked = list(self.service.rankCandidates(self.job))
        self.assertEqual(len(ranked), 2)
        # يجب أن يكون صاحب الدرجة الأعلى (app2) أولاً
        self.assertEqual(ranked[0].id, app2.id)
        self.assertEqual(ranked[1].id, app1.id)

    def test_proficiency_level_int_and_serializer(self):
        """اختبار دعم مستويات الإتقان كأرقام (1-4) في ERD ومطابقة السيريالايزر."""
        from profiles.serializers import GraduateSkillSerializer
        skill = Skill.objects.create(name='NumPy', category='TECHNICAL')

        # إرسال مستوى الإتقان كرقم 3 (ADVANCED)
        serializer = GraduateSkillSerializer(data={
            'skill': skill.id,
            'proficiency_level': 3
        })
        self.assertTrue(serializer.is_valid(), serializer.errors)
        self.assertEqual(serializer.validated_data['proficiency_level'], 'ADVANCED')
        saved_skill = serializer.save(profile=self.profile)

        # استرجاع البيانات والتحقق من وجود الحقل الرقمي proficiency_level_int
        out_serializer = GraduateSkillSerializer(instance=saved_skill)
        self.assertEqual(out_serializer.data['proficiency_level_int'], 3)
        self.assertEqual(out_serializer.data['proficiency_level'], 'ADVANCED')

    def test_class_diagram_model_methods_and_erd_aliases(self):
        """اختبار دوال كائنات مخطط الأصناف (الشكل 3-4) والخواص التوافقية لـ ERD."""
        # 1. Job ERD aliases
        self.assertEqual(self.job.weight_skills, 0.4)
        self.assertEqual(self.job.weight_major, 0.3)
        self.assertEqual(self.job.weight_experience, 0.15)
        self.assertEqual(self.job.weight_qualification, 0.15)
        self.assertEqual(self.job.min_match_score, 0.5)
        self.assertEqual(self.job.posted_at, self.job.created_at)

        # set_weights method
        self.job.set_weights(0.25, 0.25, 0.25, 0.25, min_score=0.6)
        self.assertEqual(self.job.weight_skills, 0.25)
        self.assertEqual(self.job.min_match_score, 0.6)

        # 2. Company methods
        self.assertTrue(self.company.is_verified)
        new_job = self.company.post_job(
            title='Backend Go Dev',
            description='Golang expert',
            requirements='Go',
            skills_weight=0.4, specialization_weight=0.3,
            experience_weight=0.15, qualification_weight=0.15
        )
        self.assertEqual(new_job.company, self.company)
        self.assertEqual(new_job.status, 'OPEN')

        # define_requirements
        skill = Skill.objects.create(name='Golang', category='TECHNICAL')
        reqs = self.company.define_requirements(new_job, [{'skill': skill, 'weight': 2.0, 'is_required': True}])
        self.assertEqual(len(reqs), 1)
        self.assertEqual(reqs[0].skill, skill)

        # review_applications
        apps = self.company.review_applications(new_job)
        self.assertEqual(apps.count(), 0)

        # 3. GraduateProfile methods
        self.profile.manage_profile(city='Sanaa')
        self.assertEqual(self.profile.city, 'Sanaa')

        app = self.profile.apply_for_job(new_job)
        self.assertIsNotNone(app.id)
        self.assertIsNotNone(app.match_score)

        tracked = self.profile.track_status(app.id)
        self.assertEqual(tracked.status, 'SUBMITTED')

        # 4. Notification send method
        from notifications.models import Notification
        notif = Notification.send(
            user=self.grad_user,
            message='تم استلام طلبك بنجاح',
            title='تأكيد التقديم',
            notif_type='NEW_APPLICATION'
        )
        self.assertIsNotNone(notif.id)
        self.assertEqual(notif.type, 'NEW_APPLICATION')

        # 5. User register classmethod
        new_user = User.register(
            email='registered_user@example.com',
            name='Registered Name',
            role='GRADUATE',
            password='Password123!',
            phone='777123456'
        )
        self.assertEqual(new_user.phone, '777123456')
        self.assertTrue(new_user.check_password('Password123!'))

    def test_experience_calculation_from_experiences_table(self):
        """اختبار حساب سنوات الخبرة ديناميكياً من جدول experiences العلائقي."""
        from profiles.models import Experience
        from datetime import timedelta
        from django.utils import timezone

        # تصفير حقل الخبرة اليدوي
        self.profile.years_of_experience = 0.0
        self.profile.save()

        # إضافة خبرة سابقة مدتها سنتان (730 يوم)
        today = timezone.localdate()
        start = today - timedelta(days=730)
        Experience.objects.create(
            graduate=self.profile,
            job_title='Software Developer',
            company_name='Previous Tech',
            start_date=start,
            end_date=today,
            description='Full-stack development'
        )

        app = Application.objects.create(job=self.job, profile=self.profile)
        result = calculate_application_match(app)

        # الوظيفة تطلب 2.0 سنوات، والخريج لديه سنتان مسجلة في جدول experiences
        self.assertGreaterEqual(result.experience_score, 0.95)

    def test_major_matching_via_qualifications(self):
        """اختبار مطابقة التخصص عبر جدول المؤهلات الأكاديمية qualifications المرتبط بـ Major."""
        from profiles.models import Major, Qualification

        # تخصص جديد
        cyber_major = Major.objects.create(major_name='Cybersecurity', college='IT')
        job_cyber = Job.objects.create(
            company=self.company,
            title='Security Analyst',
            description='Cybersecurity analyst',
            major=cyber_major,
            qualification_required='BACHELOR',
            minimum_experience_years=1.0,
            skills_weight=0.4, specialization_weight=0.3,
            experience_weight=0.15, qualification_weight=0.15
        )

        # الخريج ليس لديه تخصص مكتوب في specialization_required ولكن لديه مؤهل أكاديمي بهذا التخصص
        self.profile.specialization = ''
        self.profile.save()
        Qualification.objects.create(
            graduate=self.profile,
            degree='BACHELOR',
            major=cyber_major,
            university='UST',
            graduation_year=2024
        )

        app = Application.objects.create(job=job_cyber, profile=self.profile)
        result = calculate_application_match(app)

        self.assertEqual(result.specialization_score, 1.0)


class FiveCriteriaAndProjectsMatchingTestCase(TestCase):
    """اختبارات المرحلة 5: المعايير الخمسة، المشاريع المستقلة Sp، وتغطية المهارات التقنية وسقف 15 مهارة."""

    def setUp(self):
        from matching.services import MatchingService
        self.service = MatchingService

        self.company_user = User.objects.create_user(
            email='p5_comp@example.com', name='P5 Corp',
            role='COMPANY', password='StrongPass123!', email_verified=True
        )
        self.company = Company.objects.create(
            user=self.company_user, company_name='P5 Corp',
            verification_status='APPROVED'
        )
        self.grad_user = User.objects.create_user(
            email='p5_grad@example.com', name='P5 Grad',
            role='GRADUATE', password='StrongPass123!', email_verified=True
        )
        self.profile = GraduateProfile.objects.create(
            user=self.grad_user,
            specialization='Computer Science',
            qualification_level='BACHELOR',
            years_of_experience='0',
        )

    def test_five_criteria_weighted_matching_with_verified_projects(self):
        """حساب Sp كمعيار مستقل يعتمد فقط على المشاريع الموثقة بـ GitHub أو Live Demo (P_grad / P_req)."""
        from profiles.models import Project

        skill_py = Skill.objects.create(name='P5_Python', category='TECHNICAL')
        GraduateSkill.objects.create(profile=self.profile, skill=skill_py, proficiency_level='INTERMEDIATE')

        # مشروع واحد موثق بـ GitHub ومشروعان بدون روابط -> P_grad = 1 فقط
        Project.objects.create(
            profile=self.profile, title='Verified Repo', description='d',
            technologies='Python', github_url='https://github.com/grad/repo'
        )
        Project.objects.create(
            profile=self.profile, title='Unlinked 1', description='d', technologies='Python'
        )
        Project.objects.create(
            profile=self.profile, title='Unlinked 2', description='d', technologies='Python'
        )

        # وظيفة بالأوزان الخمسة القياسية (0.35 / 0.20 / 0.20 / 0.15 / 0.10) تشترط مشروعين وخبرة 0
        job = Job.objects.create(
            company=self.company, title='Junior Backend', description='d',
            required_major='Computer Science', required_exp=0,
            required_qualification='BACHELOR', required_projects=2,
        )
        JobSkill.objects.create(job=job, skill=skill_py, required_level='INTERMEDIATE', weight=1.0)

        app = Application.objects.create(job=job, profile=self.profile)
        mr = calculate_application_match(app)

        self.assertEqual(mr.projects_score, 0.5)
        self.assertEqual(mr.skills_score, 1.0)
        self.assertEqual(mr.experience_score, 1.0)
        self.assertEqual(mr.specialization_score, 1.0)
        self.assertEqual(mr.qualification_score, 1.0)
        expected_final = round((0.35 * 1.0) + (0.20 * 0.5) + (0.20 * 1.0) + (0.15 * 1.0) + (0.10 * 1.0), 4)
        self.assertEqual(mr.final_score, expected_final)
        self.assertEqual(mr.get_score_breakdown()['projects_score'], 0.5)

    def test_required_projects_zero_and_live_demo_link(self):
        """عند required_projects=0 يُمنح 1.0، وعند توثيق مشروع آخر بـ Live Demo يكتمل 2/2 = 1.0."""
        from profiles.models import Project

        job_no_req = Job.objects.create(
            company=self.company, title='No Proj Req', description='d',
            required_major='Computer Science', required_projects=0,
        )
        scores_empty = self.service.calculate_match_scores(self.profile, job_no_req)
        self.assertEqual(scores_empty['projects_score'], 1.0)

        Project.objects.create(
            profile=self.profile, title='GitHub App', description='d',
            technologies='React', github_url='https://github.com/grad/app'
        )
        Project.objects.create(
            profile=self.profile, title='Live App', description='d',
            technologies='React', project_url='https://grad-app.vercel.app'
        )
        job_req_two = Job.objects.create(
            company=self.company, title='Req Two Projs', description='d',
            required_major='Computer Science', required_projects=2,
        )
        scores_two = self.service.calculate_match_scores(self.profile, job_req_two)
        self.assertEqual(scores_two['projects_score'], 1.0)

    def test_experience_not_compensated_by_projects_or_video(self):
        """إزالة دمج المشاريع والفيديو (+0.10) داخل experience_score وعدم التكرار."""
        from profiles.models import Project

        self.profile.video_cv_url = '/api/profiles/graduate/video/stream/1/'
        self.profile.video_verified = True
        self.profile.save()
        Project.objects.create(
            profile=self.profile, title='Grad Proj', description='d',
            technologies='Python', github_url='https://github.com/g/p',
            is_graduation_project=True,
        )

        job = Job.objects.create(
            company=self.company, title='Experienced Eng', description='d',
            required_major='Computer Science', required_exp=2, required_projects=1,
        )
        scores = self.service.calculate_match_scores(self.profile, job)
        self.assertEqual(scores['experience_score'], 0.0)
        self.assertEqual(scores['projects_score'], 1.0)

    def test_skills_coverage_ignores_soft_and_caps_at_15_technical(self):
        """تغطية المهارات لا تعاقب الإضافات، وتستبعد المهارات الناعمة، وتطبق سقف 15 مهارة تقنية."""
        req_sk = Skill.objects.create(name='P5_Django', category='TECHNICAL')
        soft_sk = Skill.objects.create(name='P5_Teamwork', category='SOFT')
        job = Job.objects.create(
            company=self.company, title='Django Dev', description='d',
            required_major='Computer Science',
        )
        JobSkill.objects.create(job=job, skill=req_sk, required_level='INTERMEDIATE', weight=1.0)
        JobSkill.objects.create(job=job, skill=soft_sk, required_level='EXPERT', weight=1.0)

        GraduateSkill.objects.create(profile=self.profile, skill=req_sk, proficiency_level='INTERMEDIATE')
        GraduateSkill.objects.create(profile=self.profile, skill=soft_sk, proficiency_level='BEGINNER')
        for i in range(14):
            extra = Skill.objects.create(name=f'P5_Extra_{i}', category='TECHNICAL')
            GraduateSkill.objects.create(profile=self.profile, skill=extra, proficiency_level='ADVANCED')

        # 15 مهارة تقنية شاملة Django + 14 إضافية -> الدرجة 1.0 لأن الإضافية بلا عقوبة والناعمة مستبعدة
        scores = self.service.calculate_match_scores(self.profile, job)
        self.assertEqual(scores['skills_score'], 1.0)

        # المهارة التقنية الـ 16 المطلوبة في الوظيفة تُحجب بسقف 15 داخل المحرك (Skill Stuffing guard)
        sk_16 = Skill.objects.create(name='P5_Cap16_Docker', category='TECHNICAL')
        GraduateSkill.objects.create(profile=self.profile, skill=sk_16, proficiency_level='EXPERT')
        JobSkill.objects.create(job=job, skill=sk_16, required_level='INTERMEDIATE', weight=1.0, is_required=False)
        scores_capped = self.service.calculate_match_scores(self.profile, job)
        self.assertEqual(scores_capped['skills_score'], 0.5)

    def test_set_weights_five_criteria_and_api_recalculation(self):
        """التحقق من set_weights الخماسي، وسقف 15 مهارة في API، وإعادة الحساب الفوري للمشاريع."""
        from rest_framework.test import APIClient

        job = Job.objects.create(
            company=self.company, title='Fresh Grad Role', description='d',
            required_major='Computer Science', required_projects=2,
        )
        job.set_weights(0.40, 0.15, 0.0, 0.10, projects_w=0.35, min_score=0.65)
        self.assertEqual(job.projects_weight, 0.35)
        self.assertEqual(job.experience_weight, 0.0)
        self.assertEqual(
            self.service.calculate_score(1.0, 0.5, 0.0, 1.0, 1.0, job),
            round(0.40 + (0.35 * 0.5) + 0.15 + 0.10, 4),
        )

        client = APIClient()
        client.force_authenticate(user=self.grad_user)
        apply_res = client.post('/api/jobs/apply/', {'job': job.id}, format='json')
        self.assertEqual(apply_res.status_code, 201)
        app_id = apply_res.data['id']

        proj_res = client.post('/api/profiles/graduate/projects/', {
            'title': 'API Recalc Proj', 'description': 'd',
            'technologies': 'Python', 'github_url': 'https://github.com/g/api'
        }, format='json')
        self.assertEqual(proj_res.status_code, 201)
        app = Application.objects.get(pk=app_id)
        self.assertEqual(app.matching_result.projects_score, 0.5)

        techs = [Skill.objects.create(name=f'P5_API_T_{i}', category='TECHNICAL') for i in range(16)]
        res15 = client.post(
            '/api/profiles/graduate/skills/',
            [{'skill': s.id, 'proficiency_level': 'INTERMEDIATE'} for s in techs[:15]],
            format='json',
        )
        self.assertEqual(res15.status_code, 201)
        res16 = client.post(
            '/api/profiles/graduate/skills/',
            {'skill': techs[15].id, 'proficiency_level': 'INTERMEDIATE'},
            format='json',
        )
        self.assertEqual(res16.status_code, 400)
        self.assertIn('skills', res16.data)


class SixPointsAlignmentAndTopKTestCase(TestCase):
    """اختبارات المرحلة 5 للنقاط الست: الفيديو 0%، الخبرة بالأشهر، التخصص الهرمي، المؤهل الثنائي، match_breakdown، و Top-K."""

    def setUp(self):
        from matching.services import MatchingService
        self.service = MatchingService

        self.company_user = User.objects.create_user(
            email='sp_comp@example.com', name='SP Corp',
            role='COMPANY', password='StrongPass123!', email_verified=True
        )
        self.company = Company.objects.create(
            user=self.company_user, company_name='SP Corp',
            verification_status='APPROVED'
        )
        self.grad_user = User.objects.create_user(
            email='sp_grad@example.com', name='SP Grad',
            role='GRADUATE', password='StrongPass123!', email_verified=True
        )
        self.profile = GraduateProfile.objects.create(
            user=self.grad_user,
            specialization='تقنية معلومات',
            qualification_level='BACHELOR',
            years_of_experience='0',
            video_cv_url='/api/profiles/graduate/video/stream/1/',
            video_verified=True,
        )

    def test_word_doc_exact_numeric_example_with_internship_months(self):
        """المثال العددي المعتمد في 3-1.docx (12.2.2): 0.35*0.75 + 0.20*1 + 0.20*0.5 + 0.15*0.5 + 0.10*1 = 0.7375."""
        from profiles.models import Experience, Project

        s_py = Skill.objects.create(name='W_Python', category='TECHNICAL')
        s_dj = Skill.objects.create(name='W_Django', category='TECHNICAL')
        s_pg = Skill.objects.create(name='W_Postgres', category='TECHNICAL')
        s_git = Skill.objects.create(name='W_Git', category='TECHNICAL')
        s_rc = Skill.objects.create(name='W_React', category='TECHNICAL')

        for sk in (s_py, s_dj, s_pg, s_rc):
            GraduateSkill.objects.create(profile=self.profile, skill=sk, proficiency_level='INTERMEDIATE')

        Project.objects.create(
            profile=self.profile, title='Proj 1', description='d', technologies='Py',
            github_url='https://github.com/grad/p1'
        )
        Project.objects.create(
            profile=self.profile, title='Proj 2', description='d', technologies='React',
            project_url='https://demo.grad.dev'
        )
        Experience.objects.create(
            graduate=self.profile, job_title='Field Training', company_name='YemenTech',
            experience_type='INTERNSHIP', duration_months=6
        )

        job = Job.objects.create(
            company=self.company,
            title='Backend Eng',
            description='d',
            required_major='علوم الحاسوب',
            allow_related_majors=True,
            required_exp_months=12,
            required_projects=2,
            required_qualification='BACHELOR',
        )
        for sk in (s_py, s_dj, s_pg, s_git):
            JobSkill.objects.create(job=job, skill=sk, required_level='INTERMEDIATE', weight=1.0, is_required=False)

        app = Application.objects.create(job=job, profile=self.profile)
        mr = calculate_application_match(app)

        self.assertEqual(mr.skills_score, 0.75)
        self.assertEqual(mr.projects_score, 1.0)
        self.assertEqual(mr.experience_score, 0.5)
        self.assertEqual(mr.specialization_score, 0.5)
        self.assertEqual(mr.qualification_score, 1.0)
        self.assertEqual(mr.final_score, 0.7375)
        self.assertEqual(mr.match_breakdown['video_impact'], 0.0)
        self.assertEqual(mr.match_breakdown['experience']['work_months'], 0.0)
        self.assertEqual(mr.match_breakdown['experience']['internship_months'], 6.0)
        self.assertEqual(len(mr.match_breakdown['skills']['matched']), 3)
        self.assertEqual([m['name'] for m in mr.match_breakdown['skills']['missing_optional']], ['W_Git'])
        self.assertEqual(mr.match_breakdown['specialization']['match_type'], 'RELATED')

    def test_hierarchical_major_toggle_and_arabic_aliases_and_binary_qualification(self):
        """التحقق من التخصص الهرمي (1.0 / 0.5 / 0.0) وترادفات الأسماء والمؤهل الثنائي (1 / 0)."""
        from profiles.models import Major, Qualification

        job = Job.objects.create(
            company=self.company,
            title='AI Role',
            description='d',
            required_major='علوم الحاسب',
            allow_related_majors=True,
            required_qualification='BACHELOR',
        )
        # علوم الحاسوب == علوم الحاسب (ترادف تام -> 1.0)
        self.profile.specialization = 'علوم الحاسوب'
        self.profile.qualification_level = 'DIPLOMA'  # دبلوم أمام بكالوريوس -> 0.0 ثنائي
        self.profile.save()

        scores_alias_diploma = self.service.calculate_match_scores(self.profile, job)
        self.assertEqual(scores_alias_diploma['specialization_score'], 1.0)
        self.assertEqual(scores_alias_diploma['qualification_score'], 0.0)
        self.assertEqual(scores_alias_diploma['match_breakdown']['qualification']['status'], 'NOT_MET')

        # تخصص متقارب عند تعطيل allow_related_majors -> 0.0
        self.profile.specialization = 'هندسة البرمجيات'
        self.profile.qualification_level = 'MASTER'  # أعلى من البكالوريوس -> 1.0
        self.profile.save()
        job.allow_related_majors = False
        job.save()

        scores_disabled = self.service.calculate_match_scores(self.profile, job)
        self.assertEqual(scores_disabled['specialization_score'], 0.0)
        self.assertEqual(scores_disabled['qualification_score'], 1.0)

        # تخصص غير حاسوبي مع تفعيل الخيار -> يظل 0.0
        job.allow_related_majors = True
        job.save()
        self.profile.specialization = 'التاريخ'
        self.profile.save()
        scores_non_it = self.service.calculate_match_scores(self.profile, job)
        self.assertEqual(scores_non_it['specialization_score'], 0.0)

        # مطابقة هرمية via Major.parent_major
        root_major = Major.objects.create(major_name='Computing Root', college='IT', major_family='COMPUTING')
        child_major = Major.objects.create(
            major_name='Cloud Track', college='IT', major_family='COMPUTING', parent_major=root_major
        )
        job.major = root_major
        job.required_major = 'Computing Root'
        job.save()
        self.profile.specialization = ''
        self.profile.save()
        Qualification.objects.create(
            graduate=self.profile, degree='BACHELOR', major=child_major, university='Sanaa Univ', graduation_year=2025
        )
        scores_parent = self.service.calculate_match_scores(self.profile, job)
        self.assertEqual(scores_parent['specialization_score'], 0.5)

    def test_top_k_limit_and_dynamic_min_score_without_auto_reject(self):
        """FR-17: عرض القائمة المختصرة Top-K فوق min_score الفعلي للوظيفة دون رفض آلي للباقين."""
        from rest_framework.test import APIClient
        from matching.models import MatchingResult

        job = Job.objects.create(
            company=self.company,
            title='TopK Role',
            description='d',
            required_major='علوم الحاسوب',
            minimum_match_score=0.70,
            top_k_limit=2,
        )

        scores_vals = [0.95, 0.85, 0.75, 0.40]
        apps = []
        for idx, val in enumerate(scores_vals):
            u = User.objects.create_user(
                email=f'topk_grad_{idx}@example.com', name=f'Cand {idx}',
                role='GRADUATE', password='StrongPass123!'
            )
            gp = GraduateProfile.objects.create(user=u, specialization='علوم الحاسوب')
            app = Application.objects.create(job=job, profile=gp, match_score=val)
            MatchingResult.objects.create(
                application=app, job=job, graduate=gp,
                skills_score=val, projects_score=val, specialization_score=val,
                experience_score=val, qualification_score=val, final_score=val,
            )
            apps.append(app)

        client = APIClient()
        client.force_authenticate(user=self.company_user)

        res_topk = client.get(f'/api/matching/job/{job.id}/candidates/?range=TOP_K')
        self.assertEqual(res_topk.status_code, 200)
        self.assertEqual(len(res_topk.data), 2)
        self.assertEqual([item['matching_score'] for item in res_topk.data], [0.95, 0.85])

        res_topk3 = client.get(f'/api/matching/job/{job.id}/candidates/?range=TOP_K&top_k=3')
        self.assertEqual(res_topk3.status_code, 200)
        self.assertEqual([item['matching_score'] for item in res_topk3.data], [0.95, 0.85, 0.75])

        res_below = client.get(f'/api/matching/job/{job.id}/candidates/?range=BELOW')
        self.assertEqual(res_below.status_code, 200)
        self.assertEqual([item['matching_score'] for item in res_below.data], [0.40])

        res_all = client.get(f'/api/matching/job/{job.id}/candidates/')
        self.assertEqual(res_all.status_code, 200)
        self.assertEqual(len(res_all.data), 4)
        for app in apps:
            app.refresh_from_db()
            self.assertEqual(app.status, 'SUBMITTED')

    def test_skill_alias_matching_and_project_cud_recalculation(self):
        """التحقق من توحيد المترادفات SKILL_ALIASES داخل المطابقة وإعادة الحساب الفوري عند تعديل المشاريع."""
        from rest_framework.test import APIClient
        from profiles.models import SkillAlias
        from matching.models import MatchingResult
        from matching.services import calculate_application_match

        canonical_aws = Skill.objects.create(name='AWS_Canonical_Test', category='TECHNICAL')
        alias_aws = Skill.objects.create(name='AWS_Alias_Test', category='TECHNICAL')
        SkillAlias.objects.create(alias_name='AWS_Alias_Test', skill=canonical_aws)
        GraduateSkill.objects.create(profile=self.profile, skill=canonical_aws, proficiency_level='ADVANCED')

        job = Job.objects.create(
            company=self.company,
            title='Cloud DevOps Role',
            description='AWS cloud engineering',
            required_major='تقنية معلومات',
            required_projects=2,
        )
        JobSkill.objects.create(job=job, skill=alias_aws, required_level='INTERMEDIATE', weight=1.0, is_required=True)

        app = Application.objects.create(job=job, profile=self.profile)
        mr = calculate_application_match(app)
        app.refresh_from_db()
        self.assertEqual(mr.skills_score, 1.0)
        self.assertEqual(mr.projects_score, 0.0)
        self.assertEqual(len(app.match_breakdown.get('skills', {}).get('matched', [])), 1)

        # إضافة مشروع موثق عبر API تفعل إعادة الحساب الفوري للـ MatchingResult والـ Application
        client = APIClient()
        client.force_authenticate(user=self.grad_user)
        proj_res = client.post('/api/profiles/graduate/projects/', {
            'title': 'Cloud Deployment Pipeline',
            'description': 'CI/CD AWS',
            'technologies': 'AWS, Docker',
            'github_url': 'https://github.com/grad/cloud-pipeline',
        }, format='json')
        self.assertEqual(proj_res.status_code, 201)

        mr_after = MatchingResult.objects.get(application=app)
        app.refresh_from_db()
        self.assertEqual(mr_after.projects_score, 0.5)
        self.assertEqual(app.match_breakdown.get('projects', {}).get('verified_count'), 1)
        self.assertAlmostEqual(app.match_score, mr_after.final_score, places=4)

        # حذف المشروع يعيد الدرجة لصفر فوراً
        proj_id = proj_res.data['id']
        del_res = client.delete(f'/api/profiles/graduate/projects/{proj_id}/')
        self.assertEqual(del_res.status_code, 204)
        mr_after_del = MatchingResult.objects.get(application=app)
        self.assertEqual(mr_after_del.projects_score, 0.0)

    def test_arabic_taa_marbuta_and_ai_major_classification(self):
        """المرحلة 2/5: التحقق من تطبيع الهاء/التاء المربوطة ومرادفات الذكاء الاصطناعي في التخصصات."""
        from matching.services import MatchingService

        _, c_it1, comp_it1 = MatchingService._classify_major_text('تقنية معلومات')
        _, c_it2, _ = MatchingService._classify_major_text('تقنية المعلومات')
        self.assertIsNotNone(c_it1)
        self.assertEqual(c_it1, c_it2)
        self.assertTrue(comp_it1)

        _, c_se1, _ = MatchingService._classify_major_text('هندسه البرمجيات')
        _, c_se2, _ = MatchingService._classify_major_text('هندسة البرمجيات')
        self.assertIsNotNone(c_se1)
        self.assertEqual(c_se1, c_se2)

        _, c_ai, _ = MatchingService._classify_major_text('الذكاء الاصطناعي وعلوم البيانات')
        _, c_ds, _ = MatchingService._classify_major_text('علوم البيانات')
        self.assertIsNotNone(c_ai)
        self.assertEqual(c_ai, c_ds)

        job = Job.objects.create(
            company=self.company,
            title='مهندس تقنية معلومات',
            description='وصف',
            required_major='تقنية المعلومات',
            allow_related_majors=True,
        )
        self.profile.specialization = 'تقنية معلومات'
        self.profile.save(update_fields=['specialization'])
        score_exact, details_exact = MatchingService._evaluate_major_with_breakdown(self.profile, job)
        self.assertEqual(score_exact, 1.0)
        self.assertEqual(details_exact.get('match_type'), 'EXACT')

        self.profile.specialization = 'نظم المعلومات'
        self.profile.save(update_fields=['specialization'])
        score_rel, details_rel = MatchingService._evaluate_major_with_breakdown(self.profile, job)
        self.assertEqual(score_rel, 0.5)
        self.assertEqual(details_rel.get('match_type'), 'RELATED')

    def test_phase1_matching_result_serializer_redacts_contact_and_private_video(self):
        """المرحلة 1: حجب البريد والهاتف في MatchingResultSerializer قبل ACCEPTED/HIRED وإخفاء فيديو PRIVATE."""
        from rest_framework.test import APIClient, APIRequestFactory
        from matching.models import MatchingResult
        from matching.serializers import MatchingResultSerializer

        self.grad_user.phone = '+967777123456'
        self.grad_user.save(update_fields=['phone'])
        self.profile.phone = '+967777123456'
        self.profile.video_cv_url = '/api/profiles/graduate/video/stream/99/'
        self.profile.video_visibility = 'PRIVATE'
        self.profile.save(update_fields=['phone', 'video_cv_url', 'video_visibility'])

        job = Job.objects.create(company=self.company, title='Security Check Role', description='d')
        app = Application.objects.create(job=job, profile=self.profile, status='SHORTLISTED')
        MatchingResult.objects.create(application=app, skills_score=0.9, final_score=0.9)

        comp_client = APIClient()
        comp_client.force_authenticate(user=self.company_user)
        res_short = comp_client.get(f'/api/matching/application/{app.id}/')
        self.assertEqual(res_short.status_code, 200)
        self.assertEqual(res_short.data['applicant_email'], '')
        self.assertEqual(res_short.data['applicant_phone'], '')
        self.assertIsNone(res_short.data['video_cv_url'])

        # الخريج المالك يرى بياناته وفيديو PRIVATE الخاص به حتى عبر POST /api/matching/job/<id>/
        grad_client = APIClient()
        grad_client.force_authenticate(user=self.grad_user)
        res_grad = grad_client.post(f'/api/matching/job/{job.id}/')
        self.assertEqual(res_grad.status_code, 201)
        self.assertEqual(res_grad.data['applicant_email'], self.grad_user.email)
        self.assertEqual(res_grad.data['applicant_phone'], '+967777123456')
        self.assertEqual(res_grad.data['video_cv_url'], '/api/profiles/graduate/video/stream/99/')

        # عند تعيين الخريج HIRED + تغيير الرؤية إلى COMPANIES_ONLY يظهر التواصل والفيديو للشركة المعتمدة
        app.status = 'HIRED'
        app.save(update_fields=['status'])
        self.profile.video_visibility = 'COMPANIES_ONLY'
        self.profile.save(update_fields=['video_visibility'])
        res_hired = comp_client.get(f'/api/matching/application/{app.id}/')
        self.assertEqual(res_hired.status_code, 200)
        self.assertEqual(res_hired.data['applicant_email'], self.grad_user.email)
        self.assertEqual(res_hired.data['applicant_phone'], '+967777123456')
        self.assertEqual(res_hired.data['video_cv_url'], '/api/profiles/graduate/video/stream/99/')

        # إذا أصبحت الشركة معلقة تُمنع من video_cv_url المحمي بـ COMPANIES_ONLY
        self.company.verification_status = 'PENDING'
        self.company.save(update_fields=['verification_status'])
        factory = APIRequestFactory()
        req = factory.get('/')
        req.user = self.company_user
        mr = MatchingResult.objects.get(application=app)
        self.assertIsNone(MatchingResultSerializer(mr, context={'request': req}).data['video_cv_url'])

    def test_phase2_min_score_zero_trap_and_high_school_unknown_qualification(self):
        """المرحلة 2: إصلاح فخ الصفر لـ minimum_match_score، وبداية السلم من DIPLOMA (=1) إلى DOCTORATE (=4)، ومعاملة القيم القديمة/المجهولة بـ 0."""
        from matching.models import MatchingResult
        from matching.services import MatchingService
        from profiles.models import GraduateProfile, Major, Qualification

        # 0. التحقق من إزالة HIGH_SCHOOL من السلم الرسمي وخيارات النماذج (مطابق للوورد: دبلوم=1 .. دكتوراه=4)
        self.assertEqual(
            MatchingService.QUALIFICATION_LEVELS,
            {'DIPLOMA': 1, 'BACHELOR': 2, 'MASTER': 3, 'DOCTORATE': 4},
        )
        self.assertNotIn('HIGH_SCHOOL', dict(GraduateProfile.QUALIFICATION_CHOICES))
        self.assertNotIn('HIGH_SCHOOL', dict(Qualification.DEGREE_CHOICES))
        self.assertNotIn('HIGH_SCHOOL', dict(Job.QUALIFICATION_CHOICES))

        job_dip_zero = Job.objects.create(
            company=self.company,
            title='Diploma Entry Job',
            description='Accepts 0 min score',
            required_major='علوم الحاسوب',
            required_qualification='DIPLOMA',
            minimum_match_score=0.0,
        )
        self.profile.specialization = 'إدارة أعمال'
        self.profile.qualification_level = 'DIPLOMA'
        self.profile.save(update_fields=['specialization', 'qualification_level'])

        # 1. خريج DIPLOMA (1) يطابق وظيفة DIPLOMA (1) -> 1.0 ويكون مؤهلاً عند minimum_match_score=0.0
        scores_dip = self.service.calculate_match_scores(self.profile, job_dip_zero)
        self.assertEqual(scores_dip['qualification_score'], 1.0)
        self.assertEqual(scores_dip['match_breakdown']['minimum_match_score'], 0.0)
        self.assertTrue(scores_dip['match_breakdown']['is_eligible'])

        app = Application.objects.create(job=job_dip_zero, profile=self.profile)
        mr = MatchingResult.objects.create(application=app, final_score=0.25)
        self.assertTrue(mr.is_eligible())

        # 2. وظيفة تتطلب BACHELOR (2): خريج DIPLOMA (1) يحصل على 0.0
        job_bach = Job.objects.create(
            company=self.company,
            title='Bachelor Job',
            description='b',
            required_qualification='BACHELOR',
            minimum_match_score=0.0,
        )
        scores_dip_vs_bach = self.service.calculate_match_scores(self.profile, job_bach)
        self.assertEqual(scores_dip_vs_bach['qualification_score'], 0.0)
        self.assertEqual(scores_dip_vs_bach['match_breakdown']['minimum_match_score'], 0.0)

        # 3. توافق خلفي: قيمة قديمة غير مدرجة (مثل HIGH_SCHOOL) أو مجهولة صريحة تأخذ 0 لا 2 أمام DIPLOMA (1)
        self.profile.qualification_level = 'HIGH_SCHOOL'
        self.profile.save(update_fields=['qualification_level'])
        scores_legacy_hs = self.service.calculate_match_scores(self.profile, job_dip_zero)
        self.assertEqual(scores_legacy_hs['qualification_score'], 0.0)

        self.profile.qualification_level = 'CUSTOM_UNLISTED_CERT'
        self.profile.save(update_fields=['qualification_level'])
        scores_unknown = self.service.calculate_match_scores(self.profile, job_dip_zero)
        self.assertEqual(scores_unknown['qualification_score'], 0.0)

        # في جدول Qualifications المرفق: قيمة HIGH_SCHOOL القديمة أو غير المعروفة تأخذ 0 أمام DIPLOMA (1)
        m = Major.objects.create(major_name='عام', college='عام')
        Qualification.objects.create(
            graduate=self.profile, degree='HIGH_SCHOOL', major=m, university='مؤسسة سابقة', graduation_year=2025
        )
        scores_qtable = self.service.calculate_match_scores(self.profile, job_dip_zero)
        self.assertEqual(scores_qtable['qualification_score'], 0.0)


class MatchingPhase1FiveSprintsFixTests(TestCase):
    """اختبارات المرحلة 1: إصلاح P1-5 وP1-6 وP1-7 وP3-1 في محرك ونقاط المطابقة."""

    def setUp(self):
        from rest_framework.test import APIClient
        from matching.services import MatchingService

        self.client = APIClient()
        self.service = MatchingService
        self.company_user = User.objects.create_user(
            email="mp1_company@manara.com",
            name="MP1 Company",
            role="COMPANY",
            password="Password123!",
            email_verified=True,
        )
        self.company = Company.objects.create(
            user=self.company_user,
            company_name="MP1 Corp",
            commercial_reg="CR-MP1-01",
            cr_document_url="https://cdn.manarah.ye/cr-mp1.pdf",
            verification_status="APPROVED",
        )
        self.grad1_user = User.objects.create_user(
            email="mp1_grad1@manara.com",
            name="MP1 Grad One",
            role="GRADUATE",
            password="Password123!",
            email_verified=True,
        )
        self.grad1 = GraduateProfile.objects.create(
            user=self.grad1_user,
            specialization="Computer Science",
            qualification_level="BACHELOR",
            years_of_experience="1",
        )
        self.grad2_user = User.objects.create_user(
            email="mp1_grad2@manara.com",
            name="MP1 Grad Two",
            role="GRADUATE",
            password="Password123!",
            email_verified=True,
        )
        self.grad2 = GraduateProfile.objects.create(
            user=self.grad2_user,
            specialization="Computer Science",
            qualification_level="DIPLOMA",
            years_of_experience="1",
        )
        self.job = Job.objects.create(
            company=self.company,
            title="MP1 Backend Role",
            description="Backend role",
            required_major="Computer Science",
            required_qualification="BACHELOR",
            minimum_match_score=0.6,
            status="OPEN",
        )

    def test_p1_5_rank_candidates_and_endpoint_exclude_withdrawn(self):
        from matching.models import MatchingResult

        app_active = Application.objects.create(
            job=self.job, profile=self.grad1, status="SUBMITTED", match_score=0.55
        )
        MatchingResult.objects.create(application=app_active, final_score=0.55)

        app_withdrawn = Application.objects.create(
            job=self.job, profile=self.grad2, status="WITHDRAWN", match_score=0.95
        )
        MatchingResult.objects.create(application=app_withdrawn, final_score=0.95)

        ranked_ids = list(
            self.service.rank_candidates(self.job).values_list("id", flat=True)
        )
        self.assertIn(app_active.id, ranked_ids)
        self.assertNotIn(app_withdrawn.id, ranked_ids)

        self.client.force_authenticate(user=self.company_user)
        res = self.client.get(f"/api/matching/job/{self.job.id}/candidates/")
        self.assertEqual(res.status_code, 200)
        returned_ids = [item["id"] for item in res.data]
        self.assertEqual(returned_ids, [app_active.id])

    def test_p1_6_qualification_uses_max_of_profile_and_qualifications_table(self):
        from profiles.models import Major, Qualification

        major = Major.objects.create(major_name="علوم الحاسوب", college="الحاسوب")
        Qualification.objects.create(
            graduate=self.grad1,
            degree="DIPLOMA",
            major=major,
            university="معهد تقني",
            graduation_year=2023,
        )
        scores_bachelor = self.service.calculate_match_scores(self.grad1, self.job)
        self.assertEqual(scores_bachelor["qualification_score"], 1.0)
        self.assertEqual(
            scores_bachelor["match_breakdown"]["qualification"]["graduate_level"],
            "BACHELOR",
        )

        Qualification.objects.create(
            graduate=self.grad2,
            degree="MASTER",
            major=major,
            university="جامعة صنعاء",
            graduation_year=2025,
        )
        scores_master = self.service.calculate_match_scores(self.grad2, self.job)
        self.assertEqual(scores_master["qualification_score"], 1.0)
        self.assertEqual(
            scores_master["match_breakdown"]["qualification"]["graduate_level"],
            "MASTER",
        )

    def test_p1_7_empty_job_required_major_scores_one_not_required(self):
        open_job = Job.objects.create(
            company=self.company,
            title="General Open Role",
            description="No specific major required",
            required_major="",
            major=None,
            required_qualification="BACHELOR",
            status="OPEN",
        )
        scores_open = self.service.calculate_match_scores(self.grad1, open_job)
        self.assertEqual(scores_open["specialization_score"], 1.0)
        spec_bd = scores_open["match_breakdown"]["specialization"]
        self.assertEqual(spec_bd["match_type"], "NOT_REQUIRED")
        self.assertEqual(spec_bd["status"], "MET")

        self.grad2.specialization = ""
        self.grad2.save(update_fields=["specialization"])
        scores_grad_empty = self.service.calculate_match_scores(self.grad2, self.job)
        self.assertEqual(scores_grad_empty["specialization_score"], 0.0)

    def test_p3_1_below_recommended_range_filter_alias(self):
        from matching.models import MatchingResult

        app_low = Application.objects.create(
            job=self.job, profile=self.grad1, status="SUBMITTED", match_score=0.35
        )
        MatchingResult.objects.create(application=app_low, final_score=0.35)

        app_high = Application.objects.create(
            job=self.job, profile=self.grad2, status="SUBMITTED", match_score=0.85
        )
        MatchingResult.objects.create(application=app_high, final_score=0.85)

        self.client.force_authenticate(user=self.company_user)
        res_alias = self.client.get(
            f"/api/matching/job/{self.job.id}/candidates/?range=BELOW_RECOMMENDED"
        )
        res_below = self.client.get(
            f"/api/matching/job/{self.job.id}/candidates/?range=BELOW"
        )
        self.assertEqual(res_alias.status_code, 200)
        self.assertEqual(res_below.status_code, 200)
        self.assertEqual([item["id"] for item in res_alias.data], [app_low.id])
        self.assertEqual(
            [item["id"] for item in res_alias.data],
            [item["id"] for item in res_below.data],
        )




