from django.db import models, transaction
from django.conf import settings
from django.core.validators import MinValueValidator, MaxValueValidator
from django.core.exceptions import ValidationError
from decimal import Decimal
from profiles.models import Company, GraduateProfile, Skill

JOB_FIELD_MAP = {
    "specialization_required": "required_major",
    "minimum_experience_years": "required_exp",
    "required_experience_months": "required_exp_months",
    "experience_months": "required_exp_months",
    "qualification_required": "required_qualification",
    "closing_date": "deadline",
    "posted_date": "created_at",
    "weight_skills": "skills_weight",
    "weight_projects": "projects_weight",
    "weight_major": "specialization_weight",
    "weight_experience": "experience_weight",
    "weight_qualification": "qualification_weight",
    "min_score": "minimum_match_score",
    "top_k": "top_k_limit",
    "job_id": "id",
}


def _translate_job_kwargs(kwargs):
    translated = {}
    for k, v in kwargs.items():
        parts = k.split("__", 1)
        base = parts[0]
        suffix = "__" + parts[1] if len(parts) > 1 else ""
        new_base = JOB_FIELD_MAP.get(base, base)
        if new_base == "required_exp" and isinstance(v, (Decimal, float)):
            v = int(v)
        if new_base == "deadline" and hasattr(v, "date") and callable(v.date):
            v = v.date()
        translated[new_base + suffix] = v
    return translated


def _translate_q_arg(arg):
    from django.db.models import Q
    import copy

    if isinstance(arg, Q):
        new_children = []
        for child in arg.children:
            if isinstance(child, tuple):
                k, v = child
                parts = k.split("__", 1)
                base = parts[0]
                suffix = "__" + parts[1] if len(parts) > 1 else ""
                new_base = JOB_FIELD_MAP.get(base, base)
                if new_base == "required_exp" and isinstance(v, (Decimal, float)):
                    v = int(v)
                if new_base == "deadline" and hasattr(v, "date") and callable(v.date):
                    v = v.date()
                new_children.append((new_base + suffix, v))
            elif isinstance(child, Q):
                new_children.append(_translate_q_arg(child))
            else:
                new_children.append(child)
        new_q = copy.copy(arg)
        new_q.children = new_children
        return new_q
    return arg


def _translate_job_ordering(fields):
    new_fields = []
    for f in fields:
        prefix = "-" if f.startswith("-") else ""
        base = f.lstrip("-")
        new_base = JOB_FIELD_MAP.get(base, base)
        new_fields.append(prefix + new_base)
    return new_fields


class JobQuerySet(models.QuerySet):
    def filter(self, *args, **kwargs):
        new_args = [_translate_q_arg(a) for a in args]
        return super().filter(*new_args, **_translate_job_kwargs(kwargs))

    def exclude(self, *args, **kwargs):
        new_args = [_translate_q_arg(a) for a in args]
        return super().exclude(*new_args, **_translate_job_kwargs(kwargs))

    def order_by(self, *field_names):
        return super().order_by(*_translate_job_ordering(field_names))

    def update(self, **kwargs):
        return super().update(**_translate_job_kwargs(kwargs))

    def values(self, *fields, **expressions):
        new_fields = [JOB_FIELD_MAP.get(f, f) for f in fields]
        return super().values(*new_fields, **_translate_job_kwargs(expressions))

    def values_list(self, *fields, **kwargs):
        new_fields = [JOB_FIELD_MAP.get(f, f) for f in fields]
        return super().values_list(*new_fields, **kwargs)


class JobManager(models.Manager.from_queryset(JobQuerySet)):
    def create(self, **kwargs):
        return super().create(**_translate_job_kwargs(kwargs))


