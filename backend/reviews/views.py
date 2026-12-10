from decimal import Decimal
from django.db import transaction
from django.db.models import Avg, Count
from rest_framework import generics, status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsAdminRole, IsProvider
from bookings.models import Booking
from providers.models import ProviderProfile
from services.models import Service
from .models import Review
from .serializers import ReviewSerializer


def _recompute_ratings(service_id, provider_id=None):
    svc_agg = Review.objects.filter(service_id=service_id, is_published=True).aggregate(avg=Avg('rating'))
    Service.objects.filter(pk=service_id).update(
        average_rating=round(Decimal(str(svc_agg['avg'] or 0)), 2)
    )
    if provider_id:
        prov_agg = Review.objects.filter(provider_id=provider_id, is_published=True).aggregate(
            avg=Avg('rating'),
            cnt=Count('id'),
        )
        ProviderProfile.objects.filter(pk=provider_id).update(
            average_rating=round(Decimal(str(prov_agg['avg'] or 0)), 2),
            total_reviews=prov_agg['cnt'] or 0,
        )


class ReviewListCreateView(generics.ListCreateAPIView):
    serializer_class = ReviewSerializer

    def get_permissions(self):
        if self.request.method == 'POST':
            return [IsAuthenticated()]
        return [AllowAny()]

    def get_queryset(self):
        qs = Review.objects.select_related('customer', 'provider', 'service', 'booking')
        if not (self.request.user.is_authenticated and self.request.user.role == 'admin'):
            qs = qs.filter(is_published=True)
        service_id = self.request.query_params.get('service')
        if service_id:
            qs = qs.filter(service_id=service_id)
        provider_id = self.request.query_params.get('provider')
        if provider_id:
            qs = qs.filter(provider_id=provider_id)
        return qs

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        booking_id = request.data.get('booking')
        booking = Booking.objects.select_related('service', 'provider').filter(pk=booking_id).first()
        if not booking:
            return Response({'detail': 'Booking not found.'}, status=status.HTTP_404_NOT_FOUND)
        if booking.customer_id != request.user.id:
            return Response({'detail': 'You can only review your own bookings.'}, status=status.HTTP_403_FORBIDDEN)
        if booking.status != Booking.Status.COMPLETED:
            return Response({'detail': 'Only completed bookings can be reviewed.'}, status=status.HTTP_400_BAD_REQUEST)
        if hasattr(booking, 'review'):
            return Response({'detail': 'You have already reviewed this booking.'}, status=status.HTTP_400_BAD_REQUEST)

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        review = serializer.save(
            customer=request.user,
            provider=booking.provider,
            service=booking.service,
            is_verified_booking=True,
        )
        _recompute_ratings(booking.service_id, booking.provider_id)
        return Response(ReviewSerializer(review).data, status=status.HTTP_201_CREATED)


class ReviewProviderReplyView(APIView):
    permission_classes = [IsProvider]

    def post(self, request, pk):
        review = Review.objects.filter(pk=pk, provider=request.user.provider_profile).first()
        if not review:
            return Response({'detail': 'Review not found for your provider account.'}, status=status.HTTP_404_NOT_FOUND)
        reply = str(request.data.get('provider_reply', '')).strip()
        if not reply:
            return Response({'detail': 'Reply text cannot be empty.'}, status=status.HTTP_400_BAD_REQUEST)
        review.provider_reply = reply
        review.save(update_fields=['provider_reply', 'updated_at'])
        return Response(ReviewSerializer(review).data)


class AdminReviewModerateView(APIView):
    permission_classes = [IsAdminRole]

    def patch(self, request, pk):
        review = Review.objects.filter(pk=pk).first()
        if not review:
            return Response({'detail': 'Review not found.'}, status=status.HTTP_404_NOT_FOUND)
        if 'is_published' in request.data:
            review.is_published = bool(request.data['is_published'])
            review.save(update_fields=['is_published', 'updated_at'])
            _recompute_ratings(review.service_id, review.provider_id)
        return Response(ReviewSerializer(review).data)

    def delete(self, request, pk):
        review = Review.objects.filter(pk=pk).first()
        if not review:
            return Response({'detail': 'Review not found.'}, status=status.HTTP_404_NOT_FOUND)
        service_id, provider_id = review.service_id, review.provider_id
        review.delete()
        _recompute_ratings(service_id, provider_id)
        return Response(status=status.HTTP_204_NO_CONTENT)
