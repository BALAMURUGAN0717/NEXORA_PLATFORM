from rest_framework import serializers
from .models import Review


class ReviewSerializer(serializers.ModelSerializer):
    customer_name = serializers.CharField(source='customer.full_name', read_only=True)
    service_name = serializers.CharField(source='service.name', read_only=True)
    provider_name = serializers.CharField(source='provider.business_name', read_only=True, default='')
    booking_reference = serializers.CharField(source='booking.booking_reference', read_only=True)

    class Meta:
        model = Review
        fields = [
            'id',
            'booking',
            'booking_reference',
            'customer',
            'customer_name',
            'provider',
            'provider_name',
            'service',
            'service_name',
            'rating',
            'title',
            'comment',
            'is_verified_booking',
            'is_published',
            'provider_reply',
            'created_at',
        ]
        read_only_fields = [
            'id',
            'customer',
            'provider',
            'service',
            'is_verified_booking',
            'is_published',
            'provider_reply',
            'created_at',
        ]
