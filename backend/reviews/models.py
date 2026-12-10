from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models


class Review(models.Model):
    """Verified customer reviews tied to completed bookings."""

    booking = models.OneToOneField(
        'bookings.Booking',
        on_delete=models.CASCADE,
        related_name='review',
    )
    customer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='reviews',
    )
    provider = models.ForeignKey(
        'providers.ProviderProfile',
        on_delete=models.CASCADE,
        related_name='reviews',
        null=True,
        blank=True,
    )
    service = models.ForeignKey(
        'services.Service',
        on_delete=models.CASCADE,
        related_name='reviews',
    )
    rating = models.PositiveSmallIntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(5)],
    )
    title = models.CharField(max_length=140, blank=True)
    comment = models.TextField()
    is_verified_booking = models.BooleanField(default=True)
    is_published = models.BooleanField(default=True, db_index=True)
    provider_reply = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'nexora_reviews'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['service', 'is_published']),
            models.Index(fields=['provider', 'is_published']),
        ]

    def __str__(self) -> str:
        return f'{self.rating}* - {self.service.name} by {self.customer.email}'
