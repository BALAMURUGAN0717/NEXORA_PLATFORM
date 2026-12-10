from django.db.models import Q
from django.utils import timezone
from rest_framework import generics, status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsAdminRole, IsProvider
from notifications.models import Notification
from notifications.utils import notify_user
from services.models import ProviderService
from .models import ProviderDocument, ProviderProfile
from .serializers import (
    ProviderAdminSerializer,
    ProviderDocumentSerializer,
    ProviderPublicSerializer,
    ProviderSelfSerializer,
    ProviderServiceManageSerializer,
)


class PublicProviderListView(generics.ListAPIView):
    permission_classes = [AllowAny]
    serializer_class = ProviderPublicSerializer

    def get_queryset(self):
        qs = ProviderProfile.objects.select_related('user').filter(
            verification_status=ProviderProfile.VerificationStatus.APPROVED,
            user__is_active=True,
        )
        params = self.request.query_params
        if params.get('featured') in ('1', 'true', 'True'):
            qs = qs.filter(is_featured=True)
        city = params.get('city', '').strip()
        if city:
            qs = qs.filter(Q(city__icontains=city) | Q(service_area__icontains=city))
        category = params.get('category', '').strip()
        if category:
            qs = qs.filter(
                provider_services__is_available=True,
                provider_services__service__category__slug=category,
            )
        q = params.get('q', '').strip()
        if q:
            qs = qs.filter(
                Q(business_name__icontains=q)
                | Q(bio__icontains=q)
                | Q(city__icontains=q)
            )
        return qs.distinct()


class PublicProviderDetailView(generics.RetrieveAPIView):
    permission_classes = [AllowAny]
    serializer_class = ProviderPublicSerializer

    def get_queryset(self):
        return ProviderProfile.objects.select_related('user').filter(
            verification_status=ProviderProfile.VerificationStatus.APPROVED,
            user__is_active=True,
        )


