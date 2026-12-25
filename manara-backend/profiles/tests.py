from django.test import TestCase
from rest_framework.test import APIClient
from rest_framework.authtoken.models import Token
from accounts.models import User
from profiles.models import GraduateProfile, Skill


class ProfilesSprint1TestCase(TestCase):
    """
    اختبارات وحدة متكاملة لـ Sprint 1 - الملف المهني الأساسي للخريج (MNRA-16, MNRA-21).
    مهام: MNRA-63, MNRA-64, MNRA-65, MNRA-67, MNRA-68, MNRA-71, MNRA-73, MNRA-74.
    """
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            email='grad_prof@manara.edu.ye',
            name='جلال عبد الملك الصوفي',
            phone='+967 770 000 000',
            role='GRADUATE',
            password='SecurePassword@2026',
            email_verified=True
        )
        self.token, _ = Token.objects.get_or_create(user=self.user)
        self.profile, _ = GraduateProfile.objects.get_or_create(
            user=self.user,
            defaults={
                'first_name': 'جلال',
                'last_name': 'عبد الملك الصوفي',
                'phone': '+967 770 000 000',
                'city': 'اليمن - صنعاء',
                'university': 'جامعة العلوم والتكنولوجيا',
                'specialization': 'هندسة البرمجيات',
                'graduation_year': 2026,
                'gpa': '92% (ممتاز مع مرتبة الشرف)',
                'years_of_experience': 'حديث التخرج (0 - 1 سنة)',
                'bio': 'مهندس برمجيات متخصص في بناء وتطوير تطبيقات الويب الحديثة.',
            }
        )

    def test_unauthenticated_access_denied(self):
        """MNRA-54, MNRA-60: منع الوصول دون توكن صالح (401)."""
        response = self.client.get('/api/profiles/graduate/me/')
        self.assertEqual(response.status_code, 401)

    def test_get_graduate_profile_success(self):
        """MNRA-64, MNRA-71, MNRA-74: استرجاع البيانات الأساسية للخريج بنجاح."""
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {self.token.key}')
        response = self.client.get('/api/profiles/graduate/me/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['email'], self.user.email)
        self.assertEqual(response.data['university'], 'جامعة العلوم والتكنولوجيا')
        self.assertEqual(response.data['specialization'], 'هندسة البرمجيات')
        self.assertEqual(response.data['graduation_year'], 2026)

    def test_update_graduate_profile_success(self):
        """MNRA-64, MNRA-67, MNRA-68: تعديل واستكمال البيانات الأساسية للخريج."""
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {self.token.key}')
        update_payload = {
            'city': 'اليمن - عدن',
            'gpa': '95% (امتياز مع مرتبة الشرف الأولى)',
            'bio': 'نبذة تعريفية محدثة لاختبار سبرنت 1.',
        }
        response = self.client.put('/api/profiles/graduate/me/', update_payload)
        self.assertEqual(response.status_code, 200)
        self.profile.refresh_from_db()
        self.assertEqual(self.profile.city, 'اليمن - عدن')
        self.assertEqual(self.profile.gpa, '95% (امتياز مع مرتبة الشرف الأولى)')
        self.assertEqual(self.profile.bio, 'نبذة تعريفية محدثة لاختبار سبرنت 1.')


class ProfilePortfolioSkillsTestCase(TestCase):
    """
    اختبارات وحدة متكاملة لـ Screen 07 - محفظة المهارات والمشاريع والفيديو التعريفي (FR-06, FR-07, FR-08, FR-09).
    """
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            email='portfolio_test@manara.edu.ye',
            name='جلال الصوفي',
            role='GRADUATE',
            password='SecurePassword@2026',
            email_verified=True
        )
        self.token, _ = Token.objects.get_or_create(user=self.user)
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {self.token.key}')
        self.skill_react = Skill.objects.create(name='React.js', category='TECHNICAL')
        self.skill_team = Skill.objects.create(name='العمل الجماعي', category='SOFT')

    def test_list_skills(self):
        """عرض المهارات المعتمدة (AllowAny)."""
        response = self.client.get('/api/profiles/skills/')
        self.assertEqual(response.status_code, 200)
        items = response.data.get('results', response.data) if isinstance(response.data, dict) else response.data
        self.assertGreaterEqual(len(items), 2)

    def test_add_and_list_graduate_skills(self):
        """إضافة مهارة لملف الخريج واستعراضها."""
        payload = {
            'skill': self.skill_react.id,
            'proficiency_level': 'ADVANCED'
        }
        res_add = self.client.post('/api/profiles/graduate/skills/', payload)
        self.assertEqual(res_add.status_code, 201)
        self.assertEqual(res_add.data['skill_name'], 'React.js')
        self.assertEqual(res_add.data['proficiency_level'], 'ADVANCED')

        # List
        res_list = self.client.get('/api/profiles/graduate/skills/')
        self.assertEqual(res_list.status_code, 200)
        items = res_list.data.get('results', res_list.data)
        self.assertEqual(len(items), 1)

    def test_create_and_list_projects(self):
        """إضافة مشروع برمجي إلى محفظة الخريج."""
        payload = {
            'title': 'منصة منارة الموحدة',
            'description': 'بوابة ذكية لربط الخريجين بسوق العمل اليمني.',
            'technologies': 'React.js, TypeScript, Django, PostgreSQL',
            'project_url': 'https://manarah.ye',
            'github_url': 'https://github.com/manarah/platform',
            'is_graduation_project': True
        }
        res_create = self.client.post('/api/profiles/graduate/projects/', payload)
        self.assertEqual(res_create.status_code, 201)
        self.assertEqual(res_create.data['title'], 'منصة منارة الموحدة')
        self.assertTrue(res_create.data['is_graduation_project'])

        # List
        res_list = self.client.get('/api/profiles/graduate/projects/')
        self.assertEqual(res_list.status_code, 200)
        items = res_list.data.get('results', res_list.data)
        self.assertEqual(len(items), 1)

    def test_video_cv_settings(self):
        """تحديث بيانات الفيديو التعريفي ومستوى الرؤية."""
        payload = {
            'video_cv_url': '/api/profiles/graduate/video/stream/1',
            'video_duration_seconds': 120,
            'video_visibility': 'COMPANIES_ONLY'
        }
        res = self.client.patch('/api/profiles/graduate/video/', payload)
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data['video_duration_seconds'], 120)
        self.assertEqual(res.data['video_visibility'], 'COMPANIES_ONLY')
        self.assertFalse(res.data['video_verified'])

    def test_create_and_list_work_and_internship_experiences_in_months(self):
        """إضافة سجلات خبرة العمل والتدريب الميداني بالأشهر عبر /api/profiles/graduate/experiences/."""
        res_intern = self.client.post('/api/profiles/graduate/experiences/', {
            'job_title': 'متدرب أمن سيبراني',
            'company_name': 'شركة الأمن الرقمي',
            'experience_type': 'INTERNSHIP',
            'duration_months': 6,
            'description': 'تدريب ميداني معتمد',
        })
        self.assertEqual(res_intern.status_code, 201)
        self.assertEqual(res_intern.data['experience_type'], 'INTERNSHIP')
        self.assertEqual(res_intern.data['months_count'], 6.0)

        res_bad = self.client.post('/api/profiles/graduate/experiences/', {
            'job_title': 'ناقص',
            'company_name': 'شركة',
        })
        self.assertEqual(res_bad.status_code, 400)

    def test_experience_is_verified_is_read_only_for_graduate(self):
        """الخيار (أ): منع الخريج من التلاعب بحقل is_verified عبر API مع بقاء default=True."""
        from profiles.models import Experience

        # إنشاء سجل مع محاولة تمرير is_verified=False من العميل
        res_create = self.client.post('/api/profiles/graduate/experiences/', {
            'job_title': 'مطور باك إند',
            'company_name': 'شركة التقنية',
            'experience_type': 'WORK',
            'duration_months': 6,
            'is_verified': False,
        })
        self.assertEqual(res_create.status_code, 201)
        exp = Experience.objects.get(id=res_create.data['id'])
        self.assertTrue(exp.is_verified)

        # محاكاة إلغاء التوثيق من الأدمن، ثم محاولة الخريج إعادة توثيقها ذاتياً عبر PATCH
        exp.is_verified = False
        exp.save(update_fields=['is_verified'])

        res_patch = self.client.patch(f'/api/profiles/graduate/experiences/{exp.id}/', {
            'duration_months': 9,
            'is_verified': True,
        })
        self.assertEqual(res_patch.status_code, 200)
        exp.refresh_from_db()
        self.assertEqual(exp.duration_months, 9)
        self.assertFalse(exp.is_verified)


