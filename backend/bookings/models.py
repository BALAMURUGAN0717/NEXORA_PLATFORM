import uuid
from decimal import Decimal
from django.conf import settings
from django.db import models
from django.utils import timezone


class AvailabilitySlot(models.Model):
    """Provider bookable time slots guarded against concurrent double bookings."""

    provider = models.ForeignKey(
        'providers.ProviderProfile',
        on_delete=models.CASCADE,
        related_name='availability_slots',
    )
    date = models.DateField(db_index=True)
    start_time = models.TimeField()
    end_time = models.TimeField()
    is_available = models.BooleanField(default=True, db_index=True)
    is_booked = models.BooleanField(default=False, db_index=True)
    max_capacity = models.PositiveSmallIntegerField(default=1)
    booked_count = models.PositiveSmallIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'nexora_availability_slots'
        ordering = ['date', 'start_time']
        constraints = [
            models.UniqueConstraint(
                fields=['provider', 'date', 'start_time', 'end_time'],
                name='uniq_provider_date_slot',
            ),
        ]
        indexes = [
            models.Index(fields=['provider', 'date', 'is_available', 'is_booked']),
        ]

    def __str__(self) -> str:
        return f'{self.provider.business_name} | {self.date} {self.start_time}-{self.end_time}'


class Booking(models.Model):
    """Core multi-service booking entity across all five NEXORA modules."""

    class Status(models.TextChoices):
        PENDING = 'pending', 'Pending'
        CONFIRMED = 'confirmed', 'Confirmed'
        IN_PROGRESS = 'in_progress', 'In Progress'
        COMPLETED = 'completed', 'Completed'
        CANCELLED = 'cancelled', 'Cancelled'
        REJECTED = 'rejected', 'Rejected'
        RESCHEDULED = 'rescheduled', 'Rescheduled'

    class PaymentMethod(models.TextChoices):
        CASH_ON_SERVICE = 'cash_on_service', 'Cash on Service'
        CASH_ON_DELIVERY = 'cash_on_delivery', 'Cash on Delivery'
        ONLINE = 'online', 'Online Payment'

    booking_reference = models.CharField(max_length=32, unique=True, db_index=True)
    customer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='bookings',
    )
    provider = models.ForeignKey(
        'providers.ProviderProfile',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='bookings',
    )
    service = models.ForeignKey(
        'services.Service',
        on_delete=models.PROTECT,
        related_name='bookings',
    )
    package = models.ForeignKey(
        'services.ServicePackage',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='bookings',
    )
    availability_slot = models.ForeignKey(
        AvailabilitySlot,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='bookings',
    )
    booking_date = models.DateField(db_index=True)
    start_time = models.TimeField(null=True, blank=True)
    end_time = models.TimeField(null=True, blank=True)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
        db_index=True,
    )
    service_address = models.TextField()
    city = models.CharField(max_length=100, db_index=True)
    postal_code = models.CharField(max_length=20, blank=True)
    notes = models.TextField(blank=True)

    subtotal = models.DecimalField(max_digits=10, decimal_places=2)
    discount_amount = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal('0.00'))
    tax_amount = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal('0.00'))
    total_amount = models.DecimalField(max_digits=10, decimal_places=2)
    coupon = models.ForeignKey(
        'payments.Coupon',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='bookings',
    )
    payment_method = models.CharField(
        max_length=30,
        choices=PaymentMethod.choices,
        default=PaymentMethod.CASH_ON_SERVICE,
    )
    cancellation_reason = models.TextField(blank=True)
    cancelled_by = models.CharField(max_length=20, blank=True)
    cancelled_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'nexora_bookings'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['customer', 'status']),
            models.Index(fields=['provider', 'booking_date', 'status']),
            models.Index(fields=['status', 'created_at']),
        ]

    def save(self, *args, **kwargs):
        if not self.booking_reference:
            stamp = timezone.now().strftime('%Y%m%d')
            self.booking_reference = f'NX-{stamp}-{uuid.uuid4().hex[:6].upper()}'
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f'{self.booking_reference} ({self.service.name})'


