"""
jobs/views.py
"""

from django.db import models, IntegrityError, transaction
from django.db.models.deletion import ProtectedError
from django.utils import timezone
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import generics, permissions, status, filters
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.exceptions import ValidationError, NotFound, PermissionDenied

from .models import Job, Application, JobSkill, Message
from .serializers import (
    JobSerializer,
    ApplicationSerializer,
    JobSkillSerializer,
    CandidateApplicationProfileSerializer,
    MessageSerializer,
    MAX_JOB_TECHNICAL_SKILLS,
)
from profiles.models import GraduateProfile
from matching.services import calculate_application_match
from notifications.services import create_notification
from accounts.permissions import (
    IsGraduate,
    IsCompany,
    IsVerifiedCompany,
    IsJobOwner,
    IsApplicationJobOwner,
)


# ============================================================
# عرض الوظائف + نشر وظيفة جديدة (FR-10, FR-12)
# ============================================================
def _prepare_job_listing_queryset(qs):
    """تهيئة استعلام الوظائف بتحميل العلاقات المسبق وعدّ الطلبات النشطة (دون المسحوبة)."""
    return (
        qs.select_related("company", "major")
        .prefetch_related("required_skills__skill")
        .annotate(
            applicants_count=models.Count(
                "applications",
                filter=~models.Q(applications__status="WITHDRAWN"),
                distinct=True,
            )
        )
    )


class GraduateMatchScoreMixin:
    """حقن درجة التوافق المحسوبة للخريج المسجّل الدخول عند استعراض قائمة الوظائف أو تفاصيلها."""

    def _attach_graduate_scores(self, jobs):
        user = getattr(self.request, "user", None)
        if not user or not user.is_authenticated or getattr(user, "role", "") != "GRADUATE":
            return
        profile = GraduateProfile.objects.filter(user=user).first()
        if not profile:
            return
        from matching.services import MatchingService
        MatchingService.attach_graduate_match_scores(profile, jobs)


class JobListCreateView(GraduateMatchScoreMixin, generics.ListCreateAPIView):
    serializer_class = JobSerializer
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = [
        "title", "description", "required_major",
        "requirements", "location", "job_type", "required_skills__skill__name"
    ]
    ordering_fields = [
        "created_at",
        "deadline",
        "title",
        "required_major",
        "required_exp_months",
        "required_exp",
    ]
    ordering = ["-created_at"]

    def get_permissions(self):
        # القراءة: متاحة للجميع والزوار | النشر: شركة معتمدة فقط
        if self.request.method == "POST":
            return [IsVerifiedCompany()]
        return [permissions.AllowAny()]

    def get_queryset(self):
        user = self.request.user
        if getattr(user, "role", "") == "COMPANY":
            qs = Job.objects.filter(company=user.company_profile)
        elif getattr(user, "role", "") == "ADMIN":
            qs = Job.objects.all()
        else:
            from django.utils import timezone
            today = timezone.now().date()
            qs = Job.objects.filter(status="OPEN").filter(
                models.Q(deadline__isnull=True) | models.Q(deadline__gte=today)
            )

        qs = _prepare_job_listing_queryset(qs)

        # فلترة اختيارية عبر باراميترات (FR-12, FR-30)
        specialization = self.request.query_params.get("specialization")
        qualification = self.request.query_params.get("qualification")
        location = self.request.query_params.get("location")
        job_type = self.request.query_params.get("job_type")
        major_id = self.request.query_params.get("major_id")
        skill = self.request.query_params.get("skill")
        skill_id = self.request.query_params.get("skill_id")
        experience = self.request.query_params.get("experience") or self.request.query_params.get("min_experience")

        if specialization:
            qs = qs.filter(required_major__icontains=specialization)
        if qualification:
            qs = qs.filter(required_qualification=qualification)
        if location:
            qs = qs.filter(location__icontains=location)
        if job_type:
            qs = qs.filter(job_type=job_type.upper())
        if major_id:
            qs = qs.filter(major_id=major_id)
        if skill:
            qs = qs.filter(
                models.Q(required_skills__skill__name__icontains=skill)
                | models.Q(required_skills__skill__aliases__alias_name__icontains=skill)
            ).distinct()
        if skill_id:
            qs = qs.filter(required_skills__skill_id=skill_id).distinct()
        if experience and experience != "الكل":
            try:
                exp_int = int(experience)
                qs = qs.filter(
                    models.Q(required_exp_months__lte=exp_int * 12)
                    | models.Q(required_exp_months__isnull=True, required_exp__lte=exp_int)
                )
            except (ValueError, TypeError):
                pass
        return qs

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())
        page = self.paginate_queryset(queryset)
        if page is not None:
            self._attach_graduate_scores(page)
            serializer = self.get_serializer(page, many=True)
            return self.get_paginated_response(serializer.data)
        items = list(queryset)
        self._attach_graduate_scores(items)
        serializer = self.get_serializer(items, many=True)
        return Response(serializer.data)

    def perform_create(self, serializer):
        # الشركة موجودة ومعتمدة (تحقق منها IsVerifiedCompany مسبقًا)
        company = self.request.user.company_profile
        job = serializer.save(company=company)
        from matching.services import MatchingService
        MatchingService.recalculate_for_job(job)


