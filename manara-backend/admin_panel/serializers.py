from rest_framework import serializers
from accounts.models import User
from profiles.models import Company, Major, Skill, SkillAlias


class UserManagementSerializer(serializers.ModelSerializer):
    company_name = serializers.SerializerMethodField()
    verification_status = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            'id', 'name', 'email', 'phone', 'role',
            'is_active', 'email_verified', 'created_at',
            'company_name', 'verification_status'
        )
        read_only_fields = ('name', 'email', 'role', 'created_at')

    def get_company_name(self, obj):
        if hasattr(obj, 'company_profile'):
            return obj.company_profile.company_name
        return None

    def get_verification_status(self, obj):
        if hasattr(obj, 'company_profile'):
            return obj.company_profile.verification_status
        return None


class CompanyVerificationSerializer(serializers.ModelSerializer):
    user_name  = serializers.ReadOnlyField(source='user.name')
    user_email = serializers.ReadOnlyField(source='user.email')
    user_phone = serializers.ReadOnlyField(source='user.phone')
    registration_number = serializers.CharField(source='commercial_reg', read_only=True)
    verification_doc_url = serializers.URLField(source='cr_document_url', read_only=True)

    class Meta:
        model = Company
        fields = (
            'id', 'user_name', 'user_email', 'user_phone', 'company_name',
            'registration_number', 'commercial_reg', 'industry', 'location',
            'description', 'website', 'logo_url', 'cr_document_url', 'verification_doc_url',
            'verification_status', 'rejection_reason', 'verified_by', 'verified_at',
        )
        read_only_fields = (
            'id', 'user_name', 'user_email', 'user_phone', 'company_name',
            'registration_number', 'commercial_reg', 'industry', 'location',
            'description', 'website', 'logo_url', 'cr_document_url', 'verification_doc_url',
            'rejection_reason', 'verified_by', 'verified_at',
        )


class JobAdminSerializer(serializers.ModelSerializer):
    """سيريالايزر لإدارة الوظائف لمدير النظام مع إحصاء عدد المتقدمين والمهارات المطلوبة (FR-20)."""
    company_id = serializers.ReadOnlyField(source='company.id')
    company_name = serializers.ReadOnlyField(source='company.company_name')
    company_verified = serializers.SerializerMethodField()
    applications_count = serializers.IntegerField(source='applications.count', read_only=True)
    applicants_count = serializers.IntegerField(source='applications.count', read_only=True)
    specialization_required = serializers.CharField(source='required_major', required=False, write_only=True)
    qualification_required = serializers.CharField(source='required_qualification', required=False, write_only=True)
    minimum_experience_years = serializers.DecimalField(source='required_exp', max_digits=4, decimal_places=1, required=False, write_only=True)
    closing_date = serializers.DateField(source='deadline', required=False, allow_null=True, write_only=True)

    class Meta:
        from jobs.models import Job
        model = Job
        fields = (
            'id', 'company', 'company_id', 'company_name', 'company_verified',
            'title', 'description', 'requirements', 'required_major', 'allow_related_majors',
            'required_exp', 'required_exp_months', 'required_qualification', 'required_projects',
            'top_k_limit', 'specialization_required', 'qualification_required',
            'minimum_experience_years', 'skills_weight', 'projects_weight',
            'specialization_weight', 'experience_weight', 'qualification_weight',
            'minimum_match_score', 'status', 'created_at', 'closing_date',
            'deadline', 'applications_count', 'applicants_count'
        )
        read_only_fields = ('company', 'created_at')

    def get_company_verified(self, obj):
        return bool(obj.company and obj.company.verification_status == 'APPROVED')


