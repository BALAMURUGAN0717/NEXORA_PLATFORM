from rest_framework import serializers
from deliveries.models import DeliveryShipment, TrackingEvent
from .models import (
    AvailabilitySlot,
    Booking,
    BookingItem,
    BookingStatusHistory,
    EventDetail,
    Vehicle,
)


class AvailabilitySlotSerializer(serializers.ModelSerializer):
    provider_name = serializers.CharField(source='provider.business_name', read_only=True)

    class Meta:
        model = AvailabilitySlot
        fields = [
            'id',
            'provider',
            'provider_name',
            'date',
            'start_time',
            'end_time',
            'is_available',
            'is_booked',
            'max_capacity',
            'booked_count',
        ]
        read_only_fields = ['id', 'provider', 'is_booked', 'booked_count']


class BookingItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = BookingItem
        fields = ['id', 'service', 'package', 'title', 'quantity', 'unit_price', 'total_price']


class BookingStatusHistorySerializer(serializers.ModelSerializer):
    changed_by_name = serializers.CharField(source='changed_by.full_name', read_only=True, default='System')

    class Meta:
        model = BookingStatusHistory
        fields = ['id', 'old_status', 'new_status', 'changed_by_name', 'notes', 'created_at']


class VehicleDetailSerializer(serializers.ModelSerializer):
    class Meta:
        model = Vehicle
        fields = [
            'id',
            'vehicle_type',
            'make',
            'model',
            'year',
            'registration_number',
            'fuel_type',
            'service_center_name',
            'service_progress',
            'estimated_cost',
        ]


class EventDetailSerializer(serializers.ModelSerializer):
    class Meta:
        model = EventDetail
        fields = [
            'id',
            'event_type',
            'event_date',
            'venue_name',
            'venue_address',
            'guest_count',
            'estimated_budget',
            'custom_requirements',
            'inquiry_status',
        ]


class TrackingEventBriefSerializer(serializers.ModelSerializer):
    class Meta:
        model = TrackingEvent
        fields = ['id', 'status', 'location', 'description', 'event_time']


class DeliveryBriefSerializer(serializers.ModelSerializer):
    tracking_events = TrackingEventBriefSerializer(many=True, read_only=True)

    class Meta:
        model = DeliveryShipment
        fields = [
            'id',
            'tracking_id',
            'delivery_type',
            'sender_name',
            'sender_phone',
            'pickup_address',
            'pickup_city',
            'receiver_name',
            'receiver_phone',
            'delivery_address',
            'delivery_city',
            'package_weight_kg',
            'package_description',
            'delivery_charge',
            'current_status',
            'estimated_delivery_date',
            'tracking_events',
        ]


class BookingSerializer(serializers.ModelSerializer):
    customer_name = serializers.CharField(source='customer.full_name', read_only=True)
    customer_email = serializers.EmailField(source='customer.email', read_only=True)
    provider_name = serializers.CharField(source='provider.business_name', read_only=True, default='')
    service_name = serializers.CharField(source='service.name', read_only=True)
    service_slug = serializers.CharField(source='service.slug', read_only=True)
    category_name = serializers.CharField(source='service.category.name', read_only=True)
    module_type = serializers.CharField(source='service.category.module_type', read_only=True)
    package_name = serializers.CharField(source='package.name', read_only=True, default='')
    items = BookingItemSerializer(many=True, read_only=True)
    status_history = BookingStatusHistorySerializer(many=True, read_only=True)
    vehicle_detail = VehicleDetailSerializer(read_only=True)
    event_detail = EventDetailSerializer(read_only=True)
    delivery_shipment = DeliveryBriefSerializer(read_only=True)
    payment_status = serializers.SerializerMethodField()
    has_review = serializers.SerializerMethodField()

    class Meta:
        model = Booking
        fields = [
            'id',
            'booking_reference',
            'customer',
            'customer_name',
            'customer_email',
            'provider',
            'provider_name',
            'service',
            'service_name',
            'service_slug',
            'category_name',
            'module_type',
            'package',
            'package_name',
            'availability_slot',
            'booking_date',
            'start_time',
            'end_time',
            'status',
            'service_address',
            'city',
            'postal_code',
            'notes',
            'subtotal',
            'discount_amount',
            'tax_amount',
            'total_amount',
            'payment_method',
            'payment_status',
            'has_review',
            'cancellation_reason',
            'cancelled_by',
            'cancelled_at',
            'items',
            'status_history',
            'vehicle_detail',
            'event_detail',
            'delivery_shipment',
            'created_at',
            'updated_at',
        ]

    def get_payment_status(self, obj):
        latest = obj.payments.order_by('-created_at').first()
        return latest.status if latest else 'pending'

    def get_has_review(self, obj):
        return hasattr(obj, 'review')


class BookingCreateSerializer(serializers.Serializer):
    service_id = serializers.IntegerField()
    package_id = serializers.IntegerField(required=False, allow_null=True)
    provider_id = serializers.IntegerField(required=False, allow_null=True)
    availability_slot_id = serializers.IntegerField(required=False, allow_null=True)
    booking_date = serializers.DateField()
    start_time = serializers.TimeField(required=False, allow_null=True)
    end_time = serializers.TimeField(required=False, allow_null=True)
    service_address = serializers.CharField(max_length=500)
    city = serializers.CharField(max_length=100)
    postal_code = serializers.CharField(max_length=20, required=False, allow_blank=True, default='')
    notes = serializers.CharField(required=False, allow_blank=True, default='')
    coupon_code = serializers.CharField(max_length=40, required=False, allow_blank=True, default='')
    payment_method = serializers.ChoiceField(
        choices=Booking.PaymentMethod.choices,
        default=Booking.PaymentMethod.CASH_ON_SERVICE,
    )
    vehicle_detail = serializers.DictField(required=False)
    event_detail = serializers.DictField(required=False)
    delivery_detail = serializers.DictField(required=False)