class Job(models.Model):
    STATUS_CHOICES = (
        ("DRAFT", "Draft"),
        ("OPEN", "Open"),
        ("CLOSED", "Closed"),
        ("HIDDEN", "Hidden"),
    )
    QUALIFICATION_CHOICES = (
        ("DIPLOMA", "Diploma"),
        ("BACHELOR", "Bachelor"),
        ("MASTER", "Master"),
        ("DOCTORATE", "Doctorate"),
    )
    company = models.ForeignKey(Company, on_delete=models.PROTECT, related_name="jobs")
    title = models.CharField(max_length=200)
    description = models.TextField()
    requirements = models.TextField(blank=True, default="")

    # حقول مطابقة لمخطط ERD الرسمي 100% (الشكل 3-10) والفقرة (12.2.2)
    required_major = models.CharField(max_length=150, blank=True, default="")
    allow_related_majors = models.BooleanField(default=True)
    required_exp = models.IntegerField(default=0)
    required_exp_months = models.IntegerField(
        null=True,
        blank=True,
        validators=[MinValueValidator(0), MaxValueValidator(240)],
    )
    required_qualification = models.CharField(
        max_length=50, blank=True, default="BACHELOR"
    )
    required_projects = models.IntegerField(
        default=0, validators=[MinValueValidator(0), MaxValueValidator(20)]
    )
    top_k_limit = models.PositiveIntegerField(
        null=True,
        blank=True,
        default=10,
        validators=[MinValueValidator(1), MaxValueValidator(1000)],
    )

    # حقول تنظيمية محايدة
    major = models.ForeignKey(
        "profiles.Major",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="jobs",
    )
    location = models.CharField(max_length=100, blank=True, default="")
    job_type = models.CharField(max_length=30, blank=True, default="FULL_TIME")
    deadline = models.DateField(null=True, blank=True)

    # أوزان المطابقة الخمسة والحد الأدنى — وفق جدول (2-1) و FR-18 (∑w = 1.0)
    skills_weight = models.FloatField(
        default=0.35, validators=[MinValueValidator(0.0), MaxValueValidator(1.0)]
    )
    projects_weight = models.FloatField(
        default=0.20, validators=[MinValueValidator(0.0), MaxValueValidator(1.0)]
    )
    specialization_weight = models.FloatField(
        default=0.15, validators=[MinValueValidator(0.0), MaxValueValidator(1.0)]
    )
    experience_weight = models.FloatField(
        default=0.20, validators=[MinValueValidator(0.0), MaxValueValidator(1.0)]
    )
    qualification_weight = models.FloatField(
        default=0.10, validators=[MinValueValidator(0.0), MaxValueValidator(1.0)]
    )
    minimum_match_score = models.FloatField(
        default=0.60, validators=[MinValueValidator(0.0), MaxValueValidator(1.0)]
    )

    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="OPEN")
    created_at = models.DateTimeField(auto_now_add=True)

    objects = JobManager()

    class Meta:
        indexes = [
            models.Index(fields=["status"], name="jobs_job_status_idx"),
        ]

    @staticmethod
    def _apply_legacy_projects_weight_fallback(translated, is_create=True):
        """دعم التوافق العكسي للنداءات الرباعية القديمة التي لا تمرر projects_weight وتجمع 1.0."""
        if "projects_weight" in translated:
            return translated
        four_keys = (
            "skills_weight",
            "specialization_weight",
            "experience_weight",
            "qualification_weight",
        )
        if not any(k in translated for k in four_keys):
            return translated
        defaults_4 = {
            "skills_weight": 0.35,
            "specialization_weight": 0.15,
            "experience_weight": 0.20,
            "qualification_weight": 0.10,
        }
        if is_create:
            s4 = sum(float(translated.get(k, defaults_4[k]) or 0) for k in four_keys)
            if abs(s4 - 1.0) <= 0.001:
                translated["projects_weight"] = 0.0
        elif all(k in translated for k in four_keys):
            s4 = sum(float(translated[k] or 0) for k in four_keys)
            if abs(s4 - 1.0) <= 0.001:
                translated["projects_weight"] = 0.0
        return translated

    def __init__(self, *args, **kwargs):
        translated = _translate_job_kwargs(kwargs) if not args else kwargs
        if not args:
            translated = self._apply_legacy_projects_weight_fallback(
                translated, is_create=True
            )
        super().__init__(*args, **translated)

    # خواص التوافق العكسي الذكية (Smart Properties) لضمان عدم كسر الفرونت إند والـ APIs
    @property
    def specialization_required(self):
        return self.required_major

    @specialization_required.setter
    def specialization_required(self, value):
        self.required_major = value or ""

    @property
    def minimum_experience_years(self):
        if self.required_exp_months is not None:
            return Decimal(str(round(self.required_exp_months / 12.0, 2)))
        return Decimal(str(self.required_exp))

    @minimum_experience_years.setter
    def minimum_experience_years(self, value):
        try:
            years = Decimal(str(value))
            self.required_exp = int(years)
            if self.required_exp_months is not None:
                self.required_exp_months = round(float(years) * 12.0)
        except (ValueError, TypeError, Exception):
            self.required_exp = 0

    @property
    def effective_required_exp_months(self):
        """إرجاع الأشهر المطلوبة للخبرة (من required_exp_months أو تحويل required_exp × 12)."""
        if self.required_exp_months is not None:
            return float(self.required_exp_months)
        return float(self.required_exp or 0) * 12.0

    @property
    def top_k(self):
        return self.top_k_limit

    @top_k.setter
    def top_k(self, value):
        self.top_k_limit = value

    @property
    def qualification_required(self):
        return self.required_qualification

    @qualification_required.setter
    def qualification_required(self, value):
        self.required_qualification = value or "BACHELOR"

    @property
    def closing_date(self):
        return self.deadline

    @closing_date.setter
    def closing_date(self, value):
        if hasattr(value, "date") and callable(value.date):
            value = value.date()
        self.deadline = value

    @property
    def job_id(self):
        return self.id

    # دوال مخطط الأصناف (Class Diagram: createJob / updateJob)
    @classmethod
    def createJob(cls, **kwargs):
        """إنشاء وظيفة جديدة (+ createJob في مخطط الأصناف الشكل 3-10)."""
        return cls.objects.create(**kwargs)

    @classmethod
    def create(cls, **kwargs):
        return cls.objects.create(**kwargs)

    def updateJob(self, **kwargs):
        """تحديث بيانات الوظيفة (+ updateJob في مخطط الأصناف الشكل 3-10)."""
        translated = self._apply_legacy_projects_weight_fallback(
            _translate_job_kwargs(kwargs), is_create=False
        )
        for key, val in translated.items():
            setattr(self, key, val)
        self.clean()
        self.save()
        return self

    def update(self, **kwargs):
        return self.updateJob(**kwargs)

    def clean(self):
        """التحقق من أن مجموع الأوزان الخمسة = 1.0 (FR-18: ∑w = 1)."""
        total = (
            (self.skills_weight or 0)
            + (self.projects_weight or 0)
            + (self.specialization_weight or 0)
            + (self.experience_weight or 0)
            + (self.qualification_weight or 0)
        )
        if abs(total - 1.0) > 0.001:
            raise ValidationError(
                f"مجموع أوزان المطابقة يجب أن يساوي 1.0 تماماً. المجموع الحالي: {total:.3f}"
            )

    def save(self, *args, **kwargs):
        self.clean()
        if self.major and not self.required_major:
            self.required_major = self.major.major_name
        super().save(*args, **kwargs)

    def open_job(self):
        """فتح الوظيفة لاستقبال طلبات التقديم (+ openJob في مخطط الأصناف)."""
        self.status = "OPEN"
        self.save(update_fields=["status"])

    def close_job(self):
        """إغلاق الوظيفة (+ closeJob في مخطط الأصناف)."""
        self.status = "CLOSED"
        self.save(update_fields=["status"])

    def add_required_skill(
        self, skill, required_level="INTERMEDIATE", weight=1.0, is_required=True
    ):
        """إضافة مهارة مطلوبة للوظيفة (+ addRequiredSkill في مخطط الأصناف و FR-11)."""
        return JobSkill.objects.update_or_create(
            job=self,
            skill=skill,
            defaults={
                "required_level": required_level,
                "weight": weight,
                "is_required": is_required,
            },
        )[0]

    def set_matching_weights(
        self, skills_w, spec_w, exp_w, qual_w, projects_w=None, min_score=None
    ):
        """
        تحديد أوزان المطابقة الخمسة والتحقق منها (+ setMatchingWeights في مخطط الأصناف و FR-18).
        يدعم التمرير الخماسي أو الرباعي القديم للتوافق العكسي مع الاختبارات.
        """
        if projects_w is None:
            sum_four = float(skills_w) + float(spec_w) + float(exp_w) + float(qual_w)
            projects_w = (
                0.0
                if abs(sum_four - 1.0) <= 0.001
                else float(self.projects_weight or 0.0)
            )

        self.skills_weight = float(skills_w)
        self.projects_weight = float(projects_w)
        self.specialization_weight = float(spec_w)
        self.experience_weight = float(exp_w)
        self.qualification_weight = float(qual_w)
        if min_score is not None:
            self.minimum_match_score = float(min_score)
        self.clean()
        self.save()
        return True

    def set_weights(self, ws, wm, we, wq, projects_w=None, wp=None, min_score=None):
        """مطابقة دالة مخطط الأصناف Class Diagram: setWeights مع دعم 4 أو 5 أوزان."""
        if projects_w is None and wp is not None:
            projects_w = wp
        return self.set_matching_weights(
            ws, wm, we, wq, projects_w=projects_w, min_score=min_score
        )

    # خواص التوافق المباشر مع أسماء حقول ERD (الشكل 3-10)
    @property
    def weight_skills(self):
        return self.skills_weight

    @weight_skills.setter
    def weight_skills(self, value):
        self.skills_weight = value

    @property
    def weight_projects(self):
        return self.projects_weight

    @weight_projects.setter
    def weight_projects(self, value):
        self.projects_weight = value

    @property
    def weight_major(self):
        return self.specialization_weight

    @weight_major.setter
    def weight_major(self, value):
        self.specialization_weight = value

    @property
    def weight_experience(self):
        return self.experience_weight

    @weight_experience.setter
    def weight_experience(self, value):
        self.experience_weight = value

    @property
    def weight_qualification(self):
        return self.qualification_weight

    @weight_qualification.setter
    def weight_qualification(self, value):
        self.qualification_weight = value

    @property
    def min_score(self):
        return self.minimum_match_score

    @min_score.setter
    def min_score(self, value):
        self.minimum_match_score = value

    @property
    def min_match_score(self):
        return self.minimum_match_score

    @min_match_score.setter
    def min_match_score(self, value):
        self.minimum_match_score = value

    @property
    def posted_date(self):
        return self.created_at

    @property
    def posted_at(self):
        return self.created_at

    def __str__(self):
        return f"{self.title} - {self.company.company_name}"


