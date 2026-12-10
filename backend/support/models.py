import uuid
from django.conf import settings
from django.db import models


class SupportTicket(models.Model):
    """Customer and provider support tickets managed by NEXORA admins."""

    class Category(models.TextChoices):
        BOOKING = 'booking', 'Booking Issue'
        PAYMENT = 'payment', 'Payment & Refund'
        DELIVERY = 'delivery', 'Delivery & Tracking'
        PROVIDER = 'provider', 'Provider Quality'
        ACCOUNT = 'account', 'Account & Access'
        OTHER = 'other', 'General Inquiry'

    class Priority(models.TextChoices):
        LOW = 'low', 'Low'
        MEDIUM = 'medium', 'Medium'
        HIGH = 'high', 'High'
        URGENT = 'urgent', 'Urgent'

    class Status(models.TextChoices):
        OPEN = 'open', 'Open'
        IN_PROGRESS = 'in_progress', 'In Progress'
        RESOLVED = 'resolved', 'Resolved'
        CLOSED = 'closed', 'Closed'

    ticket_number = models.CharField(max_length=32, unique=True, db_index=True)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='support_tickets',
    )
    booking = models.ForeignKey(
        'bookings.Booking',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='support_tickets',
    )
    subject = models.CharField(max_length=180)
    category = models.CharField(max_length=20, choices=Category.choices, default=Category.OTHER)
    priority = models.CharField(max_length=20, choices=Priority.choices, default=Priority.MEDIUM)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.OPEN,
        db_index=True,
    )
    description = models.TextField()
    admin_response = models.TextField(blank=True)
    assigned_to = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='assigned_tickets',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'nexora_support_tickets'
        ordering = ['-created_at']

    def save(self, *args, **kwargs):
        if not self.ticket_number:
            self.ticket_number = f'TKT-{uuid.uuid4().hex[:8].upper()}'
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f'{self.ticket_number}: {self.subject}'


class FAQ(models.Model):
    """Frequently Asked Questions shown on homepage and support center."""

    question = models.CharField(max_length=255)
    answer = models.TextField()
    category = models.CharField(max_length=60, default='General')
    display_order = models.PositiveSmallIntegerField(default=0)
    is_active = models.BooleanField(default=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'nexora_faqs'
        ordering = ['display_order', 'id']

    def __str__(self) -> str:
        return self.question