class ProviderSelfProfileView(APIView):
    permission_classes = [IsProvider]

    def get(self, request):
        profile = request.user.provider_profile
        return Response(ProviderSelfSerializer(profile, context={'request': request}).data)

    def patch(self, request):
        profile = request.user.provider_profile
        serializer = ProviderSelfSerializer(
            profile,
            data=request.data,
            partial=True,
            context={'request': request},
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class ProviderDocumentListCreateView(APIView):
    permission_classes = [IsProvider]
    parser_classes = [MultiPartParser, FormParser]

    def get(self, request):
        docs = request.user.provider_profile.documents.all()
        return Response(ProviderDocumentSerializer(docs, many=True, context={'request': request}).data)

    def post(self, request):
        profile = request.user.provider_profile
        serializer = ProviderDocumentSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        doc = serializer.save(provider=profile)
        if profile.verification_status == ProviderProfile.VerificationStatus.PENDING:
            profile.verification_status = ProviderProfile.VerificationStatus.UNDER_REVIEW
            profile.save(update_fields=['verification_status', 'updated_at'])
        return Response(
            ProviderDocumentSerializer(doc, context={'request': request}).data,
            status=status.HTTP_201_CREATED,
        )


class ProviderDocumentDeleteView(APIView):
    permission_classes = [IsProvider]

    def delete(self, request, pk):
        doc = ProviderDocument.objects.filter(pk=pk, provider=request.user.provider_profile).first()
        if not doc:
            return Response({'detail': 'Document not found.'}, status=status.HTTP_404_NOT_FOUND)
        doc.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class ProviderServiceListCreateView(APIView):
    permission_classes = [IsProvider]

    def get(self, request):
        items = ProviderService.objects.select_related('service', 'service__category').filter(
            provider=request.user.provider_profile,
        )
        return Response(ProviderServiceManageSerializer(items, many=True).data)

    def post(self, request):
        serializer = ProviderServiceManageSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        service = serializer.validated_data['service']
        offering, created = ProviderService.objects.update_or_create(
            provider=request.user.provider_profile,
            service=service,
            defaults={
                'custom_price': serializer.validated_data['custom_price'],
                'custom_description': serializer.validated_data.get('custom_description', ''),
                'is_available': serializer.validated_data.get('is_available', True),
            },
        )
        return Response(
            ProviderServiceManageSerializer(offering).data,
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


class ProviderServiceDetailView(APIView):
    permission_classes = [IsProvider]

    def patch(self, request, pk):
        offering = ProviderService.objects.filter(pk=pk, provider=request.user.provider_profile).first()
        if not offering:
            return Response({'detail': 'Provider service not found.'}, status=status.HTTP_404_NOT_FOUND)
        serializer = ProviderServiceManageSerializer(offering, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    def delete(self, request, pk):
        offering = ProviderService.objects.filter(pk=pk, provider=request.user.provider_profile).first()
        if not offering:
            return Response({'detail': 'Provider service not found.'}, status=status.HTTP_404_NOT_FOUND)
        offering.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class AdminProviderListView(generics.ListAPIView):
    permission_classes = [IsAdminRole]
    serializer_class = ProviderAdminSerializer

    def get_queryset(self):
        qs = ProviderProfile.objects.select_related('user').prefetch_related('documents')
        status_filter = self.request.query_params.get('status', '').strip()
        if status_filter:
            qs = qs.filter(verification_status=status_filter)
        q = self.request.query_params.get('q', '').strip()
        if q:
            qs = qs.filter(Q(business_name__icontains=q) | Q(user__email__icontains=q) | Q(city__icontains=q))
        return qs.order_by('-created_at')


class AdminProviderVerifyView(APIView):
    permission_classes = [IsAdminRole]
    parser_classes = [JSONParser]

    def post(self, request, pk):
        profile = ProviderProfile.objects.select_related('user').filter(pk=pk).first()
        if not profile:
            return Response({'detail': 'Provider not found.'}, status=status.HTTP_404_NOT_FOUND)

        action = request.data.get('action')
        reason = request.data.get('reason', '')

        if action == 'approve':
            profile.verification_status = ProviderProfile.VerificationStatus.APPROVED
            profile.verified_at = timezone.now()
            profile.rejection_reason = ''
            profile.user.is_active = True
            profile.user.save(update_fields=['is_active'])
            profile.documents.filter(status='pending').update(status='approved')
            notify_user(
                profile.user,
                'Provider Account Verified',
                f'Congratulations! {profile.business_name} is now verified and visible for public bookings.',
                Notification.NotificationType.SYSTEM,
                '/provider/dashboard',
            )
        elif action == 'reject':
            profile.verification_status = ProviderProfile.VerificationStatus.REJECTED
            profile.rejection_reason = reason or 'Verification criteria not met.'
            notify_user(
                profile.user,
                'Provider Verification Rejected',
                f'Verification update: {profile.rejection_reason}',
                Notification.NotificationType.SYSTEM,
                '/provider/dashboard',
            )
        elif action == 'suspend':
            profile.verification_status = ProviderProfile.VerificationStatus.SUSPENDED
            profile.rejection_reason = reason or 'Account suspended by administrator.'
            profile.user.is_active = False
            profile.user.save(update_fields=['is_active'])
            notify_user(
                profile.user,
                'Provider Account Suspended',
                f'Your provider account has been suspended: {profile.rejection_reason}',
                Notification.NotificationType.SYSTEM,
                '/provider/dashboard',
            )
        else:
            return Response(
                {'detail': 'Invalid action. Use approve, reject, or suspend.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if 'is_featured' in request.data:
            profile.is_featured = bool(request.data['is_featured'])
        if 'commission_rate' in request.data:
            profile.commission_rate = request.data['commission_rate']

        profile.save()
        return Response(ProviderAdminSerializer(profile, context={'request': request}).data)


class AdminProviderDocumentReviewView(APIView):
    permission_classes = [IsAdminRole]

    def post(self, request, pk):
        doc = ProviderDocument.objects.select_related('provider__user').filter(pk=pk).first()
        if not doc:
            return Response({'detail': 'Document not found.'}, status=status.HTTP_404_NOT_FOUND)
        new_status = request.data.get('status')
        if new_status not in ('approved', 'rejected', 'pending'):
            return Response({'detail': 'Invalid status.'}, status=status.HTTP_400_BAD_REQUEST)
        doc.status = new_status
        doc.reviewer_notes = request.data.get('reviewer_notes', '')
        doc.save(update_fields=['status', 'reviewer_notes', 'updated_at'])
        return Response(ProviderDocumentSerializer(doc, context={'request': request}).data)
