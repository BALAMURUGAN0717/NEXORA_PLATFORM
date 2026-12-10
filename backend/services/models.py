from django.db import models


class ServiceCategory(models.Model):
    """Top-level NEXORA service module categories (Home, Vehicle, Event, Delivery, Beauty)."""

    class ModuleType(models.TextChoices):
        HOME = 'home', 'Home Services'
        VEHICLE = 'vehicle', 'Vehicle Services'
        EVENT = 'event', 'Event Services'
        DELIVERY = 'delivery', 'Delivery Services'
        BEAUTY = 'beauty', 'Beauty Services'

    name = models.CharField(max_length=100, unique=True)
    slug = models.SlugField(max_length=120, unique=True, db_index=True)
    module_type = models.CharField(
        max_length=20,
        choices=ModuleType.choices,
        unique=True,
        db_index=True,
    )
    tagline = models.CharField(max_length=180, blank=True)
    description = models.TextField()
    icon = models.CharField(max_length=60, default='bi-grid')
    image_url = models.CharField(max_length=500, blank=True)
    accent_color = models.CharField(max_length=20, default='#FF8A35')
    display_order = models.PositiveSmallIntegerField(default=0)
    is_active = models.BooleanField(default=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'nexora_service_categories'
        ordering = ['display_order', 'name']
        verbose_name_plural = 'Service categories'

    def __str__(self) -> str:
        return self.name


class Service(models.Model):
    """Individual bookable service within a NEXORA category."""

    category = models.ForeignKey(
        ServiceCategory,
        on_delete=models.CASCADE,
        related_name='services',
    )
    name = models.CharField(max_length=140, db_index=True)
    slug = models.SlugField(max_length=160, unique=True, db_index=True)
    short_description = models.CharField(max_length=255)
    description = models.TextField()
    base_price = models.DecimalField(max_digits=10, decimal_places=2)
    duration_minutes = models.PositiveIntegerField(default=60)
    image_url = models.CharField(max_length=500, blank=True)
    highlights = models.JSONField(default=list, blank=True)
    is_popular = models.BooleanField(default=False, db_index=True)
    is_active = models.BooleanField(default=True, db_index=True)
    average_rating = models.DecimalField(max_digits=3, decimal_places=2, default=0.00)
    total_bookings = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'nexora_services'
        ordering = ['-is_popular', '-average_rating', 'name']
        indexes = [
            models.Index(fields=['category', 'is_active']),
            models.Index(fields=['is_popular', 'is_active']),
            models.Index(fields=['base_price']),
        ]

    def __str__(self) -> str:
        return f'{self.name} ({self.category.name})'


class ServicePackage(models.Model):
    """Optional tiered packages or bundles for a service."""

    service = models.ForeignKey(
        Service,
        on_delete=models.CASCADE,
        related_name='packages',
    )
    name = models.CharField(max_length=120)
    description = models.TextField(blank=True)
    price = models.DecimalField(max_digits=10, decimal_places=2)
    discount_percent = models.DecimalField(max_digits=5, decimal_places=2, default=0.00)
    features = models.JSONField(default=list, blank=True)
    duration_minutes = models.PositiveIntegerField(default=60)
    is_popular = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'nexora_service_packages'
        ordering = ['price']
        unique_together = [('service', 'name')]

    def __str__(self) -> str:
        return f'{self.service.name} - {self.name}'


class ProviderService(models.Model):
    """Links a verified provider to services they offer with custom pricing."""

    provider = models.ForeignKey(
        'providers.ProviderProfile',
        on_delete=models.CASCADE,
        related_name='provider_services',
    )
    service = models.ForeignKey(
        Service,
        on_delete=models.CASCADE,
        related_name='provider_offerings',
    )
    custom_price = models.DecimalField(max_digits=10, decimal_places=2)
    custom_description = models.TextField(blank=True)
    is_available = models.BooleanField(default=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'nexora_provider_services'
        constraints = [
            models.UniqueConstraint(
                fields=['provider', 'service'],
                name='uniq_provider_service',
            ),
        ]
        indexes = [
            models.Index(fields=['service', 'is_available']),
        ]

    def __str__(self) -> str:
        return f'{self.provider.business_name} -> {self.service.name}'


class Offer(models.Model):
    """Promotional offers displayed on the homepage and category pages."""

    title = models.CharField(max_length=140)
    subtitle = models.CharField(max_length=255, blank=True)
    badge_text = models.CharField(max_length=40, default='LIMITED OFFER')
    coupon_code = models.CharField(max_length=40, blank=True)
    discount_label = models.CharField(max_length=60)
    category = models.ForeignKey(
        ServiceCategory,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='offers',
    )
    valid_until = models.DateField(null=True, blank=True)
    is_active = models.BooleanField(default=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'nexora_offers'
        ordering = ['-created_at']

    def __str__(self) -> str:
        return self.title
