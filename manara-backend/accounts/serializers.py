from rest_framework import serializers
from rest_framework.validators import UniqueValidator
from django.contrib.auth.password_validation import validate_password as django_validate_password
from django.db import transaction
from django.utils import timezone
from .models import User
from profiles.models import GraduateProfile, Company


class UserRegistrationSerializer(serializers.ModelSerializer):
    """
    سيريالايزر إنشاء الحسابات (الخريجين والشركات - US-01 / MNRA-12 / Screen 08).
    """
    email = serializers.EmailField(
        validators=[
            UniqueValidator(
                queryset=User.objects.all(),
                message='هذا الحساب مسجل بالفعل.'
            )
        ]
    )
    password = serializers.CharField(write_only=True)
    phone = serializers.CharField(required=False, allow_blank=True, default='')

    # حقول إضافية لتسجيل الخريج مباشرة (FR-01 / 1.9.3)
    university = serializers.CharField(required=False, allow_blank=True, default='', write_only=True)
    major = serializers.CharField(required=False, allow_blank=True, default='', write_only=True)
    specialization = serializers.CharField(required=False, allow_blank=True, default='', write_only=True)

    # حقول إضافية لتسجيل حساب المنشأة / الشركة (Screen 08)
    company_name = serializers.CharField(required=False, allow_blank=True, default='', write_only=True)
    commercial_reg = serializers.CharField(required=False, allow_blank=True, default='', write_only=True)
    industry = serializers.CharField(required=False, allow_blank=True, default='', write_only=True)
    location = serializers.CharField(required=False, allow_blank=True, default='', write_only=True)
    website = serializers.URLField(
        max_length=200, required=False, allow_null=True, allow_blank=True, default='', write_only=True
    )
    description = serializers.CharField(required=False, allow_blank=True, default='', write_only=True)
    cr_document_url = serializers.URLField(
        max_length=500, required=False, allow_null=True, allow_blank=True, default=None, write_only=True
    )
    privacy_accepted = serializers.BooleanField(required=False, write_only=True)
    terms_accepted = serializers.BooleanField(required=False, write_only=True)

    class Meta:
        model = User
        fields = (
            'id', 'name', 'email', 'phone', 'role', 'password',
            'university', 'major', 'specialization',
            'company_name', 'commercial_reg', 'industry', 'location', 'website',
            'description', 'cr_document_url', 'privacy_accepted', 'terms_accepted',
        )

    def validate_role(self, value):
        if value not in ['GRADUATE', 'COMPANY']:
            raise serializers.ValidationError('التسجيل متاح لحسابات الخريجين والشركات فقط.')
        return value

    def validate_password(self, value):
        django_validate_password(value)
        return value

    def validate(self, attrs):
        role = attrs.get('role', 'GRADUATE')
        name = attrs.get('name', '').strip()
        if role == 'GRADUATE' and name:
            parts = [p for p in name.split() if p]
            if len(parts) < 4:
                raise serializers.ValidationError({'name': 'يجب إدخال الاسم الرباعي كاملاً.'})
        if role == 'COMPANY':
            clean_reg = str(attrs.get('commercial_reg') or '').strip()
            attrs['commercial_reg'] = clean_reg
            if clean_reg and Company.objects.filter(commercial_reg__iexact=clean_reg).exists():
                raise serializers.ValidationError({
                    'commercial_reg': 'رقم السجل التجاري مسجل مسبقاً لمنشأة أخرى.'
                })
        if not (attrs.get('privacy_accepted') or attrs.get('terms_accepted')):
            raise serializers.ValidationError({
                'privacy_accepted': 'يجب الموافقة على الشروط والأحكام وسياسة الخصوصية لإتمام التسجيل.'
            })
        if role == 'GRADUATE':
            uni = str(attrs.get('university') or '').strip()
            spec = str(attrs.get('specialization') or attrs.get('major') or '').strip()
            missing_grad_fields = {}
            if not uni:
                missing_grad_fields['university'] = 'يرجى تحديد الجامعة.'
            if not spec:
                missing_grad_fields['major'] = 'يرجى تحديد التخصص الأكاديمي.'
            if missing_grad_fields:
                raise serializers.ValidationError(missing_grad_fields)
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        university = validated_data.pop('university', '').strip()
        major_val = validated_data.pop('major', '').strip()
        specialization_val = validated_data.pop('specialization', '').strip() or major_val
        company_name = validated_data.pop('company_name', '').strip()
        commercial_reg = validated_data.pop('commercial_reg', '').strip()
        industry = validated_data.pop('industry', '').strip()
        location = validated_data.pop('location', '').strip()
        website = (validated_data.pop('website', None) or '').strip() or None
        description = validated_data.pop('description', '').strip()
        cr_document_url = validated_data.pop('cr_document_url', None)
        validated_data.pop('privacy_accepted', None)
        validated_data.pop('terms_accepted', None)

        role = validated_data.get('role', 'GRADUATE')
        user = User.objects.create_user(
            email=validated_data['email'],
            name=validated_data['name'],
            role=role,
            password=validated_data['password'],
            phone=validated_data.get('phone', ''),
            privacy_accepted=True,
            privacy_accepted_at=timezone.now(),
        )

        if role == 'GRADUATE':
            # توليد الملف المهني الأساسي للخريج فورياً مع بيانات الجامعة والتخصص إن أُرسلت (FR-01)
            first_name = user.name.split(' ')[0] if user.name else ''
            last_name = user.name.split(' ', 1)[1] if ' ' in user.name else ''
            GraduateProfile.objects.get_or_create(
                user=user,
                defaults={
                    'first_name': first_name,
                    'last_name': last_name,
                    'phone': user.phone or '',
                    'university': university,
                    'specialization': specialization_val,
                }
            )
        elif role == 'COMPANY':
            # توليد ملف المنشأة والاعتماد التجاري للشركة فورياً (Screen 08)
            c_name = company_name or user.name
            Company.objects.get_or_create(
                user=user,
                defaults={
                    'company_name': c_name,
                    'commercial_reg': commercial_reg,
                    'industry': industry,
                    'location': location,
                    'website': website,
                    'description': description,
                    'cr_document_url': cr_document_url or '',
                    'verification_status': 'PENDING',
                }
            )

        return user


