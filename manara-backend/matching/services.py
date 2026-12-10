from .models import MatchingResult


class MatchingService:
    """
    خدمة المطابقة الذكية وفق مخطط الأصناف UML (Class Diagram الشكل 3-4)
    ومعادلة الجمع الموزون الخماسية المعتمدة في جدول (2-1) و FR-15..FR-18:
    Score = ws*Ss + wp*Sp + we*Se + wm*Sm + wq*Sq
    sum(weights) = 1
    """

    LEVEL_RANKS = {
        "BEGINNER": 1,
        "INTERMEDIATE": 2,
        "ADVANCED": 3,
        "EXPERT": 4,
    }

    # الحد الأقصى للمهارات التقنية المعتمدة في الحساب لمنع تضخيم المهارات (Skill Stuffing - 11.2.2)
    MAX_TECHNICAL_SKILLS = 15

    @staticmethod
    def jaccard_similarity(set_a, set_b):
        """
        حساب معامل تشابه Jaccard (+ jaccardSimilarity في مخطط الأصناف):
        J(A, B) = |A ∩ B| / |A ∪ B|
        """
        s_a = set(set_a)
        s_b = set(set_b)
        union = s_a.union(s_b)
        if not union:
            return 1.0
        return len(s_a.intersection(s_b)) / len(union)

    @classmethod
    def jaccardSimilarity(cls, set_a, set_b):
        """الاسم المطابق لـ Class Diagram (الشكل 3-4)."""
        return cls.jaccard_similarity(set_a, set_b)

    # وزن المهارات الإضافية للخريج غير المطلوبة في الوظيفة (0.0 لمنع معاقبة الخريج على امتلاك مهارات إضافية)
    EXTRA_SKILLS_WEIGHT = 0.0

    @staticmethod
    def _is_technical_skill(skill_relation):
        """التحقق من أن المهارة تقنية وليست ناعمة (Hard Skills Only في 11.2.2)."""
        skill_obj = getattr(skill_relation, "skill", None)
        return getattr(skill_obj, "category", "TECHNICAL") != "SOFT"

    @classmethod
    def calculate_skills_match(cls, graduate_skills, required_skills):
        r"""
        حساب معامل تغطية المهارات المطلوبة غير المتماثل بمستويات الإتقان (حالة Tversky بدون عقوبة الإضافات):
        Ss = (sum_{s in G and R} w_s * level_factor) / (sum_{s in R} w_s + sum_{s in G \ R} w_extra)
        حيث w_extra = 0.0 لمنع معاقبة الخريج على مهاراته الإضافية، مع قصر الحساب على المهارات التقنية
        وسقف MAX_TECHNICAL_SKILLS = 15 لمنع تضخيم المهارات (Skill Stuffing).
        وفي حال وجود مهارات إلزامية (is_required=True)، يتم تطبيق نسبة استيفاء المهارات الإلزامية:
        Ss_final = Ss * (mandatory_matched / mandatory_total)
        """
        tech_required = [rs for rs in required_skills if cls._is_technical_skill(rs)]
        if not tech_required:
            return 1.0

        tech_graduate = [gs for gs in graduate_skills if cls._is_technical_skill(gs)][
            : cls.MAX_TECHNICAL_SKILLS
        ]

        grad_map = {gs.skill_id: gs for gs in tech_graduate}
        req_map = {rs.skill_id: rs for rs in tech_required}

        intersection_sum = 0.0
        union_sum = sum(rs.weight for rs in tech_required)

        # المهارات الإلزامية
        mandatory_total = sum(1 for rs in tech_required if rs.is_required)
        mandatory_matched = 0

        for rs in tech_required:
            if rs.skill_id in grad_map:
                gs = grad_map[rs.skill_id]
                grad_lvl = cls.LEVEL_RANKS.get(gs.proficiency_level, 2)
                req_lvl = cls.LEVEL_RANKS.get(rs.required_level, 2)
                level_factor = min(grad_lvl / req_lvl, 1.0) if req_lvl > 0 else 1.0
                intersection_sum += rs.weight * level_factor
                if rs.is_required:
                    mandatory_matched += 1

        # مهارات الخريج الإضافية غير المطلوبة في الوظيفة بوزن 0.0 (تغطية غير متماثلة)
        extra_skills_count = len(set(grad_map.keys()) - set(req_map.keys()))
        union_sum += extra_skills_count * cls.EXTRA_SKILLS_WEIGHT

        if union_sum == 0:
            base_score = 1.0
        else:
            base_score = intersection_sum / union_sum

        if mandatory_total > 0:
            mandatory_ratio = mandatory_matched / mandatory_total
            base_score *= mandatory_ratio

        return round(min(max(base_score, 0.0), 1.0), 4)

    @classmethod
    def calculate_projects_match(cls, graduate_projects, required_projects=0):
        """
        حساب معيار المشاريع البرمجية الموثقة Sp وفق الفقرة (12.2.2):
        Sp = min(P_grad / P_req, 1.0) عند اشتراط مشاريع (required_projects > 0)، و 1.0 عند عدم الاشتراط.
        يُحتسب فقط المشروع الموثق برابط GitHub أو رابط عمل حي (project_url).
        """
        req = int(required_projects or 0)
        if req <= 0:
            return 1.0

        verified_count = sum(
            1
            for p in graduate_projects
            if (getattr(p, "github_url", None) or "").strip()
            or (getattr(p, "project_url", None) or "").strip()
        )
        return round(min(verified_count / req, 1.0), 4)

    @classmethod
    def calculateProjectsMatch(cls, graduate_projects, required_projects=0):
        """الاسم التوافقي لدالة معيار المشاريع."""
        return cls.calculate_projects_match(graduate_projects, required_projects)

    @staticmethod
    def calculate_score(skills_score, *args, **kwargs):
        """
        حساب الدرجة النهائية للمطابقة (+ calculateScore في مخطط الأصناف و جدول 2-1):
        - الخماسي المعتمد: calculate_score(skills_score, projects_score, exp_score, spec_score, qual_score, job)
          Score = Ws*Ss + Wp*Sp + We*Se + Wm*Sm + Wq*Sq
        - التوافق الرباعي القديم: calculate_score(skills_score, spec_score, exp_score, qual_score, job)
        """
        if len(args) == 4 and hasattr(args[3], "skills_weight") and "job" not in kwargs:
            spec_score, exp_score, qual_score, job = args
            projects_score = kwargs.get("projects_score", 0.0)
        elif (
            len(args) == 5 and hasattr(args[4], "skills_weight") and "job" not in kwargs
        ):
            projects_score, exp_score, spec_score, qual_score, job = args
        elif not args and "job" in kwargs:
            projects_score = kwargs.get("projects_score", 0.0)
            exp_score = kwargs.get("experience_score", kwargs.get("exp_score", 0.0))
            spec_score = kwargs.get(
                "specialization_score", kwargs.get("spec_score", 0.0)
            )
            qual_score = kwargs.get(
                "qualification_score", kwargs.get("qual_score", 0.0)
            )
            job = kwargs["job"]
        else:
            raise TypeError("Invalid arguments for MatchingService.calculate_score")

        final_score = (
            (float(skills_score) * float(job.skills_weight))
            + (float(projects_score) * float(getattr(job, "projects_weight", 0.0)))
            + (float(exp_score) * float(job.experience_weight))
            + (float(spec_score) * float(job.specialization_weight))
            + (float(qual_score) * float(job.qualification_weight))
        )
        return round(min(max(final_score, 0.0), 1.0), 4)

    @classmethod
    def calculateScore(cls, *args, **kwargs):
        """الاسم المطابق لـ Class Diagram (الشكل 3-4)."""
        return cls.calculate_score(*args, **kwargs)

    @classmethod
    def calculate_match_scores(cls, profile, job):
        """
        حساب معايير التوافق الخمسة بين الخريج والوظيفة وفق الفصل الثاني (10.2.2 - 12.2.2) و FR-15:
        1. مطابقة المهارات التقنية Ss (التغطية غير المتماثلة بدون عقوبة الإضافات)
        2. مطابقة المشاريع البرمجية الموثقة Sp (مستقل، برابط GitHub أو Live Demo)
        3. مطابقة سنوات الخبرة Se
        4. مطابقة التخصص Sm
        5. مطابقة المؤهل العلمي Sq
        6. الدرجة النهائية Score = ws*Ss + wp*Sp + we*Se + wm*Sm + wq*Sq
        """
        # 1. حساب مطابقة المهارات التقنية (Skills Score)
        if hasattr(job, "required_skills_set") and hasattr(
            job.required_skills_set, "all"
        ):
            required_skills = list(
                job.required_skills_set.select_related("skill").all()
            )
        elif hasattr(job, "required_skills") and hasattr(job.required_skills, "all"):
            required_skills = list(job.required_skills.select_related("skill").all())
        else:
            required_skills = []
        graduate_skills = list(profile.skills.select_related("skill").all())
        skills_score = cls.calculate_skills_match(graduate_skills, required_skills)

        # 2. حساب مطابقة المشاريع البرمجية الموثقة كمعيار مستقل (Projects Score)
        projects_list = list(profile.projects.all())
        projects_score = cls.calculate_projects_match(
            projects_list, getattr(job, "required_projects", 0)
        )

        # 3. حساب مطابقة التخصص (Specialization Score)
        # توثيق: مطابقة التخصص تعتمد أولاً على الربط العلائقي مع Major، ثم المطابقة النصية بـ icontains لمرونة الصيغ العربية
        p_spec = (profile.specialization or "").strip().lower()
        j_spec = (
            (
                getattr(job, "specialization_required", "")
                or getattr(job, "required_major", "")
                or ""
            )
            .strip()
            .lower()
        )

        major_matched = False
        if getattr(job, "major_id", None):
            if profile.qualifications.filter(major_id=job.major_id).exists():
                major_matched = True
            elif job.major and (
                job.major.major_name.strip().lower() in p_spec
                or p_spec in job.major.major_name.strip().lower()
            ):
                major_matched = True
            elif (
                job.major
                and profile.qualifications.filter(
                    major__major_name__icontains=job.major.major_name
                ).exists()
            ):
                major_matched = True
        elif j_spec:
            if p_spec and (p_spec in j_spec or j_spec in p_spec):
                major_matched = True
            elif profile.qualifications.filter(
                major__major_name__icontains=j_spec
            ).exists():
                major_matched = True

        specialization_score = 1.0 if major_matched else 0.0

        # 3. حساب مطابقة سنوات الخبرة (Experience Score)
        req_exp = float(
            getattr(job, "minimum_experience_years", 0.0)
            or getattr(job, "required_exp", 0.0)
            or 0.0
        )

        # حساب الخبرة التراكمية من جدول experiences العلائقي
        from django.utils import timezone

        today = timezone.now().date()
        total_exp_days = 0
        for exp in profile.experiences.all():
            start = exp.start_date
            end = exp.end_date or today
            if start and end >= start:
                total_exp_days += (end - start).days

        calculated_years = round(total_exp_days / 365.25, 1)

        # تحليل نص الخبرة باللغة العربية عبر mapping صريح يسبق Regex
        val_str = str(profile.years_of_experience or "").strip()
        EXP_ARABIC_MAPPING = {
            "حديث التخرج": 0.0,
            "حديث تخرج": 0.0,
            "بدون خبرة": 0.0,
            "لا يوجد": 0.0,
            "صفر": 0.0,
            "أقل من سنة": 0.5,
            "سنة": 1.0,
            "سنة واحدة": 1.0,
            "سنتين": 2.0,
            "ثلاث سنوات": 3.0,
            "أربع سنوات": 4.0,
            "خمس سنوات": 5.0,
        }

        grad_exp_val = None
        for arabic_term, mapped_val in EXP_ARABIC_MAPPING.items():
            if arabic_term in val_str:
                grad_exp_val = mapped_val
                break

        if grad_exp_val is None:
            try:
                import re

                m = re.findall(r"\d+\.?\d*", val_str)
                grad_exp_val = float(m[0]) if m else 0.0
            except (ValueError, TypeError):
                grad_exp_val = 0.0

        grad_exp = max(grad_exp_val, calculated_years)
        experience_score = 1.0 if req_exp == 0.0 else min(grad_exp / req_exp, 1.0)

        # 5. حساب مطابقة المؤهل العلمي (Qualification Score)
        qualification_levels = {
            "DIPLOMA": 1,
            "BACHELOR": 2,
            "MASTER": 3,
            "DOCTORATE": 4,
        }
        qual_records = profile.qualifications.all()
        if qual_records.exists():
            grad_lvl = max(qualification_levels.get(q.degree, 2) for q in qual_records)
        else:
            grad_lvl = qualification_levels.get(profile.qualification_level, 2)
        job_lvl = qualification_levels.get(job.qualification_required, 2)
        qualification_score = min(grad_lvl / job_lvl, 1.0)

        # 6. حساب النتيجة الإجمالية الموزونة الخماسية (Final Score)
        final_score = cls.calculate_score(
            skills_score,
            projects_score,
            experience_score,
            specialization_score,
            qualification_score,
            job,
        )

        return {
            "skills_score": round(skills_score, 4),
            "projects_score": round(projects_score, 4),
            "specialization_score": round(specialization_score, 4),
            "experience_score": round(experience_score, 4),
            "qualification_score": round(qualification_score, 4),
            "final_score": final_score,
        }

    @classmethod
    def compare_profiles(cls, application):
        """
        مقارنة بيانات الخريج مع متطلبات الوظيفة (+ compareProfiles في مخطط الأصناف).
        """
        job = application.job
        profile = application.profile

        scores = cls.calculate_match_scores(profile, job)

        # حفظ أو تحديث النتيجة في قاعدة البيانات
        result, _ = MatchingResult.objects.update_or_create(
            application=application,
            defaults={"job": job, "graduate": profile, **scores},
        )

        # تحديث حقل match_score في Application أيضاً وفق مخطط ERD الجديد
        application.match_score = scores["final_score"]
        application.save(update_fields=["match_score"])

        return result

    @classmethod
    def calculate_graduate_job_match(cls, graduate, job):
        """حساب المطابقة المباشرة بين خريج ووظيفة وحفظ النتيجة في MATCH_RESULTS."""
        scores = cls.calculate_match_scores(graduate, job)
        result, _ = MatchingResult.objects.update_or_create(
            job=job, graduate=graduate, application=None, defaults=scores
        )
        return result

    @classmethod
    def compareProfiles(cls, application):
        """الاسم المطابق لـ Class Diagram (الشكل 3-4)."""
        return cls.compare_profiles(application)

    @staticmethod
    def rank_candidates(job, applications=None):
        """
        ترتيب المرشحين المتقدمين لوظيفة وفق درجة التوافق (+ rankCandidates في مخطط الأصناف و FR-17).
        تسريع الأداء عبر prefetch للمهارات والمشاريع واستخدام annotate لدرجة المطابقة (NFR-03).
        """
        from jobs.models import Application
        from django.db.models import F

        if applications is None:
            applications = Application.objects.filter(job=job)
        return (
            applications.select_related("profile", "profile__user", "matching_result")
            .prefetch_related(
                "profile__skills__skill",
                "profile__projects",
                "profile__qualifications",
                "profile__experiences",
            )
            .annotate(ranked_score=F("matching_result__final_score"))
            .order_by("-ranked_score", "-applied_at")
        )

    @classmethod
    def rankCandidates(cls, job, applications=None):
        """الاسم المطابق لـ Class Diagram (الشكل 3-4)."""
        return cls.rank_candidates(job, applications)

    @classmethod
    def _bulk_recalculate_applications(
        cls, apps, *, fixed_job=None, fixed_profile=None
    ):
        """دالة مساعدة مشتركة لتحديث Application و MatchingResult ذرياً عبر bulk_update."""
        from jobs.models import Application
        from django.db import transaction

        if not apps:
            return []

        results = []
        apps_to_update = []
        results_to_update = []
        results_to_create = []
        update_fields = [
            "job",
            "graduate",
            "skills_score",
            "projects_score",
            "specialization_score",
            "experience_score",
            "qualification_score",
            "final_score",
        ]

        with transaction.atomic():
            for app in apps:
                profile = fixed_profile or app.profile
                job = fixed_job or app.job
                scores = cls.calculate_match_scores(profile, job)
                app.match_score = scores["final_score"]
                apps_to_update.append(app)

                mr = getattr(app, "matching_result", None)
                if mr:
                    mr.job = job
                    mr.graduate = profile
                    mr.skills_score = scores["skills_score"]
                    mr.projects_score = scores["projects_score"]
                    mr.specialization_score = scores["specialization_score"]
                    mr.experience_score = scores["experience_score"]
                    mr.qualification_score = scores["qualification_score"]
                    mr.final_score = scores["final_score"]
                    results_to_update.append(mr)
                    results.append(mr)
                else:
                    new_mr = MatchingResult(
                        application=app,
                        job=job,
                        graduate=profile,
                        **scores,
                    )
                    results_to_create.append(new_mr)
                    results.append(new_mr)

            if apps_to_update:
                Application.objects.bulk_update(apps_to_update, ["match_score"])
            if results_to_update:
                MatchingResult.objects.bulk_update(results_to_update, update_fields)
            if results_to_create:
                MatchingResult.objects.bulk_create(results_to_create)

        return results

    @classmethod
    def recalculate_for_job(cls, job):
        """
        إعادة حساب درجات المطابقة لجميع الطلبات النشطة لوظيفة معينة عبر bulk_update ومعاملة ذرية (P2).
        مهيأة للنقل إلى مهمة خلفية غير متزامنة (Celery Task).
        """
        from jobs.models import Application

        apps = list(
            Application.objects.filter(job=job)
            .exclude(status="WITHDRAWN")
            .select_related("profile", "matching_result")
            .prefetch_related(
                "profile__skills__skill",
                "profile__projects",
                "profile__qualifications__major",
                "profile__experiences",
            )
        )
        return cls._bulk_recalculate_applications(apps, fixed_job=job)

    @classmethod
    def recalculate_for_profile(cls, profile):
        """
        إعادة حساب درجات المطابقة لجميع طلبات الخريج النشطة عبر bulk_update ومعاملة ذرية (P2).
        مهيأة للنقل إلى مهمة خلفية غير متزامنة (Celery Task).
        """
        from jobs.models import Application

        apps = list(
            Application.objects.filter(profile=profile)
            .exclude(status="WITHDRAWN")
            .select_related("job", "job__major", "matching_result")
            .prefetch_related("job__required_skills__skill")
        )
        return cls._bulk_recalculate_applications(apps, fixed_profile=profile)


def calculate_application_match(application):
    """دالة توافقية تستدعي MatchingService.compare_profiles مباشرة."""
    return MatchingService.compare_profiles(application)
