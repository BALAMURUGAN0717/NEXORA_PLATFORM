from rest_framework import serializers
from services.models import ProviderService
from .models import ProviderDocument, ProviderProfile


class ProviderDocumentSerializer(serializers.ModelSerializer):
    file_url = serializers.SerializerMethodField()

    class Meta:
        model = ProviderDocument
        fields = [
            'id',
            'document_type',
            'title',
            'file',
            'file_url',
            'status',
            'reviewer_notes',
            'uploaded_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'status', 'reviewer_notes', 'uploaded_at', 'updated_at']

    def get_file_url(self, obj):
        request = self.context.get('request')
        if obj.file and request:
            return request.build_absolute_uri(obj.file.url)
        return obj.file.url if obj.file else ''


class ProviderServiceManageSerializer(serializers.ModelSerializer):
    service_name = serializers.CharField(source='service.name', read_only=True)
    service_slug = serializers.CharField(source='service.slug', read_only=True)
    category_name = serializers.CharField(source='service.category.name', read_only=True)
    base_price = serializers.DecimalField(
        source='service.base_price',
        max_digits=10,
        decimal_places=2,
        read_only=True,
    )

    class Meta:
        model = ProviderService
        fields = [
            'id',
            'service',
            'service_name',
            'service_slug',
            'category_name',
            'base_price',
            'custom_price',
            'custom_description',
            'is_available',
            'created_at',
        ]


class ProviderPublicSerializer(serializers.ModelSerializer):
    owner_name = serializers.CharField(source='user.full_name', read_only=True)
    avatar_url = serializers.CharField(source='user.avatar_url', read_only=True)
    services_offered = serializers.SerializerMethodField()

    class Meta:
        model = ProviderProfile
        fields = [
            'id',
            'business_name',
            'owner_name',
            'avatar_url',
            'bio',
            'experience_years',
            'city',
            'state',
            'service_area',
            'verification_status',
            'is_featured',
            'average_rating',
            'total_reviews',
            'total_completed_jobs',
            'services_offered',
        ]

    def get_services_offered(self, obj):
        qs = obj.provider_services.select_related('service', 'service__category').filter(is_available=True)
        return ProviderServiceManageSerializer(qs, many=True).data


class ProviderSelfSerializer(serializers.ModelSerializer):
    email = serializers.EmailField(source='user.email', read_only=True)
    phone = serializers.CharField(source='user.phone', read_only=True)
    owner_name = serializers.CharField(source='user.full_name', read_only=True)
    documents = ProviderDocumentSerializer(many=True, read_only=True)

    class Meta:
        model = ProviderProfile
        fields = [
            'id',
            'email',
            'phone',
            'owner_name',
            'business_name',
            'bio',
            'experience_years',
            'city',
            'state',
            'service_area',
            'address',
            'verification_status',
            'is_featured',
            'average_rating',
            'total_reviews',
            'total_completed_jobs',
            'commission_rate',
            'verified_at',
            'rejection_reason',
            'documents',
            'created_at',
            'updated_at',
        ]
        read_only_fields = [
            'id',
            'verification_status',
            'is_featured',
            'average_rating',
            'total_reviews',
            'total_completed_jobs',
            'commission_rate',
            'verified_at',
            'rejection_reason',
            'created_at',
            'updated_at',
        ]


class ProviderAdminSerializer(ProviderSelfSerializer):
    user_id = serializers.IntegerField(source='user.id', read_only=True)
    is_active = serializers.BooleanField(source='user.is_active', read_only=True)

    class Meta(ProviderSelfSerializer.Meta):
        fields = ProviderSelfSerializer.Meta.fields + ['user_id', 'is_active']
