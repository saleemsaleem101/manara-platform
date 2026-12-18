from django.test import TestCase
from rest_framework.test import APIClient
from rest_framework.authtoken.models import Token
from accounts.models import User
from profiles.models import GraduateProfile


class AccountsSprint1TestCase(TestCase):
    """
    حزمة اختبارات التحقق الشاملة لـ Sprint 1 - إدارة الحسابات والمصادقة (US-01 / MNRA-12 / MNRA-14 / MNRA-15).
    مطابقة تماماً لحالات الاختبار المحددة في بطاقات Jira:
    - MNRA-49: TC-01 إلى TC-06 (إنشاء حساب خريج)
    - MNRA-56: TC-LOGIN-01 إلى TC-LOGIN-06 (تسجيل الدخول)
    - MNRA-61: TC-LOGOUT-01 إلى TC-LOGOUT-04 (تسجيل الخروج وحماية الجلسة)
    """

    def setUp(self):
        from django.core.cache import cache

        cache.clear()
        self.client = APIClient()

    # =========================================================================
    # MNRA-49: حالات اختبار إنشاء حساب الخريج (TC-01 إلى TC-06)
    # =========================================================================

    def test_tc_01_graduate_registration_success(self):
        """TC-01: إنشاء حساب خريج جديد ببيانات صحيحة واسم رباعي والتأكد من إنشاء الحساب والملف المهني وتوليد OTP."""
        payload = {
            "name": "سليم شايف علي سليمان",
            "email": "salim_test@manara.edu.ye",
            "phone": "+967 770 000 001",
            "role": "GRADUATE",
            "university": "جامعة صنعاء",
            "major": "علوم الحاسوب",
            "password": "SecurePassword@2026",
            "privacy_accepted": True,
        }
        response = self.client.post("/api/auth/register/", payload)
        self.assertEqual(response.status_code, 201)
        self.assertNotIn("token", response.data)
        self.assertTrue(response.data.get("requires_verification"))
        self.assertTrue(User.objects.filter(email=payload["email"]).exists())
        user = User.objects.get(email=payload["email"])
        self.assertEqual(len(user.otp_code), 64)
        otp = user.get_verification_code()
        self.assertEqual(len(otp), 6)
        self.assertNotEqual(user.otp_code, otp)
        self.assertEqual(user.role, "GRADUATE")
        self.assertFalse(user.email_verified)
        self.assertTrue(GraduateProfile.objects.filter(user=user).exists())
        profile = GraduateProfile.objects.get(user=user)
        self.assertEqual(profile.first_name, "سليم")
        self.assertEqual(profile.last_name, "شايف علي سليمان")

    def test_tc_01b_name_less_than_four_parts_rejected(self):
        """التحقق من رفض التسجيل إذا كان الاسم أقل من رباعي (اسمان أو ثلاثة فقط)."""
        # تجربة اسم ثنائي
        payload_two_words = {
            "name": "سليم شايف",
            "email": "two_names@manara.edu.ye",
            "role": "GRADUATE",
            "password": "SecurePassword@2026",
            "privacy_accepted": True,
        }
        response_two = self.client.post("/api/auth/register/", payload_two_words)
        self.assertEqual(response_two.status_code, 400)
        self.assertIn("name", response_two.data)
        self.assertIn("الرباعي", str(response_two.data["name"]))

        # تجربة اسم ثلاثي
        payload_three_words = {
            "name": "سليم شايف سليمان",
            "email": "three_names@manara.edu.ye",
            "role": "GRADUATE",
            "password": "SecurePassword@2026",
            "privacy_accepted": True,
        }
        response_three = self.client.post("/api/auth/register/", payload_three_words)
        self.assertEqual(response_three.status_code, 400)
        self.assertIn("name", response_three.data)
        self.assertIn("الرباعي", str(response_three.data["name"]))

    def test_tc_02_invalid_email_format_rejected(self):
        """TC-02: إدخال بريد إلكتروني بصيغة غير صحيحة ورفض التسجيل."""
        payload = {
            "name": "مستخدم تجريبي أحمد علي",
            "email": "invalid-email-format",
            "role": "GRADUATE",
            "password": "SecurePassword@2026",
            "privacy_accepted": True,
        }
        response = self.client.post("/api/auth/register/", payload)
        self.assertEqual(response.status_code, 400)
        self.assertIn("email", response.data)

    def test_tc_03_duplicate_email_rejected(self):
        """TC-03: استخدام بريد إلكتروني مسجل مسبقاً ومنع تكرار الحساب برسالة توضيحية."""
        User.objects.create_user(
            email="existing@manara.edu.ye",
            name="Existing User First Last",
            role="GRADUATE",
            password="SecurePassword@2026",
        )
        payload = {
            "name": "Second User Full Name",
            "email": "existing@manara.edu.ye",
            "role": "GRADUATE",
            "password": "SecurePassword@2026",
            "privacy_accepted": True,
        }
        response = self.client.post("/api/auth/register/", payload)
        self.assertEqual(response.status_code, 400)
        self.assertIn("email", response.data)

    def test_tc_04_weak_or_short_password_rejected(self):
        """TC-04: إدخال كلمة مرور ضعيفة أو قصيرة ومنع التسجيل وفق معايير الأمان."""
        payload = {
            "name": "مستخدم كلمة قصيرة أحمد",
            "email": "short_pass@manara.edu.ye",
            "role": "GRADUATE",
            "password": "123",  # قصيرة جداً
            "privacy_accepted": True,
        }
        response = self.client.post("/api/auth/register/", payload)
        self.assertEqual(response.status_code, 400)
        self.assertIn("password", response.data)

    def test_tc_05_missing_required_fields_rejected(self):
        """TC-05: ترك حقل إلزامي فارغاً (كالاسم أو البريد) ومنع الإرسال مع تحديد الحقل."""
        payload = {
            "name": "",
            "email": "empty_name@manara.edu.ye",
            "role": "GRADUATE",
            "password": "SecurePassword@2026",
            "privacy_accepted": True,
        }
        response = self.client.post("/api/auth/register/", payload)
        self.assertEqual(response.status_code, 400)
        self.assertIn("name", response.data)

    def test_tc_06_account_role_validation(self):
        """TC-06: التحقق من نوع الحساب وضمان تسجيله بصلاحيات مصرحة فقط ورفض أي صلاحية غير مصرحة كـ ADMIN."""
        payload = {
            "name": "محاولة تسجيل مدير أحمد علي صالح",
            "email": "company_attempt@manara.edu.ye",
            "role": "ADMIN",
            "password": "SecurePassword@2026",
            "privacy_accepted": True,
        }
        response = self.client.post("/api/auth/register/", payload)
        self.assertEqual(response.status_code, 400)
        self.assertIn("role", response.data)

    # =========================================================================
    # MNRA-56: حالات اختبار تسجيل الدخول (TC-LOGIN-01 إلى TC-LOGIN-06)
    # =========================================================================

    def test_tc_login_01_login_success(self):
        """TC-LOGIN-01: تسجيل الدخول ببيانات اعتماد صحيحة وحساب مؤكد البريد والحصول على التوكن."""
        user = User.objects.create_user(
            email="verified_user@manara.edu.ye",
            name="مستخدم موثق",
            role="GRADUATE",
            password="SecurePassword@2026",
        )
        user.verify_email()

        response = self.client.post("/api/auth/login/", {
            "email": "verified_user@manara.edu.ye",
            "password": "SecurePassword@2026",
        })
        self.assertEqual(response.status_code, 200)
        self.assertIn("token", response.data)
        self.assertEqual(response.data["user"]["email"], "verified_user@manara.edu.ye")

    def test_tc_login_02_unregistered_email_rejected(self):
        """TC-LOGIN-02: محاولة تسجيل الدخول ببريد غير مسجل إطلاقاً ورفض الطلب."""
        response = self.client.post("/api/auth/login/", {
            "email": "not_found@manara.edu.ye",
            "password": "SecurePassword@2026",
        })
        self.assertEqual(response.status_code, 401)
        self.assertIn("error", response.data)

    def test_tc_login_03_incorrect_password_rejected(self):
        """TC-LOGIN-03: إدخال كلمة مرور خاطئة لحساب مسجل ورفض الطلب."""
        user = User.objects.create_user(
            email="valid_user@manara.edu.ye",
            name="مستخدم صحيح",
            role="GRADUATE",
            password="CorrectPassword@2026",
        )
        user.verify_email()

        response = self.client.post("/api/auth/login/", {
            "email": "valid_user@manara.edu.ye",
            "password": "WrongPassword@2026",
        })
        self.assertEqual(response.status_code, 401)
        self.assertIn("error", response.data)

    def test_tc_login_04_empty_credentials_rejected(self):
        """TC-LOGIN-04: ترك أحد حقلي الدخول فارغاً ورفض الطلب بـ 400 Bad Request."""
        response = self.client.post("/api/auth/login/", {
            "email": "",
            "password": "",
        })
        self.assertEqual(response.status_code, 400)
        self.assertIn("error", response.data)

    def test_tc_login_05_unverified_email_requires_verification(self):
        """TC-LOGIN-05: محاولة تسجيل الدخول بحساب لم يؤكد بريده الإلكتروني ومنعه بـ 403 مع طلب التفعيل."""
        User.objects.create_user(
            email="unverified_login@manara.edu.ye",
            name="مستخدم غير مفعل",
            role="GRADUATE",
            password="SecurePassword@2026",
        )
        response = self.client.post("/api/auth/login/", {
            "email": "unverified_login@manara.edu.ye",
            "password": "SecurePassword@2026",
        })
        self.assertEqual(response.status_code, 403)
        self.assertFalse(response.data.get("email_verified", True))

    def test_tc_login_06_verify_email_otp_and_login(self):
        """TC-LOGIN-06: تفعيل الحساب برمز OTP الرقمي الصحيح ثم الدخول بنجاح."""
        user = User.objects.create_user(
            email="otp_target@manara.edu.ye",
            name="مستهدف التفعيل",
            role="GRADUATE",
            password="SecurePassword@2026",
        )
        otp = user.get_verification_code()
        verify_res = self.client.post("/api/auth/verify-email/", {
            "email": "otp_target@manara.edu.ye",
            "code": otp,
        })
        self.assertEqual(verify_res.status_code, 200)
        self.assertTrue(verify_res.data["email_verified"])

        # تسجيل الدخول بعد التفعيل
        login_res = self.client.post("/api/auth/login/", {
            "email": "otp_target@manara.edu.ye",
            "password": "SecurePassword@2026",
        })
        self.assertEqual(login_res.status_code, 200)

    def test_tc_resend_otp_success(self):
        """التحقق من إمكانية طلب إعادة إرسال رمز OTP لحساب غير مفعل بنجاح."""
        User.objects.create_user(
            email="resend_target@manara.edu.ye",
            name="مستهدف إعادة الإرسال علي",
            role="GRADUATE",
            password="SecurePassword@2026",
        )
        response = self.client.post("/api/auth/resend-otp/", {
            "email": "resend_target@manara.edu.ye",
        })
        self.assertEqual(response.status_code, 200)
        self.assertIn("message", response.data)

    # =========================================================================
    # MNRA-61: حالات اختبار تسجيل الخروج (TC-LOGOUT-01 إلى TC-LOGOUT-04)
    # =========================================================================

    def test_tc_logout_01_and_02_logout_revokes_token(self):
        """TC-LOGOUT-01 & 02: ضغط تسجيل الخروج يحذف التوكن ويمنع الوصول للصفحات المحمية."""
        user = User.objects.create_user(
            email="logout_test@manara.edu.ye",
            name="مستخدم خروج",
            role="GRADUATE",
            password="SecurePassword@2026",
        )
        user.verify_email()
        token, _ = Token.objects.get_or_create(user=user)

        self.client.credentials(HTTP_AUTHORIZATION=f"Token {token.key}")
        # تسجيل الخروج
        logout_res = self.client.post("/api/auth/logout/")
        self.assertEqual(logout_res.status_code, 200)
        self.assertFalse(Token.objects.filter(user=user).exists())

        # محاولة طلب صفحة محمية بالتوكن القديم
        protected_res = self.client.get("/api/profiles/graduate/me/")
        self.assertEqual(protected_res.status_code, 401)

    def test_tc_logout_03_and_04_logout_unauthenticated_safe(self):
        """TC-LOGOUT-03 & 04: محاولة استدعاء تسجيل الخروج بدون جلسة أو توكن صالح لا تعطل النظام وتطلب المصادقة."""
        self.client.credentials()  # مسح أي ترويسة
        res = self.client.post("/api/auth/logout/")
        self.assertEqual(res.status_code, 401)

    # =========================================================================
    # استعادة كلمة المرور (Password Reset Request & Confirm)
    # =========================================================================

    def test_password_reset_request_and_confirm_flow(self):
        """اختبار دورة استعادة كلمة المرور بالكامل بالرمز الحقيقي المرسل بالبريد ومنع إعادة استخدامه."""
        import re
        from django.core import mail

        user = User.objects.create_user(
            email="reset_target@manara.edu.ye",
            name="مستهدف الاستعادة",
            role="GRADUATE",
            password="OldPassword@2026",
        )
        user.verify_email()

        # 1. طلب استعادة كلمة المرور واستخراج الرمز الفعلي من البريد
        mail.outbox.clear()
        req_res = self.client.post("/api/auth/password-reset-request/", {
            "email": "reset_target@manara.edu.ye",
        })
        self.assertEqual(req_res.status_code, 200)
        self.assertEqual(len(mail.outbox), 1)
        match = re.search(r"token=([^\s]+)", mail.outbox[-1].body)
        self.assertIsNotNone(match)
        token = match.group(1)

        # 2. تأكيد وتعيين كلمة المرور الجديدة
        confirm_res = self.client.post("/api/auth/password-reset-confirm/", {
            "token": token,
            "new_password": "NewSecurePassword@2026",
        })
        self.assertEqual(confirm_res.status_code, 200)

        # 3. منع إعادة استخدام نفس الرمز مرة أخرى (P0-1)
        replay_res = self.client.post("/api/auth/password-reset-confirm/", {
            "token": token,
            "new_password": "ReplayedPassword@2026",
        })
        self.assertEqual(replay_res.status_code, 400)

        # 4. تسجيل الدخول بكلمة المرور الجديدة للتأكد
        login_res = self.client.post("/api/auth/login/", {
            "email": "reset_target@manara.edu.ye",
            "password": "NewSecurePassword@2026",
        })
        self.assertEqual(login_res.status_code, 200)
        self.assertIn("token", login_res.data)

    def test_password_reset_confirm_invalid_token_rejected(self):
        """محاولة إعادة تعيين كلمة المرور بتوكن مزور أو غير صالح ورفض الطلب."""
        confirm_res = self.client.post("/api/auth/password-reset-confirm/", {
            "token": "fake_invalid_token_123",
            "new_password": "NewSecurePassword@2026",
        })
        self.assertEqual(confirm_res.status_code, 400)
        self.assertIn("error", confirm_res.data)

    def test_graduate_registration_persists_university_and_major_fr01(self):
        """FR-01: حفظ الجامعة والتخصص مباشرة في GraduateProfile عند تسجيل الخريج."""
        res = self.client.post("/api/auth/register/", {
            "name": "سالم عبد الله المهندس",
            "email": "salem_uni@manara.edu.ye",
            "password": "StrongPassword@2026",
            "role": "GRADUATE",
            "university": "جامعة صنعاء",
            "major": "هندسة البرمجيات",
            "privacy_accepted": True,
        })
        self.assertEqual(res.status_code, 201)
        user = User.objects.get(email="salem_uni@manara.edu.ye")
        self.assertEqual(user.graduate_profile.university, "جامعة صنعاء")
        self.assertEqual(user.graduate_profile.specialization, "هندسة البرمجيات")
        self.assertEqual(user.graduate_profile.major, "هندسة البرمجيات")

    def test_admin_user_creates_companion_administrator_record(self):
        """التحقق من مزامنة جدول administrators الرفيق عند إنشاء حساب مدير نظام (ERD الشكل 3-9)."""
        from accounts.models import Administrator

        admin = User.objects.create_user(
            email="sysadmin_erd@manara.edu.ye",
            name="مدير النظام الجديد",
            role="ADMIN",
            password="AdminPassword@2026",
        )
        self.assertTrue(Administrator.objects.filter(user=admin).exists())

    def test_otp_expires_after_10_minutes_and_resend_refreshes_fr26(self):
        """FR-26: انتهاء صلاحية رمز OTP بعد 10 دقائق وتوليد رمز جديد عند إعادة الإرسال."""
        from datetime import timedelta
        from django.utils import timezone

        user = User.objects.create_user(
            email="otp_expiry@manara.edu.ye",
            name="مستخدم صلاحية الرمز",
            role="GRADUATE",
            password="SecurePassword@2026",
        )
        self.assertEqual(user.OTP_EXPIRY_SECONDS, 600)
        expired_otp = user.get_verification_code()

        # الرجوع بالزمن إلى ما قبل 11 دقيقة
        user.otp_created_at = timezone.now() - timedelta(minutes=11)
        user.save(update_fields=["otp_created_at"])

        expired_res = self.client.post("/api/auth/verify-email/", {
            "email": user.email,
            "code": expired_otp,
        })
        self.assertEqual(expired_res.status_code, 400)
        self.assertEqual(expired_res.data.get("code"), "OTP_EXPIRED")

        # إعادة الإرسال تولد رمزاً صالحاً جديداً وتُرسله بالبريد
        import re
        from django.core import mail

        mail.outbox.clear()
        resend_res = self.client.post("/api/auth/resend-otp/", {"email": user.email})
        self.assertEqual(resend_res.status_code, 200)
        self.assertTrue(resend_res.data.get("email_sent"))
        user.refresh_from_db()
        self.assertFalse(user.is_otp_expired())

        self.assertEqual(len(mail.outbox), 1)
        otp_match = re.search(r'code=(\d{6})', mail.outbox[0].body)
        self.assertIsNotNone(otp_match)
        fresh_otp = otp_match.group(1)

        ok_res = self.client.post("/api/auth/verify-email/", {
            "email": user.email,
            "code": fresh_otp,
        })
        self.assertEqual(ok_res.status_code, 200)
        self.assertTrue(ok_res.data.get("email_verified"))

    def test_password_reset_ttl_is_unified_30_minutes_fr25(self):
        """FR-25: توحيد مدة صلاحية استعادة كلمة المرور على 30 دقيقة (1800 ثانية)."""
        from unittest.mock import patch
        from django.core.signing import SignatureExpired
        from accounts.views import PASSWORD_RESET_MAX_AGE_SECONDS

        self.assertEqual(PASSWORD_RESET_MAX_AGE_SECONDS, 1800)
        with patch("accounts.views.TimestampSigner.unsign", side_effect=SignatureExpired("expired")):
            res = self.client.post("/api/auth/password-reset-confirm/", {
                "token": "1:test@manara.edu.ye:sig",
                "new_password": "NewSecurePassword@2026",
            })
        self.assertEqual(res.status_code, 400)
        self.assertIn("انتهت صلاحية", res.data.get("error", ""))

    def test_change_password_success_rotates_token_and_rejects_invalid(self):
        """المرحلة 3/5: تغيير كلمة المرور للمستخدم المسجّل مع تدوير التوكن ورفض المدخلات الخاطئة."""
        user = User.objects.create_user(
            email="changepwd@manara.edu.ye",
            name="طالب تغيير كلمة المرور",
            role="GRADUATE",
            password="OldPassword@2026",
            email_verified=True,
        )
        GraduateProfile.objects.create(user=user, specialization="علوم الحاسوب")
        old_token = Token.objects.create(user=user)
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {old_token.key}")

        wrong_old = self.client.post("/api/auth/change-password/", {
            "current_password": "WrongOldPassword@2026",
            "new_password": "NewPassword@2026",
            "confirm_password": "NewPassword@2026",
        }, format="json")
        self.assertEqual(wrong_old.status_code, 400)

        mismatch = self.client.post("/api/auth/change-password/", {
            "current_password": "OldPassword@2026",
            "new_password": "NewPassword@2026",
            "confirm_password": "DifferentPassword@2026",
        }, format="json")
        self.assertEqual(mismatch.status_code, 400)

        same_pwd = self.client.post("/api/auth/change-password/", {
            "current_password": "OldPassword@2026",
            "new_password": "OldPassword@2026",
            "confirm_password": "OldPassword@2026",
        }, format="json")
        self.assertEqual(same_pwd.status_code, 400)

        ok_res = self.client.post("/api/auth/change-password/", {
            "current_password": "OldPassword@2026",
            "new_password": "NewStrongPass@2026",
            "confirm_password": "NewStrongPass@2026",
        }, format="json")
        self.assertEqual(ok_res.status_code, 200)
        new_token_key = ok_res.data.get("token")
        self.assertTrue(new_token_key)
        self.assertNotEqual(new_token_key, old_token.key)

        # التوكن القديم لم يعد صالحاً
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {old_token.key}")
        self.assertEqual(self.client.get("/api/profiles/graduate/me/").status_code, 401)

        # التوكن الجديد يعمل وتسجيل الدخول بكلمة المرور الجديدة ينجح
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {new_token_key}")
        self.assertEqual(self.client.get("/api/profiles/graduate/me/").status_code, 200)

        self.client.credentials()
        login_res = self.client.post("/api/auth/login/", {
            "email": "changepwd@manara.edu.ye",
            "password": "NewStrongPass@2026",
        }, format="json")
        self.assertEqual(login_res.status_code, 200)

    def test_phase3_privacy_consent_accepted_and_rejected(self):
        """المرحلة 3 (5.4.3): رفض privacy_accepted=False وحفظ موافقة الخصوصية وتاريخها عند True."""
        bad = self.client.post("/api/auth/register/", {
            "name": "سالم شايف علي سليمان",
            "email": "privacy_fail@manara.edu.ye",
            "role": "GRADUATE",
            "password": "SecurePassword@2026",
            "privacy_accepted": False,
        }, format="json")
        self.assertEqual(bad.status_code, 400)
        self.assertIn("privacy_accepted", bad.data)

        ok = self.client.post("/api/auth/register/", {
            "name": "سالم شايف علي سليمان",
            "email": "privacy_ok@manara.edu.ye",
            "role": "GRADUATE",
            "university": "جامعة صنعاء",
            "major": "هندسة البرمجيات",
            "password": "SecurePassword@2026",
            "privacy_accepted": True,
        }, format="json")
        self.assertEqual(ok.status_code, 201)
        u = User.objects.get(email="privacy_ok@manara.edu.ye")
        self.assertTrue(u.privacy_accepted)
        self.assertIsNotNone(u.privacy_accepted_at)

    def test_security_register_requires_privacy_and_withholds_token_before_otp(self):
        """إلزامية privacy_accepted ومنع إصدار Token قبل OTP مع دعم رفع السجل التجاري أثناء التسجيل."""
        import tempfile
        from django.core.files.uploadedfile import SimpleUploadedFile
        from django.test import override_settings

        # 1. غياب privacy_accepted بالكامل يرفض التسجيل
        omitted = self.client.post("/api/auth/register/", {
            "name": "خريج اختبار الصلاحية أحمد",
            "email": "no_privacy_key@manara.edu.ye",
            "role": "GRADUATE",
            "password": "SecurePassword@2026",
        }, format="json")
        self.assertEqual(omitted.status_code, 400)
        self.assertIn("privacy_accepted", omitted.data)

        # 2. التسجيل الناجح لا يصدر Token قبل OTP
        grad_res = self.client.post("/api/auth/register/", {
            "name": "خريج اختبار توكن أحمد",
            "email": "no_pretoken@manara.edu.ye",
            "role": "GRADUATE",
            "university": "جامعة صنعاء",
            "major": "تقنية المعلومات",
            "password": "SecurePassword@2026",
            "privacy_accepted": True,
        }, format="json")
        self.assertEqual(grad_res.status_code, 201)
        self.assertNotIn("token", grad_res.data)
        self.assertTrue(grad_res.data.get("requires_verification"))
        u = User.objects.get(email="no_pretoken@manara.edu.ye")
        self.assertFalse(Token.objects.filter(user=u).exists())

        # 3. تسجيل شركة مع ملف السجل التجاري مباشرة بدون توكن مسبق
        with tempfile.TemporaryDirectory() as tmp_media, override_settings(MEDIA_ROOT=tmp_media):
            pdf_file = SimpleUploadedFile("cr.pdf", b"%PDF-1.4\n%%EOF", content_type="application/pdf")
            comp_res = self.client.post("/api/auth/register/", {
                "name": "مدير شركة النور",
                "email": "comp_nopretoken@manara.edu.ye",
                "phone": "777000111",
                "role": "COMPANY",
                "company_name": "شركة النور للتقنية",
                "commercial_reg": "CR-112233",
                "industry": "تقنية",
                "location": "صنعاء",
                "password": "SecurePassword@2026",
                "privacy_accepted": "true",
                "cr_document": pdf_file,
            }, format="multipart")
            self.assertEqual(comp_res.status_code, 201)
            self.assertNotIn("token", comp_res.data)
            comp_user = User.objects.get(email="comp_nopretoken@manara.edu.ye")
            self.assertTrue(bool(comp_user.company_profile.cr_document_url))

    def test_security_login_blocks_inactive_and_password_reset_validates_origin(self):
        """منع دخول المستخدم المعطل (is_active=False) وحماية رابط الاستعادة من حقن Origin."""
        from django.core import mail
        from django.test import override_settings

        inactive = User.objects.create_user(
            email="disabled_user@manara.edu.ye",
            name="مستخدم معطل أحمد علي",
            role="GRADUATE",
            password="SecurePassword@2026",
            email_verified=True,
            privacy_accepted=True,
        )
        inactive.is_active = False
        inactive.save(update_fields=["is_active"])

        # تجربة الدخول بالبريد بصيغة مختلفة الأحرف (يصل للخطوة 4 سابقاً)
        login_res = self.client.post("/api/auth/login/", {
            "email": "DISABLED_USER@manara.edu.ye",
            "password": "SecurePassword@2026",
        }, format="json")
        self.assertEqual(login_res.status_code, 403)
        self.assertNotIn("token", login_res.data)

        active = User.objects.create_user(
            email="origin_check@manara.edu.ye",
            name="مستخدم فحص النطاق علي",
            role="GRADUATE",
            password="SecurePassword@2026",
            email_verified=True,
            privacy_accepted=True,
        )
        with override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend", DEBUG=False):
            mail.outbox.clear()
            reset_res = self.client.post(
                "/api/auth/password-reset-request/",
                {"email": active.email},
                format="json",
                HTTP_ORIGIN="https://evil-phish.example.org",
            )
            self.assertEqual(reset_res.status_code, 200)
            self.assertEqual(len(mail.outbox), 1)
            body = mail.outbox[0].body
            self.assertNotIn("evil-phish.example.org", body)
            self.assertIn("https://manarah-platform.vercel.app/password-reset", body)

    def test_security_verify_email_already_verified_never_leaks_token(self):
        """منع تسريب Token أو بيانات مستخدم عند طلب /api/auth/verify-email/ لحساب مفعل مسبقاً."""
        admin_user = User.objects.create_user(
            email="admin_noleak@manara.edu.ye",
            name="مدير منصة منارة",
            role="ADMIN",
            password="AdminPassword@2026",
            email_verified=True,
            privacy_accepted=True,
        )
        grad_user = User.objects.create_user(
            email="grad_noleak@manara.edu.ye",
            name="خريج مفعل مسبقاً",
            role="GRADUATE",
            password="SecurePassword@2026",
            email_verified=True,
            privacy_accepted=True,
        )

        # محاولة بدون كلمة مرور أو رمز على حساب الأدمن
        admin_res = self.client.post("/api/auth/verify-email/", {"email": admin_user.email}, format="json")
        self.assertEqual(admin_res.status_code, 200)
        self.assertTrue(admin_res.data.get("email_verified"))
        self.assertNotIn("token", admin_res.data)
        self.assertNotIn("user", admin_res.data)
        self.assertFalse(Token.objects.filter(user=admin_user).exists())

        # محاولة أخرى مع رمز عشوائي على حساب الخريج المفعل
        grad_res = self.client.post(
            "/api/auth/verify-email/",
            {"email": grad_user.email, "code": "000000"},
            format="json",
        )
        self.assertEqual(grad_res.status_code, 200)
        self.assertTrue(grad_res.data.get("email_verified"))
        self.assertNotIn("token", grad_res.data)
        self.assertNotIn("user", grad_res.data)
        self.assertFalse(Token.objects.filter(user=grad_user).exists())

        # التفعيل الأول لحساب جديد ما زال يصدر token، بينما المحاولة الثانية لا تصدره
        fresh_user = User.objects.create_user(
            email="fresh_verify@manara.edu.ye",
            name="مستخدم جديد للتفعيل",
            role="GRADUATE",
            password="SecurePassword@2026",
            privacy_accepted=True,
        )
        otp = fresh_user.get_verification_code()
        first_res = self.client.post(
            "/api/auth/verify-email/",
            {"email": fresh_user.email, "code": otp},
            format="json",
        )
        self.assertEqual(first_res.status_code, 200)
        self.assertIn("token", first_res.data)
        self.assertIn("user", first_res.data)

        second_res = self.client.post("/api/auth/verify-email/", {"email": fresh_user.email}, format="json")
        self.assertEqual(second_res.status_code, 200)
        self.assertNotIn("token", second_res.data)
        self.assertNotIn("user", second_res.data)

    def test_resolve_secret_key_enforces_env_in_production(self):
        """التحقق من رفض غياب SECRET_KEY في الإنتاج وتوليده عشوائياً فقط أثناء التطوير أو الاختبار."""
        from pathlib import Path
        from unittest.mock import patch
        from django.core.exceptions import ImproperlyConfigured
        from manara_backend import settings as project_settings

        settings_source = Path(project_settings.__file__).read_text(encoding="utf-8")
        self.assertNotIn("django-insecure-", settings_source)

        # 1. غياب SECRET_KEY مع DEBUG=False خارج الاختبارات يرفع ImproperlyConfigured
        with patch("manara_backend.settings.config", return_value=""), self.assertRaises(ImproperlyConfigured):
            project_settings._resolve_secret_key(
                debug=False,
                argv=["manage.py", "runserver"],
            )

        with self.assertRaises(ImproperlyConfigured):
            project_settings._resolve_secret_key(
                debug=False,
                raw_key="   ",
                argv=["gunicorn", "manara_backend.wsgi"],
            )

        # 2. وجود قيمة مهيأة يعتمدها مباشرة حتى في الإنتاج
        configured = project_settings._resolve_secret_key(
            debug=False,
            raw_key="prod-strong-random-key-value",
            argv=["gunicorn", "manara_backend.wsgi"],
        )
        self.assertEqual(configured, "prod-strong-random-key-value")

        # 3. في وضع DEBUG=True أو تشغيل الاختبار تُولَّد قيمة عشوائية مؤقتة في الذاكرة
        dev_key_1 = project_settings._resolve_secret_key(
            debug=True,
            raw_key="",
            argv=["manage.py", "runserver"],
        )
        dev_key_2 = project_settings._resolve_secret_key(
            debug=True,
            raw_key="",
            argv=["manage.py", "runserver"],
        )
        self.assertGreaterEqual(len(dev_key_1), 32)
        self.assertNotEqual(dev_key_1, dev_key_2)

        test_key = project_settings._resolve_secret_key(
            debug=False,
            raw_key="",
            argv=["manage.py", "test"],
        )
        self.assertGreaterEqual(len(test_key), 32)

    def test_otp_hashed_attempts_lock_throttle_and_smtp_failure_reporting(self):
        """تجزئة OTP في DB وقفل الرمز بعد 5 محاولات وتقييد المعدل وكشف فشل SMTP صراحة."""
        from unittest.mock import patch
        from django.core.cache import cache

        user = User.objects.create_user(
            email="otp_sec_hash@manara.edu.ye",
            name="مستخدم أمان الرمز علي",
            role="GRADUATE",
            password="SecurePassword@2026",
            privacy_accepted=True,
        )
        plain_otp = user.get_verification_code()
        user.refresh_from_db()

        # 1. المخزن في القاعدة تجزئة HMAC-SHA256 من 64 خانة وليس النص الصريح
        self.assertEqual(len(user.otp_code), 64)
        self.assertNotIn(plain_otp, user.otp_code)

        # 2. 4 محاولات خاطئة ثم المحاولة الخامسة تقفل الرمز نهائياً (OTP_LOCKED)
        for idx in range(4):
            bad_res = self.client.post(
                "/api/auth/verify-email/",
                {"email": user.email, "code": "000000"},
                format="json",
            )
            self.assertEqual(bad_res.status_code, 400)
            self.assertNotEqual(bad_res.data.get("code"), "OTP_LOCKED")
            user.refresh_from_db()
            self.assertEqual(user.otp_attempts, idx + 1)

        fifth_res = self.client.post(
            "/api/auth/verify-email/",
            {"email": user.email, "code": "000000"},
            format="json",
        )
        self.assertEqual(fifth_res.status_code, 400)
        self.assertEqual(fifth_res.data.get("code"), "OTP_LOCKED")
        user.refresh_from_db()
        self.assertEqual(user.otp_code, "")
        self.assertEqual(user.otp_attempts, 5)

        # حتى بالرمز الصحيح السابق يظل مقفلاً بعد استنفاد المحاولات
        locked_even_valid = self.client.post(
            "/api/auth/verify-email/",
            {"email": user.email, "code": plain_otp},
            format="json",
        )
        self.assertEqual(locked_even_valid.status_code, 400)
        self.assertEqual(locked_even_valid.data.get("code"), "OTP_LOCKED")

        # 3. تقييد المعدل VerifyOTPRateThrottle يرفض الطلب الحادي عشر بـ 429
        cache.clear()
        for _ in range(10):
            r = self.client.post("/api/auth/verify-email/", {"email": user.email, "code": "111111"}, format="json")
            self.assertNotEqual(r.status_code, 429)
        throttled = self.client.post("/api/auth/verify-email/", {"email": user.email, "code": "111111"}, format="json")
        self.assertEqual(throttled.status_code, 429)

        # 4. كشف فشل إرسال البريد في Resend وPasswordReset وRegister دون ابتلاعه
        cache.clear()
        with patch("accounts.views.send_mail", side_effect=RuntimeError("SMTP unavailable")):
            resend_fail = self.client.post("/api/auth/resend-otp/", {"email": user.email}, format="json")
            self.assertEqual(resend_fail.status_code, 503)
            self.assertFalse(resend_fail.data.get("email_sent", True))

            active_user = User.objects.create_user(
                email="smtp_reset_fail@manara.edu.ye",
                name="مستخدم استعادة SMTP علي",
                role="GRADUATE",
                password="SecurePassword@2026",
                email_verified=True,
                privacy_accepted=True,
            )
            reset_fail = self.client.post(
                "/api/auth/password-reset-request/",
                {"email": active_user.email},
                format="json",
            )
            self.assertEqual(reset_fail.status_code, 503)
            self.assertFalse(reset_fail.data.get("email_sent", True))

            reg_fail = self.client.post("/api/auth/register/", {
                "name": "سالم أحمد علي سعيد",
                "email": "smtp_reg_warn@manara.edu.ye",
                "role": "GRADUATE",
                "university": "جامعة صنعاء",
                "major": "علوم الحاسوب",
                "password": "SecurePassword@2026",
                "privacy_accepted": True,
            }, format="json")
            self.assertEqual(reg_fail.status_code, 201)
            self.assertFalse(reg_fail.data.get("email_sent", True))
            self.assertIn("email_warning", reg_fail.data)

    def test_verify_email_rejects_disabled_user(self):
        """منع تفعيل حساب معطّل (is_active=False) أو إصدار توكن له عبر VerifyEmailView."""
        disabled_user = User.objects.create_user(
            email="disabled_verify@manara.edu.ye",
            name="أحمد علي صالح محسن",
            role="GRADUATE",
            password="SecurePassword@2026",
            email_verified=False,
            is_active=False,
            privacy_accepted=True,
        )
        otp = disabled_user.get_verification_code(force_new=True)
        res = self.client.post(
            "/api/auth/verify-email/",
            {"email": disabled_user.email, "code": otp},
            format="json",
        )
        self.assertEqual(res.status_code, 403)
        self.assertIs(res.data.get("is_active"), False)
        self.assertNotIn("token", res.data)
        disabled_user.refresh_from_db()
        self.assertFalse(disabled_user.email_verified)
        self.assertFalse(Token.objects.filter(user=disabled_user).exists())

    def test_login_rejects_password_with_extra_whitespace(self):
        """التزام LoginView بمطابقة كلمة المرور حرفياً دون قص المسافات الطرفية."""
        user = User.objects.create_user(
            email="strict_pwd@manara.edu.ye",
            name="طارق محمد سعيد علي",
            role="GRADUATE",
            password="SecurePassword@2026",
            email_verified=True,
            privacy_accepted=True,
        )
        for bad_pwd in ("  SecurePassword@2026  ", "SecurePassword@2026 ", " SecurePassword@2026"):
            res = self.client.post(
                "/api/auth/login/",
                {"email": user.email, "password": bad_pwd},
                format="json",
            )
            self.assertEqual(res.status_code, 401)
            self.assertNotIn("token", res.data)

        ok_res = self.client.post(
            "/api/auth/login/",
            {"email": user.email, "password": "SecurePassword@2026"},
            format="json",
        )
        self.assertEqual(ok_res.status_code, 200)
        self.assertIn("token", ok_res.data)

    def test_verification_email_encodes_plus_and_uses_non_personal_sender(self):
        """ترميز البريد في رابط التفعيل (مثل +) وعدم استخدام بريد شخصي كمرسل احتياطي."""
        import inspect
        from django.core import mail
        from django.test import override_settings
        from accounts.views import send_verification_email

        source = inspect.getsource(send_verification_email)
        self.assertIn("noreply@manarah-platform.ye", source)
        self.assertNotIn("jalalmatluq@gmail.com", source)

        with override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend"):
            mail.outbox.clear()
            res = self.client.post(
                "/api/auth/register/",
                {
                    "name": "سالم عبد الله علي قاسم",
                    "email": "grad+plus@manara.edu.ye",
                    "role": "GRADUATE",
                    "university": "جامعة صنعاء",
                    "major": "هندسة البرمجيات",
                    "password": "SecurePassword@2026",
                    "privacy_accepted": True,
                },
                format="json",
            )
            self.assertEqual(res.status_code, 201)
            self.assertGreaterEqual(len(mail.outbox), 1)
            body = mail.outbox[-1].body
            self.assertIn("email=grad%2Bplus%40manara.edu.ye", body)

    def test_logout_deletes_token_and_clears_session(self):
        """إبطال التوكن واستدعاء django_logout لمسح الجلسة عند تسجيل الخروج."""
        from unittest.mock import patch

        user = User.objects.create_user(
            email="logout_session@manara.edu.ye",
            name="نبيل حسن أحمد ناصر",
            role="GRADUATE",
            password="SecurePassword@2026",
            email_verified=True,
            privacy_accepted=True,
        )
        token, _ = Token.objects.get_or_create(user=user)
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {token.key}")
        with patch("accounts.views.django_logout") as mock_django_logout:
            res = self.client.post("/api/auth/logout/")
        self.assertEqual(res.status_code, 200)
        self.assertFalse(Token.objects.filter(user=user).exists())
        mock_django_logout.assert_called_once()

    def test_seed_sprint1_command_produces_valid_records(self):
        """التحقق من أن أمر seed_sprint1 ينشئ بيانات متوافقة تماماً مع مدققات النماذج والواجهة."""
        import io
        from django.core.management import call_command

        call_command("seed_sprint1", stdout=io.StringIO())
        for email in ("graduate@manara.edu.ye", "unverified@manara.edu.ye"):
            user = User.objects.get(email=email)
            self.assertGreaterEqual(len(user.name.split()), 4)
            self.assertTrue(user.privacy_accepted)
            self.assertIsNotNone(user.privacy_accepted_at)
            profile = GraduateProfile.objects.get(user=user)
            self.assertEqual(profile.city, "صنعاء")
            self.assertEqual(profile.years_of_experience, "0")
            profile.full_clean()

    def test_password_reset_p0_single_use_rejects_legacy_and_disabled_accounts(self):
        """P0-1: منع إعادة استخدام رمز الاستعادة، رفض الرمز الثنائي القديم، وحظر الحسابات المعطلة."""
        import re
        from django.core import mail
        from django.core.signing import TimestampSigner
        from accounts.views import _password_reset_fingerprint

        active_user = User.objects.create_user(
            email="p0_active@manara.edu.ye",
            name="سالم محمد علي صالح",
            role="GRADUATE",
            password="InitialPassword@2026",
            email_verified=True,
            privacy_accepted=True,
        )
        mail.outbox.clear()
        req = self.client.post("/api/auth/password-reset-request/", {"email": active_user.email}, format="json")
        self.assertEqual(req.status_code, 200)
        self.assertEqual(len(mail.outbox), 1)
        match = re.search(r"token=([^\s]+)", mail.outbox[-1].body)
        self.assertIsNotNone(match)
        real_token = match.group(1)

        # 1. الاستخدام الأول ينجح
        first = self.client.post(
            "/api/auth/password-reset-confirm/",
            {"token": real_token, "new_password": "ChangedPass@2026"},
            format="json",
        )
        self.assertEqual(first.status_code, 200)

        # 2. إعادة الاستخدام تفشل بـ 400 ولا تغير كلمة المرور
        replay = self.client.post(
            "/api/auth/password-reset-confirm/",
            {"token": real_token, "new_password": "ReplayedPass@2026"},
            format="json",
        )
        self.assertEqual(replay.status_code, 400)
        active_user.refresh_from_db()
        self.assertTrue(active_user.check_password("ChangedPass@2026"))
        self.assertFalse(active_user.check_password("ReplayedPass@2026"))

        # 3. رفض الرمز الثنائي القديم بلا بصمة كلمة مرور
        signer = TimestampSigner(salt="password-reset-salt")
        legacy_token = signer.sign(f"{active_user.id}:{active_user.email}")
        legacy_res = self.client.post(
            "/api/auth/password-reset-confirm/",
            {"token": legacy_token, "new_password": "LegacyPass@2026"},
            format="json",
        )
        self.assertEqual(legacy_res.status_code, 400)

        # 4. الحساب المعطّل لا يُرسل له بريد استعادة ويُرفض تأكيده بـ 403
        disabled_user = User.objects.create_user(
            email="p0_disabled@manara.edu.ye",
            name="أحمد علي صالح محسن",
            role="GRADUATE",
            password="InitialPassword@2026",
            email_verified=True,
            is_active=False,
            privacy_accepted=True,
        )
        mail.outbox.clear()
        req_dis = self.client.post(
            "/api/auth/password-reset-request/",
            {"email": disabled_user.email},
            format="json",
        )
        self.assertEqual(req_dis.status_code, 200)
        self.assertEqual(len(mail.outbox), 0)

        valid_dis_token = signer.sign(
            f"{disabled_user.id}:{disabled_user.email}:{_password_reset_fingerprint(disabled_user)}"
        )
        confirm_dis = self.client.post(
            "/api/auth/password-reset-confirm/",
            {"token": valid_dis_token, "new_password": "DisabledPass@2026"},
            format="json",
        )
        self.assertEqual(confirm_dis.status_code, 403)
        self.assertIs(confirm_dis.data.get("is_active"), False)
        disabled_user.refresh_from_db()
        self.assertTrue(disabled_user.check_password("InitialPassword@2026"))

    def test_password_reset_rate_throttle_and_empty_from_email_fallback(self):
        """التحقق من تقييد معدل طلبات استعادة المرور (5/hour) والعودة للمرسل الاحتياطي عند DEFAULT_FROM_EMAIL=''."""
        from django.core import mail
        from django.core.cache import cache
        from django.test import override_settings

        user = User.objects.create_user(
            email="throttle_reset@manara.edu.ye",
            name="ناصر حسن سالم قاسم",
            role="GRADUATE",
            password="InitialPassword@2026",
            email_verified=True,
            privacy_accepted=True,
        )

        with override_settings(DEFAULT_FROM_EMAIL=""):
            cache.clear()
            mail.outbox.clear()
            for _ in range(5):
                res = self.client.post("/api/auth/password-reset-request/", {"email": user.email}, format="json")
                self.assertEqual(res.status_code, 200)
            self.assertEqual(len(mail.outbox), 5)
            self.assertIn("noreply@manarah-platform.ye", mail.outbox[-1].from_email)

            sixth = self.client.post("/api/auth/password-reset-request/", {"email": user.email}, format="json")
            self.assertEqual(sixth.status_code, 429)

    def test_company_registration_persists_website(self):
        """P1-4: حفظ حقل الموقع الإلكتروني website عند تسجيل الشركة الجديدة."""
        from profiles.models import Company

        res = self.client.post(
            "/api/auth/register/",
            {
                "name": "مسؤول شركة منارة",
                "email": "company_website_test@manara.edu.ye",
                "phone": "777555444",
                "role": "COMPANY",
                "password": "CompanyPassword@2026",
                "company_name": "شركة منارة للتقنية",
                "commercial_reg": "CR-WEB-2026",
                "industry": "تقنية المعلومات والبرمجيات",
                "location": "صنعاء",
                "website": "https://manarah-tech.ye",
                "privacy_accepted": True,
            },
            format="json",
        )
        self.assertEqual(res.status_code, 201)
        co = Company.objects.get(user__email="company_website_test@manara.edu.ye")
        self.assertEqual(co.website, "https://manarah-tech.ye")

    def test_p3_graduate_registration_requires_university_and_major(self):
        """P3-3ب: إلزامية الجامعة والتخصص عند تسجيل حساب خريج جديد ومطابقة الواجهة."""
        res_missing = self.client.post(
            "/api/auth/register/",
            {
                "name": "علي محمد ناصر الحربي",
                "email": "missing_uni_major@manara.edu.ye",
                "role": "GRADUATE",
                "password": "SecurePassword@2026",
                "privacy_accepted": True,
            },
            format="json",
        )
        self.assertEqual(res_missing.status_code, 400)
        self.assertIn("university", res_missing.data)
        self.assertIn("major", res_missing.data)

        res_spec_alias = self.client.post(
            "/api/auth/register/",
            {
                "name": "علي محمد ناصر الحربي",
                "email": "ok_spec_alias@manara.edu.ye",
                "role": "GRADUATE",
                "university": "جامعة عدن",
                "specialization": "الأمن السيبراني",
                "password": "SecurePassword@2026",
                "privacy_accepted": True,
            },
            format="json",
        )
        self.assertEqual(res_spec_alias.status_code, 201)
        u = User.objects.get(email="ok_spec_alias@manara.edu.ye")
        self.assertEqual(u.graduate_profile.university, "جامعة عدن")
        self.assertEqual(u.graduate_profile.specialization, "الأمن السيبراني")