class JobSkill(models.Model):
    LEVEL_CHOICES = (
        ("BEGINNER", "Beginner"),
        ("INTERMEDIATE", "Intermediate"),
        ("ADVANCED", "Advanced"),
        ("EXPERT", "Expert"),
    )
    job = models.ForeignKey(
        Job, on_delete=models.CASCADE, related_name="required_skills"
    )
    skill = models.ForeignKey(Skill, on_delete=models.PROTECT)
    is_required = models.BooleanField(default=True)
    required_level = models.CharField(
        max_length=20, choices=LEVEL_CHOICES, default="INTERMEDIATE"
    )
    weight = models.FloatField(
        default=1.0, validators=[MinValueValidator(0.01), MaxValueValidator(10.0)]
    )

    class Meta:
        unique_together = ("job", "skill")

    def update_requirement(self, level=None, weight=None, is_required=None):
        """تحديث متطلب المهارة (+ updateRequirement في مخطط الأصناف)."""
        if level:
            if level not in dict(self.LEVEL_CHOICES):
                raise ValidationError(f"مستوى غير صالح: {level}")
            self.required_level = level
        if weight is not None:
            self.weight = weight
        if is_required is not None:
            self.is_required = is_required
        self.save()

    def __str__(self):
        return f"{self.job.title} -> {self.skill.name}"


