"""
Django settings for manara_backend project.
"""

import os
import secrets
import sys
from pathlib import Path
from decouple import config, Csv
from django.core.exceptions import ImproperlyConfigured

BASE_DIR = Path(__file__).resolve().parent.parent


def _resolve_secret_key(
    debug: bool,
    raw_key: str | None = None,
    argv: list[str] | None = None,
) -> str:
    """استخلاص SECRET_KEY من البيئة أو توليد مفتاح مؤقت للتطوير/الاختبار فقط، مع منع التشغيل بدون مفتاح في الإنتاج."""
    candidate = str(config('SECRET_KEY', default='') if raw_key is None else raw_key).strip()
    if candidate:
        return candidate

    current_argv = sys.argv if argv is None else argv
    is_test_run = any(arg == 'test' or 'pytest' in Path(arg).name.lower() for arg in current_argv)
    if debug or is_test_run:
        return secrets.token_urlsafe(50)

    raise ImproperlyConfigured(
        'متغير البيئة SECRET_KEY مطلوب في وضع الإنتاج (DEBUG=False).'
    )


# ==============================================================
# الأمان (NFR-01) — يُقرأ من ملف .env ولا يُكتب في الكود مطلقاً
# ==============================================================
DEBUG: bool           = config('DEBUG', default=False, cast=bool)  # type: ignore[assignment]
SECRET_KEY: str       = _resolve_secret_key(debug=DEBUG)  # type: ignore[assignment]
ALLOWED_HOSTS: list   = config('ALLOWED_HOSTS', default='localhost,127.0.0.1,testserver,.vercel.app', cast=Csv())  # type: ignore[assignment]

# Application definition
INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',

    # Third party apps
    'rest_framework',
    'corsheaders',
    'rest_framework.authtoken',
    # Manara Project Apps
    'accounts',
    'profiles',
    'jobs',
    'matching',
    'notifications',
    'admin_panel',
]

MIDDLEWARE = [
    'corsheaders.middleware.CorsMiddleware',  # مطلوب في أول القائمة
    'django.middleware.security.SecurityMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF = 'manara_backend.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'manara_backend.wsgi.application'

# ==============================================================
# قاعدة البيانات — تُقرأ من ملف .env أو DATABASE_URL (NFR-01)
# ==============================================================
from urllib.parse import urlparse

is_vercel = bool(os.environ.get('VERCEL') or os.environ.get('VERCEL_ENV'))

default_db_host = config('DB_HOST', default='localhost')
default_db_port = config('DB_PORT', default='6543' if is_vercel else '5432')
default_db_name = config('DB_NAME', default='postgres' if is_vercel else 'manarah_db1')
default_db_user = config('DB_USER', default='postgres')
default_db_password = config('DB_PASSWORD', default='')
default_conn_max_age = 0 if is_vercel else 60

DATABASE_URL = config('DATABASE_URL', default='')
if config('USE_SQLITE', default=False, cast=bool):
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.sqlite3',
            'NAME': BASE_DIR / 'db.sqlite3',
        }
    }
elif DATABASE_URL:
    _db_url = urlparse(DATABASE_URL)
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.postgresql',
            'NAME': _db_url.path[1:],
            'USER': _db_url.username,
            'PASSWORD': _db_url.password,
            'HOST': _db_url.hostname,
            'PORT': _db_url.port or (6543 if is_vercel else 5432),
            'CONN_MAX_AGE': config('DB_CONN_MAX_AGE', default=default_conn_max_age, cast=int),
        }
    }
else:
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.postgresql',
            'NAME':     config('DB_NAME',     default=default_db_name),
            'USER':     config('DB_USER',     default=default_db_user),
            'PASSWORD': config('DB_PASSWORD', default=default_db_password),
            'HOST':     config('DB_HOST',     default=default_db_host),
            'PORT':     config('DB_PORT',     default=default_db_port),
            'CONN_MAX_AGE': config('DB_CONN_MAX_AGE', default=default_conn_max_age, cast=int),
        }
    }

USE_X_FORWARDED_HOST = True
SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')

# Password validation
AUTH_PASSWORD_VALIDATORS = [
    {'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator'},
    {'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator'},
    {'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator'},
    {'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator'},
]

# Internationalization
LANGUAGE_CODE = 'ar'
TIME_ZONE = 'Asia/Aden'
USE_I18N = True
USE_TZ = True

# Static files
STATIC_URL = 'static/'
STATIC_ROOT = BASE_DIR / 'staticfiles_build' / 'static'

# Media files — لملفات وسائط وصور الملف الشخصي (NFR-01)
MEDIA_URL  = '/media/'
MEDIA_ROOT = BASE_DIR / 'media'