class SkillAdminSerializer(serializers.ModelSerializer):
    """سيريالايزر إدارة المهارات المعيارية لمدير النظام (الشكل 3-1 / الشكل 3-8)."""
    aliases_count = serializers.SerializerMethodField()
    graduates_count = serializers.SerializerMethodField()
    jobs_count = serializers.SerializerMethodField()
    aliases_preview = serializers.SerializerMethodField()

    class Meta:
        model = Skill
        fields = (
            'id', 'name', 'category', 'aliases_count',
            'graduates_count', 'jobs_count', 'aliases_preview',
        )

    def get_aliases_count(self, obj):
        return len(obj.aliases.all())

    def get_graduates_count(self, obj):
        annotated = getattr(obj, '_graduates_count', None)
        if annotated is not None:
            return int(annotated)
        return obj.graduateskill_set.count()

    def get_jobs_count(self, obj):
        annotated = getattr(obj, '_jobs_count', None)
        if annotated is not None:
            return int(annotated)
        return obj.jobskill_set.count()

    def get_aliases_preview(self, obj):
        return [a.alias_name for a in obj.aliases.all()[:6]]

    def validate_name(self, value):
        clean = str(value or '').strip()
        if not clean:
            raise serializers.ValidationError('اسم المهارة لا يمكن أن يكون فارغاً.')
        qs = Skill.objects.filter(name__iexact=clean)
        if self.instance is not None:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError('هذه المهارة مسجلة بالفعل في القاموس الموحد.')
        norm = SkillAlias.normalize_text(clean)
        alias_qs = SkillAlias.objects.filter(normalized_alias=norm).select_related('skill')
        if self.instance is not None:
            alias_qs = alias_qs.exclude(skill_id=self.instance.pk)
        alias_hit = alias_qs.first()
        if alias_hit:
            raise serializers.ValidationError(
                f'لا يمكن إضافة «{clean}» كمهارة مستقلة لأنها مسجلة بالفعل كمترادف للمهارة المعيارية «{alias_hit.skill.name}».'
            )
        return clean


class SkillAliasAdminSerializer(serializers.ModelSerializer):
    """سيريالايزر إدارة مترادفات المهارات لمدير النظام (SKILL_ALIASES / Manage Skills & Aliases)."""
    skill_name = serializers.ReadOnlyField(source='skill.name')

    class Meta:
        model = SkillAlias
        fields = ('id', 'skill', 'skill_name', 'alias_name', 'normalized_alias', 'created_at')
        read_only_fields = ('normalized_alias', 'created_at')

    def to_internal_value(self, data):
        if hasattr(data, 'copy'):
            data = data.copy()
        else:
            data = dict(data)
        if 'skill_id' in data and 'skill' not in data:
            data['skill'] = data['skill_id']
        if 'skill' not in data and 'skill_name' in data:
            sk = Skill.objects.filter(name__iexact=str(data['skill_name']).strip()).first()
            if sk:
                data['skill'] = sk.id
        return super().to_internal_value(data)

    def validate_alias_name(self, value):
        clean = str(value or '').strip()
        if not clean:
            raise serializers.ValidationError('صيغة المترادف لا يمكن أن تكون فارغة.')
        qs = SkillAlias.objects.filter(alias_name__iexact=clean)
        if self.instance is not None:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError('هذا المترادف مسجل بالفعل.')
        return clean


class MajorAdminSerializer(serializers.ModelSerializer):
    """سيريالايزر إدارة التخصصات الهرمية لمدير النظام."""
    parent_major_name = serializers.ReadOnlyField(source='parent_major.major_name')
    is_computing_major = serializers.ReadOnlyField()

    class Meta:
        model = Major
        fields = ('id', 'major_name', 'college', 'major_family', 'parent_major', 'parent_major_name', 'is_computing_major')

    def validate_major_name(self, value):
        clean = str(value or '').strip()
        if not clean:
            raise serializers.ValidationError('اسم التخصص لا يمكن أن يكون فارغاً.')
        qs = Major.objects.filter(major_name__iexact=clean)
        if self.instance is not None:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError('هذا التخصص مسجل بالفعل.')
        return clean

    def validate(self, attrs):
        parent = attrs.get('parent_major')
        if self.instance is not None and parent is not None and parent.id == self.instance.id:
            raise serializers.ValidationError({'parent_major': 'لا يمكن أن يكون التخصص أباً لنفسه.'})
        return attrs