class UserSerializer(serializers.ModelSerializer):
    """
    سيريالايزر استعراض بيانات المستخدم (Sprint 1).
    """
    class Meta:
        model = User
        fields = ('id', 'name', 'email', 'phone', 'role', 'is_active', 'email_verified', 'created_at')
        read_only_fields = ('role', 'is_active', 'email_verified', 'created_at')


class ChangePasswordSerializer(serializers.Serializer):
    """سيريالايزر تغيير كلمة المرور للمستخدم المسجّل حالياً (6.9.3 / إعدادات الحساب)."""
    current_password = serializers.CharField(write_only=True, required=True)
    new_password = serializers.CharField(write_only=True, required=True)
    confirm_password = serializers.CharField(write_only=True, required=False, allow_blank=True)

    def validate_current_password(self, value):
        request = self.context.get('request')
        user = getattr(request, 'user', None)
        if not user or not user.check_password(value):
            raise serializers.ValidationError('كلمة المرور الحالية غير صحيحة.')
        return value

    def validate(self, attrs):
        request = self.context.get('request')
        user = getattr(request, 'user', None)
        current_pwd = attrs.get('current_password', '')
        new_pwd = attrs.get('new_password', '')
        confirm_pwd = attrs.get('confirm_password')

        if confirm_pwd not in (None, '') and new_pwd != confirm_pwd:
            raise serializers.ValidationError({'confirm_password': 'تأكيد كلمة المرور الجديدة غير متطابق.'})
        if new_pwd == current_pwd:
            raise serializers.ValidationError({'new_password': 'كلمة المرور الجديدة يجب أن تختلف عن الحالية.'})
        django_validate_password(new_pwd, user=user)
        return attrs
