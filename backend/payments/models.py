import uuid
from decimal import Decimal
from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models
from django.utils import timezone


class Coupon(models.Model):
    """Discount coupon codes validated server-side during booking checkout."""

    class DiscountType(models.TextChoices):
        PERCENT = 'percent', 'Percentage'
        FIXED = 'fixed', 'Fixed Amount'

    code = models.CharField(max_length=40, unique=True, db_index=True)
    description = models.CharField(max_length=255, blank=True)
    discount_type = models.CharField(
        max_length=20,
        choices=DiscountType.choices,
        default=DiscountType.PERCENT,
    )
    discount_value = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0.01'))],
    )
    min_order_amount = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal('0.00'))
    max_discount_amount = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
    )
    category = models.ForeignKey(
        'services.ServiceCategory',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='coupons',
    )
    valid_from = models.DateTimeField(default=timezone.now)
    valid_until = models.DateTimeField(null=True, blank=True)
    usage_limit = models.PositiveIntegerField(null=True, blank=True)
    used_count = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'nexora_coupons'
        ordering = ['-created_at']

    def __str__(self) -> str:
        return f'{self.code} ({self.discount_type}: {self.discount_value})'

    def calculate_discount(self, subtotal: Decimal, category_id=None) -> Decimal:
        now = timezone.now()
        if not self.is_active:
            return Decimal('0.00')
        if self.valid_from and now < self.valid_from:
            return Decimal('0.00')
        if self.valid_until and now > self.valid_until:
            return Decimal('0.00')
        if self.usage_limit is not None and self.used_count >= self.usage_limit:
            return Decimal('0.00')
        if self.category_id and category_id and self.category_id != category_id:
            return Decimal('0.00')
        if subtotal < self.min_order_amount:
            return Decimal('0.00')

        if self.discount_type == self.DiscountType.PERCENT:
            discount = (subtotal * self.discount_value / Decimal('100.00')).quantize(Decimal('0.01'))
        else:
            discount = min(self.discount_value, subtotal)

        if self.max_discount_amount is not None:
            discount = min(discount, self.max_discount_amount)
        return max(Decimal('0.00'), min(discount, subtotal))


class Payment(models.Model):
    """Stores payment transactions without ever storing raw card numbers."""

    class PaymentMethod(models.TextChoices):
        CASH_ON_SERVICE = 'cash_on_service', 'Cash on Service'
        CASH_ON_DELIVERY = 'cash_on_delivery', 'Cash on Delivery'
        ONLINE = 'online', 'Online Payment'

    class PaymentMode(models.TextChoices):
        GATEWAY_SANDBOX = 'gateway_sandbox', 'Gateway Sandbox'
        SIMULATION_TEST = 'simulation_test', 'Test Simulation Mode'
        CASH = 'cash', 'Offline Cash Collection'

    class Status(models.TextChoices):
        PENDING = 'pending', 'Pending'
        INITIATED = 'initiated', 'Initiated'
        PAID = 'paid', 'Paid'
        FAILED = 'failed', 'Failed'
        REFUNDED = 'refunded', 'Refunded'
        PARTIALLY_REFUNDED = 'partially_refunded', 'Partially Refunded'

    booking = models.ForeignKey(
        'bookings.Booking',
        on_delete=models.CASCADE,
        related_name='payments',
    )
    customer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='payments',
    )
    transaction_reference = models.CharField(max_length=64, unique=True, db_index=True)
    gateway_order_id = models.CharField(max_length=120, blank=True, db_index=True)
    gateway_payment_id = models.CharField(max_length=120, blank=True)
    gateway_signature = models.CharField(max_length=255, blank=True)
    payment_method = models.CharField(max_length=30, choices=PaymentMethod.choices)
    payment_mode = models.CharField(
        max_length=30,
        choices=PaymentMode.choices,
        default=PaymentMode.SIMULATION_TEST,
    )
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    currency = models.CharField(max_length=10, default='USD')
    status = models.CharField(
        max_length=25,
        choices=Status.choices,
        default=Status.PENDING,
        db_index=True,
    )
    verified_at = models.DateTimeField(null=True, blank=True)
    receipt_number = models.CharField(max_length=64, unique=True, null=True, blank=True)
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'nexora_payments'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['customer', 'status']),
            models.Index(fields=['booking', 'status']),
        ]

    def save(self, *args, **kwargs):
        if not self.transaction_reference:
            self.transaction_reference = f'TXN-{uuid.uuid4().hex[:12].upper()}'
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f'{self.transaction_reference} ({self.status})'


class Refund(models.Model):
    """Refund records linked to verified payments and bookings."""

    class Status(models.TextChoices):
        REQUESTED = 'requested', 'Requested'
        APPROVED = 'approved', 'Approved'
        PROCESSED = 'processed', 'Processed'
        REJECTED = 'rejected', 'Rejected'

    payment = models.ForeignKey(
        Payment,
        on_delete=models.CASCADE,
        related_name='refunds',
    )
    booking = models.ForeignKey(
        'bookings.Booking',
        on_delete=models.CASCADE,
        related_name='refunds',
    )
    refund_reference = models.CharField(max_length=64, unique=True, db_index=True)
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    reason = models.TextField()
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.REQUESTED,
        db_index=True,
    )
    processed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='processed_refunds',
    )
    processed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'nexora_refunds'
        ordering = ['-created_at']

    def save(self, *args, **kwargs):
        if not self.refund_reference:
            self.refund_reference = f'RFD-{uuid.uuid4().hex[:10].upper()}'
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f'{self.refund_reference} ({self.status})'