class BookingItem(models.Model):
    """Line items belonging to a booking for clear invoicing and receipts."""

    booking = models.ForeignKey(
        Booking,
        on_delete=models.CASCADE,
        related_name='items',
    )
    service = models.ForeignKey(
        'services.Service',
        on_delete=models.PROTECT,
        related_name='booking_items',
    )
    package = models.ForeignKey(
        'services.ServicePackage',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
    )
    title = models.CharField(max_length=180)
    quantity = models.PositiveIntegerField(default=1)
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)
    total_price = models.DecimalField(max_digits=10, decimal_places=2)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'nexora_booking_items'

    def __str__(self) -> str:
        return f'{self.booking.booking_reference} - {self.title}'


class BookingStatusHistory(models.Model):
    """Audit trail of all booking lifecycle state transitions."""

    booking = models.ForeignKey(
        Booking,
        on_delete=models.CASCADE,
        related_name='status_history',
    )
    old_status = models.CharField(max_length=20, blank=True)
    new_status = models.CharField(max_length=20)
    changed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
    )
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'nexora_booking_status_history'
        ordering = ['created_at']

    def __str__(self) -> str:
        return f'{self.booking.booking_reference}: {self.old_status} -> {self.new_status}'


class Vehicle(models.Model):
    """Vehicle service metadata attached to Vehicle module bookings."""

    class VehicleType(models.TextChoices):
        BIKE = 'bike', 'Two-Wheeler / Bike'
        CAR = 'car', 'Sedan / Hatchback'
        SUV = 'suv', 'SUV / MPV'
        EV = 'ev', 'Electric Vehicle'
        COMMERCIAL = 'commercial', 'Commercial Vehicle'

    class ServiceProgress(models.TextChoices):
        SCHEDULED = 'scheduled', 'Appointment Scheduled'
        INSPECTION = 'inspection', 'Multi-Point Inspection'
        SERVICING = 'servicing', 'In Servicing'
        QUALITY_CHECK = 'quality_check', 'Quality Check'
        READY_FOR_PICKUP = 'ready_for_pickup', 'Ready for Pickup'
        COMPLETED = 'completed', 'Completed'

    booking = models.OneToOneField(
        Booking,
        on_delete=models.CASCADE,
        related_name='vehicle_detail',
    )
    customer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='vehicles',
    )
    vehicle_type = models.CharField(max_length=20, choices=VehicleType.choices)
    make = models.CharField(max_length=80)
    model = models.CharField(max_length=80)
    year = models.PositiveSmallIntegerField(null=True, blank=True)
    registration_number = models.CharField(max_length=40, db_index=True)
    fuel_type = models.CharField(max_length=30, blank=True)
    service_center_name = models.CharField(max_length=140, blank=True)
    service_progress = models.CharField(
        max_length=30,
        choices=ServiceProgress.choices,
        default=ServiceProgress.SCHEDULED,
    )
    estimated_cost = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal('0.00'))
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'nexora_vehicles'

    def __str__(self) -> str:
        return f'{self.make} {self.model} ({self.registration_number})'


class EventDetail(models.Model):
    """Event planning inquiry & specification details attached to Event bookings."""

    class InquiryStatus(models.TextChoices):
        SUBMITTED = 'submitted', 'Inquiry Submitted'
        QUOTE_SENT = 'quote_sent', 'Custom Quote Sent'
        CONFIRMED = 'confirmed', 'Event Confirmed'
        COMPLETED = 'completed', 'Event Completed'

    booking = models.OneToOneField(
        Booking,
        on_delete=models.CASCADE,
        related_name='event_detail',
    )
    event_type = models.CharField(max_length=100)
    event_date = models.DateField()
    venue_name = models.CharField(max_length=160)
    venue_address = models.TextField(blank=True)
    guest_count = models.PositiveIntegerField(default=50)
    estimated_budget = models.DecimalField(max_digits=12, decimal_places=2)
    custom_requirements = models.TextField(blank=True)
    inquiry_status = models.CharField(
        max_length=20,
        choices=InquiryStatus.choices,
        default=InquiryStatus.SUBMITTED,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'nexora_event_details'

    def __str__(self) -> str:
        return f'{self.event_type} @ {self.venue_name} ({self.event_date})'
