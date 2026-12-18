import hashlib
import hmac
import logging
import re
from urllib.parse import quote, unquote, urlparse

from django.conf import settings
from django.contrib.auth import authenticate, logout as django_logout
from django.contrib.auth.password_validation import validate_password as django_validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.mail import send_mail
from django.core.signing import BadSignature, SignatureExpired, TimestampSigner
from rest_framework import status
from rest_framework.authtoken.models import Token
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.throttling import AnonRateThrottle

from .models import User
from .serializers import UserRegistrationSerializer, UserSerializer, ChangePasswordSerializer

logger = logging.getLogger(__name__)

PASSWORD_RESET_MAX_AGE_SECONDS = 1800  # 30 دقيقة (FR-25 — متوافق مع الواجهة الأمامية)


def _password_reset_fingerprint(user: User) -> str:
    """بصمة فريدة لكلمة المرور الحالية تبطل رمز الاستعادة تلقائياً فور استخدامه لمرة واحدة (FR-25)."""
    return hashlib.sha256(str(user.password).encode("utf-8")).hexdigest()[:24]


def _is_allowed_frontend_origin(candidate: str, parsed) -> bool:
    """التحقق الصارم من أن نطاق الواجهة الأمامية ينتمي للقائمة الموثوقة (NFR-01)."""
    if not candidate or parsed.scheme not in ("http", "https") or not parsed.netloc:
        return False

    default_url = getattr(settings, "FRONTEND_URL", "https://manarah-platform.vercel.app").rstrip("/")
    allowed_origins = {
        str(origin).strip().rstrip("/")
        for origin in getattr(settings, "CORS_ALLOWED_ORIGINS", [])
        if origin
    }
    if default_url:
        allowed_origins.add(default_url)

    if candidate in allowed_origins:
        return True

    if settings.DEBUG and parsed.scheme == "http" and parsed.hostname in ("localhost", "127.0.0.1"):
        return True

    for pattern in getattr(settings, "CORS_ALLOWED_ORIGIN_REGEXES", []):
        try:
            if parsed.scheme == "https" and re.fullmatch(pattern, candidate):
                return True
        except re.error:
            continue

    return False


def _resolve_safe_frontend_url(request=None) -> str:
    """استخلاص رابط الواجهة الأمامية المعتمد فقط وتجاهل أي ترويسة Origin/Referer غير موثوقة."""
    default_url = getattr(settings, "FRONTEND_URL", "https://manarah-platform.vercel.app").rstrip("/")
    if ("localhost" in default_url or "127.0.0.1" in default_url) and not settings.DEBUG:
        default_url = "https://manarah-platform.vercel.app"

    if request is not None:
        raw_origin = request.headers.get("Origin") or request.headers.get("Referer")
        if raw_origin:
            parsed = urlparse(raw_origin)
            candidate = f"{parsed.scheme}://{parsed.netloc}".rstrip("/")
            if _is_allowed_frontend_origin(candidate, parsed):
                return candidate

    return default_url


