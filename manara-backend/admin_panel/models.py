from accounts.models import AdministratorOperationsMixin, User


class Administrator(AdministratorOperationsMixin, User):
    """
    نموذج مدير النظام بنمط الوكيل (Proxy Model) المتوافق مع مخطط الأصناف (الشكل 3-8).
    يرث من نموذج User(role=ADMIN) ودوال AdministratorOperationsMixin المشتركة دون تكرار أو إشارات غير ضرورية.
    """

    class Meta:
        proxy = True
        verbose_name = 'مدير النظام'
        verbose_name_plural = 'مدراء النظام'

    @property
    def admin_id(self):
        return self.id

    def __str__(self):
        return f"Administrator: {self.name}"

