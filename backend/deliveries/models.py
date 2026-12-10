import uuid
from decimal import Decimal
from django.conf import settings
from django.db import models
from django.utils import timezone


class DeliveryShipment(models.Model):
    """Simulated backend-driven delivery shipment & tracking record (not live GPS)."""

    class DeliveryType(models.TextChoices):
        LOCAL_PARCEL = 'local_parcel', 'Local Parcel Delivery'
        SAME_DAY = 'same_day', 'Same-Day Delivery'
        DOCUMENT = 'document', 'Document Delivery'
        PACKAGE_PICKUP = 'package_pickup', 'Package Pickup'
        BUSINESS = 'business', 'Business Delivery'

    class TrackingStatus(models.TextChoices):
        SHIPMENT_CREATED = 'shipment_created', 'Order Confirmed'
        PICKUP_SCHEDULED = 'pickup_scheduled', 'Pickup Scheduled'
        PICKED_UP = 'picked_up', 'Package Picked Up'
        IN_TRANSIT = 'in_transit', 'In Transit'
        REACHED_DESTINATION_HUB = 'reached_destination_hub', 'Reached Destination Hub'
        OUT_FOR_DELIVERY = 'out_for_delivery', 'Out for Delivery'
        DELIVERED = 'delivered', 'Delivered'
        CANCELLED = 'cancelled', 'Cancelled'

    booking = models.OneToOneField(
        'bookings.Booking',
        on_delete=models.CASCADE,
        related_name='delivery_shipment',
        null=True,
        blank=True,
    )
    customer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='delivery_shipments',
    )
    tracking_id = models.CharField(max_length=32, unique=True, db_index=True)
    delivery_type = models.CharField(
        max_length=30,
        choices=DeliveryType.choices,
        default=DeliveryType.LOCAL_PARCEL,
    )
    sender_name = models.CharField(max_length=120)
    sender_phone = models.CharField(max_length=25)
    pickup_address = models.TextField()
    pickup_city = models.CharField(max_length=100)

    receiver_name = models.CharField(max_length=120)
    receiver_phone = models.CharField(max_length=25)
    delivery_address = models.TextField()
    delivery_city = models.CharField(max_length=100)

    package_weight_kg = models.DecimalField(max_digits=6, decimal_places=2, default=Decimal('1.00'))
    package_description = models.CharField(max_length=255, blank=True)
    delivery_charge = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal('0.00'))
    current_status = models.CharField(
        max_length=30,
        choices=TrackingStatus.choices,
        default=TrackingStatus.SHIPMENT_CREATED,
        db_index=True,
    )
    estimated_delivery_date = models.DateField(null=True, blank=True)
    delivered_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'nexora_delivery_shipments'
        ordering = ['-created_at']

    def save(self, *args, **kwargs):
        if not self.tracking_id:
            self.tracking_id = f'NXD-{uuid.uuid4().hex[:8].upper()}'
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f'{self.tracking_id} ({self.current_status})'


class TrackingEvent(models.Model):
    """Timestamped milestone history for a DeliveryShipment."""

    shipment = models.ForeignKey(
        DeliveryShipment,
        on_delete=models.CASCADE,
        related_name='tracking_events',
    )
    status = models.CharField(
        max_length=30,
        choices=DeliveryShipment.TrackingStatus.choices,
    )
    location = models.CharField(max_length=160)
    description = models.TextField()
    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
    )
    event_time = models.DateTimeField(default=timezone.now)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'nexora_tracking_events'
        ordering = ['event_time', 'created_at']

    def __str__(self) -> str:
        return f'{self.shipment.tracking_id} - {self.status} @ {self.location}'
