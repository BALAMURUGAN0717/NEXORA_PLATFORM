from django.contrib.auth import authenticate, get_user_model
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from customers.models import CustomerProfile
from providers.models import ProviderProfile

User = get_user_model()


class UserSummarySerializer(serializers.ModelSerializer):
    full_name = serializers.ReadOnlyField()
    provider_status = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            'id',
            'username',
            'email',
            'first_name',
            'last_name',
            'full_name',
            'role',
            'phone',
            'avatar_url',
            'is_active',
            'is_email_verified',
            'provider_status',
            'created_at',
        ]
        read_only_fields = ['id', 'role', 'is_active', 'is_email_verified', 'created_at']

    def get_provider_status(self, obj):
        if obj.role != User.Role.PROVIDER:
            return None
        profile = getattr(obj, 'provider_profile', None)
        return profile.verification_status if profile else None


class CustomerRegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)
    confirm_password = serializers.CharField(write_only=True, min_length=8)
    city = serializers.CharField(write_only=True, required=False, allow_blank=True)
    default_address = serializers.CharField(write_only=True, required=False, allow_blank=True)

    class Meta:
        model = User
        fields = [
            'email',
            'username',
            'first_name',
            'last_name',
            'phone',
            'password',
            'confirm_password',
            'city',
            'default_address',
        ]

    def validate_email(self, value):
        return value.lower().strip()

    def validate_password(self, value):
        validate_password(value)
        return value

    def validate(self, attrs):
        if attrs['password'] != attrs.pop('confirm_password'):
            raise serializers.ValidationError({'confirm_password': 'Passwords do not match.'})
        return attrs

    def create(self, validated_data):
        city = validated_data.pop('city', '')
        default_address = validated_data.pop('default_address', '')
        password = validated_data.pop('password')
        user = User.objects.create_user(
            role=User.Role.CUSTOMER,
            password=password,
            **validated_data,
        )
        CustomerProfile.objects.create(
            user=user,
            city=city,
            default_address=default_address,
        )
        return user


class ProviderRegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)
    confirm_password = serializers.CharField(write_only=True, min_length=8)
    business_name = serializers.CharField(write_only=True, max_length=150)
    city = serializers.CharField(write_only=True, max_length=100)
    state = serializers.CharField(write_only=True, required=False, allow_blank=True)
    service_area = serializers.CharField(write_only=True, required=False, allow_blank=True)
    bio = serializers.CharField(write_only=True, required=False, allow_blank=True)
    experience_years = serializers.IntegerField(write_only=True, required=False, default=1, min_value=0)

    class Meta:
        model = User
        fields = [
            'email',
            'username',
            'first_name',
            'last_name',
            'phone',
            'password',
            'confirm_password',
            'business_name',
            'city',
            'state',
            'service_area',
            'bio',
            'experience_years',
        ]

    def validate_email(self, value):
        return value.lower().strip()

    def validate_password(self, value):
        validate_password(value)
        return value

    def validate(self, attrs):
        if attrs['password'] != attrs.pop('confirm_password'):
            raise serializers.ValidationError({'confirm_password': 'Passwords do not match.'})
        return attrs

    def create(self, validated_data):
        business_name = validated_data.pop('business_name')
        city = validated_data.pop('city')
        state = validated_data.pop('state', '')
        service_area = validated_data.pop('service_area', city)
        bio = validated_data.pop('bio', '')
        experience_years = validated_data.pop('experience_years', 1)
        password = validated_data.pop('password')

        user = User.objects.create_user(
            role=User.Role.PROVIDER,
            password=password,
            **validated_data,
        )
        ProviderProfile.objects.create(
            user=user,
            business_name=business_name,
            city=city,
            state=state,
            service_area=service_area,
            bio=bio,
            experience_years=experience_years,
            verification_status=ProviderProfile.VerificationStatus.PENDING,
        )
        return user


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        email = attrs['email'].lower().strip()
        password = attrs['password']
        user = authenticate(username=email, password=password)
        if not user:
            raise serializers.ValidationError('Invalid email address or password.')
        if not user.is_active:
            raise serializers.ValidationError('This account has been suspended or deactivated.')
        attrs['user'] = user
        return attrs


class ChangePasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True, min_length=8)
    confirm_password = serializers.CharField(write_only=True, min_length=8)

    def validate_new_password(self, value):
        validate_password(value, user=self.context.get('user'))
        return value

    def validate(self, attrs):
        user = self.context['user']
        if not user.check_password(attrs['current_password']):
            raise serializers.ValidationError({'current_password': 'Current password is incorrect.'})
        if attrs['new_password'] != attrs['confirm_password']:
            raise serializers.ValidationError({'confirm_password': 'New passwords do not match.'})
        return attrs


class ForgotPasswordSerializer(serializers.Serializer):
    email = serializers.EmailField()


class ResetPasswordSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()
    new_password = serializers.CharField(write_only=True, min_length=8)
    confirm_password = serializers.CharField(write_only=True, min_length=8)

    def validate(self, attrs):
        if attrs['new_password'] != attrs['confirm_password']:
            raise serializers.ValidationError({'confirm_password': 'Passwords do not match.'})
        validate_password(attrs['new_password'])
        return attrs
