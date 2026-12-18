import os
import secrets
from django.core.management.base import BaseCommand
from django.utils import timezone
from rest_framework.authtoken.models import Token
from accounts.models import User
from profiles.models import GraduateProfile


class Command(BaseCommand):
    help = "بذر بيانات تجريبية معتمدة لسبرنت 1 (حسابات الخريجين والملف المهني) لتسهيل العرض والمناقشة"

    def handle(self, *args, **options):
        seed_pwd = os.environ.get("SEED_DEFAULT_PASSWORD") or secrets.token_urlsafe(16)
        self.stdout.write(self.style.MIGRATE_HEADING("=== بذر بيانات سبرنت 1 (Sprint 1 Seed Data) ==="))

        # 1. إنشاء خريج رئيسي مكتمل البيانات ومؤكد البريد جاهز لتسجيل الدخول فوراً
        email1 = "graduate@manara.edu.ye"
        now = timezone.now()
        user1, created1 = User.objects.get_or_create(
            email=email1,
            defaults={
                "name": "سليم شايف سليمان الحربي",
                "phone": "+967 770 000 001",
                "role": "GRADUATE",
                "email_verified": True,
                "privacy_accepted": True,
                "privacy_accepted_at": now,
                "is_active": True,
            }
        )
        if created1:
            user1.set_password(seed_pwd)
        user1.name = "سليم شايف سليمان الحربي"
        user1.email_verified = True
        user1.privacy_accepted = True
        if not user1.privacy_accepted_at:
            user1.privacy_accepted_at = now
        user1.save()
        Token.objects.get_or_create(user=user1)

        GraduateProfile.objects.update_or_create(
            user=user1,
            defaults={
                "first_name": "سليم",
                "last_name": "شايف سليمان الحربي",
                "phone": "+967 770 000 001",
                "city": "صنعاء",
                "university": "جامعة العلوم والتكنولوجيا",
                "specialization": "هندسة البرمجيات",
                "graduation_year": 2026,
                "gpa": "94",
                "years_of_experience": "0",
                "bio": (
                    "مهندس برمجيات خريج جامعة العلوم والتكنولوجيا لعام 2026 بمعدل امتياز مع مرتبة الشرف الأولى (94%). "
                    "متخصص في بناء وتطوير الأنظمة السحابية والواجهات الخلفية الحديثة، أمتلك شغفاً بالهندسة البرمجية "
                    "وتصميم قواعد البيانات وحلول الأعمال الرقمية المبتكرة."
                ),
            }
        )
        self.stdout.write(self.style.SUCCESS(f"✔ تم تجهيز الحساب الموثق: {email1}"))

        # 2. إنشاء خريج تجريبي ثانٍ غير مؤكد البريد لتجربة شاشة تفعيل البريد الرقمي (OTP / FR-26)
        email2 = "unverified@manara.edu.ye"
        user2, created2 = User.objects.get_or_create(
            email=email2,
            defaults={
                "name": "جلال عبد الملك علي الصوفي",
                "phone": "+967 770 000 002",
                "role": "GRADUATE",
                "email_verified": False,
                "privacy_accepted": True,
                "privacy_accepted_at": now,
                "is_active": True,
            }
        )
        if created2:
            user2.set_password(seed_pwd)
        user2.name = "جلال عبد الملك علي الصوفي"
        user2.email_verified = False
        user2.privacy_accepted = True
        if not user2.privacy_accepted_at:
            user2.privacy_accepted_at = now
        user2.save()
        otp2 = user2.get_verification_code()

        GraduateProfile.objects.update_or_create(
            user=user2,
            defaults={
                "first_name": "جلال",
                "last_name": "عبد الملك علي الصوفي",
                "phone": "+967 770 000 002",
                "city": "صنعاء",
                "university": "جامعة العلوم والتكنولوجيا",
                "specialization": "هندسة البرمجيات",
                "graduation_year": 2026,
                "gpa": "92",
                "years_of_experience": "0",
                "bio": "مهندس برمجيات متخصص في بناء واجهات الويب التفاعلية وتطوير تجربة المستخدم الحديثة.",
            }
        )
        self.stdout.write(self.style.SUCCESS(f"✔ تم تجهيز الحساب غير المؤكد: {email2} (رمز OTP: {otp2})"))

        self.stdout.write(self.style.MIGRATE_LABEL("\nبيانات الاعتماد الجاهزة للتجربة في المتصفح:"))
        self.stdout.write(f"1) الدخول المباشر: البريد: {email1} | كلمة المرور: {seed_pwd}")
        self.stdout.write(f"2) تجربة التفعيل: البريد: {email2} | كلمة المرور: {seed_pwd} | رمز التفعيل: {otp2}\n")
