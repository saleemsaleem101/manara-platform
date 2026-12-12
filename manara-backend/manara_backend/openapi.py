"""
توليد مخطط OpenAPI 3.0.3 التلقائي وصفحة التوثيق التفاعلية لمنصة منارة (NFR-08).
"""

import html
import inspect
import re

from django.http import HttpResponse
from django.urls import URLPattern, URLResolver, get_resolver
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

_PARAM_PATTERN = re.compile(r"<(?:(?P<converter>[a-zA-Z_][a-zA-Z0-9_]*):)?(?P<name>[a-zA-Z_][a-zA-Z0-9_]*)>")
_HTTP_METHODS = ("get", "post", "put", "patch", "delete")
_GROUP_TAG_MAP = {
    "auth": "Auth & Accounts",
    "profiles": "Profiles & Companies",
    "jobs": "Jobs & Applications",
    "matching": "Smart Matching",
    "notifications": "Notifications",
    "admin-panel": "Admin Panel",
}


def _normalize_openapi_path(raw_pattern: str) -> tuple[str, list[dict]]:
    """تحويل مسار Django إلى صيغة OpenAPI واستخراج معاملات المسار."""
    params: list[dict] = []

    def _replace(match: re.Match[str]) -> str:
        converter = match.group("converter") or "str"
        name = match.group("name")
        schema_type = "integer" if converter == "int" else "string"
        params.append(
            {
                "name": name,
                "in": "path",
                "required": True,
                "schema": {"type": schema_type},
            }
        )
        return f"{{{name}}}"

    cleaned = _PARAM_PATTERN.sub(_replace, raw_pattern).lstrip("^").rstrip("$")
    if not cleaned.startswith("/"):
        cleaned = f"/{cleaned}"
    return cleaned, params


def _iter_api_patterns(patterns, prefix: str = ""):
    """تتبع كافة مسارات /api/ المسجلة داخل Django URLResolver."""
    for entry in patterns:
        part = str(entry.pattern)
        full_pattern = f"{prefix}{part}"
        if isinstance(entry, URLResolver):
            yield from _iter_api_patterns(entry.url_patterns, full_pattern)
        elif isinstance(entry, URLPattern):
            yield full_pattern, entry


def _extract_serializer_schema(view_cls) -> dict | None:
    """استخلاص حقول السيريالايزر بصيغة OpenAPI schema عند توفرها."""
    serializer_cls = getattr(view_cls, "serializer_class", None)
    if serializer_cls is None:
        return None
    try:
        serializer = serializer_cls()
        fields = serializer.get_fields()
    except Exception:
        return None

    properties: dict[str, dict] = {}
    required: list[str] = []
    for field_name, field in fields.items():
        if getattr(field, "read_only", False):
            continue
        cls_name = field.__class__.__name__
        if "Integer" in cls_name:
            field_schema = {"type": "integer"}
        elif "Float" in cls_name or "Decimal" in cls_name:
            field_schema = {"type": "number"}
        elif "Boolean" in cls_name:
            field_schema = {"type": "boolean"}
        elif "List" in cls_name or "JSON" in cls_name:
            field_schema = {"type": "array", "items": {"type": "string"}}
        else:
            field_schema = {"type": "string"}
        properties[field_name] = field_schema
        if getattr(field, "required", False):
            required.append(field_name)

    if not properties:
        return None
    schema: dict = {"type": "object", "properties": properties}
    if required:
        schema["required"] = required
    return schema