def send_verification_email(user: User, otp: str, is_resend: bool = False, request=None) -> None:
    """
    إرسال رسالة التفعيل والتحقق إلى البريد الإلكتروني بقالب HTML منسق (FR-26).
    تجمع بين رابط التفعيل الخارجي المباشر (External Link)
    ورمز التحقق الرقمي OTP (6 أرقام) لضمان سهولة الاستخدام وتوافق جميع المتطلبات.
    """
    frontend_url = _resolve_safe_frontend_url(request)
    verify_link = f"{frontend_url}/verify-email?email={quote(user.email, safe='')}&code={quote(str(otp), safe='')}"
    from_email = getattr(settings, "DEFAULT_FROM_EMAIL", "") or "منصة منارة <noreply@manarah-platform.ye>"

    subject = (
        "منصة منارة - رابط تفعيل الحساب ورمز التحقق"
        if not is_resend
        else "منصة منارة - رمز ورابط تفعيل الحساب الجديد"
    )

    msg_plain = (
        f"مرحباً {user.name}،\n\n"
        f"شكراً لانضمامك إلى منصة منارة لربط الخريجين بسوق العمل.\n\n"
        f"رابط التفعيل الخارجي المباشر:\n{verify_link}\n\n"
        f"رمز التحقق الرقمي (OTP) المكون من 6 أرقام:\n[{otp}]\n\n"
        f"صلاحية هذا الرابط والرمز: 10 دقائق فقط.\n\n"
        "منصة منارة لربط الخريجين بسوق العمل"
    )

    msg_html = f"""<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head>
  <meta charset="UTF-8">
  <style>
    body {{ font-family: 'Segoe UI', Tahoma, Arial, sans-serif; background-color: #f8fafc; color: #1e293b; margin: 0; padding: 24px; direction: rtl; text-align: right; }}
    .container {{ max-width: 580px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 14px rgba(0,0,0,0.06); }}
    .header {{ background: #0F1E36; color: #ffffff; padding: 24px; text-align: center; }}
    .header h1 {{ margin: 0; font-size: 20px; font-weight: bold; color: #ffffff; }}
    .header p {{ margin: 6px 0 0 0; font-size: 13px; color: #94a3b8; }}
    .content {{ padding: 32px 24px; }}
    .greeting {{ font-size: 16px; font-weight: bold; margin-bottom: 12px; color: #0F1E36; }}
    .desc {{ font-size: 14px; line-height: 1.7; color: #475569; margin-bottom: 20px; }}
    .btn-box {{ text-align: center; margin: 26px 0; }}
    .btn {{ display: inline-block; background-color: #0F1E36; color: #ffffff !important; text-decoration: none; padding: 14px 34px; border-radius: 10px; font-weight: bold; font-size: 15px; box-shadow: 0 4px 10px rgba(15, 30, 54, 0.25); }}
    .code-box {{ background-color: #f1f5f9; border: 2px dashed #cbd5e1; border-radius: 12px; padding: 16px; text-align: center; margin: 22px 0; }}
    .code-title {{ font-size: 12px; color: #64748b; margin-bottom: 6px; font-weight: 600; }}
    .code-val {{ font-family: monospace; font-size: 30px; font-weight: 900; letter-spacing: 6px; color: #0F1E36; }}
    .link-backup {{ font-size: 12px; color: #64748b; word-break: break-all; margin-top: 18px; background: #f8fafc; padding: 12px; border-radius: 8px; border: 1px solid #e2e8f0; }}
    .footer {{ background: #f8fafc; border-top: 1px solid #e2e8f0; padding: 16px; text-align: center; font-size: 12px; color: #94a3b8; }}
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>منصة منارة لربط الخريجين بسوق العمل</h1>
      <p>تفعيل الحساب الأكاديمي والتحقق من الهوية</p>
    </div>
    <div class="content">
      <div class="greeting">مرحباً {user.name}،</div>
      <div class="desc">
        يسعدنا انضمامك إلى منصة منارة. يمكنك تفعيل حسابك مباشرة بنقرة واحدة عبر الرابط الخارجي التالي:
      </div>

      <div class="btn-box">
        <a href="{verify_link}" target="_blank" class="btn">تفعيل الحساب الآن ➔</a>
      </div>

      <div class="code-box">
        <div class="code-title">أو يمكنك إدخال رمز التحقق الرقمي التالي في شاشة التفعيل:</div>
        <div class="code-val">{otp}</div>
      </div>

      <div class="desc" style="font-size: 12px; color: #64748b;">
        ⏱️ تنويه: رابط التفعيل ورمز التحقق صالحان لمدة <strong>10 دقائق</strong> فقط.
      </div>

      <div class="link-backup">
        إذا لم يعمل الزر، يمكنك نسخ رابط التفعيل الخارجي التالي وفتحه في المتصفح:<br>
        <a href="{verify_link}" style="color: #2563eb; text-decoration: underline;">{verify_link}</a>
      </div>
    </div>
    <div class="footer">
      هذه رسالة آلية تم إنشاؤها عبر منصة منارة. إذا لم تكن صاحب هذا الطلب، يمكنك تجاهلها.
    </div>
  </div>
</body>
</html>"""

    email_sent = True
    try:
        send_mail(
            subject=subject,
            message=msg_plain,
            from_email=from_email,
            recipient_list=[user.email],
            html_message=msg_html,
            fail_silently=False,
        )
    except Exception as mail_err:
        logger.warning("SMTP Error while sending verification email to %s: %s", user.email, mail_err)
        email_sent = False

    if settings.DEBUG:
        print(
            f"\n=======================================================\n"
            f"📧 [MANARAH EMAIL DEV] Recipient: {user.email}\n"
            f"🔑 OTP Code: {otp}\n"
            f"🔗 Verification Link: {verify_link}\n"
            f"=======================================================\n"
        )
    return email_sent


