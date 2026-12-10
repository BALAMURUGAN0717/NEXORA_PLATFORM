from django.conf import settings
from django.db import models


class CustomerProfile(models.Model):
    """Extended customer profile storing address defaults and UI preferences."""

    class ThemeChoice(models.TextChoices):
        LIGHT = 'light', 'Light'
        DARK = 'dark', 'Dark'

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='customer_profile',
    )
    default_address = models.TextField(blank=True)
    city = models.CharField(max_length=100, blank=True, db_index=True)
    state = models.CharField(max_length=100, blank=True)
    postal_code = models.CharField(max_length=20, blank=True)
    date_of_birth = models.DateField(null=True, blank=True)
    preferred_theme = models.CharField(
        max_length=10,
        choices=ThemeChoice.choices,
        default=ThemeChoice.LIGHT,
    )
    loyalty_points = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'nexora_customer_profiles'

    def __str__(self) -> str:
        return f'CustomerProfile({self.user.email})'


class Wishlist(models.Model):
    """Customer saved/wishlisted services."""

    customer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='wishlist_items',
    )
    service = models.ForeignKey(
        'services.Service',
        on_delete=models.CASCADE,
        related_name='wishlisted_by',
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'nexora_wishlists'
        ordering = ['-created_at']
        constraints = [
            models.UniqueConstraint(
                fields=['customer', 'service'],
                name='uniq_customer_wishlist_service',
            ),
        ]

    def __str__(self) -> str:
        return f'{self.customer.email} saved {self.service.name}'


class RecentlyViewedService(models.Model):
    """Tracks recently viewed services per customer for personalized discovery."""

    customer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='recently_viewed',
    )
    service = models.ForeignKey(
        'services.Service',
        on_delete=models.CASCADE,
        related_name='recent_views',
    )
    viewed_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'nexora_recently_viewed_services'
        ordering = ['-viewed_at']
        constraints = [
            models.UniqueConstraint(
                fields=['customer', 'service'],
                name='uniq_customer_recently_viewed',
            ),
        ]

    def __str__(self) -> str:
        return f'{self.customer.email} viewed {self.service.name}'
