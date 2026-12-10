from rest_framework import serializers
from services.serializers import ServiceListSerializer
from .models import CustomerProfile, RecentlyViewedService, Wishlist


class CustomerProfileSerializer(serializers.ModelSerializer):
    email = serializers.EmailField(source='user.email', read_only=True)
    first_name = serializers.CharField(source='user.first_name', read_only=True)
    last_name = serializers.CharField(source='user.last_name', read_only=True)
    phone = serializers.CharField(source='user.phone', read_only=True)

    class Meta:
        model = CustomerProfile
        fields = [
            'id',
            'email',
            'first_name',
            'last_name',
            'phone',
            'default_address',
            'city',
            'state',
            'postal_code',
            'date_of_birth',
            'preferred_theme',
            'loyalty_points',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'loyalty_points', 'created_at', 'updated_at']


class WishlistSerializer(serializers.ModelSerializer):
    service_detail = ServiceListSerializer(source='service', read_only=True)

    class Meta:
        model = Wishlist
        fields = ['id', 'service', 'service_detail', 'created_at']


class RecentlyViewedSerializer(serializers.ModelSerializer):
    service_detail = ServiceListSerializer(source='service', read_only=True)

    class Meta:
        model = RecentlyViewedService
        fields = ['id', 'service', 'service_detail', 'viewed_at']
