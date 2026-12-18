import math
from rest_framework import serializers
from .models import (
    Skill,
    Major,
    GraduateProfile,
    Qualification,
    Experience,
    GraduateSkill,
    Project,
    Company,
)


class MajorSerializer(serializers.ModelSerializer):
    parent_major_name = serializers.ReadOnlyField(source='parent_major.major_name')
    is_computing_major = serializers.ReadOnlyField()

    class Meta:
        model = Major
        fields = (
            'id', 'major_name', 'college',
            'parent_major', 'parent_major_name', 'major_family', 'is_computing_major',
        )


class SkillSerializer(serializers.ModelSerializer):
    class Meta:
        model = Skill
        fields = '__all__'


class GraduateSkillSerializer(serializers.ModelSerializer):
    skill_name = serializers.ReadOnlyField(source='skill.name')
    skill_category = serializers.ReadOnlyField(source='skill.category')
    skill_category_display = serializers.CharField(source='skill.get_category_display', read_only=True)
    proficiency_level_display = serializers.CharField(source='get_proficiency_level_display', read_only=True)
    proficiency_level_int = serializers.SerializerMethodField()

    class Meta:
        model = GraduateSkill
        fields = (
            'id', 'skill', 'skill_name', 'skill_category', 'skill_category_display',
            'proficiency_level', 'proficiency_level_display', 'proficiency_level_int'
        )

    def get_proficiency_level_int(self, obj):
        """إرجاع مستوى الإتقان كرقم صحيح (1-4) لمطابقة مخطط ERD (الشكل 3-5)."""
        mapping = {'BEGINNER': 1, 'INTERMEDIATE': 2, 'ADVANCED': 3, 'EXPERT': 4}
        return mapping.get(obj.proficiency_level, 2)

    def to_internal_value(self, data):
        """قبول مستوى الإتقان كرقم صحيح (1-4) أو كنص لمطابقة كل من الـ ERD والـ API، ودعم skill_id أيضاً."""
        if hasattr(data, 'copy'):
            data = data.copy()
        else:
            data = dict(data)
        if 'skill_id' in data and 'skill' not in data:
            data['skill'] = data['skill_id']
        elif 'skill' not in data and 'skill_name' in data:
            from .models import SkillAlias
            sk = SkillAlias.resolve_skill(data['skill_name'])
            if sk:
                data['skill'] = sk.id
        elif isinstance(data.get('skill'), str) and not data['skill'].isdigit():
            from .models import SkillAlias
            sk = SkillAlias.resolve_skill(data['skill'])
            if sk:
                data['skill'] = sk.id
        level = data.get('proficiency_level')
        int_to_str = {
            1: 'BEGINNER', 2: 'INTERMEDIATE', 3: 'ADVANCED', 4: 'EXPERT',
            '1': 'BEGINNER', '2': 'INTERMEDIATE', '3': 'ADVANCED', '4': 'EXPERT'
        }
        if level in int_to_str:
            data['proficiency_level'] = int_to_str[level]
        return super().to_internal_value(data)



class QualificationSerializer(serializers.ModelSerializer):
    major_name = serializers.ReadOnlyField(source='major.major_name')

    class Meta:
        model = Qualification
        fields = ('id', 'degree', 'major', 'major_name', 'university', 'graduation_year', 'gpa')
        read_only_fields = ('graduate',)


