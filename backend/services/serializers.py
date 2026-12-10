from django.utils import timezone
from rest_framework import serializers
from bookings.models import AvailabilitySlot
from .models import Offer, ProviderService, Service, ServiceCategory, ServicePackage


class ServiceCategorySerializer(serializers.ModelSerializer):
    service_count = serializers.IntegerField(source='services.count', read_only=True)

    class Meta:
        model = ServiceCategory
        fields = [
            'id',
            'name',
            'slug',
            'module_type',
            'tagline',
            'description',
            'icon',
            'image_url',
            'accent_color',
            'display_order',
            'is_active',
            'service_count',
        ]


class ServicePackageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ServicePackage
        fields = [
            'id',
            'service',
            'name',
            'description',
            'price',
            'discount_percent',
            'features',
            'duration_minutes',
            'is_popular',
            'is_active',
        ]


class ProviderOfferingPublicSerializer(serializers.ModelSerializer):
    provider_id = serializers.IntegerField(source='provider.id', read_only=True)
    business_name = serializers.CharField(source='provider.business_name', read_only=True)
    city = serializers.CharField(source='provider.city', read_only=True)
    service_area = serializers.CharField(source='provider.service_area', read_only=True)
    average_rating = serializers.DecimalField(
        source='provider.average_rating',
        max_digits=3,
        decimal_places=2,
        read_only=True,
    )
    total_reviews = serializers.IntegerField(source='provider.total_reviews', read_only=True)
    experience_years = serializers.IntegerField(source='provider.experience_years', read_only=True)

    class Meta:
        model = ProviderService
        fields = [
            'id',
            'provider_id',
            'business_name',
            'city',
            'service_area',
            'average_rating',
            'total_reviews',
            'experience_years',
            'custom_price',
            'custom_description',
            'is_available',
        ]


class ServiceListSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source='category.name', read_only=True)
    category_slug = serializers.CharField(source='category.slug', read_only=True)
    module_type = serializers.CharField(source='category.module_type', read_only=True)
    verified_provider_count = serializers.SerializerMethodField()
    is_verified = serializers.SerializerMethodField()
    available_slots_count = serializers.SerializerMethodField()

    class Meta:
        model = Service
        fields = [
            'id',
            'category',
            'category_name',
            'category_slug',
            'module_type',
            'name',
            'slug',
            'short_description',
            'base_price',
            'duration_minutes',
            'image_url',
            'highlights',
            'is_popular',
            'is_active',
            'average_rating',
            'total_bookings',
            'verified_provider_count',
            'is_verified',
            'available_slots_count',
        ]

    def _approved_provider_ids(self, obj):
        return list(
            obj.provider_offerings.filter(
                is_available=True,
                provider__verification_status='approved',
                provider__user__is_active=True,
            ).values_list('provider_id', flat=True)
        )

    def get_verified_provider_count(self, obj):
        return len(self._approved_provider_ids(obj))

    def get_is_verified(self, obj):
        return len(self._approved_provider_ids(obj)) > 0

    def get_available_slots_count(self, obj):
        prov_ids = self._approved_provider_ids(obj)
        if not prov_ids:
            return 0
        return AvailabilitySlot.objects.filter(
            provider_id__in=prov_ids,
            date__gte=timezone.localdate(),
            is_available=True,
            is_booked=False,
        ).count()


class ServiceDetailSerializer(ServiceListSerializer):
    packages = ServicePackageSerializer(many=True, read_only=True)
    providers = serializers.SerializerMethodField()
    related_services = serializers.SerializerMethodField()
    terms_and_conditions = serializers.SerializerMethodField()

    class Meta(ServiceListSerializer.Meta):
        fields = ServiceListSerializer.Meta.fields + [
            'description',
            'packages',
            'providers',
            'related_services',
            'terms_and_conditions',
            'created_at',
        ]

    def get_providers(self, obj):
        offerings = obj.provider_offerings.select_related('provider', 'provider__user').filter(
            is_available=True,
            provider__verification_status='approved',
            provider__user__is_active=True,
        )
        return ProviderOfferingPublicSerializer(offerings, many=True).data

    def get_related_services(self, obj):
        related = Service.objects.select_related('category').filter(
            category=obj.category,
            is_active=True,
        ).exclude(pk=obj.pk)[:4]
        return ServiceListSerializer(related, many=True).data

    def get_terms_and_conditions(self, obj):
        return [
            'Bookings are subject to verified provider slot availability.',
            'Pending or confirmed appointments may be cancelled or rescheduled prior to service start.',
            'Standard 8% service tax applies; promotional coupons are validated server-side.',
            'All online payments without live gateway credentials run in clearly labeled test simulation mode.',
        ]


class OfferSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source='category.name', read_only=True, default='')

    class Meta:
        model = Offer
        fields = [
            'id',
            'title',
            'subtitle',
            'badge_text',
            'coupon_code',
            'discount_label',
            'category',
            'category_name',
            'valid_until',
            'is_active',
        ]