class Application(models.Model):
    STATUS_CHOICES = (
        ("SUBMITTED", "Submitted"),
        ("UNDER_REVIEW", "Under Review"),
        ("SHORTLISTED", "Shortlisted"),
        ("ACCEPTED", "Accepted"),
        ("HIRED", "Hired"),
        ("REJECTED", "Rejected"),
        ("WITHDRAWN", "Withdrawn"),
    )
    job = models.ForeignKey(Job, on_delete=models.PROTECT, related_name="applications")
    profile = models.ForeignKey(
        GraduateProfile, on_delete=models.PROTECT, related_name="applications"
    )
    status = models.CharField(
        max_length=20, choices=STATUS_CHOICES, default="SUBMITTED"
    )
    match_score = models.FloatField(null=True, blank=True)
    match_breakdown = models.JSONField(default=dict, blank=True)
    applied_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ("job", "profile")
        indexes = [
            models.Index(fields=["job", "-match_score"], name="jobs_app_job_score_idx"),
        ]

    def save(self, *args, **kwargs):
        is_new = self.pk is None
        with transaction.atomic():
            super().save(*args, **kwargs)
            if is_new:
                # تسجيل الحالة الأولية في سجل التغيير تلقائياً وموحداً (FR-29)
                user = None
                if hasattr(self, "profile") and hasattr(self.profile, "user"):
                    user = self.profile.user
                ApplicationStatusHistory.objects.create(
                    application=self,
                    previous_status="NONE",
                    new_status=self.status or "SUBMITTED",
                    changed_by=user,
                )

    @property
    def apply_date(self):
        """مطابقة اسم الحقل apply_date في مخطط ERD (الشكل 3-10)."""
        return self.applied_at

    def submit(self, changed_by=None):
        """تقديم الطلب (+ submit في مخطط الأصناف)."""
        old_status = self.status
        self.status = "SUBMITTED"
        self.save(update_fields=["status", "updated_at"])
        if old_status != "SUBMITTED":
            ApplicationStatusHistory.objects.create(
                application=self,
                previous_status=old_status,
                new_status="SUBMITTED",
                changed_by=changed_by,
            )
        return self

    ALLOWED_TRANSITIONS = {
        "SUBMITTED": frozenset({"UNDER_REVIEW", "SHORTLISTED", "REJECTED"}),
        "UNDER_REVIEW": frozenset({"SHORTLISTED", "REJECTED"}),
        "SHORTLISTED": frozenset({"UNDER_REVIEW", "ACCEPTED", "HIRED", "REJECTED"}),
        "ACCEPTED": frozenset({"HIRED"}),
        "HIRED": frozenset(),
        "REJECTED": frozenset(),
        "WITHDRAWN": frozenset(),
    }

    def update_status(self, new_status, changed_by=None):
        """
        تحديث حالة الطلب وتوثيق سجل التغيير (FR-14 + FR-29 + Class Diagram: updateStatus).
        يحفظ السجل التاريخي فوراً متضمناً الحالة السابقة والحالة الجديدة وتاريخ التحديث،
        مع فرض مصفوفة الانتقالات المسموحة ومنع التراجع عن الحالات النهائية أو القبول الرسمي.
        """
        if self.status == "WITHDRAWN":
            raise ValidationError("لا يمكن تعديل حالة طلب تم سحبه من قبل الخريج.")
        if new_status not in dict(self.STATUS_CHOICES):
            raise ValidationError(f"الحالة غير صالحة: {new_status}")

        old_status = self.status
        if old_status != new_status:
            allowed_targets = self.ALLOWED_TRANSITIONS.get(old_status, frozenset())
            if new_status not in allowed_targets:
                raise ValidationError(
                    f'لا يمكن الانتقال بحالة الطلب من "{old_status}" إلى "{new_status}".'
                )
            self.status = new_status
            self.save(update_fields=["status", "updated_at"])
            # حفظ سجل تغير الحالة تاريخياً (FR-29 + مخطط التسلسل 3-9 ومخطط النشاط 8-3)
            ApplicationStatusHistory.objects.create(
                application=self,
                previous_status=old_status,
                new_status=new_status,
                changed_by=changed_by,
            )
        return self

    def withdraw(self, changed_by=None):
        """سحب الطلب (FR-13 + Class Diagram: withdraw(): void)."""
        if self.status == "WITHDRAWN":
            raise ValidationError("تم سحب هذا الطلب مسبقاً.")
        if self.status in ("ACCEPTED", "HIRED", "REJECTED"):
            raise ValidationError(
                f'لا يمكن سحب الطلب بعد أن أصبحت حالته "{self.status}".'
            )
        old_status = self.status
        self.status = "WITHDRAWN"
        self.save(update_fields=["status", "updated_at"])
        ApplicationStatusHistory.objects.create(
            application=self,
            previous_status=old_status,
            new_status="WITHDRAWN",
            changed_by=changed_by,
        )
        return self

    @property
    def is_messaging_unlocked(self):
        """تُفتح قناة المراسلة عند الاختيار المبدئي أو القبول/التعيين أو بمبادرة الشركة (FR-32)."""
        if self.status in ("SHORTLISTED", "ACCEPTED", "HIRED"):
            return True
        company_user_id = self.job.company.user_id
        return self.messages.filter(sender_id=company_user_id).exists()

    def __str__(self):
        return f"App: {self.profile.user.name} -> {self.job.title}"