class ExperienceSerializer(serializers.ModelSerializer):
    experience_type_display = serializers.CharField(source='get_experience_type_display', read_only=True)
    months_count = serializers.ReadOnlyField()
    start_date = serializers.DateField(required=False, allow_null=True)
    certificate_url = serializers.CharField(required=False, allow_blank=True, allow_null=True, default='')

    class Meta:
        model = Experience
        fields = (
            'id', 'job_title', 'company_name', 'experience_type', 'experience_type_display',
            'start_date', 'end_date', 'duration_months', 'months_count',
            'certificate_url', 'is_verified', 'description',
        )
        read_only_fields = ('graduate', 'is_verified')

    def validate_certificate_url(self, value):
        raw = str(value or '').strip()
        if not raw:
            return ''
        lower = raw.lower()
        if lower.startswith(('javascript:', 'data:', 'vbscript:')):
            raise serializers.ValidationError('رابط الشهادة غير آمن أو غير صالح.')
        return raw

    def validate(self, attrs):
        start = attrs.get('start_date', getattr(self.instance, 'start_date', None))
        end = attrs.get('end_date', getattr(self.instance, 'end_date', None))
        duration = attrs.get('duration_months', getattr(self.instance, 'duration_months', None))
        if start and end and end < start:
            raise serializers.ValidationError({'end_date': 'تاريخ انتهاء الخبرة لا يمكن أن يكون قبل تاريخ البدء.'})
        if not start and duration is None:
            raise serializers.ValidationError({'duration_months': 'يجب تحديد تاريخ البدء أو عدد الأشهر للخبرة أو التدريب الميداني.'})
        return attrs


class ProjectSerializer(serializers.ModelSerializer):
    technologies = serializers.CharField(required=False, allow_blank=True, default='')

    class Meta:
        model = Project
        fields = '__all__'
        read_only_fields = ('profile',)


