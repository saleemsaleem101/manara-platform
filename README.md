# 🎓 منصة منارة لربط الخريجين بسوق العمل (Manara Platform)

مشروع تخرج لنيل درجة البكالوريوس في **هندسة البرمجيات** — جامعة العلوم والتكنولوجيا (2026).

---

## 📌 نظرة عامة ونطاق التطوير (Sprints 1 – 5)

تم تصميم وبناء **منصة منارة** عبر خمس سبرنتات متكاملة وفق وثيقة المتطلبات (`FR-01` إلى `FR-32` و`NFR-01` إلى `NFR-09`) ومخططات UML وERD:

- **Sprint 1 — المصادقة والملف المهني الأساسي**: إنشاء حسابات الخريجين والشركات، التحقق من البريد برمز OTP الرقمي الموقوت (10 دقائق، تجزئة HMAC-SHA256 وحد 5 محاولات)، تسجيل الدخول والخروج الآمن (`TokenAuthentication`)، استعادة وتعيين كلمة المرور (رابط موقّع بصلاحية 30 دقيقة)، واستكمال الملف المهني الأساسي للخريج.
- **Sprint 2 — اعتماد الشركات ومحفظة المهارات والمشاريع والفيديو**: رفع وثيقة السجل التجاري (`10 MB`، فحص Magic Bytes)، متابعة حالة اعتماد الشركة، قاموس المهارات والمترادفات (`SKILL_ALIASES`) مع سقف 15 مهارة تقنية للخريج، المؤهلات الأكاديمية، الخبرات والتدريب بالأشهر، المشاريع وروابط GitHub، والسيرة الذاتية (`CV`)، والفيديو التعريفي (`20 MB` / 3 دقائق) مع مستويات الخصوصية والتدفيق الجزئي `Range`.
- **Sprint 3 — الشواغر والتقديم والترشيح والإشعارات**: نشر وإدارة الشواغر الوظيفية بأوزان ديناميكية للمعايير الخمسة، تصفح وبحث وفلترة الوظائف، التقديم ومنع التكرار (`FR-28`)، سحب الطلب، تتبع الطلبات، ومركز الإشعارات الفوري (`FR-22`).
- **Sprint 4 — محرك المطابقة الذكية الخماسي (`SAW`) والمراسلات الداخلية**: حساب التوافق الخماسي الموزون (المهارات `0.35` بتغطية غير متماثلة + المشاريع الموثقة `0.20` + الخبرة والتدريب `0.20` + التخصص الهرمي `0.15` + المؤهل `0.10`)، قائمة المتقدمين المرتبة تنازلياً مع `Top-K`، سجل تغيّر الحالات (`ApplicationStatusHistory`) ومصفوفة الانتقالات المسموحة، ونظام المراسلات الداخلية (`MESSAGES`) المرتبط بالاختيار الأولي `SHORTLISTED`.
- **Sprint 5 — لوحة الإدارة والتقارير والقاموس الموحد**: اعتماد/رفض المنشآت مع ذكر السبب، إدارة المستخدمين والوظائف، إدارة القاموس الموحد (المهارات، المترادفات، التخصصات)، والتقارير الإحصائية الستة بما فيها تقرير مسار التوظيف (`Hiring Funnel`) مع التصدير إلى `JSON`, `CSV`, `PDF`, `Excel`.

---

## 🛠️ التقنيات المستخدمة (Tech Stack)

- **الواجهة الأمامية (Frontend):** React `19.2.8`, TypeScript `~6.0`, Tailwind CSS `4.3`, Vite `8.3`, React Router DOM `7.18`, Vitest `5.0`, Oxlint.
- **الواجهة الخلفية (Backend):** Python `3.12+` (محلياً `3.13`), Django `6.1.1`, Django REST Framework `3.18.1`, `django-cors-headers`, `psycopg2-binary`, `reportlab`, `openpyxl`.
- **قاعدة البيانات والتخزين السحابي:** PostgreSQL / Supabase PostgreSQL + Supabase Storage (مع الرجوع التلقائي للتخزين المحلي في Django عند غياب إعدادات السحابة).
- **الاختبار والتكامل المستمر:** Django TestCase (`145` اختباراً)، Vitest (`24` اختباراً)، فحص التكامل الشامل `test_e2e_platform.py` (`48` نقطة تحقق)، وGitHub Actions CI (`.github/workflows/ci.yml`).

---

## 🚀 دليل تشغيل المشروع محلياً

