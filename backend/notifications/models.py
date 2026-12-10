from django.conf import settings
from django.db import models


class Notification(models.Model):
    """In-app notifications and booking reminders for customers, providers, and admins."""

    class NotificationType(models.TextChoices):
        BOOKING = 'booking', 'Booking Update'
        PAYMENT = 'payment', 'Payment Update'
        DELIVERY = 'delivery', 'Delivery Update'
        REMINDER = 'reminder', 'Booking Reminder'
        SUPPORT = 'support', 'Support Ticket'
        SYSTEM = 'system', 'System Notice'

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='notifications',
    )
    notification_type = models.CharField(
        max_length=20,
        choices=NotificationType.choices,
        default=NotificationType.SYSTEM,
        db_index=True,
    )
    title = models.CharField(max_length=160)
    message = models.TextField()
    link = models.CharField(max_length=255, blank=True)
    is_read = models.BooleanField(default=False, db_index=True)
    read_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'nexora_notifications'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['user', 'is_read']),
        ]

    def __str__(self) -> str:
        return f'{self.user.email}: {self.title}'
