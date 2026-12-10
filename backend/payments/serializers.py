from rest_framework import serializers
from .models import Coupon, Payment, Refund


class CouponSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source='category.name', read_only=True, default='All Categories')

    class Meta:
        model = Coupon
        fields = [
            'id',
            'code',
            'description',
            'discount_type',
            'discount_value',
            'min_order_amount',
            'max_discount_amount',
            'category',
            'category_name',
            'valid_from',
            'valid_until',
            'usage_limit',
            'used_count',
            'is_active',
            'created_at',
        ]
        read_only_fields = ['id', 'used_count', 'created_at']


class PaymentSerializer(serializers.ModelSerializer):
    booking_reference = serializers.CharField(source='booking.booking_reference', read_only=True)
    service_name = serializers.CharField(source='booking.service.name', read_only=True)
    customer_email = serializers.EmailField(source='customer.email', read_only=True)

    class Meta:
        model = Payment
        fields = [
            'id',
            'booking',
            'booking_reference',
            'service_name',
            'customer',
            'customer_email',
            'transaction_reference',
            'gateway_order_id',
            'payment_method',
            'payment_mode',
            'amount',
            'currency',
            'status',
            'verified_at',
            'receipt_number',
            'metadata',
            'created_at',
            'updated_at',
        ]
        read_only_fields = [
            'id',
            'customer',
            'transaction_reference',
            'gateway_order_id',
            'payment_mode',
            'status',
            'verified_at',
            'receipt_number',
            'created_at',
            'updated_at',
        ]


class RefundSerializer(serializers.ModelSerializer):
    booking_reference = serializers.CharField(source='booking.booking_reference', read_only=True)
    transaction_reference = serializers.CharField(source='payment.transaction_reference', read_only=True)
    customer_email = serializers.EmailField(source='booking.customer.email', read_only=True)

    class Meta:
        model = Refund
        fields = [
            'id',
            'payment',
            'booking',
            'booking_reference',
            'transaction_reference',
            'customer_email',
            'refund_reference',
            'amount',
            'reason',
            'status',
            'processed_at',
            'created_at',
        ]
        read_only_fields = ['id', 'refund_reference', 'status', 'processed_at', 'created_at']