class CompanyProfileTestCase(TestCase):
    """
    اختبارات وحدة متكاملة لـ Screen 08 - حسابات جهات العمل والاعتماد التجاري (FR-23 / NFR-02).
    """
    def setUp(self):
        self.client = APIClient()
        from profiles.models import Company

        # 1. مستخدم دور شركة
        self.company_user = User.objects.create_user(
            email='company@yementechnology.ye',
            name='شركة يمن تيك للحلول الرقمية',
            phone='+967 1 456789',
            role='COMPANY',
            password='SecurePassword@2026',
            email_verified=True
        )
        self.company_token, _ = Token.objects.get_or_create(user=self.company_user)
        self.company = Company.objects.create(
            user=self.company_user,
            company_name='شركة يمن تيك للحلول الرقمية',
            commercial_reg='CR-2026-984210',
            industry='تكنولوجيا المعلومات والبرمجيات',
            location='اليمن - صنعاء (حدة)',
            verification_status='PENDING'
        )

        # 2. مستخدم دور خريج للتحقق من أمن الصلاحيات (NFR-02)
        self.graduate_user = User.objects.create_user(
            email='grad@manara.edu.ye',
            name='خريج عادي',
            role='GRADUATE',
            password='SecurePassword@2026',
            email_verified=True
        )
        self.graduate_token, _ = Token.objects.get_or_create(user=self.graduate_user)

    def test_graduate_cannot_access_company_endpoints(self):
        """NFR-02: منع الخريج من الوصول أو التعديل على مسارات الشركات (403 Forbidden)."""
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {self.graduate_token.key}')
        res = self.client.get('/api/profiles/company/me/')
        self.assertEqual(res.status_code, 403)

    def test_company_retrieve_and_update_profile(self):
        """Screen 08 / FR-23: استرجاع وتحديث بيانات المنشأة بنجاح."""
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {self.company_token.key}')
        
        # استرجاع
        res = self.client.get('/api/profiles/company/me/')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data['company_name'], 'شركة يمن تيك للحلول الرقمية')
        self.assertEqual(res.data['commercial_reg'], 'CR-2026-984210')

        # تحديث
        update_res = self.client.put('/api/profiles/company/me/', {
            'company_name': 'شركة يمن تيك المحدودة',
            'website': 'https://yementechnology.ye',
            'description': 'شركة برمجية متخصصة في الأنظمة السحابية والذكاء الاصطناعي.',
            'company_size': '50 - 100 موظف'
        })
        self.assertEqual(update_res.status_code, 200)
        self.company.refresh_from_db()
        self.assertEqual(self.company.company_name, 'شركة يمن تيك المحدودة')
        self.assertEqual(self.company.website, 'https://yementechnology.ye')

    def test_company_submit_verification(self):
        """Screen 08 / FR-23: تقديم طلب توثيق السجل التجاري للاعتماد."""
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {self.company_token.key}')
        payload = {
            'commercial_reg': 'CR-2026-999999',
            'cr_document_url': 'https://docs.manarah.ye/cr_yementech_2026.pdf'
        }
        res = self.client.post('/api/profiles/company/submit-verification/', payload)
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data['verification_status'], 'PENDING')
        self.company.refresh_from_db()
        self.assertEqual(self.company.commercial_reg, 'CR-2026-999999')
        self.assertEqual(self.company.cr_document_url, 'https://docs.manarah.ye/cr_yementech_2026.pdf')

    def test_company_upload_cr_document(self):
        """Screen 08: رفع وتوثيق مستند السجل التجاري."""
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {self.company_token.key}')
        res = self.client.post('/api/profiles/company/upload-cr/', {
            'cr_document_url': 'https://storage.manarah.ye/cr_docs/scan_10mb.pdf'
        })
        self.assertEqual(res.status_code, 200)
        self.company.refresh_from_db()
        self.assertEqual(self.company.cr_document_url, 'https://storage.manarah.ye/cr_docs/scan_10mb.pdf')

    def test_company_upload_cr_document_rejects_empty_data(self):
        """FR-23: رفض رفع السجل التجاري في حال عدم تقديم ملف أو رابط صريح (منع الروابط الوهمية)."""
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {self.company_token.key}')
        res_bad = self.client.post('/api/profiles/company/upload-cr/', {})
        self.assertEqual(res_bad.status_code, 400)
        self.assertIn('error', res_bad.data)

    def test_duplicate_commercial_reg_rejected_and_empty_allowed(self):
        """رفض تكرار رقم السجل التجاري غير الفارغ عند التسجيل أو التحديث، مع السماح بالسجلات الفارغة."""
        from profiles.models import Company

        # 1. تسجيل شركة أخرى بنفس السجل التجاري CR-2026-984210 يُرفض بـ 400
        dup_reg = self.client.post('/api/auth/register/', {
            'name': 'مسؤول مكرر',
            'email': 'dup_cr_reg@manara.edu.ye',
            'role': 'COMPANY',
            'company_name': 'شركة مكررة',
            'commercial_reg': 'cr-2026-984210',
            'password': 'SecurePassword@2026',
            'privacy_accepted': True,
        }, format='json')
        self.assertEqual(dup_reg.status_code, 400)
        self.assertIn('commercial_reg', dup_reg.data)

        # 2. شركتان بسجل فارغ لا تتعارضان، ومحاولة تحديث الثانية إلى سجل الأولى تُرفض بـ 400
        u2 = User.objects.create_user(email='empty_cr1@manara.edu.ye', name='ع1', role='COMPANY', password='Password@123', email_verified=True)
        u3 = User.objects.create_user(email='empty_cr2@manara.edu.ye', name='ع2', role='COMPANY', password='Password@123', email_verified=True)
        Company.objects.create(user=u2, company_name='فارغة 1', commercial_reg='')
        Company.objects.create(user=u3, company_name='فارغة 2', commercial_reg='')

        self.client.force_authenticate(user=u3)
        dup_update = self.client.put('/api/profiles/company/me/', {
            'company_name': 'فارغة 2',
            'commercial_reg': 'CR-2026-984210',
        }, format='json')
        self.assertEqual(dup_update.status_code, 400)
        self.assertIn('commercial_reg', dup_update.data)

        dup_submit = self.client.post('/api/profiles/company/submit-verification/', {
            'commercial_reg': 'CR-2026-984210',
        }, format='json')
        self.assertEqual(dup_submit.status_code, 400)
        self.assertIn('error', dup_submit.data)

    def test_strict_file_validation_magic_bytes_fr27(self):
        """FR-27: فحص صارم للتوقيع الرقمي للملفات ورفض التجاوزات حتى للملفات الصغيرة."""
        import io
        from profiles.validators import validate_file, ALLOWED_VIDEO_TYPES, ALLOWED_IMAGE_TYPES, ALLOWED_DOCUMENT_TYPES

        # 1. ملف نصي صغير متنكر كفيديو (50 بايت) -> يجب أن يُرفض
        fake_video = io.BytesIO(b"This is just some arbitrary plain text content here!")
        fake_video.size = len(fake_video.getvalue())
        fake_video.content_type = 'video/mp4'
        is_valid, err = validate_file(fake_video, allowed_content_types=ALLOWED_VIDEO_TYPES)
        self.assertFalse(is_valid)
        self.assertIn("لا يطابق صيغة فيديو صالحة", err)

        # 2. ملف MP4 حقيقي برأس ftyp -> يجب أن يُقبل
        real_mp4 = io.BytesIO(b"\x00\x00\x00\x18ftypmp42\x00\x00\x00\x00isommp42")
        real_mp4.size = len(real_mp4.getvalue())
        real_mp4.content_type = 'video/mp4'
        is_valid, err = validate_file(real_mp4, allowed_content_types=ALLOWED_VIDEO_TYPES)
        self.assertTrue(is_valid)
        self.assertIsNone(err)

        # 3. ملف نصي متنكر كصورة PNG (30 بايت) -> يجب أن يُرفض
        fake_png = io.BytesIO(b"Fake image without PNG header")
        fake_png.size = len(fake_png.getvalue())
        fake_png.content_type = 'image/png'
        is_valid, err = validate_file(fake_png, allowed_content_types=ALLOWED_IMAGE_TYPES)
        self.assertFalse(is_valid)
        self.assertIn("لا يطابق صيغة صورة صالحة", err)

        # 4. صورة PNG حقيقية -> يجب أن تُقبل
        real_png = io.BytesIO(b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01")
        real_png.size = len(real_png.getvalue())
        real_png.content_type = 'image/png'
        is_valid, err = validate_file(real_png, allowed_content_types=ALLOWED_IMAGE_TYPES)
        self.assertTrue(is_valid)
        self.assertIsNone(err)

        # 5. ملف مستند PDF حقيقي -> يجب أن يُقبل
        real_pdf = io.BytesIO(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
        real_pdf.size = len(real_pdf.getvalue())
        real_pdf.content_type = 'application/pdf'
        is_valid, err = validate_file(real_pdf, allowed_content_types=ALLOWED_DOCUMENT_TYPES)
        self.assertTrue(is_valid)
        self.assertIsNone(err)

        # 6. ملف نصي متنكر كـ PDF -> يجب أن يُرفض
        fake_pdf = io.BytesIO(b"Hello world, I am not a PDF")
        fake_pdf.size = len(fake_pdf.getvalue())
        fake_pdf.content_type = 'application/pdf'
        is_valid, err = validate_file(fake_pdf, allowed_content_types=ALLOWED_DOCUMENT_TYPES)
        self.assertFalse(is_valid)
        self.assertIn("لا يطابق صيغة مستند صالح", err)


class ProfileBatch3GapTests(TestCase):
    """اختبارات الدفعة الثالثة: سقف 15 مهارة، فيديو 20MB، مترادفات المهارات، التدريب الميداني، وصور المشاريع."""

    def setUp(self):
        self.client = APIClient()
        self.grad_user = User.objects.create_user(
            email='grad_b3@manara.edu.ye',
            name='خريج الدفعة الثالثة',
            role='GRADUATE',
            password='SecurePassword@2026',
            email_verified=True,
        )
        self.grad_token, _ = Token.objects.get_or_create(user=self.grad_user)
        self.profile = GraduateProfile.objects.create(
            user=self.grad_user,
            university='جامعة صنعاء',
            specialization='علوم الحاسوب',
            qualification_level='BACHELOR',
        )
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {self.grad_token.key}')

    def test_video_limit_enforced_at_20mb_fr08(self):
        """FR-08 / الشكل 3-3: توحيد الحد الأقصى للفيديو التعريفي على 20 ميجابايت."""
        from django.core.files.uploadedfile import SimpleUploadedFile
        from profiles.models import VideoCV
        from profiles.views import VideoUploadView

        self.assertEqual(VideoCV.MAX_FILE_SIZE_BYTES, 20 * 1024 * 1024)
        self.assertEqual(VideoUploadView.MAX_SIZE_MB, 20)

        # فيديو برأس MP4 سليم لكن حجمه 21 MB -> يجب رفضه بـ 400
        oversized_bytes = b"\x00\x00\x00\x18ftypmp42\x00\x00\x00\x00isommp42" + (b"\x00" * (21 * 1024 * 1024))
        oversized_file = SimpleUploadedFile("too_big.mp4", oversized_bytes, content_type="video/mp4")
        res = self.client.post('/api/profiles/graduate/video/upload/', {'video': oversized_file}, format='multipart')
        self.assertEqual(res.status_code, 400)
        self.assertIn("20 MB", res.data.get("error", ""))

    def test_technical_skills_cap_15_allows_soft_skills_fr06(self):
        """FR-06: تطبيق حد أقصى 15 مهارة تقنية أساسية دون منع إضافة المهارات الناعمة."""
        from profiles.models import Skill

        tech_skills = [Skill.objects.create(name=f'TechSkill_{i}', category='TECHNICAL') for i in range(16)]
        soft_skill = Skill.objects.create(name='Leadership_Soft_Test', category='SOFT')

        for sk in tech_skills[:15]:
            ok = self.client.post('/api/profiles/graduate/skills/', {
                'skill_id': sk.id,
                'proficiency_level': 'ADVANCED',
            }, format='json')
            self.assertEqual(ok.status_code, 201)

        # المهارة التقنية رقم 16 تُرفض
        blocked = self.client.post('/api/profiles/graduate/skills/', {
            'skill_id': tech_skills[15].id,
            'proficiency_level': 'INTERMEDIATE',
        }, format='json')
        self.assertEqual(blocked.status_code, 400)

        # المهارة الناعمة تُقبل ولا تدخل في سقف التقنية
        soft_ok = self.client.post('/api/profiles/graduate/skills/', {
            'skill_id': soft_skill.id,
            'proficiency_level': 'ADVANCED',
        }, format='json')
        self.assertEqual(soft_ok.status_code, 201)

    def test_internships_endpoint_and_certificate_url_fr05(self):
        """FR-05: نقطة /api/profiles/graduate/internships/ مع حفظ duration_months و certificate_url."""
        create_res = self.client.post('/api/profiles/graduate/internships/', {
            'job_title': 'متدرب أمن سيبراني',
            'company_name': 'شركة الأمان الرقمي',
            'duration_months': 6,
            'certificate_url': 'https://certs.manarah.ye/cyber_2026.pdf',
        }, format='json')
        self.assertEqual(create_res.status_code, 201)
        self.assertEqual(create_res.data['experience_type'], 'INTERNSHIP')
        self.assertEqual(create_res.data['months_count'], 6.0)
        self.assertEqual(create_res.data['certificate_url'], 'https://certs.manarah.ye/cyber_2026.pdf')

        list_res = self.client.get('/api/profiles/graduate/internships/')
        self.assertEqual(list_res.status_code, 200)
        items = list_res.data.get('results', list_res.data) if isinstance(list_res.data, dict) else list_res.data
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0]['certificate_url'], 'https://certs.manarah.ye/cyber_2026.pdf')

    def test_project_image_url_and_skill_alias_resolution(self):
        """FR-07 & SKILL_ALIASES: حفظ image_url للمشروع وحل مترادفات المهارات في البحث والنموذج."""
        from profiles.models import Skill, SkillAlias

        # 1. صورة المشروع
        proj_res = self.client.post('/api/profiles/graduate/projects/', {
            'title': 'منصة تعليمية تفاعلية',
            'description': 'مشروع ويب متكامل مع صورة توضيحية',
            'technologies': 'Django, React',
            'github_url': 'https://github.com/grad/edu-platform',
            'image_url': 'https://storage.manarah.ye/projects/edu_preview.png',
        }, format='json')
        self.assertEqual(proj_res.status_code, 201)
        self.assertEqual(proj_res.data['image_url'], 'https://storage.manarah.ye/projects/edu_preview.png')

        # 2. مترادفات المهارات SKILL_ALIASES
        aws_skill, _ = Skill.objects.get_or_create(name='AWS Cloud Services', category='TECHNICAL')
        SkillAlias.objects.get_or_create(alias_name='Amazon Web Services (AWS)', defaults={'skill': aws_skill})
        resolved = SkillAlias.resolve_skill('Amazon Web Services (AWS)')
        self.assertEqual(resolved.id, aws_skill.id)

        search_res = self.client.get('/api/profiles/skills/?search=Amazon Web Services')
        self.assertEqual(search_res.status_code, 200)
        results = search_res.data.get('results', search_res.data) if isinstance(search_res.data, dict) else search_res.data
        self.assertTrue(any(item['name'] == 'AWS Cloud Services' for item in results))

    def test_majors_endpoint_returns_ordered_unpaginated_list(self):
        """المرحلة 2/5: نقطة /api/profiles/majors/ ترجع قائمة مرتبة كاملة دون ترقيم صفحات."""
        from profiles.models import Major

        root = Major.objects.create(major_name='الحوسبة وتقنية المعلومات', college='الحاسوب وتقنية المعلومات')
        Major.objects.create(major_name='هندسة البرمجيات', college='الحاسوب وتقنية المعلومات', parent_major=root)
        Major.objects.create(major_name='الأمن السيبراني', college='الحاسوب وتقنية المعلومات', parent_major=root)

        res = self.client.get('/api/profiles/majors/')
        self.assertEqual(res.status_code, 200)
        self.assertIsInstance(res.data, list)
        names = [item['major_name'] for item in res.data]
        self.assertIn('هندسة البرمجيات', names)
        self.assertIn('الأمن السيبراني', names)

    def test_qualifications_crud_and_django_admin_registrations(self):
        """المرحلة 1/5: إدارة المؤهلات العلمية للخريج وتسجيل نماذج القاموس في Django Admin."""
        from django.contrib import admin as django_admin
        from profiles.models import Major, SkillAlias, GraduateSkill, Qualification

        for model_cls in (SkillAlias, Major, GraduateSkill, Qualification):
            self.assertIn(model_cls, django_admin.site._registry)

        major = Major.objects.create(major_name='علوم الحاسوب', college='الحاسوب وتقنية المعلومات')
        create_res = self.client.post('/api/profiles/graduate/qualifications/', {
            'degree': 'MASTER',
            'major': major.id,
            'university': 'جامعة صنعاء',
            'graduation_year': 2026,
            'gpa': '3.92',
        }, format='json')
        self.assertEqual(create_res.status_code, 201)
        self.assertEqual(create_res.data['major_name'], 'علوم الحاسوب')
        qual_id = create_res.data['id']

        list_res = self.client.get('/api/profiles/graduate/qualifications/')
        self.assertEqual(list_res.status_code, 200)
        items = list_res.data.get('results', list_res.data) if isinstance(list_res.data, dict) else list_res.data
        self.assertEqual(len(items), 1)

        del_res = self.client.delete(f'/api/profiles/graduate/qualifications/{qual_id}/')
        self.assertEqual(del_res.status_code, 204)

    def test_cv_upload_endpoint_removed_and_fields_absent(self):
        """التحقق من إزالة مسار رفع ملف السيرة الذاتية (PDF/DOCX) وحقلي cv_file/cv_file_url مطابقاً لملف الوورد."""
        res_post = self.client.post('/api/profiles/graduate/cv/upload/', {}, format='json')
        self.assertEqual(res_post.status_code, 404)
        res_patch = self.client.patch('/api/profiles/graduate/cv/upload/', {}, format='json')
        self.assertEqual(res_patch.status_code, 404)
        res_delete = self.client.delete('/api/profiles/graduate/cv/upload/')
        self.assertEqual(res_delete.status_code, 404)

        me_res = self.client.get('/api/profiles/graduate/me/')
        self.assertEqual(me_res.status_code, 200)
        self.assertNotIn('cv_url', me_res.data)
        self.assertNotIn('cv_file', me_res.data)
        self.assertNotIn('cv_file_url', me_res.data)

    def test_company_graduates_directory_and_detail_permissions_and_filters(self):
        """المرحلة 3/5: دليل الخريجين /api/profiles/graduates/ للشركات المعتمدة وحظر الخريجين والشركات المعلقة."""
        from profiles.models import Company

        # الخريج ممنوع من استعراض دليل الخريجين
        self.assertEqual(self.client.get('/api/profiles/graduates/').status_code, 403)

        pending_user = User.objects.create_user(
            email='pending_dir@manara.edu.ye',
            name='شركة معلقة',
            role='COMPANY',
            password='CompPassword@2026',
            email_verified=True,
        )
        Company.objects.create(user=pending_user, company_name='شركة معلقة', verification_status='PENDING')
        comp_client = APIClient()
        comp_client.force_authenticate(user=pending_user)
        self.assertEqual(comp_client.get('/api/profiles/graduates/').status_code, 403)

        approved_user = User.objects.create_user(
            email='approved_dir@manara.edu.ye',
            name='شركة معتمدة',
            role='COMPANY',
            password='CompPassword@2026',
            email_verified=True,
        )
        Company.objects.create(user=approved_user, company_name='شركة معتمدة', verification_status='APPROVED')
        comp_client.force_authenticate(user=approved_user)

        ok_list = comp_client.get('/api/profiles/graduates/?specialization=علوم%20الحاسوب')
        self.assertEqual(ok_list.status_code, 200)
        items = ok_list.data.get('results', ok_list.data) if isinstance(ok_list.data, dict) else ok_list.data
        matching_items = [item for item in items if item['id'] == self.profile.id]
        self.assertTrue(matching_items)
        self.assertEqual(matching_items[0]['email'], '')
        self.assertEqual(matching_items[0]['user_email'], '')
        self.assertEqual(matching_items[0]['phone'], '')
        self.assertEqual(matching_items[0]['user_phone'], '')

        detail = comp_client.get(f'/api/profiles/graduates/{self.profile.id}/')
        self.assertEqual(detail.status_code, 200)
        self.assertEqual(detail.data['specialization'], 'علوم الحاسوب')
        self.assertEqual(detail.data['email'], '')
        self.assertEqual(detail.data['user_email'], '')
        self.assertEqual(detail.data['phone'], '')
        self.assertEqual(detail.data['user_phone'], '')

    def test_phase1_unapproved_company_and_video_privacy_sync_nfr02_fr09(self):
        """المرحلة 1: حظر الشركة غير المعتمدة، ومزامنة VideoCV.privacy_level، وحماية بث وسيريالايزر الفيديو."""
        import tempfile
        from django.core.files.uploadedfile import SimpleUploadedFile
        from django.test import override_settings
        from profiles.models import Company, VideoCV
        from profiles.serializers import GraduateProfileSerializer
        from rest_framework.test import APIRequestFactory

        with tempfile.TemporaryDirectory() as tmp_media, override_settings(MEDIA_ROOT=tmp_media):
            mp4_bytes = b"\x00\x00\x00\x18ftypmp42\x00\x00\x00\x00isommp42" + (b"\x00" * 64)
            video_file = SimpleUploadedFile("intro.mp4", mp4_bytes, content_type="video/mp4")
            up_res = self.client.post(
                '/api/profiles/graduate/video/upload/',
                {'video': video_file, 'duration_seconds': 45, 'video_visibility': 'COMPANIES_ONLY'},
                format='multipart',
            )
            self.assertEqual(up_res.status_code, 201)
            self.assertTrue(up_res.data.get('video_verified'))
            video_cv = VideoCV.objects.get(graduate=self.profile)
            self.assertEqual(video_cv.privacy_level, 'COMPANIES_ONLY')

            # تدفيق نطاق بايتات محدد (Range 206) عبر StreamingHttpResponse
            range_res = self.client.get(
                f'/api/profiles/graduate/video/stream/{self.profile.id}/',
                HTTP_RANGE='bytes=0-15',
            )
            self.assertEqual(range_res.status_code, 206)
            self.assertTrue(range_res.streaming)
            self.assertEqual(range_res['Content-Range'], f'bytes 0-15/{len(mp4_bytes)}')
            self.assertEqual(b''.join(range_res.streaming_content), mp4_bytes[:16])

            # رفض النطاقات العشوائية حتى لو انتهت بـ .mp4 أو كانت بدون HTTPS
            bad_ext = self.client.patch(
                '/api/profiles/graduate/video/',
                {'video_cv_url': 'https://untrusted-random.example.com/evil.mp4'},
                format='json',
            )
            self.assertEqual(bad_ext.status_code, 400)
            bad_http = self.client.patch(
                '/api/profiles/graduate/video/',
                {'video_cv_url': 'http://drive.google.com/file/d/123/view'},
                format='json',
            )
            self.assertEqual(bad_http.status_code, 400)

            pending_user = User.objects.create_user(
                email='pending_sec@manara.edu.ye',
                name='شركة غير معتمدة',
                role='COMPANY',
                password='CompPassword@2026',
                email_verified=True,
            )
            Company.objects.create(user=pending_user, company_name='شركة غير معتمدة', verification_status='PENDING')

            approved_user = User.objects.create_user(
                email='approved_sec@manara.edu.ye',
                name='شركة معتمدة أمنياً',
                role='COMPANY',
                password='CompPassword@2026',
                email_verified=True,
            )
            Company.objects.create(
                user=approved_user, company_name='شركة معتمدة أمنياً', verification_status='APPROVED'
            )

            pending_client = APIClient()
            pending_client.force_authenticate(user=pending_user)
            self.assertEqual(pending_client.get(f'/api/profiles/graduates/{self.profile.id}/').status_code, 403)
            self.assertEqual(
                pending_client.get(f'/api/profiles/graduate/video/stream/{self.profile.id}/').status_code, 403
            )

            factory = APIRequestFactory()
            req_pending = factory.get('/')
            req_pending.user = pending_user
            self.assertIsNone(
                GraduateProfileSerializer(self.profile, context={'request': req_pending}).data['video_cv_url']
            )

            approved_client = APIClient()
            approved_client.force_authenticate(user=approved_user)
            self.assertEqual(approved_client.get(f'/api/profiles/graduates/{self.profile.id}/').status_code, 200)
            self.assertEqual(
                approved_client.get(f'/api/profiles/graduate/video/stream/{self.profile.id}/').status_code, 200
            )

            # تعديل الرؤية إلى PRIVATE يزامن VideoCV.privacy_level ويحجب البث حتى عن الشركة المعتمدة
            patch_res = self.client.patch(
                '/api/profiles/graduate/video/',
                {'video_visibility': 'PRIVATE'},
                format='json',
            )
            self.assertEqual(patch_res.status_code, 200)
            video_cv.refresh_from_db()
            self.profile.refresh_from_db()
            self.assertEqual(video_cv.privacy_level, 'PRIVATE')

            self.assertEqual(
                approved_client.get(f'/api/profiles/graduate/video/stream/{self.profile.id}/').status_code, 403
            )
            detail_priv = approved_client.get(f'/api/profiles/graduates/{self.profile.id}/')
            self.assertEqual(detail_priv.status_code, 200)
            self.assertIsNone(detail_priv.data['video_cv_url'])

            # الخريج المالك يستطيع البث عبر ?token=... حتى مع PRIVATE
            anon_client = APIClient()
            self.assertEqual(
                anon_client.get(
                    f'/api/profiles/graduate/video/stream/{self.profile.id}/?token={self.grad_token.key}'
                ).status_code,
                200,
            )

            # التبديل إلى PUBLIC يفتح البث للجميع مع بقاء المزامنة
            self.assertEqual(
                self.client.patch('/api/profiles/graduate/video/', {'video_visibility': 'PUBLIC'}, format='json').status_code,
                200,
            )
            video_cv.refresh_from_db()
            self.assertEqual(video_cv.privacy_level, 'PUBLIC')
            self.assertEqual(
                anon_client.get(f'/api/profiles/graduate/video/stream/{self.profile.id}/').status_code, 200
            )

    def test_phase3_image_upload_accepts_cloud_url_json(self):
        """المرحلة 3: دعم توثيق رابط الصورة السحابي المباشر في ImageUploadView عبر JSON."""
        bad_res = self.client.post(
            '/api/profiles/upload/image/',
            {'image_url': 'javascript:alert(1)', 'type': 'profile'},
            format='json',
        )
        self.assertEqual(bad_res.status_code, 400)

        cloud_url = 'https://fkgyihcgkbumqanvmqvg.supabase.co/storage/v1/object/public/videos/profiles/img_1.png'
        ok_res = self.client.post(
            '/api/profiles/upload/image/',
            {'image_url': cloud_url, 'type': 'profile'},
            format='json',
        )
        self.assertEqual(ok_res.status_code, 201)
        self.assertEqual(ok_res.data['image_url'], cloud_url)
        self.profile.refresh_from_db()
        self.assertEqual(self.profile.profile_image, cloud_url)

    def test_security_profile_me_syncs_video_visibility_with_video_cv(self):
        """مزامنة video_visibility تلقائياً مع VideoCV.privacy_level عند التحديث عبر /api/profiles/graduate/me/."""
        import tempfile
        from django.core.files.uploadedfile import SimpleUploadedFile
        from django.test import override_settings
        from profiles.models import Company, VideoCV

        with tempfile.TemporaryDirectory() as tmp_media, override_settings(MEDIA_ROOT=tmp_media):
            mp4_bytes = b"\x00\x00\x00\x18ftypmp42\x00\x00\x00\x00isommp42" + (b"\x00" * 64)
            video_file = SimpleUploadedFile("sync.mp4", mp4_bytes, content_type="video/mp4")
            up_res = self.client.post(
                '/api/profiles/graduate/video/upload/',
                {'video': video_file, 'duration_seconds': 30, 'video_visibility': 'COMPANIES_ONLY'},
                format='multipart',
            )
            self.assertEqual(up_res.status_code, 201)

            patch_res = self.client.patch(
                '/api/profiles/graduate/me/',
                {'video_visibility': 'PRIVATE'},
                format='json',
            )
            self.assertEqual(patch_res.status_code, 200)
            video_cv = VideoCV.objects.get(graduate=self.profile)
            self.assertEqual(video_cv.privacy_level, 'PRIVATE')

            comp_user = User.objects.create_user(
                email='sync_check_co@manara.edu.ye',
                name='شركة معتمدة',
                role='COMPANY',
                password='CompPassword@2026',
                email_verified=True,
            )
            Company.objects.create(user=comp_user, company_name='شركة معتمدة', verification_status='APPROVED')
            comp_client = APIClient()
            comp_client.force_authenticate(user=comp_user)
            self.assertEqual(
                comp_client.get(f'/api/profiles/graduate/video/stream/{self.profile.id}/').status_code,
                403,
            )

    def test_delete_graduate_video_cv(self):
        """التحقق من حذف الفيديو التعريفي وملفه المرتبط عبر DELETE /api/profiles/graduate/video/."""
        import tempfile
        from django.core.files.uploadedfile import SimpleUploadedFile
        from django.test import override_settings
        from profiles.models import VideoCV

        with tempfile.TemporaryDirectory() as tmp_media, override_settings(MEDIA_ROOT=tmp_media):
            mp4_bytes = b"\x00\x00\x00\x18ftypmp42\x00\x00\x00\x00isommp42" + (b"\x00" * 64)
            video_file = SimpleUploadedFile("to_delete.mp4", mp4_bytes, content_type="video/mp4")
            up_res = self.client.post(
                '/api/profiles/graduate/video/upload/',
                {'video': video_file, 'duration_seconds': 42, 'video_visibility': 'PUBLIC'},
                format='multipart',
            )
            self.assertEqual(up_res.status_code, 201)
            self.assertTrue(VideoCV.objects.filter(graduate=self.profile).exists())

            del_res = self.client.delete('/api/profiles/graduate/video/')
            self.assertEqual(del_res.status_code, 200)
            self.assertEqual(del_res.data['video_cv_url'], '')
            self.assertEqual(del_res.data['video_duration_seconds'], 0)
            self.assertFalse(del_res.data['video_verified'])

            self.profile.refresh_from_db()
            self.assertFalse(VideoCV.objects.filter(graduate=self.profile).exists())
            self.assertEqual(self.profile.video_cv_url, '')
            self.assertEqual(self.profile.video_duration_seconds, 0)
            self.assertFalse(self.profile.video_verified)
            self.assertEqual(
                self.client.get(f'/api/profiles/graduate/video/stream/{self.profile.id}/').status_code,
                404,
            )

            # استدعاء الحذف مجدداً عندما لا يوجد فيديو يرجع 200 بأمان
            del_again = self.client.delete('/api/profiles/graduate/video/')
            self.assertEqual(del_again.status_code, 200)