# إعدادات التخزين السحابي الدائم عبر Supabase Storage (للنشر على Vercel Serverless)
SUPABASE_URL = config(
    'SUPABASE_URL', default=config('VITE_SUPABASE_URL', default='')
).strip()
SUPABASE_STORAGE_KEY = (
    config('SUPABASE_SERVICE_ROLE_KEY', default='').strip()
    or config('SUPABASE_KEY', default='').strip()
    or config('SUPABASE_ANON_KEY', default='').strip()
    or config('VITE_SUPABASE_ANON_KEY', default='').strip()
)
SUPABASE_ASSETS_BUCKET = (
    config(
        'SUPABASE_ASSETS_BUCKET',
        default=config('VITE_SUPABASE_ASSETS_BUCKET', default='videos'),
    ).strip()
    or 'videos'
)

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

# Custom User Model
AUTH_USER_MODEL = 'accounts.User'

# CORS Settings — تضييق من ALLOW_ALL إلى مصادر محددة (NFR-01)
CORS_ALLOWED_ORIGINS = config('CORS_ALLOWED_ORIGINS', default='http://localhost:5173,http://localhost:3000,http://127.0.0.1:5173', cast=Csv())
CORS_ALLOWED_ORIGIN_REGEXES = [
    r"^https:\/\/.*\.vercel\.app$",
]
CSRF_TRUSTED_ORIGINS = config(
    'CSRF_TRUSTED_ORIGINS',
    default='https://*.vercel.app,http://localhost:5173,http://localhost:3000',
    cast=Csv()
)
CORS_ALLOW_CREDENTIALS = True
if DEBUG:
    CORS_ALLOW_ALL_ORIGINS = True

REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': [
        'rest_framework.authentication.TokenAuthentication',
        'rest_framework.authentication.SessionAuthentication',
    ],
    'DEFAULT_PERMISSION_CLASSES': [
        'rest_framework.permissions.IsAuthenticated',
    ],
    'DEFAULT_FILTER_BACKENDS': [
        'rest_framework.filters.SearchFilter',
        'rest_framework.filters.OrderingFilter',
    ],
    # ترقيم الصفحات للأداء (NFR-03/04)
    'DEFAULT_PAGINATION_CLASS': 'rest_framework.pagination.PageNumberPagination',
    'PAGE_SIZE': 20,
    # تحديد معدل الطلبات (NFR-03)
    'DEFAULT_THROTTLE_CLASSES': [
        'rest_framework.throttling.AnonRateThrottle',
        'rest_framework.throttling.UserRateThrottle',
    ],
    'DEFAULT_THROTTLE_RATES': {
        'anon': '30/minute',
        'user': '120/minute',
        'video_upload': '10/hour',
        'password_reset': '5/hour',
    },
}

# إعدادات الحماية والأمان للإنتاج (NFR-01) — تُفعّل تلقائياً عند DEBUG = False
if not DEBUG:
    SECURE_BROWSER_XSS_FILTER = True
    SECURE_CONTENT_TYPE_NOSNIFF = True
    X_FRAME_OPTIONS = 'DENY'
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    SECURE_SSL_REDIRECT = config('SECURE_SSL_REDIRECT', default=False, cast=bool)
    # حماية HSTS للإنتاج
    SECURE_HSTS_SECONDS = config('SECURE_HSTS_SECONDS', default=31536000, cast=int)
    SECURE_HSTS_INCLUDE_SUBDOMAINS = True
    SECURE_HSTS_PRELOAD = True

# ==============================================================
# إعدادات البريد الإلكتروني (EMAIL_BACKEND)
# ==============================================================
EMAIL_BACKEND = config(
    'EMAIL_BACKEND',
    default='django.core.mail.backends.smtp.EmailBackend'
)
EMAIL_HOST = config('EMAIL_HOST', default='smtp.gmail.com')
EMAIL_PORT = config('EMAIL_PORT', default=587, cast=int)
EMAIL_HOST_USER = config('EMAIL_HOST_USER', default='')
EMAIL_HOST_PASSWORD = config('EMAIL_HOST_PASSWORD', default='')
EMAIL_USE_TLS = config('EMAIL_USE_TLS', default=True, cast=bool)
DEFAULT_FROM_EMAIL = config('DEFAULT_FROM_EMAIL', default='منصة منارة <noreply@manara.edu.ye>')
EMAIL_TIMEOUT = config('EMAIL_TIMEOUT', default=20, cast=int)
FRONTEND_URL = config('FRONTEND_URL', default='https://manarah-platform.vercel.app')