class ApplicationStatusHistory(models.Model):
    """
    سجل تغير حالة طلب التوظيف (FR-29 + مخطط التسلسل الشكل 3-9 ومخطط النشاط الشكل 8-3).
    يحتفظ بتاريخ الحالة السابقة والحالة الجديدة وتاريخ التحديث والمسؤول عن التغيير.
    """

    history_id = models.AutoField(primary_key=True)
    application = models.ForeignKey(
        Application,
        on_delete=models.PROTECT,
        related_name="status_history",
        db_column="application_id",
    )
    previous_status = models.CharField(max_length=20)
    new_status = models.CharField(max_length=20)
    changed_at = models.DateTimeField(auto_now_add=True)
    changed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="status_changes_made",
    )

    class Meta:
        db_table = "application_status_history"
        ordering = ["-changed_at", "-history_id"]
        verbose_name = "سجل حالة الطلب"
        verbose_name_plural = "سجلات حالات الطلبات"

    def __str__(self):
        return f"App #{self.application_id}: {self.previous_status} -> {self.new_status} at {self.changed_at}"


class Message(models.Model):
    """
    جدول المراسلات الداخلية المرتبطة بطلبات التوظيف (MESSAGES في الشكل 3-9 و FR-31 و FR-32).
    """

    application = models.ForeignKey(
        Application,
        on_delete=models.CASCADE,
        related_name="messages",
        db_column="application_id",
    )
    sender = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="sent_messages",
        db_column="sender_id",
    )
    receiver = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="received_messages",
        db_column="receiver_id",
    )
    content = models.TextField()
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "messages"
        ordering = ["created_at", "id"]
        indexes = [
            models.Index(fields=["application", "created_at"]),
            models.Index(fields=["receiver", "is_read"]),
        ]
        verbose_name = "رسالة داخلية"
        verbose_name_plural = "الرسائل الداخلية"

    @property
    def message_id(self):
        return self.id

    @property
    def sent_at(self):
        return self.created_at

    def clean(self):
        clean_content = str(self.content or "").strip()
        if not clean_content:
            raise ValidationError("محتوى الرسالة لا يمكن أن يكون فارغاً.")
        if self.sender_id and self.receiver_id and self.sender_id == self.receiver_id:
            raise ValidationError("لا يمكن إرسال رسالة إلى نفس المستخدم.")
        if self.application_id and self.sender_id and self.receiver_id:
            allowed_parties = {
                self.application.profile.user_id,
                self.application.job.company.user_id,
            }
            if {self.sender_id, self.receiver_id} != allowed_parties:
                raise ValidationError("تقتصر المراسلة على طرفي طلب التوظيف فقط.")

    def mark_as_read(self):
        if not self.is_read:
            self.is_read = True
            self.save(update_fields=["is_read"])

    def save(self, *args, **kwargs):
        self.content = str(self.content or "").strip()
        self.clean()
        super().save(*args, **kwargs)

    def __str__(self):
        return f"Msg #{self.id} App #{self.application_id}: {self.sender_id} -> {self.receiver_id}"