class RegisterView(APIView):
    """
    إنشاء حساب خريج أو شركة جديدة (Sprint 1 - US-01 / MNRA-12 / MNRA-46).
    لا يُصدر رمز وصول (Token) قبل إتمام التحقق من البريد الإلكتروني عبر OTP (FR-26).
    """
    permission_classes = [AllowAny]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def post(self, request):
        cr_file = (
            request.FILES.get("cr_document")
            or request.FILES.get("document")
            or request.FILES.get("file")
        )
        if cr_file and str(request.data.get("role", "GRADUATE")).upper() == "COMPANY":
            from profiles.validators import ALLOWED_DOCUMENT_TYPES, ALLOWED_IMAGE_TYPES, validate_file

            is_valid, err = validate_file(
                cr_file,
                max_size_mb=10,
                allowed_content_types=ALLOWED_DOCUMENT_TYPES | ALLOWED_IMAGE_TYPES,
            )
            if not is_valid:
                return Response(
                    {"error": err, "cr_document": [err]},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        serializer = UserRegistrationSerializer(data=request.data)
        if serializer.is_valid():
            user = serializer.save()
            if cr_file and user.role == "COMPANY" and hasattr(user, "company_profile"):
                from profiles.validators import store_cr_document_file

                store_cr_document_file(user.company_profile, cr_file)

            otp_code = user.get_verification_code()
            email_sent = send_verification_email(user, otp_code, is_resend=False, request=request)

            role_msg = (
                "تم إنشاء حساب الشركة بنجاح. تم إرسال رمز التحقق إلى بريدكم الإلكتروني."
                if user.role == "COMPANY"
                else "تم إنشاء حساب الخريج بنجاح. تم إرسال رمز التحقق إلى بريدك الإلكتروني."
            )
            payload = {
                "user": UserSerializer(user).data,
                "requires_verification": True,
                "email_sent": email_sent,
                "message": role_msg,
            }
            if not email_sent:
                payload["email_warning"] = (
                    "تم إنشاء الحساب لكن تعذر إرسال رمز التحقق عبر البريد حالياً. يرجى استخدام إعادة إرسال الرمز."
                )
            return Response(payload, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class LoginRateThrottle(AnonRateThrottle):
    """
    حماية نقطة تسجيل الدخول من محاولات التخمين والقوة الغاشمة (Brute-Force Protection - NFR-01).
    الحد الأقصى: 10 محاولات في الدقيقة لكل عنوان IP لمنع هجمات Credential Stuffing.
    """
    rate = '10/minute'
    scope = 'login'


class LoginView(APIView):
    """
    تسجيل الدخول وإصدار التوكن (Sprint 1 - US-01 / MNRA-14 / MNRA-51).
    يشترط تأكيد البريد الإلكتروني (FR-26) وخاضع لتقييد المحاولات (Brute-Force Protection).
    """
    permission_classes = [AllowAny]
    throttle_classes = [LoginRateThrottle]

    def post(self, request):
        email = request.data.get("email", "").strip()
        password = request.data.get("password", "")

        if not email or not password:
            return Response(
                {"error": "يرجى إدخال البريد الإلكتروني وكلمة المرور."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # 1. Try standard authenticate (strict password match without stripping whitespace)
        user = authenticate(username=email, password=password)

        # 2. Case-insensitive email fallback
        if not user and email != email.lower():
            user = authenticate(username=email.lower(), password=password)

        # 3. Direct case-insensitive User lookup fallback (exact password check)
        if not user:
            matched_user = User.objects.filter(email__iexact=email).first()
            if matched_user and matched_user.check_password(password):
                user = matched_user

        if user:
            if not user.is_active:
                return Response(
                    {
                        "error": "تم تعطيل هذا الحساب من قِبل إدارة المنصة.",
                        "is_active": False,
                    },
                    status=status.HTTP_403_FORBIDDEN,
                )
            if not user.email_verified:
                return Response(
                    {
                        "error": "يرجى تأكيد بريدك الإلكتروني أولاً لتفعيل الحساب.",
                        "email_verified": False,
                        "email": user.email,
                    },
                    status=status.HTTP_403_FORBIDDEN,
                )
            token, _ = Token.objects.get_or_create(user=user)
            return Response(
                {
                    "user": UserSerializer(user).data,
                    "token": token.key,
                    "message": "تم تسجيل الدخول بنجاح",
                },
                status=status.HTTP_200_OK,
            )
        return Response(
            {"error": "بيانات الاعتماد غير صحيحة. يرجى التحقق من البريد الإلكتروني وكلمة المرور."},
            status=status.HTTP_401_UNAUTHORIZED,
        )


class LogoutView(APIView):
    """
    تسجيل الخروج وإبطال جلسة المستخدم في الخلفية (Sprint 1 - US-01 / MNRA-15 / MNRA-57 / MNRA-60).
    """
    permission_classes = [IsAuthenticated]

    def post(self, request):
        if hasattr(request.user, "auth_token") and request.user.auth_token:
            request.user.auth_token.delete()
        django_logout(request)
        return Response(
            {"message": "تم تسجيل الخروج بنجاح وإبطال الجلسة."},
            status=status.HTTP_200_OK,
        )


class VerifyOTPRateThrottle(AnonRateThrottle):
    """تقييد محاولات التحقق من رمز OTP لمنع التخمين الآلي (Brute-Force Protection)."""
    rate = '10/hour'
    scope = 'otp_verify'


class VerifyEmailView(APIView):
    """
    تأكيد البريد الإلكتروني (Sprint 1 - US-01 / FR-26).
    """
    permission_classes = [AllowAny]
    throttle_classes = [VerifyOTPRateThrottle]

    def post(self, request):
        code = str(request.data.get("code") or request.data.get("otp") or request.data.get("token") or "").strip()
        email = request.data.get("email", "").strip()

        user = None
        if email:
            user = User.objects.filter(email__iexact=email).first()
        elif request.user and request.user.is_authenticated:
            user = request.user
        else:
            return Response(
                {"error": "يرجى تزويد البريد الإلكتروني للحساب المراد تأكيده."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not user:
            return Response(
                {"error": "لم يتم العثور على أي حساب مسجل بهذا البريد الإلكتروني."},
                status=status.HTTP_404_NOT_FOUND,
            )

        if not user.is_active:
            return Response(
                {
                    "error": "تم تعطيل هذا الحساب من قِبل إدارة المنصة.",
                    "is_active": False,
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        if user.email_verified:
            return Response(
                {
                    "message": "البريد الإلكتروني مؤكد بالفعل. يرجى تسجيل الدخول.",
                    "email_verified": True,
                },
                status=status.HTTP_200_OK,
            )

        is_valid, reason = user.verify_otp(code)
        if is_valid:
            user.verify_email()
            token, _ = Token.objects.get_or_create(user=user)
            return Response(
                {
                    "message": "تم تأكيد البريد الإلكتروني وتفعيل الحساب بنجاح.",
                    "email_verified": True,
                    "token": token.key,
                    "user": UserSerializer(user).data,
                },
                status=status.HTTP_200_OK,
            )

        if reason == "LOCKED":
            return Response(
                {
                    "error": "تم تجاوز الحد الأقصى لمحاولات التحقق الخاطئة (5 محاولات) وإبطال الرمز. يرجى طلب رمز تحقق جديد.",
                    "code": "OTP_LOCKED",
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if reason == "EXPIRED":
            return Response(
                {
                    "error": "انتهت صلاحية رمز التحقق (10 دقائق). يرجى طلب رمز تحقق جديد.",
                    "code": "OTP_EXPIRED",
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(
            {"error": "رمز التحقق المدخل غير صحيح. يرجى إدخال الرمز المكون من 6 أرقام المرسل إلى بريدك الإلكتروني."},
            status=status.HTTP_400_BAD_REQUEST,
        )


class OTPRateThrottle(AnonRateThrottle):
    """تقييد طلبات رمز التحقق OTP إلى 5 طلبات في الساعة لحماية خادم البريد ومنع الإغراق."""
    rate = '5/hour'
    scope = 'otp'


class ResendOTPView(APIView):
    """
    إعادة توليد وإرسال رمز التحقق الرقمي OTP إلى البريد (FR-26 / NFR-01).
    محدد بمعدل أقصى 5 طلبات في الساعة (Anti-Spam Throttling).
    """
    permission_classes = [AllowAny]
    throttle_classes = [OTPRateThrottle]

    def post(self, request):
        email = str(request.data.get("email", "")).strip()
        if not email:
            return Response(
                {"error": "يرجى إدخال البريد الإلكتروني لإعادة إرسال الرمز."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = User.objects.filter(email__iexact=email).first()
        generic_msg = "إذا كان البريد الإلكتروني مسجلاً، فقد تم إرسال رمز تحقق جديد إلى بريدك."
        if not user:
            return Response(
                {"message": generic_msg, "email": email},
                status=status.HTTP_200_OK,
            )

        if user.email_verified:
            return Response(
                {
                    "message": "البريد الإلكتروني مؤكد بالفعل وحسابك مفعل.",
                    "email_verified": True,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        otp = user.get_verification_code(force_new=True)
        email_sent = send_verification_email(user, otp, is_resend=True, request=request)
        if not email_sent:
            return Response(
                {
                    "error": "تعذر إرسال رمز التحقق عبر البريد الإلكتروني حالياً. يرجى المحاولة بعد قليل.",
                    "email_sent": False,
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        resp_data = {
            "message": generic_msg,
            "email": user.email,
            "email_sent": True,
        }
        return Response(resp_data, status=status.HTTP_200_OK)


class PasswordResetRateThrottle(AnonRateThrottle):
    """تقييد طلبات استعادة كلمة المرور إلى 5 طلبات في الساعة لحماية خادم البريد (FR-25 / NFR-01)."""
    rate = '5/hour'
    scope = 'password_reset'


class PasswordResetRequestView(APIView):
    """
    طلب استعادة كلمة المرور عند نسيانها (FR-25).
    يُرسل رابط مشفر ومؤقت لمرة واحدة (TimestampSigner) مربوط ببصمة SHA-256 لكلمة المرور الحالية.
    """
    permission_classes = [AllowAny]
    throttle_classes = [PasswordResetRateThrottle]

    def post(self, request):
        email = str(request.data.get("email", "")).strip()
        if not email:
            return Response(
                {"error": "يرجى إدخال البريد الإلكتروني المسجل."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = User.objects.filter(email__iexact=email).first()
        if user and user.is_active:
            signer = TimestampSigner(salt="password-reset-salt")
            pw_hash = _password_reset_fingerprint(user)
            token = signer.sign(f"{user.id}:{user.email}:{pw_hash}")

            frontend_url = _resolve_safe_frontend_url(request)

            reset_url = f"{frontend_url}/password-reset?token={quote(token)}"
            from_email = getattr(settings, "DEFAULT_FROM_EMAIL", "") or "منصة منارة <noreply@manarah-platform.ye>"

            msg_body = (
                f"مرحباً {user.name}،\n\n"
                f"لقد طلبت استعادة كلمة المرور لحسابك في منصة منارة.\n"
                f"يمكنك تعيين كلمة مرور جديدة من خلال الرابط التالي (صالح لمدة 30 دقيقة فقط):\n{reset_url}\n\n"
                "إذا لم تطلب هذا التغيير، يرجى تجاهل هذه الرسالة."
            )

            html_reset = f"""<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head>
  <meta charset="UTF-8">
  <style>
    body {{ font-family: 'Segoe UI', Tahoma, Arial, sans-serif; background-color: #f8fafc; color: #1e293b; margin: 0; padding: 24px; direction: rtl; text-align: right; }}
    .container {{ max-width: 580px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; }}
    .header {{ background: #0F1E36; color: #ffffff; padding: 24px; text-align: center; }}
    .content {{ padding: 32px 24px; }}
    .btn-box {{ text-align: center; margin: 26px 0; }}
    .btn {{ display: inline-block; background-color: #0F1E36; color: #ffffff !important; text-decoration: none; padding: 14px 34px; border-radius: 10px; font-weight: bold; font-size: 15px; }}
    .footer {{ background: #f8fafc; border-top: 1px solid #e2e8f0; padding: 16px; text-align: center; font-size: 12px; color: #94a3b8; }}
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1 style="margin: 0; font-size: 20px; color: #fff;">منصة منارة - استعادة كلمة المرور</h1>
    </div>
    <div class="content">
      <p style="font-size: 16px; font-weight: bold; color: #0F1E36;">مرحباً {user.name}،</p>
      <p style="font-size: 14px; color: #475569; line-height: 1.6;">
        لقد تلقينا طلباً لتعيين كلمة مرور جديدة لحسابك في منصة منارة. يمكنك النقر على الزر التالي للمتابعة:
      </p>
      <div class="btn-box">
        <a href="{reset_url}" target="_blank" class="btn">إعادة تعيين كلمة المرور ➔</a>
      </div>
      <p style="font-size: 12px; color: #64748b;">
        ⏱️ تنويه: رابط استعادة كلمة المرور صالح لمرة واحدة ولمدة <strong>30 دقيقة</strong> فقط.<br><br>
        رابط مباشر:<br>
        <a href="{reset_url}" style="color: #2563eb;">{reset_url}</a>
      </p>
    </div>
    <div class="footer">
      إذا لم تطلب استعادة كلمة المرور، يمكنك تجاهل هذه الرسالة بأمان.
    </div>
  </div>
</body>
</html>"""

            email_sent = True
            try:
                send_mail(
                    subject="استعادة كلمة المرور - منصة منارة",
                    message=msg_body,
                    from_email=from_email,
                    recipient_list=[user.email],
                    html_message=html_reset,
                    fail_silently=False,
                )
            except Exception:
                logger.exception("Failed to send reset email to %s", user.email)
                email_sent = False

            if settings.DEBUG:
                print(
                    f"\n=======================================================\n"
                    f"🔑 [PASSWORD RESET DEV] User: {user.email}\n"
                    f"🔗 Reset URL: {reset_url}\n"
                    f"=======================================================\n"
                )

            if not email_sent:
                return Response(
                    {
                        "error": "تعذر إرسال بريد استعادة كلمة المرور حالياً. يرجى المحاولة بعد قليل.",
                        "email_sent": False,
                    },
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )

        return Response(
            {
                "message": "إذا كان البريد الإلكتروني مسجلاً لدينا، فقد تم إرسال رابط استعادة كلمة المرور إليه بنجاح.",
                "email_sent": True,
            },
            status=status.HTTP_200_OK,
        )


class PasswordResetConfirmView(APIView):
    """
    تأكيد وتعيين كلمة المرور الجديدة بعد التحقق من الرمز المشفر (FR-25).
    الرمز مخصص لمرة واحدة ومحدد الصلاحية بـ 30 دقيقة (max_age=1800).
    """
    permission_classes = [AllowAny]

    def post(self, request):
        raw_token = request.data.get("token") or request.data.get("code")
        raw_password = request.data.get("new_password") or request.data.get("password")
        token = str(raw_token or "").strip()
        try:
            token = unquote(token)
        except Exception:
            pass
        new_password = str(raw_password or "")

        if not token or not new_password:
            return Response(
                {"error": "يرجى تزويد رمز الاستعادة وكلمة المرور الجديدة."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        signer = TimestampSigner(salt="password-reset-salt")
        try:
            value = signer.unsign(token, max_age=PASSWORD_RESET_MAX_AGE_SECONDS)
            parts = value.split(":")
            if len(parts) != 3:
                raise BadSignature()
            user_id, email, pw_hash = parts

            user = User.objects.filter(id=user_id, email=email).first()
            if not user:
                raise BadSignature()

            # التحقق الصارم من أن التوكن لم يُستخدم مسبقاً عبر بصمة SHA-256 لكلمة المرور الحالية
            if not pw_hash or not hmac.compare_digest(pw_hash, _password_reset_fingerprint(user)):
                raise BadSignature()
        except SignatureExpired:
            return Response(
                {"error": "انتهت صلاحية رابط استعادة كلمة المرور. يرجى طلب رابط جديد."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        except (BadSignature, ValueError, Exception):
            return Response(
                {"error": "رمز استعادة كلمة المرور غير صالح أو تم استخدامه مسبقاً."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not user.is_active:
            return Response(
                {
                    "error": "تم تعطيل هذا الحساب من قِبل إدارة المنصة.",
                    "is_active": False,
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        try:
            django_validate_password(new_password, user=user)
        except DjangoValidationError as val_err:
            return Response(
                {"error": " • ".join(val_err.messages)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user.set_password(new_password)
        user.save()

        # إبطال جميع جلسات وتوكنات المستخدم القديمة فور تغيير كلمة المرور
        Token.objects.filter(user=user).delete()

        return Response(
            {
                "message": "تم تحديث كلمة المرور بنجاح. يمكنك الآن تسجيل الدخول بكلمة المرور الجديدة."
            },
            status=status.HTTP_200_OK,
        )


class ChangePasswordView(APIView):
    """
    تغيير كلمة المرور للمستخدم المصادق عليه حالياً وتدوير التوكن الأمني (صفحة إعدادات الحساب 6.9.3).
    """
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data, context={'request': request})
        if not serializer.is_valid():
            errors = []
            for val in serializer.errors.values():
                if isinstance(val, list):
                    errors.extend(str(item) for item in val)
                else:
                    errors.append(str(val))
            return Response(
                {"error": " • ".join(errors) if errors else "البيانات المدخلة غير صالحة.", "details": serializer.errors},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = request.user
        user.set_password(serializer.validated_data["new_password"])
        user.save(update_fields=["password"])

        # تدوير رمز الجلسة لحماية الحساب وإرجاع رمز جديد صالح للجلسة الحالية
        Token.objects.filter(user=user).delete()
        new_token = Token.objects.create(user=user)

        return Response(
            {
                "message": "تم تغيير كلمة المرور بنجاح وتحديث رمز جلستك.",
                "token": new_token.key,
            },
            status=status.HTTP_200_OK,
        )