class GraduateProfileSerializer(serializers.ModelSerializer):
    """
    سيريالايزر الملف المهني للخريج المتوافق مع مخطط ERD الجديد.
    يشمل تطبيق FR-09: فلترة رؤية الفيديو حسب video_visibility.
    """
    skills         = GraduateSkillSerializer(many=True, read_only=True)
    projects       = ProjectSerializer(many=True, read_only=True)
    qualifications = QualificationSerializer(many=True, read_only=True)
    experiences    = ExperienceSerializer(many=True, read_only=True)
    work_experience_months = serializers.ReadOnlyField()
    internship_months = serializers.ReadOnlyField()
    total_experience_months = serializers.ReadOnlyField()
    user_name      = serializers.ReadOnlyField(source='user.name')
    user_email     = serializers.ReadOnlyField(source='user.email')
    user_phone     = serializers.ReadOnlyField(source='user.phone')
    email          = serializers.ReadOnlyField(source='user.email')
    name           = serializers.ReadOnlyField(source='user.name')
    cv_url         = serializers.SerializerMethodField()

    class Meta:
        model = GraduateProfile
        fields = (
            'id', 'user_name', 'user_email', 'user_phone', 'email', 'name',
            'first_name', 'last_name', 'birth_date', 'gender', 'city',
            'specialization', 'university', 'graduation_year', 'gpa',
            'qualification_level', 'years_of_experience',
            'work_experience_months', 'internship_months', 'total_experience_months',
            'bio', 'github_url', 'linkedin_url', 'cv_file', 'cv_file_url', 'cv_url', 'profile_image',
            'video_url', 'video_cv_url', 'video_duration_seconds', 'video_visibility',
            'skills', 'projects', 'qualifications', 'experiences',
        )
        read_only_fields = ('user', 'video_url', 'video_cv_url', 'video_duration_seconds')

    def get_cv_url(self, obj):
        return obj.cv_file_url or obj.cv_file or ''

    def validate_cv_file_url(self, value):
        raw = str(value or '').strip()
        if raw.lower().startswith(('javascript:', 'data:', 'vbscript:')):
            raise serializers.ValidationError('رابط السيرة الذاتية غير آمن أو غير صالح.')
        return raw

    def to_internal_value(self, data):
        if hasattr(data, 'copy'):
            data = data.copy()
        else:
            data = dict(data)
        if 'major' in data and 'specialization' not in data:
            data['specialization'] = data['major']
        if 'graduationYear' in data and 'graduation_year' not in data:
            data['graduation_year'] = data['graduationYear']
        if 'experienceYears' in data and 'years_of_experience' not in data:
            data['years_of_experience'] = data['experienceYears']
        if 'experience_years' in data and 'years_of_experience' not in data:
            data['years_of_experience'] = data['experience_years']
        if 'experience_months' in data and 'years_of_experience' not in data:
            raw_months = data.get('experience_months')
            if raw_months not in (None, ''):
                if isinstance(raw_months, bool):
                    raise serializers.ValidationError({
                        'experience_months': 'يجب إدخال عدد أشهر خبرة رقمي صحيح بين 0 و 600.'
                    })
                try:
                    months_val = float(raw_months)
                except (TypeError, ValueError):
                    raise serializers.ValidationError({
                        'experience_months': 'يجب إدخال عدد أشهر خبرة رقمي صحيح بين 0 و 600.'
                    })
                if not math.isfinite(months_val) or months_val < 0 or months_val > 600:
                    raise serializers.ValidationError({
                        'experience_months': 'يجب أن تكون أشهر الخبرة بين 0 و 600 شهر.'
                    })
                if months_val == 0:
                    data['years_of_experience'] = '0'
                elif months_val.is_integer():
                    data['years_of_experience'] = f'{int(months_val)} أشهر'
                else:
                    data['years_of_experience'] = f'{round(months_val, 1)} أشهر'
        has_name_input = 'full_name' in data or 'name' in data
        if has_name_input:
            raw_name = data.get('full_name') if 'full_name' in data else data.get('name')
            if raw_name is not None:
                parts = [p for p in str(raw_name).strip().split() if p]
                if len(parts) < 4:
                    raise serializers.ValidationError({
                        'full_name': 'يجب إدخال الاسم الرباعي كاملاً.'
                    })
                data['first_name'] = parts[0]
                data['last_name'] = ' '.join(parts[1:])
        return super().to_internal_value(data)

    def update(self, instance, validated_data):
        request = self.context.get('request')
        name_val = self.initial_data.get('full_name') or self.initial_data.get('name')
        clean_name = ' '.join(str(name_val).strip().split()) if name_val else None
        phone_val = self.initial_data.get('phone')
        clean_phone = str(phone_val).strip() if phone_val is not None else None
        user = getattr(instance, 'user', None) or (request.user if request else None)
        if user and (clean_name or clean_phone is not None):
            update_fields = []
            if clean_name and user.name != clean_name:
                user.name = clean_name
                update_fields.append('name')
            if clean_phone is not None and user.phone != clean_phone:
                user.phone = clean_phone
                update_fields.append('phone')
            if update_fields:
                user.save(update_fields=update_fields)
        updated = super().update(instance, validated_data)
        if clean_phone is not None and updated.phone != clean_phone:
            updated.phone = clean_phone
            updated.save(update_fields=['phone'])
        if 'video_visibility' in validated_data:
            video_cv = getattr(updated, 'video_cv_record', None)
            if video_cv and video_cv.privacy_level != updated.video_visibility:
                video_cv.privacy_level = updated.video_visibility
                video_cv.save(update_fields=['privacy_level'])
        return updated

    def to_representation(self, instance):
        from accounts.permissions import (
            can_view_graduate_contact,
            can_view_graduate_video,
            get_effective_video_visibility,
        )

        data = super().to_representation(instance)
        request = self.context.get('request')
        user = getattr(request, 'user', None)
        visibility = get_effective_video_visibility(instance)
        data['video_visibility'] = visibility

        if not can_view_graduate_video(user, instance, visibility=visibility):
            data['video_url'] = None
            data['video_cv_url'] = None

        if instance.user:
            data['full_name'] = instance.user.name
            data['name'] = instance.user.name
            data['phone'] = instance.user.phone or instance.phone or ''
            data['email_verified'] = getattr(instance.user, 'email_verified', False)

        has_contact_access = can_view_graduate_contact(user, instance)
        if (
            not has_contact_access
            and user
            and getattr(user, 'is_authenticated', False)
            and getattr(user, 'role', '') == 'COMPANY'
        ):
            has_contact_access = instance.applications.filter(
                job__company__user_id=user.id,
                status__in=('ACCEPTED', 'HIRED'),
            ).exists()

        if not has_contact_access:
            data['email'] = ''
            data['user_email'] = ''
            data['phone'] = ''
            data['user_phone'] = ''

        data['major'] = instance.specialization
        data['experience_years'] = instance.years_of_experience
        data['experienceYears'] = instance.years_of_experience
        data['experience_months'] = instance.total_experience_months
        data['graduationYear'] = instance.graduation_year

        return data