class ProtectedJobDestroyMixin:
    """منع حذف الشاغر الوظيفي عند ارتباطه بطلبات توظيف مع إرجاع 400 Bad Request بدلاً من خطأ خادم."""

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        try:
            self.perform_destroy(instance)
        except ProtectedError:
            return Response(
                {
                    "error": "لا يمكن حذف وظيفة مرتبطة بطلبات؛ يرجى إغلاقها (CLOSED) أو إخفاؤها (HIDDEN)."
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(status=status.HTTP_204_NO_CONTENT)


# ============================================================
# تفاصيل / تعديل / حذف وظيفة — للمالك فقط (FR-10)
# ============================================================
class JobDetailView(ProtectedJobDestroyMixin, GraduateMatchScoreMixin, generics.RetrieveUpdateDestroyAPIView):
    serializer_class = JobSerializer

    def get_permissions(self):
        if self.request.method in permissions.SAFE_METHODS:
            return [permissions.AllowAny()]
        return [permissions.IsAuthenticated(), IsJobOwner()]

    def get_queryset(self):
        user = self.request.user
        if user.is_authenticated and getattr(user, 'role', '') == 'ADMIN':
            qs = Job.objects.all()
        # المالك يرى جميع وظائفه | الباقون يرون OPEN فقط (منع تسريب DRAFT/CLOSED)
        elif user.is_authenticated and hasattr(user, 'company_profile'):
            qs = Job.objects.filter(
                models.Q(company__user=user) | models.Q(status='OPEN')
            )
        else:
            qs = Job.objects.filter(status='OPEN')
        return qs.select_related("company", "major").prefetch_related("required_skills__skill")

    def retrieve(self, request, *args, **kwargs):
        instance = self.get_object()
        self._attach_graduate_scores([instance])
        serializer = self.get_serializer(instance)
        return Response(serializer.data)

    def perform_update(self, serializer):
        job = serializer.save()
        from matching.services import MatchingService
        MatchingService.recalculate_for_job(job)


# ============================================================
# إدارة مهارات الوظيفة المطلوبة (FR-11, Class Diagram: addRequiredSkill)
# ============================================================
class JobSkillListCreateView(generics.ListCreateAPIView):
    """
    استعراض المهارات المطلوبة لوظيفة معينة، أو إضافة مهارة جديدة بواسطة الشركة المالكة للوظيفة.
    يحقق المتطلب FR-11 ودالة addRequiredSkill في مخطط الأصناف ومخطط النشاط.
    """

    serializer_class = JobSkillSerializer

    def get_permissions(self):
        if self.request.method == "POST":
            return [permissions.IsAuthenticated(), IsVerifiedCompany()]
        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        job_id = self.kwargs["job_id"]
        return (
            JobSkill.objects.filter(job_id=job_id)
            .select_related("skill")
            .order_by("id")
        )

    def create(self, request, *args, **kwargs):
        job_id = self.kwargs["job_id"]
        job = Job.objects.select_related("company").filter(pk=job_id).first()
        if not job:
            raise NotFound("الوظيفة غير موجودة.")
        if job.company.user_id != request.user.id:
            raise PermissionDenied("لا تملك صلاحية إضافة مهارات لهذه الوظيفة.")

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        skill_obj = serializer.validated_data["skill"]
        existing = JobSkill.objects.filter(job=job, skill=skill_obj).first()

        if existing is None and getattr(skill_obj, "category", "") != "SOFT":
            current_tech_count = (
                JobSkill.objects.filter(job=job)
                .exclude(skill__category="SOFT")
                .count()
            )
            if current_tech_count >= MAX_JOB_TECHNICAL_SKILLS:
                raise ValidationError(
                    {
                        "skills": (
                            f"الحد الأقصى للمهارات التقنية المطلوبة للوظيفة هو "
                            f"{MAX_JOB_TECHNICAL_SKILLS} مهارة تقنية فقط."
                        )
                    }
                )

        defaults = {}
        if "is_required" in serializer.validated_data:
            defaults["is_required"] = serializer.validated_data["is_required"]
        elif existing is None:
            defaults["is_required"] = True

        if "required_level" in serializer.validated_data:
            defaults["required_level"] = serializer.validated_data["required_level"]
        elif existing is None:
            defaults["required_level"] = "INTERMEDIATE"

        if "weight" in serializer.validated_data:
            defaults["weight"] = serializer.validated_data["weight"]
        elif existing is None:
            defaults["weight"] = 1.0

        job_skill, created = JobSkill.objects.update_or_create(
            job=job,
            skill=skill_obj,
            defaults=defaults,
        )

        from matching.services import MatchingService

        MatchingService.recalculate_for_job(job)

        out_serializer = self.get_serializer(job_skill)
        response_status = (
            status.HTTP_201_CREATED if created else status.HTTP_200_OK
        )
        headers = self.get_success_headers(out_serializer.data) if created else {}
        return Response(
            out_serializer.data, status=response_status, headers=headers
        )


class JobSkillDetailView(generics.RetrieveUpdateDestroyAPIView):
    """استعراض، تعديل المستوى والوزن، أو حذف مهارة من متطلبات الوظيفة للشركة المالكة."""

    serializer_class = JobSkillSerializer
    permission_classes = [permissions.IsAuthenticated, IsCompany]

    def get_queryset(self):
        job_id = self.kwargs["job_id"]
        return JobSkill.objects.filter(
            job_id=job_id, job__company__user=self.request.user
        )

    def perform_update(self, serializer):
        skill_req = serializer.save()
        from matching.services import MatchingService
        MatchingService.recalculate_for_job(skill_req.job)

    def perform_destroy(self, instance):
        job = instance.job
        instance.delete()
        from matching.services import MatchingService
        MatchingService.recalculate_for_job(job)


# ============================================================
# التقديم على وظيفة — للخريجين فقط (FR-13)
# ============================================================
class ApplyJobView(generics.CreateAPIView):
    serializer_class = ApplicationSerializer
    permission_classes = [IsGraduate]

    def perform_create(self, serializer):
        profile, _ = GraduateProfile.objects.get_or_create(user=self.request.user)
        job = serializer.validated_data.get("job")

        if job.status != "OPEN":
            raise ValidationError({"detail": "هذه الوظيفة غير متاحة للتقديم حاليًا."})

        closing_val = job.deadline or job.closing_date
        if closing_val:
            today = timezone.now().date()
            if hasattr(closing_val, 'date') and callable(closing_val.date):
                closing_val = closing_val.date()
            if closing_val < today:
                raise ValidationError({"detail": "انتهى موعد التقديم على هذه الوظيفة."})

        try:
            with transaction.atomic():
                if Application.objects.filter(job=job, profile=profile).exists():
                    raise ValidationError({"detail": "لقد قمت بالتقديم على هذه الوظيفة مسبقًا."})

                application = serializer.save(profile=profile)

                # حساب المطابقة فور التقديم
                result = calculate_application_match(application)

                # إشعار الخريج بنجاح التقديم ودرجة التوافق (FR-22 ومخطط النشاط 3-2 والتسلسل 3-3)
                create_notification(
                    user=self.request.user,
                    notif_type="STATUS_UPDATE",
                    title="تم تقديم طلبك بنجاح",
                    message=(
                        f'تم استلام طلب تقديمك على وظيفة "{job.title}" بنجاح، ودرجة التوافق '
                        f"المحسوبة هي {result.final_score * 100:.1f}%. حالة الطلب حالياً: قيد المراجعة."
                    ),
                    related_app_id=application.id,
                )

                # إشعار الشركة بطلب جديد ودرجة التوافق ليتم اتخاذ قرار القبول أو الرفض (عقدة قرار مخطط النشاط 3-2)
                meets_min = result.final_score >= job.minimum_match_score
                status_note = "مستوفٍ للحد الأدنى" if meets_min else "أقل من الحد الأدنى"
                create_notification(
                    user=job.company.user,
                    notif_type="NEW_APPLICATION",
                    title="طلب توظيف جديد",
                    message=(
                        f"تقدم الخريج {self.request.user.name} على وظيفة: {job.title} "
                        f"بنسبة توافق {result.final_score * 100:.1f}% ({status_note}). "
                        "يمكنك مراجعة الملف واتخاذ قرار القبول أو الرفض."
                    ),
                    related_app_id=application.id,
                )
        except IntegrityError:
            raise ValidationError({"detail": "لقد قمت بالتقديم على هذه الوظيفة مسبقًا."})


# ============================================================
# طلبات الخريج (FR-15)
# ============================================================
class MyApplicationsView(generics.ListAPIView):
    serializer_class = ApplicationSerializer
    permission_classes = [IsGraduate]

    def get_queryset(self):
        return (
            Application.objects.filter(profile__user=self.request.user)
            .select_related("job", "job__company", "matching_result", "profile")
            .prefetch_related("profile__experiences", "profile__projects", "messages")
            .order_by("-applied_at")
        )


# ============================================================
# طلبات وظيفة معينة — للشركة صاحبة الوظيفة (FR-14, FR-16)
# ============================================================
class JobApplicationsView(generics.ListAPIView):
    serializer_class = ApplicationSerializer
    permission_classes = [IsCompany]

    def get_queryset(self):
        job_id = self.kwargs["job_id"]
        job = Job.objects.filter(pk=job_id).first()
        if not job:
            raise NotFound("الوظيفة غير موجودة.")
        if job.company.user_id != self.request.user.id:
            raise NotFound("الوظيفة غير موجودة.")

        qs = Application.objects.filter(job=job).select_related(
            "profile", "profile__user", "matching_result"
        ).prefetch_related("messages")

        status_param = self.request.query_params.get("status")
        if status_param:
            qs = qs.filter(status=status_param.upper())
        else:
            qs = qs.exclude(status="WITHDRAWN")

        min_score_only = self.request.query_params.get("min_score_only", "").lower() in ("true", "1")
        if min_score_only:
            qs = qs.filter(matching_result__final_score__gte=job.minimum_match_score)

        return qs.order_by(models.F('matching_result__final_score').desc(nulls_last=True), '-applied_at')


# ============================================================
# قبول / رفض الطلب — كان مفقودًا تمامًا (FR-14)
# ============================================================
class UpdateApplicationStatusView(APIView):
    permission_classes = [IsCompany, IsApplicationJobOwner]

    ALLOWED = ["UNDER_REVIEW", "SHORTLISTED", "ACCEPTED", "HIRED", "REJECTED"]

    def patch(self, request, pk):
        application = Application.objects.filter(pk=pk).first()
        if not application:
            return Response(
                {"error": "الطلب غير موجود."}, status=status.HTTP_404_NOT_FOUND
            )

        # فحص الملكية على مستوى الكائن
        self.check_object_permissions(request, application)

        new_status = str(request.data.get("status") or "").strip().upper()
        if new_status not in self.ALLOWED:
            return Response(
                {
                    "error": f"الحالة غير صالحة. القيم المسموحة: {', '.join(self.ALLOWED)}"
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            application.update_status(new_status, changed_by=request.user)
        except DjangoValidationError as e:
            msg = e.message if hasattr(e, 'message') else (e.messages[0] if hasattr(e, 'messages') else str(e))
            return Response(
                {"error": msg},
                status=status.HTTP_400_BAD_REQUEST,
            )

        labels = {
            "UNDER_REVIEW": "قيد المراجعة",
            "SHORTLISTED": "مُختار مبدئياً للمقابلة",
            "ACCEPTED": "مقبول",
            "HIRED": "تم التعيين",
            "REJECTED": "مرفوض",
        }

        if new_status == "SHORTLISTED":
            title = "⭐ تم اختيارك مبدئياً للمقابلة!"
            message = (
                f'أدرجت منشأة "{application.job.company.company_name}" طلبك على وظيفة "{application.job.title}" ضمن القائمة المختارة مبدئياً (Shortlisted). '
                f'تم فتح قناة المراسلات الداخلية في المنصة لتنسيق موعد المقابلة.'
            )
        elif new_status == "HIRED":
            title = "🎉 تهانينا! تم توثيق تعيينك في الوظيفة"
            message = (
                f'تم تحديث حالة طلبك على وظيفة "{application.job.title}" لدى منشأة "{application.job.company.company_name}" إلى: تم التعيين (Hired).'
            )
        elif new_status == "ACCEPTED":
            title = "🎉 تهانينا! تم قبول طلبك للتوظيف"
            message = (
                f'وافقت منشأة "{application.job.company.company_name}" على طلبك لشغل وظيفة "{application.job.title}". '
                f'تم فتح قنوات التواصل المباشر وتحديد موعد المقابلة.'
            )
        else:
            title = "تحديث حالة طلبك"
            message = (
                f'تم تحديث حالة طلبك على وظيفة "{application.job.title}" '
                f"إلى: {labels[new_status]}"
            )

        # إشعار الخريج بتحديث الحالة (FR-22)
        create_notification(
            user=application.profile.user,
            notif_type="STATUS_UPDATE",
            title=title,
            message=message,
            related_app_id=application.id,
        )

        # إرسال بريد إلكتروني رسمي للخريج عند الاختيار المبدئي أو القبول أو التعيين
        if new_status in ("SHORTLISTED", "ACCEPTED", "HIRED"):
            try:
                from django.core.mail import send_mail
                from django.conf import settings
                grad_email = application.profile.user.email
                if grad_email:
                    subject = f"منصة منارة: {labels[new_status]} — «{application.job.title}»"
                    body = (
                        f"مرحباً {application.profile.user.name}،\n\n"
                        f"{message}\n\n"
                        f"يمكنك المتابعة والتواصل من خلال صفحة طلباتك على منصة منارة:\n"
                        f"{getattr(settings, 'FRONTEND_URL', 'https://manarah-platform.vercel.app').rstrip('/')}/applications\n\n"
                        f"مع تمنياتنا لك بالتوفيق والنجاح،\n"
                        f"فريق منصة منارة لربط الخريجين بسوق العمل"
                    )
                    send_mail(
                        subject,
                        body,
                        getattr(settings, "DEFAULT_FROM_EMAIL", "noreply@manarah.ye"),
                        [grad_email],
                        fail_silently=True,
                    )
            except Exception:
                pass

        return Response(
            {
                "message": "تم تحديث حالة الطلب بنجاح.",
                "status": application.status,
                "messaging_unlocked": application.is_messaging_unlocked,
                "contact_unlocked": application.status in ("ACCEPTED", "HIRED"),
            },
            status=status.HTTP_200_OK,
        )


# ============================================================
# سحب الطلب — الخريج فقط (FR-13)
# ============================================================
class WithdrawApplicationView(APIView):
    """
    يتيح للخريج سحب طلبه (WITHDRAWN) قبل أن تبت فيه الشركة.
    يستخدم دالة withdraw() من صنف Application (FR-13 + Class Diagram).
    """

    permission_classes = [IsGraduate]

    def post(self, request, pk):
        return self.patch(request, pk)

    def patch(self, request, pk):
        # نتحقق أن الملف موجود
        profile = getattr(request.user, "graduate_profile", None)
        if not profile:
            return Response(
                {"error": "لا يوجد ملف خريج مرتبط بهذا الحساب."},
                status=status.HTTP_404_NOT_FOUND,
            )

        # الطلب يجب أن ينتمي للخريج نفسه
        application = Application.objects.filter(pk=pk, profile=profile).first()
        if not application:
            return Response(
                {"error": "الطلب غير موجود أو لا تملك صلاحية سحبه."},
                status=status.HTTP_404_NOT_FOUND,
            )

        try:
            application.withdraw(changed_by=request.user)
            # إشعار الشركة بسحب طلب التوظيف (FR-22)
            create_notification(
                user=application.job.company.user,
                notif_type="STATUS_UPDATE",
                title="سحب طلب توظيف",
                message=f"قام الخريج {request.user.name} بسحب طلبه على وظيفة: {application.job.title}.",
                related_app_id=application.id,
            )
        except DjangoValidationError as e:
            return Response(
                {"error": e.message if hasattr(e, 'message') else str(e)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(
            {
                "message": "تم سحب الطلب بنجاح.",
                "status": application.status,
            },
            status=status.HTTP_200_OK,
        )


# ============================================================
# استعراض سجل تغير حالة الطلب (FR-29)
# ============================================================
class ApplicationStatusHistoryView(generics.ListAPIView):
    """
    استعراض سجل تغير حالة الطلب (FR-29 + مخطط التسلسل 3-9 ومخطط النشاط 8-3).
    يسمح للخريج صاحب الطلب والشركة صاحبة الوظيفة والأدمن باستعراض السجل الكامل.
    """
    permission_classes = [permissions.IsAuthenticated]

    def get_serializer_class(self):
        from .serializers import ApplicationStatusHistorySerializer
        return ApplicationStatusHistorySerializer

    def get_queryset(self):
        from .models import ApplicationStatusHistory
        application_id = self.kwargs["pk"]
        app = Application.objects.filter(pk=application_id).first()
        if not app:
            raise NotFound("طلب التوظيف غير موجود.")

        user = self.request.user
        # التحقق من الصلاحيات: إما خريج الطلب، أو شركة الوظيفة، أو الأدمن
        is_owner_grad = hasattr(user, 'graduate_profile') and app.profile_id == user.graduate_profile.id
        is_owner_comp = hasattr(user, 'company_profile') and app.job.company_id == user.company_profile.id
        is_admin = user.role == 'ADMIN'

        if not (is_owner_grad or is_owner_comp or is_admin):
            raise PermissionDenied("لا تملك صلاحية الاطلاع على سجل هذا الطلب.")

        return ApplicationStatusHistory.objects.filter(application=app).order_by('-changed_at')


# ============================================================
# وظائف المنشأة الحالية مع عدد المتقدمين — للشركة (Screen 19)
# ============================================================
class CompanyJobsListView(generics.ListAPIView):
    serializer_class = JobSerializer
    permission_classes = [permissions.IsAuthenticated, IsCompany]

    def get_queryset(self):
        user = self.request.user
        company = getattr(user, 'company_profile', None)
        if not company:
            return Job.objects.none()
        qs = _prepare_job_listing_queryset(Job.objects.filter(company=company)).order_by("-created_at")
        status_param = self.request.query_params.get('status')
        if status_param and status_param not in ('الكل', 'ALL'):
            qs = qs.filter(status=status_param.upper())
        return qs


# ============================================================
# ملف المرشح الكامل مع تفاصيل المطابقة — للشركة والأدمن (Screen 21)
# ============================================================
class CandidateApplicationProfileView(generics.RetrieveAPIView):
    serializer_class = CandidateApplicationProfileSerializer
    permission_classes = [permissions.IsAuthenticated]
    queryset = (
        Application.objects.select_related(
            'profile', 'profile__user', 'profile__video_cv_record', 'job', 'job__company', 'matching_result'
        )
        .prefetch_related(
            'profile__skills__skill', 'profile__projects', 'profile__experiences', 'profile__qualifications__major',
            'messages'
        )
        .all()
    )

    def get_object(self):
        app = super().get_object()
        user = self.request.user
        is_owner_grad = hasattr(user, 'graduate_profile') and app.profile_id == user.graduate_profile.id
        is_owner_comp = hasattr(user, 'company_profile') and app.job.company_id == user.company_profile.id
        is_admin = getattr(user, 'role', '') == 'ADMIN'

        if not (is_owner_grad or is_owner_comp or is_admin):
            raise PermissionDenied("لا تملك صلاحية استعراض ملف هذا المرشح.")
        return app


# ============================================================
# المراسلات الداخلية المرتبطة بطلبات التوظيف (MESSAGES / FR-31 / FR-32)
# ============================================================
def _get_authorized_application_for_chat(user, pk, *, allow_admin=True):
    app = (
        Application.objects.select_related(
            "profile", "profile__user", "job", "job__company", "job__company__user"
        )
        .filter(pk=pk)
        .first()
    )
    if not app:
        raise NotFound("طلب التوظيف غير موجود.")

    is_grad = hasattr(user, "graduate_profile") and app.profile_id == user.graduate_profile.id
    is_comp = hasattr(user, "company_profile") and app.job.company_id == user.company_profile.id
    is_admin = allow_admin and getattr(user, "role", "") == "ADMIN"
    if not (is_grad or is_comp or is_admin):
        raise PermissionDenied("لا تملك صلاحية الوصول إلى محادثة هذا الطلب.")
    return app, is_grad, is_comp


class ApplicationMessagesView(APIView):
    """
    استعراض وإرسال الرسائل الداخلية المرتبطة بطلب توظيف (FR-31, FR-32).
    GET: يدعم Auto-Polling ويجلب الرسائل مرتبة زمنياً مع حالة فتح المحادثة.
    POST: يمنع الخريج من بدء المراسلة قبل حالة Shortlisted أو مبادرة الشركة أولاً.
    """

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        app, is_grad, is_comp = _get_authorized_application_for_chat(
            request.user, pk, allow_admin=True
        )
        if request.query_params.get("mark_read", "").lower() in ("true", "1") and (
            is_grad or is_comp
        ):
            Message.objects.filter(
                application=app, receiver=request.user, is_read=False
            ).update(is_read=True)

        msgs_qs = (
            Message.objects.filter(application=app)
            .select_related("sender", "receiver")
            .order_by("created_at", "id")
        )
        unread_count = Message.objects.filter(
            application=app, receiver=request.user, is_read=False
        ).count()
        return Response(
            {
                "application_id": app.id,
                "status": app.status,
                "job_title": app.job.title,
                "company_name": app.job.company.company_name,
                "applicant_name": app.profile.user.name,
                "messaging_unlocked": app.is_messaging_unlocked,
                "unread_count": unread_count,
                "messages": MessageSerializer(msgs_qs, many=True).data,
            },
            status=status.HTTP_200_OK,
        )

    def post(self, request, pk):
        app, is_grad, _is_comp = _get_authorized_application_for_chat(
            request.user, pk, allow_admin=False
        )
        if app.status == "WITHDRAWN":
            return Response(
                {"error": "لا يمكن المراسلة حول طلب تم سحبه من قِبل الخريج."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if is_grad and not app.is_messaging_unlocked:
            return Response(
                {
                    "error": (
                        "تُفتح المراسلة الداخلية للخريج فقط بعد نقل الطلب إلى حالة "
                        "«مُختار مبدئياً للمقابلة (Shortlisted)» أو بعد مبادرة الشركة بفتح المحادثة."
                    )
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        content = str(request.data.get("content") or request.data.get("message") or "").strip()
        if not content:
            return Response(
                {"error": "يرجى كتابة نص الرسالة قبل الإرسال."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        receiver = app.job.company.user if is_grad else app.profile.user
        msg = Message.objects.create(
            application=app,
            sender=request.user,
            receiver=receiver,
            content=content,
        )

        # إشعار الطرف الآخر برسالة جديدة (FR-22)
        snippet = content[:110] + ("..." if len(content) > 110 else "")
        create_notification(
            user=receiver,
            notif_type="NEW_MESSAGE",
            title=f"رسالة جديدة بخصوص وظيفة «{app.job.title}»",
            message=f"{request.user.name}: {snippet}",
            related_app_id=app.id,
        )

        return Response(
            {
                "message": "تم إرسال الرسالة بنجاح.",
                "messaging_unlocked": True,
                "data": MessageSerializer(msg).data,
            },
            status=status.HTTP_201_CREATED,
        )


class ApplicationMessagesMarkReadView(APIView):
    """تحديث حالة قراءة الرسائل الواردة للمستخدم الحالي (is_read=True — FR-32)."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        app, is_grad, is_comp = _get_authorized_application_for_chat(
            request.user, pk, allow_admin=False
        )
        if not (is_grad or is_comp):
            raise PermissionDenied("غير مصرح.")
        updated = Message.objects.filter(
            application=app, receiver=request.user, is_read=False
        ).update(is_read=True)
        return Response({"updated_count": updated}, status=status.HTTP_200_OK)

    def patch(self, request, pk):
        return self.post(request, pk)


class UnreadMessagesCountView(APIView):
    """إرجاع إجمالي الرسائل غير المقروءة وموزعة حسب الطلب لدعم Auto-Polling."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        rows = (
            Message.objects.filter(receiver=request.user, is_read=False)
            .values("application_id")
            .annotate(cnt=models.Count("id"))
        )
        by_app = {str(r["application_id"]): r["cnt"] for r in rows}
        total = sum(r["cnt"] for r in rows)
        return Response(
            {"unread_count": total, "by_application": by_app},
            status=status.HTTP_200_OK,
        )


# ============================================================
# تقارير مسار التوظيف (Hiring Funnel Reports — FR-21 / UC-08)
# ============================================================
def _funnel_counts_to_metrics(counts):
    total = int(counts.get("total_applications") or 0)
    submitted = int(counts.get("submitted_count") or 0)
    under_review = int(counts.get("under_review_count") or 0)
    shortlisted = int(counts.get("shortlisted_count") or 0)
    accepted = int(counts.get("accepted_count") or 0)
    hired = int(counts.get("hired_count") or 0)
    rejected = int(counts.get("rejected_count") or 0)
    withdrawn = int(counts.get("withdrawn_count") or 0)

    active = max(0, total - withdrawn)
    denom = active if active > 0 else total
    progressed_shortlisted = shortlisted + accepted + hired
    total_hired_stage = hired + accepted

    return {
        "total_applications": total,
        "active_applications": active,
        "submitted_count": submitted,
        "under_review_count": under_review,
        "shortlisted_count": shortlisted,
        "accepted_count": accepted,
        "hired_count": hired,
        "rejected_count": rejected,
        "withdrawn_count": withdrawn,
        "progressed_shortlisted_count": progressed_shortlisted,
        "effective_hired_count": total_hired_stage,
        "shortlist_rate": round((progressed_shortlisted / denom) * 100.0, 1) if denom else 0.0,
        "hire_conversion_rate": round((total_hired_stage / denom) * 100.0, 1) if denom else 0.0,
        "shortlist_to_hire_rate": (
            round((total_hired_stage / progressed_shortlisted) * 100.0, 1)
            if progressed_shortlisted
            else 0.0
        ),
    }


def _funnel_aggregations(prefix=""):
    def _q(st):
        return models.Q(**{f"{prefix}status": st})

    return {
        "total_applications": models.Count(f"{prefix}id"),
        "submitted_count": models.Count(f"{prefix}id", filter=_q("SUBMITTED")),
        "under_review_count": models.Count(f"{prefix}id", filter=_q("UNDER_REVIEW")),
        "shortlisted_count": models.Count(f"{prefix}id", filter=_q("SHORTLISTED")),
        "accepted_count": models.Count(f"{prefix}id", filter=_q("ACCEPTED")),
        "hired_count": models.Count(f"{prefix}id", filter=_q("HIRED")),
        "rejected_count": models.Count(f"{prefix}id", filter=_q("REJECTED")),
        "withdrawn_count": models.Count(f"{prefix}id", filter=_q("WITHDRAWN")),
    }


def build_hiring_funnel_data(apps_qs, *, include_companies=False, include_jobs=False):
    """حساب مؤشرات مسار الاختيار الأولي والتوظيف (FR-21) بشكل موحد للإدارة والشركات."""
    summary_counts = apps_qs.aggregate(**_funnel_aggregations(""))
    result = _funnel_counts_to_metrics(summary_counts)

    if include_jobs:
        job_ids = apps_qs.values_list("job_id", flat=True).distinct()
        job_rows = (
            Job.objects.filter(id__in=job_ids)
            .select_related("company")
            .annotate(
                total_applications=models.Count("applications"),
                submitted_count=models.Count("applications", filter=models.Q(applications__status="SUBMITTED")),
                under_review_count=models.Count("applications", filter=models.Q(applications__status="UNDER_REVIEW")),
                shortlisted_count=models.Count("applications", filter=models.Q(applications__status="SHORTLISTED")),
                accepted_count=models.Count("applications", filter=models.Q(applications__status="ACCEPTED")),
                hired_count=models.Count("applications", filter=models.Q(applications__status="HIRED")),
                rejected_count=models.Count("applications", filter=models.Q(applications__status="REJECTED")),
                withdrawn_count=models.Count("applications", filter=models.Q(applications__status="WITHDRAWN")),
            )
            .order_by("-total_applications", "-id")[:25]
        )
        result["jobs"] = [
            {
                "job_id": j.id,
                "title": j.title,
                "company_name": j.company.company_name,
                **_funnel_counts_to_metrics(
                    {
                        "total_applications": j.total_applications,
                        "submitted_count": j.submitted_count,
                        "under_review_count": j.under_review_count,
                        "shortlisted_count": j.shortlisted_count,
                        "accepted_count": j.accepted_count,
                        "hired_count": j.hired_count,
                        "rejected_count": j.rejected_count,
                        "withdrawn_count": j.withdrawn_count,
                    }
                ),
            }
            for j in job_rows
        ]

    if include_companies:
        from profiles.models import Company

        comp_rows = (
            Company.objects.annotate(
                jobs_count=models.Count("jobs", distinct=True),
                total_applications=models.Count("jobs__applications"),
                submitted_count=models.Count("jobs__applications", filter=models.Q(jobs__applications__status="SUBMITTED")),
                under_review_count=models.Count("jobs__applications", filter=models.Q(jobs__applications__status="UNDER_REVIEW")),
                shortlisted_count=models.Count("jobs__applications", filter=models.Q(jobs__applications__status="SHORTLISTED")),
                accepted_count=models.Count("jobs__applications", filter=models.Q(jobs__applications__status="ACCEPTED")),
                hired_count=models.Count("jobs__applications", filter=models.Q(jobs__applications__status="HIRED")),
                rejected_count=models.Count("jobs__applications", filter=models.Q(jobs__applications__status="REJECTED")),
                withdrawn_count=models.Count("jobs__applications", filter=models.Q(jobs__applications__status="WITHDRAWN")),
            )
            .filter(total_applications__gt=0)
            .order_by("-total_applications", "-id")[:25]
        )
        result["companies"] = [
            {
                "company_id": c.id,
                "company_name": c.company_name,
                "jobs_count": c.jobs_count,
                **_funnel_counts_to_metrics(
                    {
                        "total_applications": c.total_applications,
                        "submitted_count": c.submitted_count,
                        "under_review_count": c.under_review_count,
                        "shortlisted_count": c.shortlisted_count,
                        "accepted_count": c.accepted_count,
                        "hired_count": c.hired_count,
                        "rejected_count": c.rejected_count,
                        "withdrawn_count": c.withdrawn_count,
                    }
                ),
            }
            for c in comp_rows
        ]

    return result


class CompanyHiringFunnelView(APIView):
    """تقرير مسار الاختيار الأولي والتوظيف الخاص بالشركة ووظائفها (FR-21)."""

    permission_classes = [IsCompany]

    def get(self, request):
        company = getattr(request.user, "company_profile", None)
        if not company:
            return Response(
                _funnel_counts_to_metrics({}), status=status.HTTP_200_OK
            )

        apps_qs = Application.objects.filter(job__company=company)
        job_id = request.query_params.get("job_id")
        if job_id:
            try:
                apps_qs = apps_qs.filter(job_id=int(job_id))
            except (ValueError, TypeError):
                return Response(
                    {"error": "معرف الوظيفة غير صالح."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        data = build_hiring_funnel_data(apps_qs, include_jobs=True)
        return Response(data, status=status.HTTP_200_OK)

