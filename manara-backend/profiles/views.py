import os
import re
import uuid
from urllib.parse import urlparse

from django.core.exceptions import ValidationError
from django.core.validators import URLValidator
from django.db import models
from django.http import HttpResponse, StreamingHttpResponse
from django.shortcuts import get_object_or_404
from django.urls import reverse

from rest_framework import generics, permissions, status
from rest_framework.exceptions import (
    PermissionDenied,
    ValidationError as DRFValidationError,
)
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework.throttling import ScopedRateThrottle

from .models import (
    Major,
    GraduateProfile,
    Qualification,
    Experience,
    Company,
    Skill,
    GraduateSkill,
    Project,
    VideoCV,
)
from .validators import validate_file, ALLOWED_VIDEO_TYPES


from .serializers import (
    MajorSerializer,
    QualificationSerializer,
    ExperienceSerializer,
    GraduateProfileSerializer,
    CompanyProfileSerializer,
    SkillSerializer,
    GraduateSkillSerializer,
    ProjectSerializer,
)
from accounts.permissions import (
    IsCompany,
    IsGraduate,
    can_view_graduate_video,
    get_effective_video_visibility,
    is_verified_company_user,
)


# ============================================================
# ملف الخريج (FR-05, FR-06, FR-07, FR-09)
# ============================================================
class GraduateProfileView(generics.RetrieveUpdateAPIView):
    """
    الخريج فقط يستطيع الاطلاع على ملفه وتعديله (NFR-02).
    تم تصحيح الخطأ: كانت الصلاحية IsAuthenticated تسمح لأي مستخدم بالوصول.
    """

    serializer_class = GraduateProfileSerializer
    permission_classes = [IsGraduate]

    def get_object(self):
        if self.request.method in ("PUT", "PATCH", "POST"):
            profile, _ = GraduateProfile.objects.get_or_create(user=self.request.user)
            return profile
        return get_object_or_404(
            GraduateProfile.objects.select_related(
                "user", "video_cv_record"
            ).prefetch_related(
                "skills__skill", "projects", "qualifications__major", "experiences"
            ),
            user=self.request.user,
        )

    def perform_update(self, serializer):
        profile = serializer.save()
        from matching.services import MatchingService

        MatchingService.recalculate_for_profile(profile)


class GraduateProfileDetailView(generics.RetrieveAPIView):
    """
    استعراض الملف المهني الكامل لأي خريج (Use Case: View Graduate Profiles & Review Graduate Profile).
    متاح للشركات والأدمن لمراجعة مؤهلات ومهارات ومشاريع وفيديو المتقدمين مع احترام الخصوصية (FR-09).
    الخريج يرى ملفه فقط — لا يستطيع فتح ملف خريج آخر بالـ ID المباشر (NFR-02).
    """

    queryset = (
        GraduateProfile.objects.select_related("user", "video_cv_record")
        .prefetch_related(
            "skills__skill",
            "projects",
            "qualifications",
            "qualifications__major",
            "experiences",
        )
        .all()
    )
    serializer_class = GraduateProfileSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_object(self):
        obj = super().get_object()
        user = self.request.user
        # المالك والأدمن يريان الملف دائماً | الشركات يُشترط اعتماد حسابها أولاً (NFR-02)
        if obj.user_id != user.id and getattr(user, "role", "") != "ADMIN":
            if getattr(user, "role", "") != "COMPANY":
                raise PermissionDenied("لا تملك صلاحية الاطلاع على هذا الملف.")
            if not is_verified_company_user(user):
                raise PermissionDenied(
                    "لا يمكن استعراض ملفات الخريجين قبل اعتماد حساب الشركة من إدارة المنصة."
                )
        return obj


class GraduateProfileListView(generics.ListAPIView):
    """
    استعراض والبحث في ملفات الخريجين المتاحة للشركات المعتمدة ومدير النظام.
    (مخطط حالات الاستخدام: View Graduate Profiles وقصة المستخدم: US-07).
    يدعم البحث والتصفية حسب التخصص والمؤهل والجامعة والمهارات.
    """

    serializer_class = GraduateProfileSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.role not in ("COMPANY", "ADMIN"):
            raise PermissionDenied(
                "هذه العملية متاحة لحسابات الشركات المعتمدة ومدير النظام فقط."
            )

        if user.role == "COMPANY" and not is_verified_company_user(user):
            raise PermissionDenied(
                "لا يمكن استعراض ملفات الخريجين قبل اعتماد حساب الشركة من إدارة المنصة."
            )

        qs = (
            GraduateProfile.objects.select_related("user", "video_cv_record")
            .prefetch_related(
                "skills__skill",
                "projects",
                "qualifications",
                "qualifications__major",
                "experiences",
            )
            .filter(user__is_active=True)
            .order_by("-id")
        )

        specialization = self.request.query_params.get("specialization")
        qualification = self.request.query_params.get("qualification")
        university = self.request.query_params.get("university")
        skill_id = self.request.query_params.get("skill_id")
        search = self.request.query_params.get("search")

        if specialization:
            qs = qs.filter(specialization__icontains=specialization)
        if qualification:
            qs = qs.filter(qualification_level=qualification.upper())
        if university:
            qs = qs.filter(university__icontains=university)
        if skill_id:
            qs = qs.filter(skills__skill_id=skill_id)
        if search:
            qs = qs.filter(
                models.Q(user__name__icontains=search)
                | models.Q(specialization__icontains=search)
                | models.Q(bio__icontains=search)
            )

        return qs.distinct()


# ============================================================
# ملف الشركة
# ============================================================
class CompanyProfileView(generics.RetrieveUpdateAPIView):
    """
    الشركة فقط تستطيع الاطلاع على ملفها وتعديله (NFR-02).
    تم تصحيح الخطأ: كانت الصلاحية IsAuthenticated تسمح لأي مستخدم بالوصول.
    """

    serializer_class = CompanyProfileSerializer
    permission_classes = [IsCompany]

    def get_object(self):
        if self.request.method in ("PUT", "PATCH", "POST"):
            company, _ = Company.objects.get_or_create(
                user=self.request.user,
                defaults={"company_name": self.request.user.name or "منشأة معتمدة"},
            )
            return company
        return get_object_or_404(
            Company.objects.select_related("user"), user=self.request.user
        )

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop("partial", True)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)
        data = dict(serializer.data)
        data["message"] = "تم تحديث بيانات ملف المنشأة بنجاح."
        data["company"] = serializer.data
        return Response(data)