def build_openapi_schema(request=None) -> dict:
    """بناء وثيقة OpenAPI 3.0.3 ديناميكياً من كافة نقاط نهاية المنصة."""
    resolver = get_resolver()
    paths: dict[str, dict] = {}

    for raw_pattern, url_pattern in _iter_api_patterns(resolver.url_patterns):
        view_cls = getattr(url_pattern.callback, "cls", None)
        if view_cls is None:
            continue

        path_str, path_params = _normalize_openapi_path(raw_pattern)
        if not path_str.startswith("/api/") or path_str in ("/api/schema/", "/api/docs/"):
            continue

        segments = [seg for seg in path_str.strip("/").split("/") if seg]
        group_key = segments[1] if len(segments) > 1 else "system"
        tag = _GROUP_TAG_MAP.get(group_key, "System")

        doc = inspect.getdoc(view_cls) or ""
        summary_default = doc.splitlines()[0] if doc else view_cls.__name__
        perm_classes = getattr(view_cls, "permission_classes", []) or []
        is_public = AllowAny in perm_classes
        body_schema = _extract_serializer_schema(view_cls)

        path_item = paths.setdefault(path_str, {})
        for method in _HTTP_METHODS:
            if not hasattr(view_cls, method):
                continue
            method_doc = inspect.getdoc(getattr(view_cls, method)) or ""
            summary = method_doc.splitlines()[0] if method_doc else summary_default
            operation: dict = {
                "tags": [tag],
                "summary": summary,
                "operationId": f"{view_cls.__name__}_{method}",
                "responses": {
                    "200": {"description": "استجابة ناجحة"},
                    "400": {"description": "بيانات غير صالحة"},
                },
            }
            if path_params:
                operation["parameters"] = path_params
            if not is_public:
                operation["security"] = [{"TokenAuth": []}]
                operation["responses"]["401"] = {"description": "مطلوب مصادقة بالتوكن"}
                operation["responses"]["403"] = {"description": "صلاحية غير كافية"}
            if method in ("post", "put", "patch") and body_schema:
                operation["requestBody"] = {
                    "content": {
                        "application/json": {
                            "schema": body_schema,
                        }
                    }
                }
            path_item[method] = operation

    servers = [{"url": "/"}]
    if request is not None:
        servers = [{"url": request.build_absolute_uri("/").rstrip("/")}]

    return {
        "openapi": "3.0.3",
        "info": {
            "title": "Manara Platform API (منصة منارة)",
            "version": "2.0.0",
            "description": (
                "التوثيق البرمجي التلقائي لنقاط نهاية منصة منارة لربط الخريجين بسوق العمل "
                "(Sprints 1–5: المصادقة، الملفات المهنية، الشواغر، المطابقة الخماسية، المراسلات، الإدارة)."
            ),
        },
        "servers": servers,
        "components": {
            "securitySchemes": {
                "TokenAuth": {
                    "type": "apiKey",
                    "in": "header",
                    "name": "Authorization",
                    "description": "أرسل الترويسة بالصيغة: Token <your_token>",
                }
            }
        },
        "paths": dict(sorted(paths.items())),
    }


class OpenAPISchemaView(APIView):
    """إرجاع مخطط OpenAPI 3.0.3 بصيغة JSON."""

    permission_classes = [AllowAny]

    def get(self, request):
        return Response(build_openapi_schema(request))


class OpenAPIDocsView(APIView):
    """عرض صفحة توثيق تفاعلية محلية بدون اعتماد خارجي (NFR-08)."""

    permission_classes = [AllowAny]

    def get(self, request):
        schema_url = html.escape(request.build_absolute_uri("/api/schema/"))
        page_html = f"""<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Manara Platform API Docs (OpenAPI 3.0)</title>
  <style>
    body {{ font-family: system-ui, -apple-system, sans-serif; background: #0f172a; color: #e2e8f0; margin: 0; padding: 24px; }}
    .wrap {{ max-width: 1100px; margin: 0 auto; }}
    .header {{ background: #1e293b; border: 1px solid #334155; border-radius: 14px; padding: 20px; margin-bottom: 20px; }}
    .badge {{ display: inline-block; padding: 3px 9px; border-radius: 6px; font-family: monospace; font-size: 12px; font-weight: 700; margin-left: 8px; }}
    .get {{ background: #0369a1; }} .post {{ background: #15803d; }} .put, .patch {{ background: #b45309; }} .delete {{ background: #b91c1c; }}
    .card {{ background: #1e293b; border: 1px solid #334155; border-radius: 12px; padding: 14px 16px; margin-bottom: 10px; }}
    code {{ font-family: monospace; color: #38bdf8; direction: ltr; display: inline-block; }}
    a {{ color: #38bdf8; }}
  </style>
</head>
<body>
  <div class="wrap">
    <div class="header">
      <h1>توثيق واجهة برمجة التطبيقات — منصة منارة (OpenAPI 3.0.3)</h1>
      <p>مخطط JSON الرسمي: <a href="{schema_url}"><code>{schema_url}</code></a></p>
      <input id="filter" placeholder="ابحث في المسارات..." style="width:100%;padding:10px;border-radius:8px;border:1px solid #475569;background:#0f172a;color:#fff" />
    </div>
    <div id="endpoints">جاري تحميل نقاط النهاية...</div>
  </div>
  <script>
    fetch('/api/schema/').then(r => r.json()).then(spec => {{
      const root = document.getElementById('endpoints');
      const entries = Object.entries(spec.paths || {{}});
      const render = (q = '') => {{
        root.innerHTML = entries
          .filter(([p]) => p.toLowerCase().includes(q.toLowerCase()))
          .map(([path, ops]) => Object.entries(ops).map(([m, op]) => `
            <div class="card">
              <span class="badge ${{m}}">${{m.toUpperCase()}}</span>
              <code>${{path}}</code>
              <div style="margin-top:6px;font-size:13px;color:#cbd5e1">${{op.summary || ''}} (${{ (op.tags || []).join(', ') }})</div>
            </div>`).join('')).join('');
      }};
      render();
      document.getElementById('filter').addEventListener('input', e => render(e.target.value));
    }});
  </script>
</body>
</html>"""
        return HttpResponse(page_html, content_type="text/html; charset=utf-8")
