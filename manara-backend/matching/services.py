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

    QUALIFICATION_LEVELS = {
        "HIGH_SCHOOL": 0,
        "DIPLOMA": 1,
        "BACHELOR": 2,
        "MASTER": 3,
        "DOCTORATE": 4,
    }

    CANONICAL_MAJOR_GROUPS = {
        "computer_science": {
            "علوم الحاسب",
            "علوم الحاسوب",
            "علوم الكمبيوتر",
            "computer science",
            "cs",
        },
        "software_engineering": {
            "هندسة البرمجيات",
            "هندسة برمجيات",
            "software engineering",
            "se",
        },
        "information_technology": {
            "تقنية المعلومات",
            "تقنية معلومات",
            "تكنولوجيا المعلومات",
            "تكنولوجيا معلومات",
            "تقنيه المعلومات",
            "information technology",
            "it",
        },
        "information_systems": {
            "نظم المعلومات",
            "نظم المعلومات الحاسوبية",
            "نظم المعلومات الادارية",
            "نظم معلومات",
            "information systems",
            "computer information systems",
            "cis",
            "mis",
        },
        "cybersecurity": {
            "الامن السيبراني",
            "امن المعلومات",
            "الامن السيبراني والشبكات",
            "امن سيبراني",
            "cybersecurity",
            "cyber security",
            "information security",
            "infosec",
        },
        "data_ai": {
            "علوم البيانات",
            "علم البيانات",
            "علوم البيانات والتحليل الرقمي",
            "الذكاء الاصطناعي",
            "الذكاء الاصطناعي وعلوم البيانات",
            "الذكاء الاصطناعي وعلم البيانات",
            "ذكاء الأعمال وتحليل البيانات",
            "ذكاء اصطناعي",
            "data science",
            "artificial intelligence",
            "ai",
        },
        "computer_networks_engineering": {
            "هندسة الحاسب",
            "هندسة الحاسوب",
            "هندسة الشبكات",
            "هندسة الشبكات والاتصالات",
            "شبكات الحاسوب",
            "computer engineering",
            "network engineering",
            "computer networks",
            "ce",
        },
    }

    COMPUTING_TEXT_KEYWORDS = (
        "حاسوب",
        "حاسب",
        "برمجيات",
        "برمجة",
        "معلومات",
        "سيبراني",
        "شبكات",
        "بيانات",
        "ذكاء اصطناعي",
        "اتصالات",
        "computer",
        "computing",
        "software",
        "information technology",
        "information systems",
        "cyber",
        "network",
        "data science",
        "artificial intelligence",
    )

    # الحد الأقصى للمهارات التقنية المعتمدة في الحساب لمنع تضخيم المهارات (Skill Stuffing - 11.2.2)
    MAX_TECHNICAL_SKILLS = 15

    @staticmethod
    def _normalize_major_text(value):
        """تطبيع النص العربي والإنجليزي لاسم التخصص الأكاديمي لمقارنة دقيقة."""
        text = str(value or "").strip().lower()
        for src, dst in (("أ", "ا"), ("إ", "ا"), ("آ", "ا"), ("ة", "ه"), ("ى", "ي")):
            text = text.replace(src, dst)
        return " ".join(text.split())

    @classmethod
    def _classify_major_text(cls, value, major_obj=None):
        """تحديد التخصص المعياري وما إذا كان من عائلة تخصصات الحاسوب وتقنية المعلومات."""
        norm = cls._normalize_major_text(value)
        if not norm and major_obj is not None:
            norm = cls._normalize_major_text(getattr(major_obj, "major_name", ""))
        canonical = None
        for group_key, aliases in cls.CANONICAL_MAJOR_GROUPS.items():
            normalized_aliases = {cls._normalize_major_text(alias) for alias in aliases}
            if norm in normalized_aliases:
                canonical = group_key
                break
        is_computing = bool(canonical)
        if not is_computing and major_obj is not None and getattr(major_obj, "is_computing_major", False):
            is_computing = True
        if not is_computing and norm:
            is_computing = any(kw in norm for kw in cls.COMPUTING_TEXT_KEYWORDS)
        return norm, canonical, is_computing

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

    @staticmethod
    def _build_skill_canonical_map():
        """بناء خريطة توحيد معرفات المهارات باستخدام جدول SkillAlias (الفقرة 11.2.2)."""
        try:
            from profiles.models import Skill, SkillAlias

            alias_by_norm = {
                a.normalized_alias or SkillAlias.normalize_text(a.alias_name): a.skill_id
                for a in SkillAlias.objects.only("normalized_alias", "alias_name", "skill_id")
            }
            if not alias_by_norm:
                return {}
            canonical_map = {}
            for sk in Skill.objects.only("id", "name"):
                norm = SkillAlias.normalize_text(sk.name)
                target_id = alias_by_norm.get(norm)
                if target_id and target_id != sk.id:
                    canonical_map[sk.id] = target_id
            # حل السلاسل القصيرة (إن وجدت) مع حماية من الحلقات
            resolved = {}
            for src_id in canonical_map:
                curr = src_id
                seen = set()
                while curr in canonical_map and curr not in seen:
                    seen.add(curr)
                    curr = canonical_map[curr]
                resolved[src_id] = curr
            return resolved
        except Exception:
            return {}

    @classmethod
    def _evaluate_skills_with_breakdown(
        cls, graduate_skills, required_skills, *, canonical_map=None
    ):
        """حساب معامل تغطية المهارات المطلوبة مع دعم مترادفات SkillAlias وتفصيل المستوفاة والناقصة (FR-16)."""
        tech_required = [rs for rs in required_skills if cls._is_technical_skill(rs)]
        all_tech_graduate = [gs for gs in graduate_skills if cls._is_technical_skill(gs)]
        tech_graduate = all_tech_graduate[: cls.MAX_TECHNICAL_SKILLS]

        if not tech_required:
            return 1.0, {
                "score": 1.0,
                "required_count": 0,
                "matched": [],
                "missing_required": [],
                "missing_optional": [],
                "extra": [
                    {
                        "skill_id": gs.skill_id,
                        "name": gs.skill.name,
                        "graduate_level": gs.proficiency_level,
                    }
                    for gs in tech_graduate
                ],
                "extra_count": len(tech_graduate),
                "mandatory_total": 0,
                "mandatory_matched": 0,
                "meets_mandatory": True,
                "mandatory_missing_count": 0,
                "capped_applied": len(all_tech_graduate) > cls.MAX_TECHNICAL_SKILLS,
                "status": "MET",
            }

        if canonical_map is None:
            canonical_map = cls._build_skill_canonical_map()

        def _canon_id(skill_id):
            return canonical_map.get(skill_id, skill_id)

        grad_map = {gs.skill_id: gs for gs in tech_graduate}
        grad_canonical_map = {}
        for gs in tech_graduate:
            cid = _canon_id(gs.skill_id)
            prev = grad_canonical_map.get(cid)
            if prev is None or (
                cls.LEVEL_RANKS.get(gs.proficiency_level, 2)
                > cls.LEVEL_RANKS.get(prev.proficiency_level, 2)
            ):
                grad_canonical_map[cid] = gs

        req_canonical_ids = {_canon_id(rs.skill_id) for rs in tech_required}

        intersection_sum = 0.0
        union_sum = sum(rs.weight for rs in tech_required)

        mandatory_total = sum(1 for rs in tech_required if rs.is_required)
        mandatory_matched = 0
        matched_list = []
        missing_required = []
        missing_optional = []

        for rs in tech_required:
            skill_name = rs.skill.name
            gs = grad_map.get(rs.skill_id) or grad_canonical_map.get(_canon_id(rs.skill_id))
            if gs is not None:
                grad_lvl = cls.LEVEL_RANKS.get(gs.proficiency_level, 2)
                req_lvl = cls.LEVEL_RANKS.get(rs.required_level, 2)
                level_factor = min(grad_lvl / req_lvl, 1.0) if req_lvl > 0 else 1.0
                intersection_sum += rs.weight * level_factor
                if rs.is_required:
                    mandatory_matched += 1
                matched_list.append(
                    {
                        "skill_id": rs.skill_id,
                        "name": skill_name,
                        "matched_via": gs.skill.name if gs.skill_id != rs.skill_id else skill_name,
                        "required_level": rs.required_level,
                        "graduate_level": gs.proficiency_level,
                        "is_required": bool(rs.is_required),
                        "level_factor": round(level_factor, 2),
                        "status": "MET" if level_factor >= 1.0 else "PARTIAL_LEVEL",
                    }
                )
            else:
                item = {
                    "skill_id": rs.skill_id,
                    "name": skill_name,
                    "required_level": rs.required_level,
                    "is_required": bool(rs.is_required),
                }
                if rs.is_required:
                    missing_required.append(item)
                else:
                    missing_optional.append(item)

        extra_list = [
            {
                "skill_id": gs.skill_id,
                "name": gs.skill.name,
                "graduate_level": gs.proficiency_level,
            }
            for gs in tech_graduate
            if _canon_id(gs.skill_id) not in req_canonical_ids
        ]
        union_sum += len(extra_list) * cls.EXTRA_SKILLS_WEIGHT

        if union_sum == 0:
            base_score = 1.0
        else:
            base_score = intersection_sum / union_sum

        final_score = round(min(max(base_score, 0.0), 1.0), 4)
        status_label = "MET" if final_score >= 1.0 else ("PARTIAL" if matched_list else "MISSING")
        meets_mandatory = mandatory_total == 0 or mandatory_matched == mandatory_total
        mandatory_missing_count = max(0, mandatory_total - mandatory_matched)

        return final_score, {
            "score": final_score,
            "required_count": len(tech_required),
            "matched": matched_list,
            "missing_required": missing_required,
            "missing_optional": missing_optional,
            "extra": extra_list,
            "extra_count": len(extra_list),
            "mandatory_total": mandatory_total,
            "mandatory_matched": mandatory_matched,
            "meets_mandatory": meets_mandatory,
            "mandatory_missing_count": mandatory_missing_count,
            "capped_applied": len(all_tech_graduate) > cls.MAX_TECHNICAL_SKILLS,
            "status": status_label,
        }

    @classmethod
    def calculate_skills_match(cls, graduate_skills, required_skills):
        r"""
        حساب معامل تغطية المهارات التقنية المطلوبة الموزون بمستوى الإتقان (حالة Tversky عند w_extra = 0.0):
        Ss(A, B) = sum_{s in A & B} (w_s * min(L_grad(s) / L_req(s), 1)) / sum_{s in B} w_s
        مع w_extra = 0.0 لمنع معاقبة الخريج على مهاراته الإضافية، ودون ضرب معامل الإلزامية لتفادي
        العقوبة المزدوجة (تُمرَّر المهارات الإلزامية الناقصة كحقول تحذير مستقلة في match_breakdown)،
        وبقصر الحساب على المهارات التقنية وسقف MAX_TECHNICAL_SKILLS = 15 (Skill Stuffing).
        """
        score, _ = cls._evaluate_skills_with_breakdown(graduate_skills, required_skills)
        return score

    @classmethod
    def _evaluate_projects_with_breakdown(cls, graduate_projects, required_projects=0):
        """تقييم معيار المشاريع البرمجية الموثقة Sp وتفاصيله (12.2.2 و FR-16)."""
        req = int(required_projects or 0)
        verified_projects = [
            p
            for p in graduate_projects
            if (getattr(p, "github_url", None) or "").strip()
            or (getattr(p, "project_url", None) or "").strip()
        ]
        score = 1.0 if req <= 0 else round(min(len(verified_projects) / req, 1.0), 4)
        status_label = "MET" if score >= 1.0 else ("PARTIAL" if verified_projects else "MISSING")
        return score, {
            "score": score,
            "required_projects": req,
            "verified_count": len(verified_projects),
            "total_submitted_count": len(graduate_projects),
            "verified_projects": [
                {
                    "id": getattr(p, "id", None),
                    "title": getattr(p, "title", ""),
                    "has_github": bool((getattr(p, "github_url", None) or "").strip()),
                    "has_demo": bool((getattr(p, "project_url", None) or "").strip()),
                }
                for p in verified_projects
            ],
            "unverified_count": max(0, len(graduate_projects) - len(verified_projects)),
            "missing_count": max(0, req - len(verified_projects)),
            "status": status_label,
        }

    @classmethod
    def calculate_projects_match(cls, graduate_projects, required_projects=0):
        """
        حساب معيار المشاريع البرمجية الموثقة Sp وفق الفقرة (12.2.2):
        Sp = min(P_grad / P_req, 1.0) عند اشتراط مشاريع (required_projects > 0)، و 1.0 عند عدم الاشتراط.
        يُحتسب فقط المشروع الموثق برابط GitHub أو رابط عمل حي (project_url).
        """
        score, _ = cls._evaluate_projects_with_breakdown(graduate_projects, required_projects)
        return score

    @classmethod
    def calculateProjectsMatch(cls, graduate_projects, required_projects=0):
        """الاسم التوافقي لدالة معيار المشاريع."""
        return cls.calculate_projects_match(graduate_projects, required_projects)

    @classmethod
    def _evaluate_major_with_breakdown(cls, profile, job, qual_records=None):
        """
        حساب مطابقة التخصص الأكاديمي الهرمي Sm وفق الفقرة (12.2.2) وجدول (2-1):
        - 1.0 عند عدم اشتراط تخصص محدد للوظيفة (NOT_REQUIRED) أو عند التطابق التام.
        - 0.5 لتخصص حاسوبي متقارب عند تفعيل allow_related_majors.
        - 0.0 لغير ذلك.
        """
        if qual_records is None:
            qual_records = list(profile.qualifications.select_related("major").all())

        allow_related = bool(getattr(job, "allow_related_majors", True))
        job_major_obj = getattr(job, "major", None) if getattr(job, "major_id", None) else None
        job_spec_raw = (
            getattr(job, "required_major", "")
            or getattr(job, "specialization_required", "")
            or (job_major_obj.major_name if job_major_obj else "")
            or ""
        ).strip()
        job_norm, job_canonical, job_is_computing = cls._classify_major_text(
            job_spec_raw, job_major_obj
        )

        # تجميع كافة تخصصات الخريج (الملف الشخصي + جدول المؤهلات)
        grad_candidates = []
        p_spec_raw = (getattr(profile, "specialization", "") or "").strip()
        if p_spec_raw:
            grad_candidates.append((p_spec_raw, None))
        for q in qual_records:
            q_major = getattr(q, "major", None)
            if q_major and q_major.major_name:
                grad_candidates.append((q_major.major_name.strip(), q_major))

        grad_major_display = p_spec_raw or (
            grad_candidates[0][0] if grad_candidates else ""
        )

        if not job_major_obj and not job_norm:
            return 1.0, {
                "score": 1.0,
                "required_major": job_spec_raw,
                "graduate_major": grad_major_display,
                "allow_related_majors": allow_related,
                "match_type": "NOT_REQUIRED",
                "status": "MET",
            }

        best_score = 0.0
        best_type = "MISMATCH" if grad_candidates else "MISSING"

        for text_val, g_major_obj in grad_candidates:
            # 1. تطابق مباشر بمعرف Major في ERD
            if job_major_obj and g_major_obj and job_major_obj.id == g_major_obj.id:
                best_score = 1.0
                best_type = "EXACT"
                break

            g_norm, g_canonical, g_is_computing = cls._classify_major_text(
                text_val, g_major_obj
            )

            # 2. تطابق تام عبر الاسم المعياري أو الصيغ المترادفة (مثل: علوم الحاسب == علوم الحاسوب)
            if job_canonical and g_canonical and job_canonical == g_canonical:
                best_score = 1.0
                best_type = "EXACT"
                break
            if job_norm and g_norm and (job_norm == g_norm or job_norm in g_norm or g_norm in job_norm):
                best_score = 1.0
                best_type = "EXACT"
                break

            # 3. تطابق هرمي مرن لتخصص حاسوبي متقارب (0.5) عند تفعيل allow_related_majors
            is_hierarchical_pair = bool(
                job_major_obj
                and g_major_obj
                and (
                    job_major_obj.parent_major_id == g_major_obj.id
                    or g_major_obj.parent_major_id == job_major_obj.id
                    or (
                        job_major_obj.parent_major_id is not None
                        and job_major_obj.parent_major_id == g_major_obj.parent_major_id
                    )
                )
            )
            if (is_hierarchical_pair or (job_is_computing and g_is_computing)) and best_score < 0.5:
                if allow_related:
                    best_score = 0.5
                    best_type = "RELATED"
                elif best_type == "MISMATCH":
                    best_type = "RELATED_DISABLED"

        status_label = "MET" if best_score >= 1.0 else ("PARTIAL" if best_score > 0 else "MISSING")
        return best_score, {
            "score": best_score,
            "required_major": job_spec_raw,
            "graduate_major": grad_major_display,
            "allow_related_majors": allow_related,
            "match_type": best_type,
            "status": status_label,
        }

    @classmethod
    def _evaluate_experience_with_breakdown(cls, profile, job, exp_records=None):
        """
        حساب معيار الخبرة العملية والتدريب الميداني بالأشهر Se وفق الفقرة (12.2.2):
        Se = min((E_work + E_intern) / E_req, 1.0)، و 1.0 عند عدم اشتراط خبرة.
        ملاحظة: الفيديو التعريفي اختياري (FR-08) ولا يضيف أي درجة هنا.
        """
        if exp_records is None:
            exp_records = list(profile.experiences.all())

        work_months_records = 0.0
        intern_months_records = 0.0
        for exp in exp_records:
            if not getattr(exp, "is_verified", True):
                continue
            months = float(getattr(exp, "months_count", 0.0) or 0.0)
            if getattr(exp, "experience_type", "WORK") == "INTERNSHIP":
                intern_months_records += months
            else:
                work_months_records += months

        from profiles.models import GraduateProfile

        scalar_work_months = GraduateProfile.parse_experience_text_to_months(
            getattr(profile, "years_of_experience", "0")
        )
        work_months = round(max(work_months_records, scalar_work_months), 1)
        intern_months = round(intern_months_records, 1)
        total_months = round(work_months + intern_months, 1)

        if hasattr(job, "effective_required_exp_months"):
            req_months = float(job.effective_required_exp_months)
        else:
            req_months_field = getattr(job, "required_exp_months", None)
            if req_months_field is not None:
                req_months = float(req_months_field)
            else:
                req_years = float(
                    getattr(job, "minimum_experience_years", 0.0)
                    or getattr(job, "required_exp", 0.0)
                    or 0.0
                )
                req_months = round(req_years * 12.0, 1)

        if req_months <= 0.0:
            score = 1.0
        else:
            score = round(min(total_months / req_months, 1.0), 4)

        status_label = "MET" if score >= 1.0 else ("PARTIAL" if total_months > 0 else "MISSING")
        return score, {
            "score": score,
            "required_months": round(req_months, 1),
            "work_months": work_months,
            "internship_months": intern_months,
            "total_months": total_months,
            "missing_months": round(max(0.0, req_months - total_months), 1),
            "status": status_label,
        }

    @classmethod
    def _resolve_qualification_level(cls, raw_code):
        """
        تحويل رمز المؤهل إلى رقم ترتيبي (ثانوية=0 .. دكتوراه=4):
        - الفارغ (None / '') يأخذ الافتراضي BACHELOR (2) للتوافق مع الملفات غير المحددة.
        - القيمة غير المعروفة الصريحة تأخذ 0 ولا تُعامل كبكالوريوس.
        """
        cleaned = str(raw_code).strip().upper() if raw_code is not None else ""
        if not cleaned:
            return "BACHELOR", cls.QUALIFICATION_LEVELS["BACHELOR"]
        return cleaned, cls.QUALIFICATION_LEVELS.get(cleaned, 0)

    @classmethod
    def _evaluate_qualification_with_breakdown(cls, profile, job, qual_records=None):
        """
        حساب توافق المؤهل العلمي الثنائي Sq وفق الشكل (3-5) والفقرة (12.2.2):
        1.0 إذا استوفى أو تجاوز السلم الترتيبي المطلوب (ثانوية عامة=0..دكتوراه=4)، و 0.0 خلاف ذلك.
        يأخذ أعلى مؤهل بين qualification_level الأساسي في الملف الشخصي وسجلات جدول المؤهلات.
        """
        if qual_records is None:
            qual_records = list(profile.qualifications.all())

        resolved_candidates = [
            cls._resolve_qualification_level(q.degree) for q in qual_records
        ]
        profile_qual_raw = getattr(profile, "qualification_level", None)
        if profile_qual_raw is not None and str(profile_qual_raw).strip():
            resolved_candidates.append(
                cls._resolve_qualification_level(profile_qual_raw)
            )

        if resolved_candidates:
            grad_code, grad_lvl = max(
                resolved_candidates,
                key=lambda item: (item[1], item[0] in cls.QUALIFICATION_LEVELS),
            )
        else:
            grad_code, grad_lvl = cls._resolve_qualification_level(None)

        job_code_raw = getattr(job, "qualification_required", None) or getattr(
            job, "required_qualification", None
        )
        job_code, job_lvl = cls._resolve_qualification_level(job_code_raw)

        score = 1.0 if grad_lvl >= job_lvl else 0.0
        return score, {
            "score": score,
            "required_level": job_code,
            "graduate_level": grad_code,
            "status": "MET" if score >= 1.0 else "NOT_MET",
        }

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
    def preload_graduate_data(cls, profile):
        """تحميل بيانات الخريج المرتبطة مرة واحدة لتفادي تكرار الاستعلامات عند تقييم عدة وظائف."""
        return {
            "graduate_skills": list(profile.skills.select_related("skill").all()),
            "projects_list": list(profile.projects.all()),
            "qual_records": list(profile.qualifications.select_related("major").all()),
            "exp_records": list(profile.experiences.all()),
            "skill_canonical_map": cls._build_skill_canonical_map(),
        }

    @staticmethod
    def _get_job_required_skills(job):
        """استخراج المهارات المطلوبة للوظيفة مع احترام التخزين المسبق (prefetch) لتجنب N+1."""
        prefetched = getattr(job, "_prefetched_objects_cache", {})
        if hasattr(job, "required_skills_set") and hasattr(job.required_skills_set, "all"):
            if "required_skills_set" in prefetched:
                return list(job.required_skills_set.all())
            return list(job.required_skills_set.select_related("skill").all())
        if hasattr(job, "required_skills") and hasattr(job.required_skills, "all"):
            if "required_skills" in prefetched:
                return list(job.required_skills.all())
            return list(job.required_skills.select_related("skill").all())
        return []

    @classmethod
    def calculate_match_scores(cls, profile, job, *, graduate_data=None):
        """
        حساب معايير التوافق الخمسة وتفصيل الأسباب بين الخريج والوظيفة وفق الفصل الثاني (10.2.2 - 12.2.2) و FR-15 / FR-16:
        1. مطابقة المهارات التقنية Ss (التغطية غير المتماثلة بدون عقوبة الإضافات وسقف 15 مهارة)
        2. مطابقة المشاريع البرمجية الموثقة Sp (مستقل، برابط GitHub أو Live Demo)
        3. مطابقة الخبرة العملية والتدريب الميداني بالأشهر Se = min((E_work + E_intern) / E_req, 1)
        4. مطابقة التخصص الأكاديمي الهرمي Sm (1.0 تام / 0.5 متقارب عند تفعيل allow_related_majors / 0.0)
        5. مطابقة المؤهل العلمي الثنائي Sq (1.0 إذا >= المطلوب، 0.0 خلاف ذلك)
        6. الدرجة النهائية Score = ws*Ss + wp*Sp + we*Se + wm*Sm + wq*Sq (الفيديو = 0.0 تأثير)
        """
        if graduate_data is None:
            graduate_data = cls.preload_graduate_data(profile)

        # 1. حساب مطابقة المهارات التقنية (Skills Score)
        required_skills = cls._get_job_required_skills(job)
        graduate_skills = graduate_data["graduate_skills"]
        skills_score, skills_details = cls._evaluate_skills_with_breakdown(
            graduate_skills,
            required_skills,
            canonical_map=graduate_data.get("skill_canonical_map"),
        )

        # 2. حساب مطابقة المشاريع البرمجية الموثقة كمعيار مستقل (Projects Score)
        projects_list = graduate_data["projects_list"]
        projects_score, projects_details = cls._evaluate_projects_with_breakdown(
            projects_list, getattr(job, "required_projects", 0)
        )

        # 3. تحميل المؤهلات مرة واحدة لحساب التخصص الهرمي والمؤهل الثنائي دون استعلامات مكررة
        qual_records = graduate_data["qual_records"]
        specialization_score, major_details = cls._evaluate_major_with_breakdown(
            profile, job, qual_records=qual_records
        )

        # 4. حساب مطابقة الخبرة العملية والتدريب الميداني بالأشهر (Experience Score)
        exp_records = graduate_data["exp_records"]
        experience_score, exp_details = cls._evaluate_experience_with_breakdown(
            profile, job, exp_records=exp_records
        )

        # 5. حساب مطابقة المؤهل العلمي الثنائي (Qualification Score)
        qualification_score, qual_details = cls._evaluate_qualification_with_breakdown(
            profile, job, qual_records=qual_records
        )

        # 6. حساب النتيجة الإجمالية الموزونة الخماسية (Final Score)
        final_score = cls.calculate_score(
            skills_score,
            projects_score,
            experience_score,
            specialization_score,
            qualification_score,
            job,
        )

        skills_details["weight"] = float(job.skills_weight)
        projects_details["weight"] = float(getattr(job, "projects_weight", 0.20))
        exp_details["weight"] = float(job.experience_weight)
        major_details["weight"] = float(job.specialization_weight)
        qual_details["weight"] = float(job.qualification_weight)

        raw_min_score = getattr(job, "minimum_match_score", None)
        min_score = float(raw_min_score) if raw_min_score is not None else 0.60
        match_breakdown = {
            "skills": skills_details,
            "projects": projects_details,
            "experience": exp_details,
            "specialization": major_details,
            "qualification": qual_details,
            "video_impact": 0.0,
            "final_score": final_score,
            "minimum_match_score": min_score,
            "is_eligible": final_score >= min_score,
        }

        return {
            "skills_score": round(skills_score, 4),
            "projects_score": round(projects_score, 4),
            "specialization_score": round(specialization_score, 4),
            "experience_score": round(experience_score, 4),
            "qualification_score": round(qualification_score, 4),
            "final_score": final_score,
            "match_breakdown": match_breakdown,
        }

    @classmethod
    def attach_graduate_match_scores(cls, profile, jobs):
        """إرفاق درجة التوافق المحسوبة في الذاكرة على قائمة وظائف لخريج مسجّل الدخول."""
        if not profile or not jobs:
            return jobs
        graduate_data = cls.preload_graduate_data(profile)
        for job in jobs:
            job.match_score = cls.calculate_match_scores(
                profile, job, graduate_data=graduate_data
            )["final_score"]
        return jobs

    @classmethod
    def compare_profiles(cls, application):
        """
        مقارنة بيانات الخريج مع متطلبات الوظيفة (+ compareProfiles في مخطط الأصناف).
        """
        job = application.job
        profile = application.profile

        scores = cls.calculate_match_scores(profile, job)

        # حفظ أو تحديث النتيجة وتفاصيلها (match_breakdown) في قاعدة البيانات
        result, _ = MatchingResult.objects.update_or_create(
            application=application,
            defaults={"job": job, "graduate": profile, **scores},
        )

        # تحديث حقل match_score و match_breakdown في Application أيضاً وفق مخطط ERD الجديد
        application.match_score = scores["final_score"]
        application.match_breakdown = scores["match_breakdown"]
        application.save(update_fields=["match_score", "match_breakdown"])

        return result

    @classmethod
    def calculate_graduate_job_match(cls, graduate, job):
        """حساب المطابقة المباشرة بين خريج ووظيفة وحفظ النتيجة والتفاصيل في MATCH_RESULTS."""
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
    def rank_candidates(
        job,
        applications=None,
        *,
        min_score=None,
        top_k=None,
        enforce_min_score=False,
    ):
        """
        ترتيب المرشحين المتقدمين لوظيفة وفق درجة التوافق (+ rankCandidates في مخطط الأصناف و FR-17).
        يدعم التصفية بالحد الأدنى للتوافق ونطاق العرض Top-K مع إتاحة عرض الباقين دون رفض آلي (NFR-03).
        """
        from jobs.models import Application
        from django.db.models import F

        if applications is None:
            applications = Application.objects.filter(job=job)
        applications = applications.exclude(status="WITHDRAWN")
        qs = (
            applications.select_related("profile", "profile__user", "matching_result")
            .prefetch_related(
                "profile__skills__skill",
                "profile__projects",
                "profile__qualifications__major",
                "profile__experiences",
            )
            .annotate(ranked_score=F("matching_result__final_score"))
            .order_by(F("ranked_score").desc(nulls_last=True), "-applied_at")
        )
        if enforce_min_score:
            threshold = float(
                job.minimum_match_score if min_score is None else min_score
            )
            qs = qs.filter(matching_result__final_score__gte=threshold)
        if top_k is not None and int(top_k) > 0:
            qs = qs[: int(top_k)]
        return qs

    @classmethod
    def rankCandidates(cls, job, applications=None, **kwargs):
        """الاسم المطابق لـ Class Diagram (الشكل 3-4)."""
        return cls.rank_candidates(job, applications, **kwargs)

    @classmethod
    def _bulk_recalculate_applications(
        cls, apps, *, fixed_job=None, fixed_profile=None
    ):
        """دالة مساعدة مشتركة لتحديث Application و MatchingResult و match_breakdown ذرياً عبر bulk_update."""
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
            "match_breakdown",
        ]

        with transaction.atomic():
            for app in apps:
                profile = fixed_profile or app.profile
                job = fixed_job or app.job
                scores = cls.calculate_match_scores(profile, job)
                app.match_score = scores["final_score"]
                app.match_breakdown = scores["match_breakdown"]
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
                    mr.match_breakdown = scores["match_breakdown"]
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
                Application.objects.bulk_update(apps_to_update, ["match_score", "match_breakdown"])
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