class SubmitCompanyVerificationView(APIView):
    """
    إرسال بيانات الشركة لطلب التحقق والاعتماد (+ submitForVerification() في مخطط الأصناف و FR-23).
    """

    permission_classes = [IsCompany]

    def post(self, request):
        company, _ = Company.objects.get_or_create(
            user=request.user,
            defaults={"company_name": request.user.name or "منشأة معتمدة"},
        )
        if company.verification_status == "APPROVED":
            return Response(
                {"message": "حساب الشركة معتمد بالفعل ومؤهل لنشر الوظائف."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        commercial_reg = str(
            request.data.get("commercial_reg")
            or company.commercial_reg
            or getattr(company, "registration_number", "")
            or ""
        ).strip()
        cr_doc = (
            request.data.get("cr_document_url")
            or request.data.get("verification_doc_url")
            or company.cr_document_url
        )

        if not commercial_reg:
            return Response(
                {"error": "يجب توفير رقم السجل التجاري قبل تقديم طلب التحقق."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if (
            Company.objects.filter(commercial_reg__iexact=commercial_reg)
            .exclude(pk=company.pk)
            .exists()
        ):
            return Response(
                {"error": "رقم السجل التجاري مسجل مسبقاً لمنشأة أخرى."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        company.commercial_reg = commercial_reg
        if cr_doc:
            company.cr_document_url = cr_doc

        company.verification_status = "PENDING"
        update_fields = ["verification_status"]
        if commercial_reg:
            update_fields.append("commercial_reg")
        if cr_doc:
            update_fields.append("cr_document_url")
        company.save(update_fields=list(set(update_fields)))

        return Response(
            {
                "message": "تم إرسال بيانات الشركة للتحقق والاعتماد بنجاح.",
                "verification_status": company.verification_status,
                "commercial_reg": company.commercial_reg,
                "cr_document_url": company.cr_document_url,
            },
            status=status.HTTP_200_OK,
        )


# ============================================================
# قائمة التخصصات العامة (majors في ERD الجديد)
# ============================================================
class MajorListCreateView(generics.ListCreateAPIView):
    """عرض قائمة التخصصات الأكاديمية (للجميع) أو إضافة تخصص جديد (لمدير النظام فقط)."""

    queryset = Major.objects.select_related("parent_major").all().order_by("id")
    serializer_class = MajorSerializer
    pagination_class = None

    def get_permissions(self):
        if self.request.method == "POST":
            from accounts.permissions import IsAdminRole

            return [IsAdminRole()]
        return [permissions.AllowAny()]


# ============================================================
# قائمة المهارات العامة
# ============================================================
class SkillListView(generics.ListCreateAPIView):
    """قائمة المهارات المتاحة — للقراءة للجميع (مع دعم البحث بالاسم أو المترادف)، والإضافة لمدير النظام فقط (NFR-02)."""

    serializer_class = SkillSerializer
    pagination_class = None

    def get_queryset(self):
        qs = Skill.objects.all().order_by("name")
        search = str(self.request.query_params.get("search") or "").strip()
        if search:
            qs = qs.filter(
                models.Q(name__icontains=search)
                | models.Q(aliases__alias_name__icontains=search)
            ).distinct()
        return qs

    def get_permissions(self):
        if self.request.method == "POST":
            from accounts.permissions import IsAdminRole

            return [IsAdminRole()]
        return [permissions.AllowAny()]


# ============================================================
# إدارة مهارات الخريج (FR-06)
# ============================================================
class GraduateSkillListCreateView(generics.ListCreateAPIView):
    """عرض مهارات الخريج أو إضافة مهارة جديدة أو مهارات متعددة دفعة واحدة لملفه."""

    serializer_class = GraduateSkillSerializer
    permission_classes = [IsGraduate]

    def get_queryset(self):
        return (
            GraduateSkill.objects.filter(profile__user=self.request.user)
            .select_related("skill")
            .order_by("id")
        )

    @staticmethod
    def _validate_technical_skills_cap(profile, incoming_skills):
        """التحقق من عدم تجاوز الحد الأقصى (15 مهارة تقنية أساسية) منعاً لتضخيم المهارات (Skill Stuffing)."""
        from matching.services import MatchingService

        max_tech = MatchingService.MAX_TECHNICAL_SKILLS
        incoming_tech_ids = {
            sk.id
            for sk in incoming_skills
            if sk is not None and getattr(sk, "category", "TECHNICAL") != "SOFT"
        }
        if not incoming_tech_ids:
            return
        existing_tech_ids = set(
            GraduateSkill.objects.filter(
                profile=profile, skill__category="TECHNICAL"
            ).values_list("skill_id", flat=True)
        )
        total_after = len(existing_tech_ids | incoming_tech_ids)
        if total_after > max_tech:
            raise DRFValidationError(
                {
                    "skills": (
                        f"الحد الأقصى المسموح به للمهارات التقنية هو {max_tech} مهارة فقط "
                        f"منعاً لتضخيم الملف المهني (Skill Stuffing). الإجمالي بعد الإضافة: {total_after}."
                    )
                }
            )

    def create(self, request, *args, **kwargs):
        is_many = isinstance(request.data, list)
        profile, _ = GraduateProfile.objects.get_or_create(user=request.user)
        if is_many:
            if not request.data:
                return Response([], status=status.HTTP_200_OK)
            serializer = self.get_serializer(data=request.data, many=True)
            serializer.is_valid(raise_exception=True)
            self._validate_technical_skills_cap(
                profile, [item.get("skill") for item in serializer.validated_data]
            )

            created_instances = []
            for item in serializer.validated_data:
                skill_obj = item.get("skill")
                prof_level = item.get("proficiency_level", "ADVANCED")
                gs, _ = GraduateSkill.objects.update_or_create(
                    profile=profile,
                    skill=skill_obj,
                    defaults={"proficiency_level": prof_level},
                )
                created_instances.append(gs)

            from matching.services import MatchingService

            MatchingService.recalculate_for_profile(profile)
            return Response(
                GraduateSkillSerializer(created_instances, many=True).data,
                status=status.HTTP_201_CREATED,
            )
        else:
            serializer = self.get_serializer(data=request.data)
            serializer.is_valid(raise_exception=True)
            skill_obj = serializer.validated_data.get("skill")
            prof_level = serializer.validated_data.get("proficiency_level", "ADVANCED")
            self._validate_technical_skills_cap(profile, [skill_obj])
            gs, created = GraduateSkill.objects.update_or_create(
                profile=profile,
                skill=skill_obj,
                defaults={"proficiency_level": prof_level},
            )
            from matching.services import MatchingService

            MatchingService.recalculate_for_profile(profile)
            return Response(
                GraduateSkillSerializer(gs).data,
                status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
            )

    def perform_create(self, serializer):
        profile, _ = GraduateProfile.objects.get_or_create(user=self.request.user)
        self._validate_technical_skills_cap(
            profile, [serializer.validated_data.get("skill")]
        )
        serializer.save(profile=profile)
        from matching.services import MatchingService

        MatchingService.recalculate_for_profile(profile)


class GraduateSkillDetailView(generics.RetrieveUpdateDestroyAPIView):
    """استعراض، تعديل مستوى الإتقان (+ updateLevel في مخطط الأصناف)، أو حذف مهارة من ملف الخريج."""

    serializer_class = GraduateSkillSerializer
    permission_classes = [IsGraduate]

    def get_queryset(self):
        if self.request.method in ("PUT", "PATCH", "POST"):
            profile, _ = GraduateProfile.objects.get_or_create(user=self.request.user)
            return GraduateSkill.objects.filter(profile=profile)
        profile = get_object_or_404(GraduateProfile, user=self.request.user)
        return GraduateSkill.objects.filter(profile=profile)

    def perform_update(self, serializer):
        gs = serializer.save()
        from matching.services import MatchingService

        MatchingService.recalculate_for_profile(gs.profile)

    def perform_destroy(self, instance):
        profile = instance.profile
        instance.delete()
        from matching.services import MatchingService

        MatchingService.recalculate_for_profile(profile)


# ============================================================
# إدارة مشاريع الخريج (FR-07) — ناقص #8
# ============================================================
class ProjectListCreateView(generics.ListCreateAPIView):
    """عرض مشاريع الخريج أو إضافة مشروع جديد."""

    serializer_class = ProjectSerializer
    permission_classes = [IsGraduate]

    def get_queryset(self):
        if self.request.method in ("POST",):
            profile, _ = GraduateProfile.objects.get_or_create(user=self.request.user)
            return Project.objects.filter(profile=profile).order_by("-created_at")
        profile = get_object_or_404(GraduateProfile, user=self.request.user)
        return Project.objects.filter(profile=profile).order_by("-created_at")

    def perform_create(self, serializer):
        profile, _ = GraduateProfile.objects.get_or_create(user=self.request.user)
        serializer.save(profile=profile)
        from matching.services import MatchingService

        MatchingService.recalculate_for_profile(profile)


class ProjectDetailView(generics.RetrieveUpdateDestroyAPIView):
    """تعديل أو حذف مشروع — يتحقق أن المشروع ينتمي للخريج الحالي."""

    serializer_class = ProjectSerializer
    permission_classes = [IsGraduate]

    def get_queryset(self):
        if self.request.method in ("PUT", "PATCH", "POST"):
            profile, _ = GraduateProfile.objects.get_or_create(user=self.request.user)
            return Project.objects.filter(profile=profile)
        profile = get_object_or_404(GraduateProfile, user=self.request.user)
        return Project.objects.filter(profile=profile)

    def perform_update(self, serializer):
        project = serializer.save()
        from matching.services import MatchingService

        MatchingService.recalculate_for_profile(project.profile)

    def perform_destroy(self, instance):
        profile = instance.profile
        instance.delete()
        from matching.services import MatchingService

        MatchingService.recalculate_for_profile(profile)


# ============================================================
# إدارة مؤهلات الخريج (qualifications في ERD الجديد)
# ============================================================
class QualificationListCreateView(generics.ListCreateAPIView):
    """عرض مؤهلات الخريج أو إضافة مؤهل جديد لملفه."""

    serializer_class = QualificationSerializer
    permission_classes = [IsGraduate]

    def get_queryset(self):
        if self.request.method in ("POST",):
            profile, _ = GraduateProfile.objects.get_or_create(user=self.request.user)
            return Qualification.objects.filter(graduate=profile).select_related(
                "major"
            )
        profile = get_object_or_404(GraduateProfile, user=self.request.user)
        return Qualification.objects.filter(graduate=profile).select_related("major")

    def perform_create(self, serializer):
        profile, _ = GraduateProfile.objects.get_or_create(user=self.request.user)
        serializer.save(graduate=profile)
        from matching.services import MatchingService

        MatchingService.recalculate_for_profile(profile)


class QualificationDetailView(generics.RetrieveUpdateDestroyAPIView):
    """استعراض أو تعديل أو حذف مؤهل أكاديمي للخريج."""

    serializer_class = QualificationSerializer
    permission_classes = [IsGraduate]

    def get_queryset(self):
        if self.request.method in ("PUT", "PATCH", "POST"):
            profile, _ = GraduateProfile.objects.get_or_create(user=self.request.user)
            return Qualification.objects.filter(graduate=profile)
        profile = get_object_or_404(GraduateProfile, user=self.request.user)
        return Qualification.objects.filter(graduate=profile)

    def perform_update(self, serializer):
        q = serializer.save()
        from matching.services import MatchingService

        MatchingService.recalculate_for_profile(q.graduate)

    def perform_destroy(self, instance):
        profile = instance.graduate
        instance.delete()
        from matching.services import MatchingService

        MatchingService.recalculate_for_profile(profile)


# ============================================================
# إدارة الخبرات العملية للخريج (experiences في ERD الجديد)
# ============================================================
class ExperienceListCreateView(generics.ListCreateAPIView):
    """عرض خبرات الخريج أو إضافة خبرة عملية جديدة."""

    serializer_class = ExperienceSerializer
    permission_classes = [IsGraduate]

    def get_queryset(self):
        if self.request.method in ("POST",):
            profile, _ = GraduateProfile.objects.get_or_create(user=self.request.user)
            return Experience.objects.filter(graduate=profile).order_by("-start_date")
        profile = get_object_or_404(GraduateProfile, user=self.request.user)
        return Experience.objects.filter(graduate=profile).order_by("-start_date")

    def perform_create(self, serializer):
        profile, _ = GraduateProfile.objects.get_or_create(user=self.request.user)
        serializer.save(graduate=profile)
        from matching.services import MatchingService

        MatchingService.recalculate_for_profile(profile)


class ExperienceDetailView(generics.RetrieveUpdateDestroyAPIView):
    """استعراض أو تعديل أو حذف خبرة عملية للخريج."""

    serializer_class = ExperienceSerializer
    permission_classes = [IsGraduate]

    def get_queryset(self):
        if self.request.method in ("PUT", "PATCH", "POST"):
            profile, _ = GraduateProfile.objects.get_or_create(user=self.request.user)
            return Experience.objects.filter(graduate=profile)
        profile = get_object_or_404(GraduateProfile, user=self.request.user)
        return Experience.objects.filter(graduate=profile)

    def perform_update(self, serializer):
        exp = serializer.save()
        from matching.services import MatchingService

        MatchingService.recalculate_for_profile(exp.graduate)

    def perform_destroy(self, instance):
        profile = instance.graduate
        instance.delete()
        from matching.services import MatchingService

        MatchingService.recalculate_for_profile(profile)


class InternshipListCreateView(generics.ListCreateAPIView):
    """عرض أو إضافة سجلات التدريب الميداني للخريج (نقطة توافقية مع جدول INTERNSHIPS في ERD و FR-05)."""

    serializer_class = ExperienceSerializer
    permission_classes = [IsGraduate]

    def get_queryset(self):
        if self.request.method in ("POST",):
            profile, _ = GraduateProfile.objects.get_or_create(user=self.request.user)
            return Experience.objects.filter(
                graduate=profile, experience_type="INTERNSHIP"
            ).order_by("-start_date", "-id")
        profile = get_object_or_404(GraduateProfile, user=self.request.user)
        return Experience.objects.filter(
            graduate=profile, experience_type="INTERNSHIP"
        ).order_by("-start_date", "-id")

    def perform_create(self, serializer):
        profile, _ = GraduateProfile.objects.get_or_create(user=self.request.user)
        serializer.save(graduate=profile, experience_type="INTERNSHIP")
        from matching.services import MatchingService

        MatchingService.recalculate_for_profile(profile)


class InternshipDetailView(generics.RetrieveUpdateDestroyAPIView):
    """استعراض أو تعديل أو حذف سجل تدريب ميداني للخريج (FR-05)."""

    serializer_class = ExperienceSerializer
    permission_classes = [IsGraduate]

    def get_queryset(self):
        if self.request.method in ("PUT", "PATCH", "POST"):
            profile, _ = GraduateProfile.objects.get_or_create(user=self.request.user)
            return Experience.objects.filter(
                graduate=profile, experience_type="INTERNSHIP"
            )
        profile = get_object_or_404(GraduateProfile, user=self.request.user)
        return Experience.objects.filter(graduate=profile, experience_type="INTERNSHIP")

    def perform_update(self, serializer):
        exp = serializer.save(experience_type="INTERNSHIP")
        from matching.services import MatchingService

        MatchingService.recalculate_for_profile(exp.graduate)

    def perform_destroy(self, instance):
        profile = instance.graduate
        instance.delete()
        from matching.services import MatchingService

        MatchingService.recalculate_for_profile(profile)


# ============================================================
# رفع وبث الفيديو التعريفي (FR-08, P82, Class Diagram)
# ============================================================
class VideoUploadView(APIView):
    """
    يتيح للخريج رفع فيديو تعريفي (Video CV) مع تخزينه مباشرة
    كمستند عبر نظام الملفات والتخزين المحلي كـ FileField (الفقرة 82) دون أي خدمة سحابية خارجية.
    الحد الأقصى للحجم: 20 MB وفق (2.4.3 / الشكل 3-3 / FR-08).
    الأنواع المقبولة: MP4, AVI, MOV, MKV, WebM.
    """

    permission_classes = [IsGraduate]
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "video_upload"

    MAX_SIZE_MB = 20
    ALLOWED_CONTENT_TYPES = ALLOWED_VIDEO_TYPES

    def post(self, request):
        video_file = request.FILES.get("video")
        if not video_file:
            return Response(
                {"error": 'لم يتم إرسال ملف. أرسل الملف بالمفتاح "video".'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # التحقق من صحة الملف باستخدام وحدة التحقق المستقلة (FR-27 ومخطط الأصناف الشكل 3-10)
        is_valid, error_msg = validate_file(
            video_file,
            max_size_mb=self.MAX_SIZE_MB,
            allowed_content_types=self.ALLOWED_CONTENT_TYPES,
        )
        if not is_valid:
            return Response(
                {"error": error_msg},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # التحقق من مدة الفيديو
        duration_seconds = request.data.get("duration_seconds", 0)
        try:
            duration_seconds = int(duration_seconds)
        except (ValueError, TypeError):
            duration_seconds = 0
        if duration_seconds > 180:
            return Response(
                {
                    "error": "الحد الأقصى المسموح به لمدة الفيديو التعريفي هو 3 دقائق (180 ثانية)."
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        file_bytes = video_file.read()
        video_file.seek(0)
        profile, _ = GraduateProfile.objects.get_or_create(user=request.user)

        from .cloud_storage import (
            MediaStorageUnavailableError,
            is_cloud_storage_configured,
            upload_bytes_to_supabase,
        )

        # حفظ محتوى الفيديو في Supabase Storage عند توفره، أو عبر FileField محلياً
        video_cv, _ = VideoCV.objects.get_or_create(graduate=profile)
        if is_cloud_storage_configured():
            vid_ext = os.path.splitext(video_file.name)[1].lower() or ".mp4"
            cloud_path = f"video_cv_{profile.id}_{uuid.uuid4().hex[:8]}{vid_ext}"
            try:
                stream_url = upload_bytes_to_supabase(
                    file_bytes,
                    cloud_path,
                    content_type=video_file.content_type or "video/mp4",
                )
            except MediaStorageUnavailableError as exc:
                return Response(
                    {"error": str(exc)},
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )
            video_cv.file_name = video_file.name
            video_cv.content_type = video_file.content_type or "video/mp4"
            video_cv.file_size = getattr(video_file, "size", len(file_bytes))
            if duration_seconds > 0:
                video_cv.duration_seconds = duration_seconds
            video_cv.file_url = stream_url
        else:
            try:
                video_cv.upload(
                    video_file=video_file,
                    file_name=video_file.name,
                    content_type=video_file.content_type,
                    duration_seconds=duration_seconds,
                )
            except OSError:
                return Response(
                    {
                        "error": (
                            "خدمة تخزين الفيديو السحابية غير مفعّلة على الخادم حالياً. "
                            "يرجى ضبط متغيرات Supabase Storage في إعدادات النشر."
                        )
                    },
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )
            stream_url = request.build_absolute_uri(
                reverse("graduate-video-stream", kwargs={"graduate_id": profile.id})
            )
            video_cv.file_url = stream_url

        visibility = request.data.get("video_visibility") or request.data.get(
            "visibility"
        )
        if visibility in dict(GraduateProfile.VISIBILITY_CHOICES):
            profile.video_visibility = visibility
            video_cv.privacy_level = visibility
        else:
            video_cv.privacy_level = profile.video_visibility or "COMPANIES_ONLY"
        video_cv.save(
            update_fields=[
                "file_name",
                "content_type",
                "file_size",
                "duration_seconds",
                "file_url",
                "privacy_level",
            ]
        )

        profile.video_url = stream_url
        profile.video_cv_url = stream_url
        profile.video_verified = True
        update_fields = ["video_cv_url", "video_verified"]
        if duration_seconds > 0:
            profile.video_duration_seconds = duration_seconds
            update_fields.append("video_duration_seconds")
        if visibility in dict(GraduateProfile.VISIBILITY_CHOICES):
            update_fields.append("video_visibility")
        profile.save(update_fields=update_fields)

        return Response(
            {
                "message": "تم رفع وتخزين الفيديو التعريفي كملف (FileField) بنجاح.",
                "video_url": stream_url,
                "video_cv_url": stream_url,
                "duration_seconds": profile.video_duration_seconds,
                "video_visibility": profile.video_visibility,
                "video_verified": profile.video_verified,
                "file_size": getattr(video_file, "size", len(file_bytes)),
            },
            status=status.HTTP_201_CREATED,
        )


def _iter_file_range(file_field, start: int, length: int, chunk_size: int = 65536):
    """قراءة وتدفيق بايتات الفيديو على دفعات 64KB دون تحميل الملف كاملاً في الذاكرة."""
    with file_field.open("rb") as f:
        f.seek(start)
        remaining = length
        while remaining > 0:
            chunk = f.read(min(chunk_size, remaining))
            if not chunk:
                break
            remaining -= len(chunk)
            yield chunk


class VideoStreamView(APIView):
    """
    بث وتحميل محتوى الفيديو التعريفي المخزن عبر FileField (الفقرة 82).
    يتحقق من مستويات الخصوصية وصلاحيات الوصول (FR-09).
    """

    permission_classes = [permissions.AllowAny]

    def get(self, request, graduate_id):
        profile = (
            GraduateProfile.objects.select_related("user", "video_cv_record")
            .filter(pk=graduate_id)
            .first()
        )
        if not profile:
            return Response(
                {"error": "الملف المهني غير موجود."}, status=status.HTTP_404_NOT_FOUND
            )

        video_cv = getattr(profile, "video_cv_record", None)
        if not video_cv or not video_cv.video_file:
            return Response(
                {"error": "لا يوجد فيديو تعريفي لهذا الملف."},
                status=status.HTTP_404_NOT_FOUND,
            )

        # فحص الخصوصية واعتماد الشركة مع دعم مصادقة التوكن الممرر في الرابط للوسائط HTML5 video (FR-09)
        visibility = get_effective_video_visibility(profile)
        user = request.user
        if not user.is_authenticated:
            token_key = request.query_params.get("token")
            if token_key:
                from rest_framework.authtoken.models import Token

                token_obj = (
                    Token.objects.filter(key=token_key)
                    .select_related("user", "user__company_profile")
                    .first()
                )
                if token_obj and token_obj.user.is_active:
                    user = token_obj.user

        if not can_view_graduate_video(user, profile, visibility=visibility):
            return Response(
                {"error": "غير مصرح لك بمشاهدة هذا الفيديو وفق إعدادات الخصوصية."},
                status=status.HTTP_403_FORBIDDEN,
            )

        try:
            with video_cv.video_file.open("rb"):
                file_size = int(video_cv.video_file.size)
        except Exception:
            return Response(
                {"error": "تعذر قراءة ملف الفيديو."},
                status=status.HTTP_404_NOT_FOUND,
            )

        range_header = request.META.get("HTTP_RANGE", "").strip()
        filename = video_cv.file_name or "intro_video.mp4"
        content_type = video_cv.content_type or "video/mp4"

        # دعم ترويسات التجزئة Range Requests (RFC 7233) بتدفيق متدرج 64KB دون تحميل كامل للذاكرة
        if range_header.startswith("bytes="):
            range_val = range_header[6:].strip()
            parts = range_val.split("-")
            try:
                if not parts[0] and len(parts) > 1 and parts[1]:
                    suffix_len = int(parts[1])
                    start = max(0, file_size - suffix_len)
                    end = file_size - 1
                else:
                    start = int(parts[0]) if parts[0] else 0
                    end = (
                        int(parts[1]) if len(parts) > 1 and parts[1] else file_size - 1
                    )
            except ValueError:
                start = 0
                end = file_size - 1

            end = min(end, file_size - 1)
            if start < 0 or start >= file_size or start > end:
                resp = HttpResponse(status=416)
                resp["Content-Range"] = f"bytes */{file_size}"
                return resp

            chunk_length = end - start + 1
            response = StreamingHttpResponse(
                _iter_file_range(video_cv.video_file, start, chunk_length),
                status=206,
                content_type=content_type,
            )
            response["Content-Range"] = f"bytes {start}-{end}/{file_size}"
            response["Accept-Ranges"] = "bytes"
            response["Content-Length"] = str(chunk_length)
            response["Content-Disposition"] = f'inline; filename="{filename}"'
            return response

        response = StreamingHttpResponse(
            _iter_file_range(video_cv.video_file, 0, file_size),
            status=200,
            content_type=content_type,
        )
        response["Accept-Ranges"] = "bytes"
        response["Content-Disposition"] = f'inline; filename="{filename}"'
        response["Content-Length"] = str(file_size)
        return response


# ============================================================
# رفع ملف السيرة الذاتية (FR-05: CV File Upload)
# ============================================================
class CVUploadView(APIView):
    """
    رفع وتحديث ملف السيرة الذاتية بصيغة PDF/DOCX (FR-05).
    الحد الأقصى للحجم: 10 MB.
    """

    permission_classes = [IsGraduate]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    ALLOWED_CONTENT_TYPES = {
        "application/pdf",
        "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    }
    MAX_SIZE_MB = 10

    def post(self, request):
        cv_file = request.FILES.get("cv") or request.FILES.get("cv_file")
        if not cv_file:
            return Response(
                {
                    "error": 'لم يتم إرسال ملف. يرجى إرسال الملف بالمفتاح "cv" أو "cv_file".'
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        from .validators import validate_file, ALLOWED_DOCUMENT_TYPES

        is_valid, err = validate_file(
            cv_file,
            max_size_mb=self.MAX_SIZE_MB,
            allowed_content_types=ALLOWED_DOCUMENT_TYPES,
        )
        if not is_valid:
            return Response(
                {"error": err},
                status=status.HTTP_400_BAD_REQUEST,
            )

        from .cloud_storage import (
            MediaStorageUnavailableError,
            safe_delete_local_media,
            save_uploaded_media,
        )

        profile, _ = GraduateProfile.objects.get_or_create(user=request.user)

        # حذف الملف القديم لتجنب تراكم الملفات المهجورة
        safe_delete_local_media(profile.cv_file)

        ext = os.path.splitext(cv_file.name)[1].lower()
        clean_name = f"cvs/cv_{profile.id}_{uuid.uuid4().hex[:8]}{ext}"
        try:
            file_url = save_uploaded_media(
                cv_file, clean_name, request=request, absolute_local_url=False
            )
        except MediaStorageUnavailableError as exc:
            return Response(
                {"error": str(exc)},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        profile.cv_file = file_url
        profile.cv_file_url = file_url
        profile.save(update_fields=["cv_file", "cv_file_url"])

        return Response(
            {
                "message": "تم رفع ملف السيرة الذاتية بنجاح.",
                "cv_file": file_url,
                "cv_file_url": file_url,
                "cv_url": file_url,
            },
            status=status.HTTP_200_OK,
        )

    def patch(self, request):
        raw_url = str(
            request.data.get("cv_file_url") or request.data.get("cv_url") or ""
        ).strip()
        if not raw_url:
            return Response(
                {"error": "يرجى تزويد رابط السيرة الذاتية."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if raw_url.lower().startswith(("javascript:", "data:", "vbscript:")):
            return Response(
                {"error": "رابط السيرة الذاتية غير آمن أو غير صالح."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        profile, _ = GraduateProfile.objects.get_or_create(user=request.user)
        profile.cv_file_url = raw_url
        profile.cv_file = raw_url
        profile.save(update_fields=["cv_file_url", "cv_file"])
        return Response(
            {
                "message": "تم حفظ رابط السيرة الذاتية بنجاح.",
                "cv_file": raw_url,
                "cv_file_url": raw_url,
                "cv_url": raw_url,
            },
            status=status.HTTP_200_OK,
        )

    def delete(self, request):
        from django.core.files.storage import default_storage

        profile, _ = GraduateProfile.objects.get_or_create(user=request.user)
        for existing_url in (profile.cv_file, profile.cv_file_url):
            if existing_url and "/media/" in existing_url:
                old_rel = existing_url.split("/media/", 1)[-1]
                if default_storage.exists(old_rel):
                    try:
                        default_storage.delete(old_rel)
                    except Exception:
                        pass
        profile.cv_file = ""
        profile.cv_file_url = ""
        profile.save(update_fields=["cv_file", "cv_file_url"])
        return Response(
            {"message": "تم حذف السيرة الذاتية."}, status=status.HTTP_200_OK
        )


# ============================================================
# رفع الصور والتحقق الصارم من الحجم والنوع (FR-27: Strict File Validation)
# ============================================================
class ImageUploadView(APIView):
    """
    رفع صور الملف الشخصي، شعار الشركة، أو صور المشاريع مع التحقق الصارم من النوع والحجم (FR-27)،
    أو توثيق رابط صورة دائم مرفوع سحابياً عبر JSON (Supabase Storage).
    الحد الأقصى للحجم: 5 MB.
    الصيغ المدعومة: PNG, JPG, JPEG, WEBP.
    """

    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    MAX_SIZE_MB = 5
    ALLOWED_EXTENSIONS = (".png", ".jpg", ".jpeg", ".webp", ".gif")
    ALLOWED_CONTENT_TYPES = {
        "image/png",
        "image/jpeg",
        "image/jpg",
        "image/webp",
        "image/gif",
    }

    def post(self, request):
        upload_type = request.data.get("type", "general")
        user_role = getattr(request.user, "role", "")

        # تقييد نوع الرفع بحسب الدور
        if upload_type == "logo" and user_role != "COMPANY":
            return Response(
                {"error": "رفع شعار المنشأة متاح لحسابات الشركات فقط."},
                status=status.HTTP_403_FORBIDDEN,
            )
        if upload_type == "profile" and user_role not in ("GRADUATE", "ADMIN"):
            return Response(
                {"error": "رفع الصورة الشخصية متاح لحسابات الخريجين فقط."},
                status=status.HTTP_403_FORBIDDEN,
            )

        image_file = (
            request.FILES.get("image")
            or request.FILES.get("file")
            or request.FILES.get("logo")
            or request.FILES.get("profile_image")
        )
        raw_url = str(request.data.get("image_url") or "").strip()

        if not image_file and raw_url:
            if len(raw_url) > 500:
                return Response(
                    {"error": "طول رابط الصورة يتجاوز الحد المسموح به (500 حرف)."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if raw_url.lower().startswith(("javascript:", "data:", "vbscript:")):
                return Response(
                    {"error": "البروتوكولات غير الآمنة مرفوضة تماماً."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if raw_url.startswith(("http://", "https://")):
                try:
                    URLValidator(schemes=["http", "https"])(raw_url)
                except ValidationError:
                    return Response(
                        {"error": "رابط الصورة غير صالح."},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
            elif not raw_url.startswith(("/", "media/")):
                return Response(
                    {
                        "error": "يجب استخدام رابط صورة صالح (http/https) أو مسار وسائط معتمد."
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if upload_type == "logo" and hasattr(request.user, "company_profile"):
                request.user.company_profile.logo_url = raw_url
                request.user.company_profile.save(update_fields=["logo_url"])
            elif upload_type == "profile":
                profile, _ = GraduateProfile.objects.get_or_create(user=request.user)
                profile.profile_image = raw_url
                profile.save(update_fields=["profile_image"])

            return Response(
                {
                    "message": "تم حفظ رابط الصورة بنجاح.",
                    "image_url": raw_url,
                    "file_size": 0,
                },
                status=status.HTTP_201_CREATED,
            )

        if not image_file:
            return Response(
                {"error": 'لم يتم إرسال ملف الصورة. يرجى إرسال الملف باسم "image".'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        name_lower = image_file.name.lower()
        if not any(name_lower.endswith(ext) for ext in self.ALLOWED_EXTENSIONS):
            return Response(
                {
                    "error": "نوع الملف غير مدعوم. الصيغ المدعومة للصور هي: PNG, JPG, JPEG, WEBP, GIF."
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if image_file.content_type not in self.ALLOWED_CONTENT_TYPES:
            return Response(
                {"error": f"نوع محتوى الملف ({image_file.content_type}) غير صالح."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        max_bytes = self.MAX_SIZE_MB * 1024 * 1024
        if image_file.size > max_bytes:
            return Response(
                {
                    "error": f"حجم الصورة ({image_file.size // (1024 * 1024)} MB) يتجاوز الحد المسموح ({self.MAX_SIZE_MB} MB)."
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        # التحقق الصارم من تواقيع الصور الرقمية (Magic Bytes) بدون تجاوز (FR-27 / NFR-01)
        file_bytes = image_file.read()
        image_file.seek(0)

        is_valid_magic = file_bytes.startswith(
            (b"\xff\xd8\xff", b"\x89PNG\r\n\x1a\n", b"GIF87a", b"GIF89a")
        ) or (file_bytes.startswith(b"RIFF") and b"WEBP" in file_bytes[:16])

        if not is_valid_magic:
            return Response(
                {
                    "error": "محتوى وتوقيع الملف لا يطابق صورة صالحة (PNG, JPG, WEBP, GIF)."
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        from .cloud_storage import (
            MediaStorageUnavailableError,
            safe_delete_local_media,
            save_uploaded_media,
        )

        ext = os.path.splitext(image_file.name)[1].lower()

        try:
            if upload_type == "logo" and hasattr(request.user, "company_profile"):
                safe_delete_local_media(
                    getattr(request.user.company_profile, "logo_url", "")
                )
                clean_name = f"logos/logo_{request.user.id}_{uuid.uuid4().hex[:8]}{ext}"
                file_url = save_uploaded_media(
                    image_file, clean_name, request=request, absolute_local_url=True
                )
                request.user.company_profile.logo_url = file_url
                request.user.company_profile.logo = file_url
                request.user.company_profile.save(update_fields=["logo_url"])
            elif upload_type == "profile" and hasattr(request.user, "graduate_profile"):
                safe_delete_local_media(
                    getattr(request.user.graduate_profile, "profile_image", "")
                )
                clean_name = f"profiles/img_{request.user.id}_{uuid.uuid4().hex[:8]}{ext}"
                file_url = save_uploaded_media(
                    image_file, clean_name, request=request, absolute_local_url=True
                )
                request.user.graduate_profile.profile_image = file_url
                request.user.graduate_profile.save(update_fields=["profile_image"])
            elif upload_type in ["project", "projects"]:
                clean_name = f"projects/proj_{request.user.id}_{uuid.uuid4().hex[:8]}{ext}"
                file_url = save_uploaded_media(
                    image_file, clean_name, request=request, absolute_local_url=True
                )
            else:
                clean_name = (
                    f"uploads/{upload_type}_{request.user.id}_{uuid.uuid4().hex[:8]}{ext}"
                )
                file_url = save_uploaded_media(
                    image_file, clean_name, request=request, absolute_local_url=True
                )
        except MediaStorageUnavailableError as exc:
            return Response(
                {"error": str(exc)},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        return Response(
            {
                "message": "تم رفع الصورة بنجاح والتحقق من صلاحيتها.",
                "image_url": file_url,
                "file_size": len(file_bytes),
            },
            status=status.HTTP_201_CREATED,
        )


class UploadCRDocumentView(APIView):
    """
    رفع وتوثيق مستند السجل التجاري للشركات (FR-23).
    يشترط إرفاق ملف حقيقي تم التحقق من سلامته أو رابط صالح صراحة، دون أي قيم وهمية.
    """

    permission_classes = [IsCompany]

    def post(self, request):
        if request.user.role != "COMPANY":
            return Response(
                {"error": "رفع وثائق السجل التجاري متاح حصرياً لحسابات الشركات."},
                status=status.HTTP_403_FORBIDDEN,
            )

        from .validators import store_cr_document_file

        company, _ = Company.objects.get_or_create(
            user=request.user,
            defaults={"company_name": request.user.name or "منشأة معتمدة"},
        )
        uploaded_file = (
            request.FILES.get("cr_document")
            or request.FILES.get("document")
            or request.FILES.get("file")
        )
        if uploaded_file:
            ok, result_or_err = store_cr_document_file(company, uploaded_file)
            if not ok:
                return Response(
                    {"error": result_or_err}, status=status.HTTP_400_BAD_REQUEST
                )
            return Response(
                {
                    "message": "تم استلام وثيقة السجل التجاري بنجاح ✓",
                    "cr_document_url": result_or_err,
                    "verification_status": company.verification_status,
                }
            )

        raw_url = str(
            request.data.get("cr_document_url")
            or request.data.get("verification_doc_url")
            or ""
        ).strip()
        if not raw_url:
            return Response(
                {
                    "error": "يرجى إرفاق ملف وثيقة السجل التجاري الرسمي (PDF أو صورة) أو تقديم رابط المستند."
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        if len(raw_url) > 500:
            return Response(
                {
                    "error": "طول رابط مستند السجل التجاري يتجاوز الحد المسموح به (500 حرف)."
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        lower_url = raw_url.lower()
        if lower_url.startswith(("javascript:", "data:", "vbscript:")):
            return Response(
                {
                    "error": "البروتوكولات غير الآمنة (javascript:, data:) مرفوضة تماماً."
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        if raw_url.startswith(("http://", "https://")):
            validator = URLValidator(schemes=["http", "https"])
            try:
                validator(raw_url)
            except ValidationError:
                return Response(
                    {"error": "رابط وثيقة السجل التجاري غير صالح."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
        elif not raw_url.startswith(("/", "media/")):
            return Response(
                {
                    "error": "رابط المستند يجب أن يكون مساراً محلياً صحيحاً أو رابط ويب صالحاً (http/https)."
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        doc_url = raw_url

        company.cr_document_url = doc_url
        # إبقاء حالة REJECTED كما هي حتى تُرسل الشركة طلب إعادة التقديم صراحةً عبر submit-verification (P1-6)
        if not company.verification_status:
            company.verification_status = "PENDING"
            company.save(update_fields=["cr_document_url", "verification_status"])
        else:
            company.save(update_fields=["cr_document_url"])

        return Response(
            {
                "message": "تم استلام وثيقة السجل التجاري بنجاح ✓",
                "cr_document_url": doc_url,
                "verification_status": company.verification_status,
            }
        )


class GraduateVideoSettingsView(APIView):
    """
    تحديث إعدادات وبيانات الفيديو التعريفي ومستوى الرؤية (Screen 07, FR-08, FR-09).
    يدعم GET و PATCH و DELETE، ويقبل مسار البث الداخلي أو روابط منصات الفيديو الموثوقة (HTTPS).
    """

    permission_classes = [IsGraduate]

    def get(self, request):
        profile, _ = GraduateProfile.objects.get_or_create(user=request.user)
        video_cv = getattr(profile, "video_cv_record", None)
        video_url = (
            profile.video_cv_url or (video_cv.file_url if video_cv else "") or ""
        )
        return Response(
            {
                "video_cv_url": video_url,
                "video_duration_seconds": (
                    (profile.video_duration_seconds or 0) if video_url else 0
                ),
                "video_visibility": get_effective_video_visibility(profile),
                "video_verified": profile.video_verified,
            },
            status=status.HTTP_200_OK,
        )

    def patch(self, request):
        profile, _ = GraduateProfile.objects.get_or_create(user=request.user)
        video_cv_url = request.data.get("video_cv_url") or request.data.get("video_url")
        video_duration_seconds = request.data.get("video_duration_seconds")
        video_visibility = request.data.get("video_visibility")

        update_fields = []
        if video_cv_url:
            clean_url = str(video_cv_url).strip()
            parsed = urlparse(clean_url)
            request_host = request.get_host().split(":")[0].lower()
            url_host = parsed.netloc.split(":")[0].lower() if parsed.netloc else ""
            scheme = parsed.scheme.lower()

            if scheme and scheme not in ("http", "https"):
                return Response(
                    {
                        "error": "مخطط الرابط غير مدعوم. يجب استخدام https أو مسار البث الداخلي."
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # السماح فقط بمسار البث الداخلي الموثق أو منصات الفيديو السحابية المعتمدة عبر HTTPS
            allowed_external_domains = (
                "drive.google.com",
                "docs.google.com",
                "youtube.com",
                "www.youtube.com",
                "youtu.be",
                "m.youtube.com",
                "vimeo.com",
                "player.vimeo.com",
                "loom.com",
                "www.loom.com",
                "supabase.co",
            )
            stream_match = re.search(
                r"/api/profiles/graduate/video/stream/(\d+)/?$", parsed.path
            )
            is_internal_stream = (
                not parsed.netloc or url_host == request_host
            ) and bool(stream_match)
            is_allowed_external = (
                scheme == "https"
                and bool(url_host)
                and any(
                    url_host == d or url_host.endswith("." + d)
                    for d in allowed_external_domains
                )
            )
            is_trusted_direct_video = parsed.path.lower().endswith(
                (".mp4", ".webm", ".mov")
            ) and (
                is_allowed_external
                or (url_host == request_host and scheme in ("http", "https"))
            )

            if not (
                is_internal_stream or is_allowed_external or is_trusted_direct_video
            ):
                return Response(
                    {
                        "error": (
                            "الرابط غير معتمد. يجب أن يكون مسار بث داخلي من المنصة أو رابط HTTPS صالح من "
                            "Google Drive أو YouTube أو Vimeo أو Loom أو Supabase Storage."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            existing_vc = getattr(profile, "video_cv_record", None)
            has_verified_internal_file = (
                is_internal_stream
                and stream_match is not None
                and int(stream_match.group(1)) == profile.id
                and existing_vc is not None
                and bool(existing_vc.video_file)
            )

            profile.video_cv_url = clean_url
            update_fields.append("video_cv_url")
            profile.video_verified = has_verified_internal_file
            update_fields.append("video_verified")

        if video_duration_seconds is not None:
            if isinstance(video_duration_seconds, bool):
                return Response(
                    {
                        "error": "مدة الفيديو يجب أن تكون رقماً صحيحاً بالثواني بين 0 و 180 ثانية."
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )
            try:
                parsed_dur = int(video_duration_seconds)
            except (ValueError, TypeError):
                return Response(
                    {
                        "error": "مدة الفيديو يجب أن تكون رقماً صحيحاً بالثواني بين 0 و 180 ثانية."
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if parsed_dur < 0 or parsed_dur > 180:
                return Response(
                    {
                        "error": "مدة الفيديو التعريفي يجب أن تكون بين 0 و 180 ثانية (3 دقائق كحد أقصى)."
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )
            profile.video_duration_seconds = parsed_dur
            update_fields.append("video_duration_seconds")

        if video_visibility is not None:
            valid_visibilities = [c[0] for c in GraduateProfile.VISIBILITY_CHOICES]
            if video_visibility not in valid_visibilities:
                return Response(
                    {
                        "error": f'مستوى الرؤية غير صالح. الخيارات المتاحة: {", ".join(valid_visibilities)}'
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )
            profile.video_visibility = video_visibility
            update_fields.append("video_visibility")

        if update_fields:
            profile.save(update_fields=list(set(update_fields)))

        # مزامنة إعدادات الفيديو مع سجل VideoCV حتى لا يقرأ VideoStreamView قيمة قديمة
        video_cv = getattr(profile, "video_cv_record", None)
        if video_cv:
            vc_fields = []
            if (
                video_visibility is not None
                and video_cv.privacy_level != profile.video_visibility
            ):
                video_cv.privacy_level = profile.video_visibility
                vc_fields.append("privacy_level")
            if video_cv_url and video_cv.file_url != profile.video_cv_url:
                video_cv.file_url = profile.video_cv_url
                vc_fields.append("file_url")
            if (
                video_duration_seconds is not None
                and video_cv.duration_seconds != profile.video_duration_seconds
            ):
                video_cv.duration_seconds = profile.video_duration_seconds
                vc_fields.append("duration_seconds")
            if vc_fields:
                video_cv.save(update_fields=vc_fields)

        return Response(
            {
                "message": "تم تحديث إعدادات الفيديو التعريفي بنجاح.",
                "video_cv_url": profile.video_cv_url,
                "video_duration_seconds": profile.video_duration_seconds,
                "video_visibility": profile.video_visibility,
                "video_verified": profile.video_verified,
            },
            status=status.HTTP_200_OK,
        )

    def post(self, request):
        return self.patch(request)

    def delete(self, request):
        """حذف الفيديو التعريفي للخريج وملفه المرتبط مع إعادة ضبط بيانات العرض والتحقق."""
        profile, _ = GraduateProfile.objects.get_or_create(user=request.user)
        video_cv = getattr(profile, "video_cv_record", None)
        if video_cv:
            if video_cv.video_file:
                try:
                    video_cv.video_file.delete(save=False)
                except OSError:
                    pass
            video_cv.delete()

        profile.video_cv_url = ""
        profile.video_duration_seconds = 0
        profile.video_verified = False
        profile.save(
            update_fields=["video_cv_url", "video_duration_seconds", "video_verified"]
        )

        return Response(
            {
                "message": "تم حذف الفيديو التعريفي بنجاح.",
                "video_cv_url": "",
                "video_duration_seconds": 0,
                "video_visibility": profile.video_visibility,
                "video_verified": False,
            },
            status=status.HTTP_200_OK,
        )
