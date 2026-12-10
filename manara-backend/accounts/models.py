import hashlib
import secrets
from datetime import timedelta
from typing import Optional, Any
from django.contrib.auth.models import AbstractBaseUser, PermissionsMixin, BaseUserManager
from django.db import models
from django.utils import timezone


class UserManager(BaseUserManager):
    def create_user(self, email: str, name: str, role: str = 'GRADUATE', password: Optional[str] = None, phone: str = '', **extra_fields: Any) -> 'User':
        if not email:
            raise ValueError('يجب توفير البريد الإلكتروني')
        email = self.normalize_email(email)
        user = self.model(email=email, name=name, role=role, phone=phone, **extra_fields)
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save(using=self._db)
        if role == 'ADMIN':
            Administrator.objects.get_or_create(user=user)
        return user

    def create_superuser(self, email: str, name: str, password: Optional[str] = None, **extra_fields: Any) -> 'User':
        extra_fields.setdefault('role', 'ADMIN')
        extra_fields.setdefault('is_staff', True)
        extra_fields.setdefault('is_superuser', True)
        extra_fields.setdefault('email_verified', True)
        return self.create_user(email=email, name=name, password=password, **extra_fields)


class User(AbstractBaseUser, PermissionsMixin):
    """
    نموذج المستخدم الموحد في المنصة (USERS في مخطط ERD).
    مخصص لسبرنت 1 لإنشاء الحسابات، تسجيل الدخول، والمصادقة.
    مهام: MNRA-45 (عبدالرزاق), MNRA-46, MNRA-51, MNRA-54, MNRA-57 (سليم).
    """
    OTP_EXPIRY_SECONDS = 600  # 10 دقائق صلاحية لرمز التحقق (FR-26)

    class Meta:
        verbose_name = 'مستخدم'
        verbose_name_plural = 'المستخدمون'
        db_table = 'users'

    ROLE_CHOICES = (
        ('GRADUATE', 'خريج'),
        ('COMPANY', 'شركة'),
        ('ADMIN', 'مدير النظام'),
    )
    name = models.CharField(max_length=255, verbose_name='الاسم الكامل')
    email = models.EmailField(unique=True, verbose_name='البريد الإلكتروني')
    phone = models.CharField(max_length=20, blank=True, default='', verbose_name='رقم الهاتف')
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default='GRADUATE', verbose_name='نوع الحساب')
    email_verified = models.BooleanField(default=False, verbose_name='تم تأكيد البريد')
    otp_code = models.CharField(max_length=12, blank=True, default='', verbose_name='رمز التحقق المؤقت')
    otp_created_at = models.DateTimeField(null=True, blank=True, verbose_name='تاريخ توليد رمز التحقق')
    is_active = models.BooleanField(default=True, verbose_name='نشط')
    is_staff = models.BooleanField(default=False, verbose_name='طاقم العمل')
    created_at = models.DateTimeField(auto_now_add=True, verbose_name='تاريخ الإنشاء')

    objects: UserManager = UserManager()

    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = ['name']

    @property
    def user_type(self) -> str:
        return str(self.role)

    def is_otp_expired(self) -> bool:
        """التحقق مما إذا كانت صلاحية رمز التحقق (10 دقائق) قد انتهت."""
        if not self.otp_code or not self.otp_created_at:
            return True
        return timezone.now() > (self.otp_created_at + timedelta(seconds=self.OTP_EXPIRY_SECONDS))

    def get_verification_code(self, force_new: bool = False) -> str:
        """
        توليد رمز التحقق الرقمي المؤقت (OTP) المرتبط بوقت صلاحية فعلي قدره 10 دقائق (FR-26).
        يُعيد نفس الرمز الصالح إذا لم تنتهِ صلاحيته ولم يُطلب رمز جديد صراحة،
        ويولّد رمزاً عشوائياً جديداً عند الطلب أو انتهاء الصلاحية.
        """
        if not force_new and self.otp_code and not self.is_otp_expired():
            return str(self.otp_code)

        new_code = f"{secrets.randbelow(900000) + 100000:06d}"
        self.otp_code = new_code
        self.otp_created_at = timezone.now()
        if self.pk is not None:
            self.save(update_fields=['otp_code', 'otp_created_at'])
        return new_code

    def verify_otp(self, code: str) -> tuple[bool, str]:
        """التحقق من مطابقة رمز OTP وصلاحيته الزمنية (10 دقائق)."""
        clean_code = str(code or '').strip()
        if not clean_code or not self.otp_code:
            return False, 'INVALID'
        if self.is_otp_expired():
            return False, 'EXPIRED'
        if not secrets.compare_digest(clean_code, str(self.otp_code)):
            return False, 'INVALID'
        return True, 'VALID'

    def verify_email(self) -> None:
        self.email_verified = True
        self.otp_code = ''
        self.otp_created_at = None
        self.save(update_fields=['email_verified', 'otp_code', 'otp_created_at'])

    @classmethod
    def register(cls, email, name, role='GRADUATE', password=None, phone=None):
        """دالة تسجيل المستخدم (+ register في مخطط الأصناف UML الشكل 3-4)."""
        user = cls.objects.create_user(
            email=email,
            name=name,
            role=role,
            password=password,
            phone=phone or ''
        )
        return user

    def __str__(self) -> str:
        return f"{self.name} ({self.email}) - {self.get_role_display()}"


class Administrator(models.Model):
    """
    كيان مدير النظام الرفيق (ADMINISTRATORS في مخطط ERD الشكل 3-9 ومخطط الأصناف 3-8).
    يرتبط بعلاقة 1:1 مع المستخدمين ذوي الدور ADMIN دون كسر هيكل المصادقة القائم.
    """
    class Meta:
        db_table = 'administrators'
        verbose_name = 'مدير نظام'
        verbose_name_plural = 'مديرو النظام'

    user = models.OneToOneField(
        User,
        on_delete=models.CASCADE,
        related_name='administrator_profile',
    )
    admin_role = models.CharField(max_length=50, default='SYSTEM_ADMIN', verbose_name='الدور الإداري')
    department = models.CharField(max_length=120, blank=True, default='إدارة المنصة', verbose_name='الإدارة / القسم')
    notes = models.TextField(blank=True, default='', verbose_name='ملاحظات إدارية')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    @property
    def admin_id(self) -> int:
        return self.id

    def __str__(self) -> str:
        return f"Admin: {self.user.name} ({self.admin_role})"