### 1. الواجهة الخلفية (Django Backend)
```powershell
cd manara-backend
.\venv\Scripts\activate
pip install -r requirements.txt

# نسخ قالب المتغيرات البيئية وضبط قاعدة البيانات والمفاتيح
copy .env.example .env

# تطبيق التهجيرات وبذر القاموس والحسابات التجريبية
python manage.py migrate
python manage.py seed_sprint1
python scripts/sync_all_taxonomy_skills.py

# تشغيل الخادم
python manage.py runserver 8000
```
- الخادم يعمل على: `http://127.0.0.1:8000/`
- توثيق OpenAPI التفاعلي: `http://127.0.0.1:8000/api/docs/` ومخطط JSON: `http://127.0.0.1:8000/api/schema/`

### 2. الواجهة الأمامية (React Frontend)
```powershell
cd Manarah-Frontend
npm install
# اختياري: نسخ .env.example إلى .env لضبط إعدادات Supabase Storage إن وُجدت
npm run dev
```
- الواجهة الأمامية تعمل على: `http://localhost:5173/`

---

## 🧪 الفحص والاختبارات الآلية

### الواجهة الخلفية
```powershell
cd manara-backend
ruff check .
flake8
.\venv\Scripts\python.exe manage.py check
.\venv\Scripts\python.exe manage.py makemigrations --check --dry-run
.\venv\Scripts\python.exe manage.py test admin_panel accounts profiles jobs matching notifications -v 2
.\venv\Scripts\python.exe scripts/test_e2e_platform.py
```

### الواجهة الأمامية
```powershell
cd Manarah-Frontend
npm run test:types
npm run lint
npm run test
npm run build
```

---

## 💾 النسخ الاحتياطي والاستعادة (NFR-09) وبيئة النشر

- يتضمن مجلد `manara-backend/scripts/` سكربتَي النسخ الاحتياطي والاستعادة عبر `pg_dump` و`pg_restore`:
  - على Windows (PowerShell):
    ```powershell
    cd manara-backend
    .\scripts\backup_postgres.ps1 -Action backup
    .\scripts\backup_postgres.ps1 -Action restore -BackupFile .\backups\manarah_YYYYMMDD_HHMMSS.dump
    ```
  - على Linux / macOS:
    ```bash
    cd manara-backend
    ./scripts/backup_postgres.sh backup
    ./scripts/backup_postgres.sh restore ./backups/manarah_YYYYMMDD_HHMMSS.dump
    ```
- النشر السحابي مهيأ لربط `manara-backend/` و`Manarah-Frontend/` على **Vercel** مع قاعدة بيانات **Supabase PostgreSQL** (يرجى مراجعة `.env.example` في المجلدين لتأمين كافة المتغيرات المطلوبة في الإنتاج).

---

## 🔗 مجموعات نقاط النهاية الرئيسية (API Endpoints)

- **التوثيق (`OpenAPI`)**: `GET /api/schema/` و`GET /api/docs/`
- **المصادقة والحسابات (`/api/auth/`)**: `register/`, `login/`, `logout/`, `verify-email/`, `resend-otp/`, `password-reset-request/`, `password-reset-confirm/`, `change-password/`
- **الملفات المهنية والمنشآت (`/api/profiles/`)**: `graduate/me/`, `graduates/`, `graduate/skills/`, `graduate/qualifications/`, `graduate/experiences/`, `graduate/internships/`, `graduate/projects/`, `graduate/video/`, `graduate/video/upload/`, `graduate/video/stream/<id>/`, `graduate/cv/upload/`, `upload/image/`, `company/me/`, `company/submit-verification/`, `company/upload-cr/`, `majors/`, `skills/`
- **الوظائف والتقديم والمراسلات (`/api/jobs/`)**: قائمة ونشر وتفاصيل الوظائف، `apply/`, `my-applications/`, `applications/<id>/status/`, `applications/<id>/withdraw/`, `applications/<id>/history/`, `applications/<id>/messages/`, `company/hiring-funnel/`
- **المطابقة الذكية (`/api/matching/`)**: حساب مطابقة الوظيفة، وترتيب المتقدمين وتفصيل الدرجات الخماسية
- **الإشعارات (`/api/notifications/`)**: عرض الإشعارات وعدد غير المقروء وتحديث القراءة
- **لوحة الإدارة (`/api/admin-panel/`)**: `users/`, `companies/`, `companies/<id>/verify/`, `jobs/`, `dashboard/`, `reports/`, `skills/`, `skill-aliases/`, `majors/`
