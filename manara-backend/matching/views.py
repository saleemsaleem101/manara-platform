from rest_framework import generics, permissions, status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.exceptions import NotFound, PermissionDenied
from .models import MatchingResult
from .serializers import MatchingResultSerializer
from .services import MatchingService
from jobs.models import Job, Application
from profiles.models import GraduateProfile


class ApplicationMatchResultView(generics.RetrieveAPIView):
    serializer_class = MatchingResultSerializer
    permission_classes = [permissions.IsAuthenticated]
    lookup_field = "application_id"

    def get_queryset(self):
        user = self.request.user
        if getattr(user, 'role', '') == 'ADMIN':
            return MatchingResult.objects.all()
        # السماح للشركة صاحبة الوظيفة أو الخريج صاحب الطلب برؤية النتيجة
        return MatchingResult.objects.filter(
            application__profile__user=user
        ) | MatchingResult.objects.filter(
            application__job__company__user=user
        )


class JobMatchCalculationView(APIView):
    """
    حساب درجة التوافق الفورية بين الخريج ووظيفة معينة (FR-15, FR-16 & Class Diagram: calculateMatch).
    تتيح للخريج معرفة تفاصيل نقاط قوته وتوافقه مع الوظيفة قبل التقديم عليها.
    GET: حساب نقي (Pure Calculation) في الذاكرة دون تعديل قاعدة البيانات.
    POST: حفظ أو تحديث نتيجة المطابقة صراحة في جدول MATCH_RESULTS.
    """
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, job_id):
        job = Job.objects.filter(pk=job_id).first()
        if not job:
            raise NotFound("الوظيفة غير موجودة.")

        profile = getattr(request.user, "graduate_profile", None)
        if not profile:
            return Response(
                {"error": "يجب تسجيل الدخول كخريج لحساب نسبة التطابق مع الوظيفة."},
                status=status.HTTP_403_FORBIDDEN,
            )

        # حساب نقي (Pure Calculation) دون حفظ أو تعديل في قاعدة البيانات
        scores = MatchingService.calculate_match_scores(profile, job)
        final_score = scores['final_score']
        min_score = job.minimum_match_score if job.minimum_match_score is not None else 0.60
        is_eligible = final_score >= min_score

        data = {
            "job": job.id,
            "graduate": profile.id,
            "skills_score": scores["skills_score"],
            "projects_score": scores["projects_score"],
            "specialization_score": scores["specialization_score"],
            "experience_score": scores["experience_score"],
            "qualification_score": scores["qualification_score"],
            "final_score": final_score,
            "is_eligible": is_eligible,
            "minimum_match_score": min_score,
            "required_projects": getattr(job, "required_projects", 0),
            "required_exp_months": int(job.effective_required_exp_months),
            "allow_related_majors": bool(getattr(job, "allow_related_majors", True)),
            "top_k_limit": getattr(job, "top_k_limit", 10),
            "match_breakdown": scores.get("match_breakdown", {}),
            "weights": {
                "skills_weight": job.skills_weight,
                "projects_weight": getattr(job, "projects_weight", 0.20),
                "specialization_weight": job.specialization_weight,
                "experience_weight": job.experience_weight,
                "qualification_weight": job.qualification_weight,
            },
        }
        return Response(data, status=status.HTTP_200_OK)

    def post(self, request, job_id):
        job = Job.objects.filter(pk=job_id).first()
        if not job:
            raise NotFound("الوظيفة غير موجودة.")

        profile = getattr(request.user, "graduate_profile", None)
        if not profile:
            return Response(
                {"error": "يجب تسجيل الدخول كخريج لحفظ نتيجة التطابق."},
                status=status.HTTP_403_FORBIDDEN,
            )

        match_result = MatchingService.calculate_graduate_job_match(profile, job)
        serializer = MatchingResultSerializer(match_result)
        data = serializer.data
        data["is_eligible"] = match_result.is_eligible()
        data["minimum_match_score"] = job.minimum_match_score
        return Response(data, status=status.HTTP_201_CREATED)


class JobCandidateRankView(APIView):
    """
    ترتيب المرشحين المتقدمين للوظيفة وفق درجة التوافق (FR-17 & Class Diagram: rankCandidates).
    متاحة للشركة المالكة للوظيفة ومدير النظام.
    """
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, job_id):
        job = Job.objects.filter(pk=job_id).first()
        if not job:
            raise NotFound("الوظيفة غير موجودة.")

        is_owner = (
            hasattr(request.user, "company_profile")
            and job.company_id == request.user.company_profile.id
        )
        is_admin = request.user.role == "ADMIN"
        if not (is_owner or is_admin):
            raise PermissionDenied("لا تملك صلاحية استعراض مرشحي هذه الوظيفة.")

        min_score = job.minimum_match_score if job.minimum_match_score is not None else 0.60
        range_param = request.query_params.get("range", "").upper()
        top_k_param = request.query_params.get("top_k")

        # معالجة نطاق العرض Top-K ديناميكياً دون رفض آلي لبقية المتقدمين (FR-17)
        if range_param in ("TOP_K", "SHORTLIST"):
            if top_k_param is not None:
                tk_clean = str(top_k_param).strip().upper()
                if tk_clean in ("ALL", "0", ""):
                    resolved_k = None
                else:
                    try:
                        parsed_k = int(tk_clean)
                        resolved_k = parsed_k if parsed_k > 0 else None
                    except (ValueError, TypeError):
                        resolved_k = getattr(job, "top_k_limit", 10)
            else:
                resolved_k = getattr(job, "top_k_limit", 10)
            ranked_apps = MatchingService.rank_candidates(
                job, min_score=min_score, top_k=resolved_k, enforce_min_score=True
            )
        elif range_param in ("RECOMMENDED", "HIGHLY_RECOMMENDED"):
            ranked_apps = MatchingService.rank_candidates(
                job, min_score=min_score, enforce_min_score=True
            )
        elif range_param in ("BELOW", "OTHER"):
            ranked_apps = MatchingService.rank_candidates(job).filter(
                matching_result__final_score__lt=min_score
            )
        else:
            ranked_apps = MatchingService.rank_candidates(job)
            if top_k_param is not None:
                tk_clean = str(top_k_param).strip().upper()
                if tk_clean not in ("ALL", "0", ""):
                    try:
                        parsed_k = int(tk_clean)
                        if parsed_k > 0:
                            ranked_apps = ranked_apps[:parsed_k]
                    except (ValueError, TypeError):
                        pass

        from jobs.serializers import ApplicationSerializer
        serializer = ApplicationSerializer(ranked_apps, many=True, context={'request': request})
        return Response(serializer.data, status=status.HTTP_200_OK)