class GraduateProfileSyncCompatibilityTests(TestCase):
    """اختبارات مزامنة رقم الهاتف ودعم experience_months التوافقي في GraduateProfileSerializer."""

    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            email='sync_grad@manara.edu.ye',
            name='ماجد علي حسن سالم',
            phone='777111222',
            role='GRADUATE',
            password='SecurePassword@2026',
            email_verified=True,
            privacy_accepted=True,
        )
        self.profile, _ = GraduateProfile.objects.get_or_create(
            user=self.user,
            defaults={
                'first_name': 'ماجد',
                'last_name': 'علي حسن سالم',
                'phone': '777111222',
                'city': 'صنعاء',
                'university': 'جامعة صنعاء',
                'specialization': 'هندسة البرمجيات',
                'graduation_year': 2025,
                'gpa': '90',
                'years_of_experience': '0',
            },
        )
        self.profile.phone = '777111222'
        self.profile.save(update_fields=['phone'])
        self.token, _ = Token.objects.get_or_create(user=self.user)
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {self.token.key}')

    def test_profile_me_syncs_and_clears_phone_on_both_models(self):
        """مزامنة phone بين User وGraduateProfile عند التحديث والمسح لمنع تسرب الرقم القديم."""
        upd_res = self.client.put(
            '/api/profiles/graduate/me/',
            {'phone': '777999888'},
            format='json',
        )
        self.assertEqual(upd_res.status_code, 200)
        self.user.refresh_from_db()
        self.profile.refresh_from_db()
        self.assertEqual(self.user.phone, '777999888')
        self.assertEqual(self.profile.phone, '777999888')
        self.assertEqual(upd_res.data['phone'], '777999888')

        clear_res = self.client.put(
            '/api/profiles/graduate/me/',
            {'phone': ''},
            format='json',
        )
        self.assertEqual(clear_res.status_code, 200)
        self.user.refresh_from_db()
        self.profile.refresh_from_db()
        self.assertEqual(self.user.phone, '')
        self.assertEqual(self.profile.phone, '')
        self.assertEqual(clear_res.data['phone'], '')
        self.assertEqual(clear_res.data['user_phone'], '')

    def test_profile_me_accepts_and_returns_experience_months(self):
        """قبول وإرجاع experience_months بتوافق كامل مع years_of_experience وtotal_experience_months."""
        res = self.client.put(
            '/api/profiles/graduate/me/',
            {'experience_months': 18},
            format='json',
        )
        self.assertEqual(res.status_code, 200)
        self.profile.refresh_from_db()
        self.assertEqual(self.profile.years_of_experience, '18 أشهر')
        self.assertEqual(res.data['experience_months'], 18.0)
        self.assertEqual(res.data['total_experience_months'], 18.0)

        zero_res = self.client.patch(
            '/api/profiles/graduate/me/',
            {'experience_months': 0},
            format='json',
        )
        self.assertEqual(zero_res.status_code, 200)
        self.profile.refresh_from_db()
        self.assertEqual(self.profile.years_of_experience, '0')
        self.assertEqual(zero_res.data['experience_months'], 0.0)

        bad_neg = self.client.patch(
            '/api/profiles/graduate/me/',
            {'experience_months': -5},
            format='json',
        )
        self.assertEqual(bad_neg.status_code, 400)

        bad_str = self.client.patch(
            '/api/profiles/graduate/me/',
            {'experience_months': 'abc'},
            format='json',
        )
        self.assertEqual(bad_str.status_code, 400)

    def test_qualification_accepts_yemeni_percentage_gpa_and_rejects_above_100(self):
        """P1-1: قبول المعدل المئوي (0-100) والتراكمي (0-5) في Qualification.gpa ورفض ما فوق 100."""
        res_pct = self.client.post(
            '/api/profiles/graduate/qualifications/',
            {'degree': 'BACHELOR', 'university': 'جامعة صنعاء', 'graduation_year': 2025, 'gpa': '92.50'},
            format='json',
        )
        self.assertEqual(res_pct.status_code, 201)
        self.assertEqual(str(res_pct.data['gpa']), '92.50')

        res_scale4 = self.client.post(
            '/api/profiles/graduate/qualifications/',
            {'degree': 'MASTER', 'university': 'جامعة عدن', 'graduation_year': 2026, 'gpa': '3.85'},
            format='json',
        )
        self.assertEqual(res_scale4.status_code, 201)

        res_over = self.client.post(
            '/api/profiles/graduate/qualifications/',
            {'degree': 'DIPLOMA', 'university': 'جامعة تعز', 'graduation_year': 2024, 'gpa': '105.00'},
            format='json',
        )
        self.assertEqual(res_over.status_code, 400)

    def test_media_url_fields_support_500_chars_local_paths_and_reject_unsafe(self):
        """P2-3 & P1-3: قبول روابط حتى 500 حرف والمسارات المحلية الآمنة ورفض البروتوكولات الخطرة."""
        from django.core.exceptions import ValidationError
        from profiles.models import Company, Project

        long_url = (
            'https://example.supabase.co/storage/v1/object/public/manarah-assets/docs/'
            + ('a' * 190)
            + '.pdf'
        )
        self.assertGreater(len(long_url), 250)

        self.profile.video_cv_url = long_url
        self.profile.full_clean()

        co_user = User.objects.create_user(
            email='long_url_co@manara.edu.ye',
            name='شركة روابط طويلة',
            role='COMPANY',
            password='CompanyPassword@2026',
            email_verified=True,
            privacy_accepted=True,
        )
        company = Company.objects.create(
            user=co_user,
            company_name='شركة روابط طويلة',
            commercial_reg='CR-LONG-500',
            cr_document_url=long_url,
            logo_url=long_url,
        )
        company.full_clean()

        # التحقق من مواءمة submit_for_verification بدون اشتراط description (P2-6)
        company.description = ''
        company.verification_status = 'REJECTED'
        company.save(update_fields=['description', 'verification_status'])
        company.submit_for_verification()
        company.refresh_from_db()
        self.assertEqual(company.verification_status, 'PENDING')

        company.commercial_reg = ''
        with self.assertRaises(ValidationError):
            company.submit_for_verification()

        # مشروع برابط محلي /media/projects/... ينجح عبر الـ API والـ model، وبروتوكول javascript: يُرفض
        proj_local = self.client.post(
            '/api/profiles/graduate/projects/',
            {
                'title': 'مشروع بصورة محلية',
                'description': 'وصف تجريبي للمشروع',
                'technologies': 'React, Django',
                'github_url': 'https://github.com/manarah/demo',
                'image_url': '/media/projects/proj_demo_1234.png',
            },
            format='json',
        )
        self.assertEqual(proj_local.status_code, 201)
        Project.objects.get(pk=proj_local.data['id']).full_clean()

        proj_unsafe = self.client.post(
            '/api/profiles/graduate/projects/',
            {
                'title': 'مشروع برابط خطر',
                'description': 'وصف تجريبي',
                'technologies': 'Python',
                'image_url': 'javascript:alert(1)',
            },
            format='json',
        )
        self.assertEqual(proj_unsafe.status_code, 400)

    def test_video_upload_throttle_configured(self):
        """P2-5: تعريف معدل video_upload وتفعيل ScopedRateThrottle في VideoUploadView."""
        from django.conf import settings
        from rest_framework.throttling import ScopedRateThrottle
        from profiles.views import VideoUploadView

        rates = settings.REST_FRAMEWORK.get('DEFAULT_THROTTLE_RATES', {})
        self.assertIn('video_upload', rates)
        self.assertIn('password_reset', rates)
        self.assertIn(ScopedRateThrottle, VideoUploadView.throttle_classes)

    def test_single_duplicate_skill_updates_without_integrity_error(self):
        """P1-2: معالجة إضافة مهارة مكررة بصيغة مفردة عبر update_or_create دون خطأ 500."""
        from profiles.models import GraduateSkill

        skill, _ = Skill.objects.get_or_create(name='DjangoPhase2Test', defaults={'category': 'TECHNICAL'})
        r1 = self.client.post(
            '/api/profiles/graduate/skills/',
            {'skill': skill.id, 'proficiency_level': 'INTERMEDIATE'},
            format='json',
        )
        self.assertEqual(r1.status_code, 201)

        r2 = self.client.post(
            '/api/profiles/graduate/skills/',
            {'skill': skill.id, 'proficiency_level': 'EXPERT'},
            format='json',
        )
        self.assertEqual(r2.status_code, 200)
        self.assertEqual(r2.data['proficiency_level'], 'EXPERT')
        self.assertEqual(GraduateSkill.objects.filter(profile=self.profile, skill=skill).count(), 1)

    def test_image_upload_returns_absolute_url_and_project_saves_it(self):
        """P1-3: إرجاع رابط مطلق صالح في ImageUploadView وحفظه بنجاح في Project.image_url."""
        import tempfile
        from django.core.files.uploadedfile import SimpleUploadedFile
        from django.test import override_settings

        png_bytes = (
            b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01'
            b'\x08\x02\x00\x00\x00\x90wS\xde\x00\x00\x00\x0cIDATx\x9cc\xf8\xcf\xc0'
            b'\x00\x00\x03\x01\x01\x00\x18\xdd\x8d\xb0\x00\x00\x00\x00IEND\xaeB`\x82'
        )
        with tempfile.TemporaryDirectory() as tmp_media, override_settings(MEDIA_ROOT=tmp_media):
            img = SimpleUploadedFile('proj_abs.png', png_bytes, content_type='image/png')
            up = self.client.post(
                '/api/profiles/upload/image/',
                {'image': img, 'type': 'project'},
                format='multipart',
            )
            self.assertEqual(up.status_code, 201)
            image_url = up.data['image_url']
            self.assertTrue(image_url.startswith(('http://', 'https://')))
            self.assertIn('/media/projects/', image_url)

            proj = self.client.post(
                '/api/profiles/graduate/projects/',
                {
                    'title': 'مشروع بصورة مرفوعة',
                    'description': 'وصف تجريبي',
                    'technologies': 'Django, React',
                    'github_url': 'https://github.com/manarah/abs-img',
                    'image_url': image_url,
                },
                format='json',
            )
            self.assertEqual(proj.status_code, 201)
            self.assertEqual(proj.data['image_url'], image_url)

    def test_video_settings_returns_zero_without_video_and_enforces_180s_cap(self):
        """P2-1: إرجاع 0 ثانية بلا فيديو ورفض أي مدة تتجاوز 180 ثانية أو سالبة في PATCH."""
        res_get = self.client.get('/api/profiles/graduate/video/')
        self.assertEqual(res_get.status_code, 200)
        self.assertEqual(res_get.data['video_duration_seconds'], 0)

        res_over = self.client.patch(
            '/api/profiles/graduate/video/',
            {'video_duration_seconds': 9999},
            format='json',
        )
        self.assertEqual(res_over.status_code, 400)

        res_neg = self.client.patch(
            '/api/profiles/graduate/video/',
            {'video_duration_seconds': -10},
            format='json',
        )
        self.assertEqual(res_neg.status_code, 400)

        res_ok = self.client.patch(
            '/api/profiles/graduate/video/',
            {'video_duration_seconds': 180},
            format='json',
        )
        self.assertEqual(res_ok.status_code, 200)
        self.assertEqual(res_ok.data['video_duration_seconds'], 180)

    def test_upload_cr_preserves_rejected_status_until_explicit_resubmit(self):
        """P1-6: إبقاء حالة REJECTED عند رفع وثيقة جديدة حتى ترسل الشركة رقم السجل المصحح."""
        import tempfile
        from django.core.files.uploadedfile import SimpleUploadedFile
        from django.test import override_settings
        from profiles.models import Company

        co_user = User.objects.create_user(
            email='rejected_co@manara.edu.ye',
            name='شركة مرفوضة للاختبار',
            role='COMPANY',
            password='CompanyPassword@2026',
            email_verified=True,
            privacy_accepted=True,
        )
        company = Company.objects.create(
            user=co_user,
            company_name='شركة مرفوضة للاختبار',
            commercial_reg='CR-OLD-REJECTED',
            verification_status='REJECTED',
            rejection_reason='الوثيقة غير واضحة',
        )
        co_client = APIClient()
        co_client.force_authenticate(user=co_user)

        with tempfile.TemporaryDirectory() as tmp_media, override_settings(MEDIA_ROOT=tmp_media):
            pdf_file = SimpleUploadedFile(
                'new_cr.pdf',
                b'%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF\n',
                content_type='application/pdf',
            )
            up_res = co_client.post(
                '/api/profiles/company/upload-cr/',
                {'cr_document': pdf_file},
                format='multipart',
            )
            self.assertEqual(up_res.status_code, 200)
            self.assertEqual(up_res.data['verification_status'], 'REJECTED')
            company.refresh_from_db()
            self.assertEqual(company.verification_status, 'REJECTED')
            self.assertIn('/media/cr_docs/', company.cr_document_url)

        sub_res = co_client.post(
            '/api/profiles/company/submit-verification/',
            {'commercial_reg': 'CR-FIXED-2026'},
            format='json',
        )
        self.assertEqual(sub_res.status_code, 200)
        self.assertEqual(sub_res.data['verification_status'], 'PENDING')
        company.refresh_from_db()
        self.assertEqual(company.verification_status, 'PENDING')
        self.assertEqual(company.commercial_reg, 'CR-FIXED-2026')

    def test_p3_graduate_profile_update_enforces_four_part_full_name(self):
        """P3-3أ: فرض الاسم الرباعي عند تحديث full_name عبر /api/profiles/graduate/me/."""
        for short_name in ('أحمد علي', 'أحمد علي صالح', '   '):
            res_bad = self.client.patch(
                '/api/profiles/graduate/me/',
                {'full_name': short_name},
                format='json',
            )
            self.assertEqual(res_bad.status_code, 400)
            self.assertIn('full_name', res_bad.data)

        res_ok = self.client.patch(
            '/api/profiles/graduate/me/',
            {'full_name': 'أحمد   محمد  علي  السالمي'},
            format='json',
        )
        self.assertEqual(res_ok.status_code, 200)
        self.user.refresh_from_db()
        self.profile.refresh_from_db()
        self.assertEqual(self.user.name, 'أحمد محمد علي السالمي')
        self.assertEqual(self.profile.first_name, 'أحمد')
        self.assertEqual(self.profile.last_name, 'محمد علي السالمي')

    def test_company_logo_cloud_storage_readonly_fs_guard_and_500_char_url(self):
        """دعم الرفع السحابي للشعار عبر Supabase، ومنع 500 عند قرص للقراءة فقط، وقبول رابط حتى 500 حرف."""
        from unittest.mock import MagicMock, patch
        from django.core.files.uploadedfile import SimpleUploadedFile
        from django.test import override_settings
        from profiles.models import Company

        co_user = User.objects.create_user(
            email='logo_cloud_co@manara.edu.ye',
            name='شركة الشعار السحابي',
            role='COMPANY',
            password='SecurePassword@2026',
            email_verified=True,
            privacy_accepted=True,
        )
        company = Company.objects.create(
            user=co_user,
            company_name='شركة الشعار السحابي',
            commercial_reg='CR-LOGO-CLOUD-01',
            verification_status='APPROVED',
        )
        co_client = APIClient()
        co_client.force_authenticate(user=co_user)
        png_bytes = b'\x89PNG\r\n\x1a\n' + b'\x00' * 32

        # 1. الرفع السحابي عبر Supabase Storage يحفظ رابط HTTPS دائم دون لمس القرص المحلي
        fake_resp = MagicMock()
        fake_resp.status = 200
        fake_resp.__enter__.return_value = fake_resp
        fake_resp.__exit__.return_value = False

        with override_settings(
            SUPABASE_URL='https://demo.supabase.co',
            SUPABASE_STORAGE_KEY='sb_test_key',
            SUPABASE_ASSETS_BUCKET='videos',
        ), patch('profiles.cloud_storage.urllib.request.urlopen', return_value=fake_resp):
            logo_file = SimpleUploadedFile('logo.png', png_bytes, content_type='image/png')
            res_cloud = co_client.post(
                '/api/profiles/upload/image/',
                {'image': logo_file, 'type': 'logo'},
                format='multipart',
            )
        self.assertEqual(res_cloud.status_code, 201)
        self.assertTrue(
            res_cloud.data['image_url'].startswith(
                'https://demo.supabase.co/storage/v1/object/public/videos/logos/'
            )
        )
        company.refresh_from_db()
        self.assertEqual(company.logo_url, res_cloud.data['image_url'])

        # 2. عند تعذر الكتابة على قرص للقراءة فقط (Vercel بدون مفاتيح سحابة) يعيد 503 لا 500
        with override_settings(
            SUPABASE_URL='',
            SUPABASE_STORAGE_KEY='',
        ), patch(
            'profiles.cloud_storage.default_storage.save',
            side_effect=OSError(30, 'Read-only file system'),
        ):
            logo_file_ro = SimpleUploadedFile('logo2.png', png_bytes, content_type='image/png')
            res_ro = co_client.post(
                '/api/profiles/upload/image/',
                {'image': logo_file_ro, 'type': 'logo'},
                format='multipart',
            )
        self.assertEqual(res_ro.status_code, 503)
        self.assertIn('Supabase Storage', res_ro.data.get('error', ''))

        # 3. قبول رابط JSON بطول 320 حرفاً (أكبر من 255 وأقل من 500)
        long_url = 'https://cdn.manarah.ye/logos/' + ('a' * 280) + '.png'
        res_long = co_client.post(
            '/api/profiles/upload/image/',
            {'image_url': long_url, 'type': 'logo'},
            format='json',
        )
        self.assertEqual(res_long.status_code, 201)
        company.refresh_from_db()
        self.assertEqual(company.logo_url, long_url)

    def test_profile_image_max_length_500_and_delete_permissions(self):
        """التحقق من توسعة profile_image إلى 500 حرف ودعم DELETE لإزالة الصورة والشعار مع حماية الدور."""
        from django.contrib.auth import get_user_model
        from rest_framework.test import APIClient
        from profiles.models import Company, GraduateProfile

        self.assertEqual(GraduateProfile._meta.get_field('profile_image').max_length, 500)

        User = get_user_model()
        grad_user = User.objects.create_user(
            email='del_grad@manara.ye',
            name='سالم محمد علي صالح',
            password='Password123!',
            role='GRADUATE',
            email_verified=True,
        )
        grad_profile = GraduateProfile.objects.create(user=grad_user)

        comp_user = User.objects.create_user(
            email='del_comp@manara.ye',
            name='شركة إزالة الشعار',
            password='Password123!',
            role='COMPANY',
            email_verified=True,
        )
        company = Company.objects.create(
            user=comp_user,
            company_name='شركة النور',
            commercial_reg='CR-DEL-001',
            verification_status='APPROVED',
            logo_url='https://cdn.manarah.ye/logos/sample.png',
        )

        grad_client = APIClient()
        grad_client.force_authenticate(user=grad_user)
        comp_client = APIClient()
        comp_client.force_authenticate(user=comp_user)

        # 1. قبول رابط profile_image بطول > 255 وأقل من 500 حرف
        long_avatar_url = 'https://cdn.manarah.ye/profiles/' + ('p' * 280) + '.webp'
        res_save = grad_client.post(
            '/api/profiles/upload/image/',
            {'image_url': long_avatar_url, 'type': 'profile'},
            format='json',
        )
        self.assertEqual(res_save.status_code, 201)
        grad_profile.refresh_from_db()
        self.assertEqual(grad_profile.profile_image, long_avatar_url)

        # 2. منع الشركة من حذف صورة خريج بـ 403 ومنع الخريج من حذف شعار شركة بـ 403
        self.assertEqual(
            comp_client.delete('/api/profiles/upload/image/?type=profile').status_code,
            403,
        )
        self.assertEqual(
            grad_client.delete('/api/profiles/upload/image/?type=logo').status_code,
            403,
        )

        # 3. نوع غير مدعوم يرجع 400
        self.assertEqual(
            grad_client.delete('/api/profiles/upload/image/?type=invalid').status_code,
            400,
        )

        # 4. حذف الصورة الشخصية بنجاح
        res_del_grad = grad_client.delete('/api/profiles/upload/image/?type=profile')
        self.assertEqual(res_del_grad.status_code, 200)
        self.assertEqual(res_del_grad.data.get('image_url'), '')
        grad_profile.refresh_from_db()
        self.assertEqual(grad_profile.profile_image, '')

        # 5. حذف شعار الشركة بنجاح
        res_del_comp = comp_client.delete('/api/profiles/upload/image/?type=logo')
        self.assertEqual(res_del_comp.status_code, 200)
        self.assertEqual(res_del_comp.data.get('image_url'), '')
        company.refresh_from_db()
        self.assertEqual(company.logo_url, '')

    def test_migration_0011_experience_months_column_expanded_lengths_and_dedup(self):
        """التحقق من Migration 0011: عمود experience_months المزامن وتوسعة الأطوال ودمج المهارات المكررة."""
        from io import StringIO
        from django.contrib.auth import get_user_model
        from django.core.management import call_command
        from profiles.models import (
            Experience,
            GraduateProfile,
            GraduateSkill,
            Major,
            Project,
            Qualification,
            Skill,
            SkillAlias,
        )

        # 1. التحقق من توسعة max_length للحقول السبعة في النماذج
        self.assertEqual(GraduateProfile._meta.get_field('github_url').max_length, 500)
        self.assertEqual(Project._meta.get_field('github_url').max_length, 500)
        self.assertEqual(Project._meta.get_field('project_url').max_length, 500)
        self.assertEqual(Project._meta.get_field('technologies').max_length, 300)
        self.assertEqual(Qualification._meta.get_field('university').max_length, 200)
        self.assertEqual(Experience._meta.get_field('job_title').max_length, 150)
        self.assertEqual(Experience._meta.get_field('company_name').max_length, 150)
        self.assertEqual(Major._meta.get_field('major_name').max_length, 120)
        self.assertEqual(Major._meta.get_field('college').max_length, 120)

        User = get_user_model()
        u = User.objects.create_user(
            email='m0011_grad@manara.ye',
            name='خالد علي محمد السالم',
            password='Password123!',
            role='GRADUATE',
            email_verified=True,
        )
        long_gh = 'https://github.com/manarah/' + ('r' * 240)
        gp = GraduateProfile.objects.create(
            user=u,
            years_of_experience='12 أشهر',
            github_url=long_gh,
        )
        gp.refresh_from_db()
        self.assertEqual(gp.experience_months, 12)
        self.assertTrue(GraduateProfile.objects.filter(pk=gp.pk, experience_months__gte=12).exists())

        # إضافة تدريب 6 أشهر يرفع experience_months تلقائياً إلى 18 في القاعدة
        exp = Experience.objects.create(
            graduate=gp,
            job_title='م' * 130,
            company_name='ش' * 130,
            experience_type='INTERNSHIP',
            duration_months=6,
        )
        gp.refresh_from_db()
        self.assertEqual(gp.experience_months, 18)

        # حذف التدريب يعيد experience_months إلى 12 تلقائياً
        exp.delete()
        gp.refresh_from_db()
        self.assertEqual(gp.experience_months, 12)

        # اختبار أمر deduplicate_skills في دمج مهارة مكررة مع مترادفها
        canon = Skill.objects.create(name='CanonicalFrameworkX', category='TECHNICAL')
        dup = Skill.objects.create(name='AliasFrameworkX', category='TECHNICAL')
        SkillAlias.objects.create(skill=canon, alias_name='AliasFrameworkX')
        GraduateSkill.objects.create(profile=gp, skill=dup, proficiency_level='EXPERT')

        out = StringIO()
        call_command('deduplicate_skills', stdout=out)
        self.assertFalse(Skill.objects.filter(pk=dup.pk).exists())
        self.assertTrue(
            GraduateSkill.objects.filter(profile=gp, skill=canon, proficiency_level='EXPERT').exists()
        )





