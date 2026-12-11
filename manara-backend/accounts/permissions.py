"""
صلاحيات الأدوار لمنصة منارة (يحقق NFR-02 ومخطط حالات الاستخدام).
"""
from rest_framework import permissions


class IsGraduate(permissions.BasePermission):
    """يسمح فقط للمستخدم صاحب دور خريج (GRADUATE)."""
    message = 'هذه العملية متاحة للخريجين فقط.'

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and getattr(request.user, 'role', '') == 'GRADUATE'
        )


class IsCompany(permissions.BasePermission):
    """يسمح فقط للمستخدم صاحب دور شركة (COMPANY)."""
    message = 'هذه العملية متاحة لحسابات الشركات فقط.'

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and getattr(request.user, 'role', '') == 'COMPANY'
        )


class IsAdminRole(permissions.BasePermission):
    """يسمح فقط لمدير النظام (ADMIN)."""
    message = 'هذه العملية متاحة لمدير النظام فقط.'

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and getattr(request.user, 'role', '') == 'ADMIN'
        )


def is_verified_company_user(user) -> bool:
    """التحقق الموحد من أن المستخدم حساب شركة معتمد (verification_status == 'APPROVED')."""
    if not (
        user
        and getattr(user, 'is_authenticated', False)
        and getattr(user, 'role', '') == 'COMPANY'
    ):
        return False
    company = getattr(user, 'company_profile', None)
    return company is not None and company.verification_status == 'APPROVED'


def get_effective_video_visibility(profile) -> str:
    """إرجاع مستوى رؤية الفيديو التعريفي الفعلي بين VideoCV وGraduateProfile."""
    if not profile:
        return 'PRIVATE'
    video_cv = getattr(profile, 'video_cv_record', None)
    if video_cv and getattr(video_cv, 'privacy_level', None):
        return video_cv.privacy_level
    return getattr(profile, 'video_visibility', None) or 'COMPANIES_ONLY'


def can_view_graduate_video(user, profile, visibility: str | None = None) -> bool:
    """
    التحقق من صلاحية عرض أو بث الفيديو التعريفي للخريج (FR-09, NFR-02):
    - المالك والمدير (ADMIN): مسموح دائماً.
    - PUBLIC: مسموح للجميع.
    - COMPANIES_ONLY: مقتصر على الشركات المعتمدة (APPROVED) بالإضافة للمالك والأدمن.
    - PRIVATE: مقتصر على المالك والأدمن فقط.
    """
    if not profile:
        return False
    effective_visibility = visibility or get_effective_video_visibility(profile)
    is_auth = bool(user and getattr(user, 'is_authenticated', False))
    if is_auth:
        user_role = getattr(user, 'role', '')
        if user.id == profile.user_id or user_role == 'ADMIN':
            return True
        if effective_visibility == 'PUBLIC':
            return True
        if effective_visibility == 'COMPANIES_ONLY':
            return is_verified_company_user(user)
        return False
    return effective_visibility == 'PUBLIC'


def can_view_graduate_contact(user, profile, application=None) -> bool:
    """التحقق من صلاحية الاطلاع على بيانات التواصل المباشر للمتقدم."""
    is_auth = bool(user and getattr(user, 'is_authenticated', False))
    if is_auth and (getattr(user, 'role', '') == 'ADMIN' or (profile and user.id == profile.user_id)):
        return True
    return application is not None and getattr(application, 'status', None) in ('ACCEPTED', 'HIRED')


class IsVerifiedCompany(permissions.BasePermission):
    """
    شركة معتمدة من الإدارة فقط (FR-23).
    يمنع الشركات غير المعتمدة من نشر الوظائف.
    """
    message = 'لا يمكن نشر الوظائف قبل اعتماد حساب الشركة من إدارة المنصة.'

    def has_permission(self, request, view):
        return is_verified_company_user(request.user)


class IsJobOwner(permissions.BasePermission):
    """
    صاحب الوظيفة فقط يعدّلها أو يحذفها.
    يمنع شركة من التعديل على وظائف شركة أخرى.
    """
    message = 'لا تملك صلاحية التعديل على هذه الوظيفة.'

    def has_object_permission(self, request, view, obj):
        # القراءة مسموحة للجميع المسجّلين
        if request.method in permissions.SAFE_METHODS:
            return True
        return obj.company.user_id == request.user.id


class IsApplicationJobOwner(permissions.BasePermission):
    """الشركة صاحبة الوظيفة فقط تغيّر حالة الطلب (FR-14)."""
    message = 'لا تملك صلاحية تعديل حالة هذا الطلب.'

    def has_object_permission(self, request, view, obj):
        return obj.job.company.user_id == request.user.id

