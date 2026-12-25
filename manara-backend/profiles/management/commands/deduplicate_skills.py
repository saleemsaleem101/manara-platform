from django.core.management.base import BaseCommand
from django.db import transaction

from jobs.models import JobSkill
from profiles.models import GraduateSkill, Skill, SkillAlias

LEVEL_RANK = {
    "BEGINNER": 1,
    "INTERMEDIATE": 2,
    "ADVANCED": 3,
    "EXPERT": 4,
}


def _higher_level(a: str, b: str) -> str:
    return a if LEVEL_RANK.get(a, 0) >= LEVEL_RANK.get(b, 0) else b


class Command(BaseCommand):
    help = (
        "دمج المهارات القديمة المكررة التي تتصادم أسماؤها مع مترادفات SkillAlias "
        "إلى المهارات المعيارية القياسية بأمان (مع نقل روابط الخريجين والوظائف والمترادفات)."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--dry-run",
            action="store_true",
            help="معاينة التصادمات فقط دون تعديل قاعدة البيانات.",
        )

    def handle(self, *args, **options):
        dry_run = bool(options.get("dry_run"))
        alias_by_norm = {
            (a.normalized_alias or SkillAlias.normalize_text(a.alias_name)): a
            for a in SkillAlias.objects.select_related("skill").all()
        }

        collisions = []
        for sk in Skill.objects.all().order_by("id"):
            norm = SkillAlias.normalize_text(sk.name)
            al = alias_by_norm.get(norm)
            if al and al.skill_id != sk.id:
                canonical = SkillAlias.resolve_canonical(al.skill)
                if canonical and canonical.id != sk.id:
                    collisions.append((sk, canonical))

        if not collisions:
            self.stdout.write(self.style.SUCCESS("لا توجد أي مهارات مكررة متصادمة مع SkillAlias."))
            return

        self.stdout.write(f"تم رصد {len(collisions)} تصادم مهارة:")
        for dup, canon in collisions:
            g_cnt = GraduateSkill.objects.filter(skill=dup).count()
            j_cnt = JobSkill.objects.filter(skill=dup).count()
            self.stdout.write(
                f"  - Skill({dup.id}: {dup.name!r}) -> Skill({canon.id}: {canon.name!r}) "
                f"[graduates={g_cnt}, jobs={j_cnt}]"
            )

        if dry_run:
            self.stdout.write(self.style.WARNING("وضع المعاينة (--dry-run): لم يتم إجراء أي تعديل."))
            return

        merged_count = 0
        with transaction.atomic():
            for dup, canon in collisions:
                if not Skill.objects.filter(pk=dup.pk).exists():
                    continue
                if not Skill.objects.filter(pk=canon.pk).exists():
                    continue

                # 1. نقل روابط GraduateSkill بأمان (والإبقاء على أعلى مستوى إتقان)
                for gs in list(GraduateSkill.objects.filter(skill=dup)):
                    existing = GraduateSkill.objects.filter(
                        profile_id=gs.profile_id, skill=canon
                    ).first()
                    if existing:
                        best = _higher_level(existing.proficiency_level, gs.proficiency_level)
                        if existing.proficiency_level != best:
                            existing.proficiency_level = best
                            existing.save(update_fields=["proficiency_level"])
                        gs.delete()
                    else:
                        gs.skill = canon
                        gs.save(update_fields=["skill"])

                # 2. نقل روابط JobSkill بأمان (حماية من ProtectedError)
                for js in list(JobSkill.objects.filter(skill=dup)):
                    existing = JobSkill.objects.filter(
                        job_id=js.job_id, skill=canon
                    ).first()
                    if existing:
                        existing.is_required = bool(existing.is_required or js.is_required)
                        existing.required_level = _higher_level(
                            existing.required_level, js.required_level
                        )
                        existing.weight = max(float(existing.weight), float(js.weight))
                        existing.save(update_fields=["is_required", "required_level", "weight"])
                        js.delete()
                    else:
                        js.skill = canon
                        js.save(update_fields=["skill"])

                # 3. نقل أي مترادفات كانت مرتبطة بالمهارة المكررة إلى المعيارية
                for al in list(SkillAlias.objects.filter(skill=dup)):
                    if al.normalized_alias == SkillAlias.normalize_text(canon.name):
                        al.delete()
                    else:
                        al.skill = canon
                        al.save(update_fields=["skill"])

                # 4. ضمان بقاء اسم المهارة المكررة كمترادف محفوظ للمهارة المعيارية
                dup_norm = SkillAlias.normalize_text(dup.name)
                if not SkillAlias.objects.filter(normalized_alias=dup_norm).exists():
                    SkillAlias.objects.create(skill=canon, alias_name=dup.name)

                dup.delete()
                merged_count += 1

        self.stdout.write(
            self.style.SUCCESS(
                f"تم دمج {merged_count} مهارة مكررة بنجاح! إجمالي المهارات الآن: {Skill.objects.count()}"
            )
        )
