import os
from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models


def validate_document_file(file_obj):
    ext = os.path.splitext(file_obj.name)[1].lower()
    if ext not in settings.ALLOWED_UPLOAD_EXTENSIONS:
        raise ValidationError(
            f'Unsupported file extension "{ext}". Allowed: {", ".join(sorted(settings.ALLOWED_UPLOAD_EXTENSIONS))}.'
        )
    if file_obj.size > settings.MAX_UPLOAD_SIZE_BYTES:
        raise ValidationError('File size must not exceed 5 MB.')


class ProviderProfile(models.Model):
    """Business profile and verification state for a NEXORA service provider."""

    class VerificationStatus(models.TextChoices):
        PENDING = 'pending', 'Pending'
        UNDER_REVIEW = 'under_review', 'Under Review'
        APPROVED = 'approved', 'Approved'
        REJECTED = 'rejected', 'Rejected'
        SUSPENDED = 'suspended', 'Suspended'

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='provider_profile',
    )
    business_name = models.CharField(max_length=150, db_index=True)
    bio = models.TextField(blank=True)
    experience_years = models.PositiveIntegerField(default=1)
    city = models.CharField(max_length=100, db_index=True)
    state = models.CharField(max_length=100, blank=True)
    service_area = models.CharField(max_length=255, blank=True)
    address = models.TextField(blank=True)
    verification_status = models.CharField(
        max_length=20,
        choices=VerificationStatus.choices,
        default=VerificationStatus.PENDING,
        db_index=True,
    )
    is_featured = models.BooleanField(default=False, db_index=True)
    average_rating = models.DecimalField(max_digits=3, decimal_places=2, default=0.00)
    total_reviews = models.PositiveIntegerField(default=0)
    total_completed_jobs = models.PositiveIntegerField(default=0)
    commission_rate = models.DecimalField(max_digits=5, decimal_places=2, default=12.00)
    verified_at = models.DateTimeField(null=True, blank=True)
    rejection_reason = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'nexora_provider_profiles'
        ordering = ['-is_featured', '-average_rating', 'business_name']
        indexes = [
            models.Index(fields=['verification_status', 'city']),
            models.Index(fields=['is_featured', 'verification_status']),
        ]

    def __str__(self) -> str:
        return f'{self.business_name} ({self.verification_status})'

    @property
    def is_verified_public(self) -> bool:
        return (
            self.verification_status == self.VerificationStatus.APPROVED
            and self.user.is_active
        )


class ProviderDocument(models.Model):
    """Verification documents submitted by providers for admin review."""

    class DocumentType(models.TextChoices):
        ID_PROOF = 'id_proof', 'Government ID Proof'
        BUSINESS_LICENSE = 'business_license', 'Business License'
        CERTIFICATION = 'certification', 'Trade Certification'
        TAX_DOCUMENT = 'tax_document', 'Tax Registration'

    class Status(models.TextChoices):
        PENDING = 'pending', 'Pending'
        APPROVED = 'approved', 'Approved'
        REJECTED = 'rejected', 'Rejected'

    provider = models.ForeignKey(
        ProviderProfile,
        on_delete=models.CASCADE,
        related_name='documents',
    )
    document_type = models.CharField(max_length=30, choices=DocumentType.choices)
    title = models.CharField(max_length=150)
    file = models.FileField(
        upload_to='provider_documents/%Y/%m/',
        validators=[validate_document_file],
    )
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
        db_index=True,
    )
    reviewer_notes = models.TextField(blank=True)
    uploaded_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'nexora_provider_documents'
        ordering = ['-uploaded_at']

    def __str__(self) -> str:
        return f'{self.provider.business_name} - {self.title}'
