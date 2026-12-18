"""
وحدة تخزين الوسائط والملفات لمنصة منارة (محلي + سحابي عبر Supabase Storage).
تحمي بيئة Vercel Serverless (ذات نظام الملفات للقراءة فقط) من أخطاء 500 OSError
عبر الرفع المباشر إلى Supabase Storage عند توفر الإعدادات، مع الرجوع الآمن للتخزين المحلي في التطوير.
"""

import logging
import os
import urllib.error
import urllib.request

from django.conf import settings
from django.core.files.storage import default_storage

logger = logging.getLogger(__name__)


class MediaStorageUnavailableError(Exception):
    """يُرفع عند تعذر حفظ الملف سحابياً أو محلياً (مثل نظام ملفات للقراءة فقط على Vercel)."""


def _get_supabase_config() -> tuple[str, str, str]:
    base_url = str(getattr(settings, "SUPABASE_URL", "") or "").strip().rstrip("/")
    api_key = str(getattr(settings, "SUPABASE_STORAGE_KEY", "") or "").strip()
    bucket = (
        str(getattr(settings, "SUPABASE_ASSETS_BUCKET", "videos") or "videos").strip()
        or "videos"
    )
    return base_url, api_key, bucket


def is_cloud_storage_configured() -> bool:
    base_url, api_key, _ = _get_supabase_config()
    return bool(base_url and api_key)


def safe_delete_local_media(url_or_path: str | None) -> None:
    """حذف ملف وسائط محلي سابق بأمان دون إثارة أي خطأ على الأنظمة للقراءة فقط."""
    if not url_or_path or "/media/" not in str(url_or_path):
        return
    old_rel = str(url_or_path).split("/media/", 1)[-1]
    if not old_rel:
        return
    try:
        if default_storage.exists(old_rel):
            default_storage.delete(old_rel)
    except Exception:
        pass


def upload_bytes_to_supabase(
    file_bytes: bytes,
    object_path: str,
    content_type: str = "application/octet-stream",
) -> str:
    """رفع بايتات ملف مباشرة إلى حاوية Supabase Storage وإرجاع الرابط العام الدائم."""
    base_url, api_key, bucket = _get_supabase_config()
    if not base_url or not api_key:
        raise MediaStorageUnavailableError(
            "إعدادات التخزين السحابي (Supabase Storage) غير مكتملة على الخادم."
        )

    clean_path = object_path.lstrip("/")
    target_url = f"{base_url}/storage/v1/object/{bucket}/{clean_path}"
    req = urllib.request.Request(
        target_url,
        data=file_bytes,
        method="POST",
        headers={
            "apikey": api_key,
            "Authorization": f"Bearer {api_key}",
            "Content-Type": content_type or "application/octet-stream",
            "x-upsert": "true",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=25) as resp:
            if 200 <= resp.status < 300:
                return f"{base_url}/storage/v1/object/public/{bucket}/{clean_path}"
            raise MediaStorageUnavailableError(
                f"رفض خادم التخزين السحابي رفع الملف (رمز الاستجابة: {resp.status})."
            )
    except urllib.error.HTTPError as exc:
        logger.warning("Supabase Storage HTTP error %s for %s", exc.code, clean_path)
        raise MediaStorageUnavailableError(
            f"تعذر رفع الملف إلى التخزين السحابي (رمز الخطأ: {exc.code})."
        ) from exc
    except urllib.error.URLError as exc:
        logger.warning("Supabase Storage connection error for %s: %s", clean_path, exc)
        raise MediaStorageUnavailableError(
            "تعذر الاتصال بخدمة التخزين السحابي حالياً. يرجى المحاولة لاحقاً."
        ) from exc


def save_uploaded_media(
    uploaded_file,
    object_path: str,
    *,
    request=None,
    absolute_local_url: bool = False,
) -> str:
    """
    حفظ ملف مرفوع في Supabase Storage إن كان مفعّلاً، وإلا في default_storage المحلي.
    يرفع MediaStorageUnavailableError بدل 500 OSError عند تعذر الكتابة على القرص (Vercel).
    """
    if hasattr(uploaded_file, "seek"):
        uploaded_file.seek(0)
    file_bytes = uploaded_file.read()
    if hasattr(uploaded_file, "seek"):
        uploaded_file.seek(0)

    content_type = getattr(uploaded_file, "content_type", "") or "application/octet-stream"
    is_vercel = bool(os.environ.get("VERCEL"))

    if is_cloud_storage_configured():
        try:
            return upload_bytes_to_supabase(
                file_bytes,
                object_path,
                content_type=content_type,
            )
        except MediaStorageUnavailableError:
            if is_vercel:
                raise
            logger.warning(
                "Falling back to local default_storage after cloud upload error for %s",
                object_path,
            )

    try:
        saved_path = default_storage.save(object_path, uploaded_file)
        raw_url = default_storage.url(saved_path)
    except OSError as exc:
        logger.error("Local media storage unavailable for %s: %s", object_path, exc)
        raise MediaStorageUnavailableError(
            "خدمة تخزين الملفات السحابية غير مفعّلة على الخادم حالياً. "
            "يرجى ضبط متغيرات Supabase Storage في إعدادات النشر."
        ) from exc

    if absolute_local_url and request is not None and raw_url.startswith("/"):
        return request.build_absolute_uri(raw_url)
    return raw_url