class CompanyProfileSerializer(serializers.ModelSerializer):
    user_name  = serializers.ReadOnlyField(source='user.name')
    user_email = serializers.ReadOnlyField(source='user.email')
    user_phone = serializers.ReadOnlyField(source='user.phone')

    registration_number = serializers.CharField(source='commercial_reg', required=False, allow_blank=True)
    sector = serializers.CharField(source='industry', required=False, allow_blank=True)
    address = serializers.CharField(source='location', required=False, allow_blank=True)
    logo = serializers.URLField(source='logo_url', required=False, allow_null=True)
    verification_doc_url = serializers.URLField(source='cr_document_url', required=False, allow_null=True, allow_blank=True)

    class Meta:
        model = Company
        fields = (
            'id', 'user_name', 'user_email', 'user_phone',
            'company_name', 'registration_number', 'commercial_reg',
            'industry', 'sector', 'company_size',
            'location', 'address', 'website', 'logo_url', 'logo',
            'description', 'cr_document_url', 'verification_doc_url',
            'verification_status', 'rejection_reason', 'verified_at',
        )
        read_only_fields = ('user', 'verification_status', 'rejection_reason', 'verified_by', 'verified_at')

    def to_internal_value(self, data):
        if hasattr(data, 'copy'):
            data = data.copy()
        else:
            data = dict(data)
        if 'registration_number' in data and 'commercial_reg' not in data:
            data['commercial_reg'] = data['registration_number']
        if 'sector' in data and 'industry' not in data:
            data['industry'] = data['sector']
        if 'address' in data and 'location' not in data:
            data['location'] = data['address']
        if 'logo' in data and 'logo_url' not in data:
            data['logo_url'] = data['logo']
        if 'verification_doc_url' in data and 'cr_document_url' not in data:
            data['cr_document_url'] = data['verification_doc_url']
        return super().to_internal_value(data)

    def validate_commercial_reg(self, value):
        clean_reg = str(value or '').strip()
        if clean_reg:
            qs = Company.objects.filter(commercial_reg__iexact=clean_reg)
            if self.instance is not None:
                qs = qs.exclude(pk=self.instance.pk)
            if qs.exists():
                raise serializers.ValidationError('رقم السجل التجاري مسجل مسبقاً لمنشأة أخرى.')
        return clean_reg

    def to_representation(self, instance):
        data = super().to_representation(instance)
        data['registration_number'] = instance.commercial_reg
        data['sector'] = instance.industry
        data['address'] = instance.location
        data['logo'] = instance.logo_url
        data['verification_doc_url'] = instance.cr_document_url
        data['rejection_reason'] = instance.rejection_reason or ''
        if instance.user:
            data['name'] = instance.user.name
            data['email'] = instance.user.email
            data['phone'] = instance.user.phone or ''
            data['user_name'] = instance.user.name
            data['user_email'] = instance.user.email
            data['user_phone'] = instance.user.phone or ''
        return data

    def update(self, instance, validated_data):
        user_phone = self.initial_data.get('user_phone') or self.initial_data.get('phone')
        if user_phone is not None and instance.user:
            instance.user.phone = user_phone
            instance.user.save(update_fields=['phone'])
        return super().update(instance, validated_data)


