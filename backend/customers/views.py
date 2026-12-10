from django.contrib.auth import get_user_model
from django.db.models import Count, Q, Sum
from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsAdminRole, IsCustomer
from services.models import Service
from .models import CustomerProfile, RecentlyViewedService, Wishlist
from .serializers import CustomerProfileSerializer, RecentlyViewedSerializer, WishlistSerializer

User = get_user_model()


class CustomerProfileView(APIView):
    permission_classes = [IsCustomer]

    def get(self, request):
        profile, _ = CustomerProfile.objects.get_or_create(user=request.user)
        return Response(CustomerProfileSerializer(profile).data)

    def patch(self, request):
        profile, _ = CustomerProfile.objects.get_or_create(user=request.user)
        serializer = CustomerProfileSerializer(profile, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class WishlistListToggleView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        items = Wishlist.objects.select_related('service', 'service__category').filter(
            customer=request.user,
        )
        return Response(WishlistSerializer(items, many=True).data)

    def post(self, request):
        service_id = request.data.get('service')
        if not service_id:
            return Response({'detail': 'service ID is required.'}, status=status.HTTP_400_BAD_REQUEST)
        service = Service.objects.filter(pk=service_id, is_active=True).first()
        if not service:
            return Response({'detail': 'Service not found.'}, status=status.HTTP_404_NOT_FOUND)

        existing = Wishlist.objects.filter(customer=request.user, service=service).first()
        if existing:
            existing.delete()
            return Response({'wishlisted': False, 'service': service.id})

        item = Wishlist.objects.create(customer=request.user, service=service)
        return Response(
            {'wishlisted': True, 'service': service.id, 'item': WishlistSerializer(item).data},
            status=status.HTTP_201_CREATED,
        )


class WishlistDeleteView(APIView):
    permission_classes = [IsAuthenticated]

    def delete(self, request, service_id):
        deleted, _ = Wishlist.objects.filter(customer=request.user, service_id=service_id).delete()
        if not deleted:
            return Response({'detail': 'Wishlist item not found.'}, status=status.HTTP_404_NOT_FOUND)
        return Response(status=status.HTTP_204_NO_CONTENT)


class RecentlyViewedListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        items = RecentlyViewedService.objects.select_related(
            'service',
            'service__category',
        ).filter(customer=request.user)[:10]
        return Response(RecentlyViewedSerializer(items, many=True).data)


class AdminCustomerListView(generics.ListAPIView):
    permission_classes = [IsAdminRole]

    def list(self, request, *args, **kwargs):
        qs = User.objects.filter(role=User.Role.CUSTOMER).select_related('customer_profile').annotate(
            booking_count=Count('bookings', distinct=True),
            total_spent=Sum('bookings__total_amount'),
        )
        q = request.query_params.get('q', '').strip()
        if q:
            qs = qs.filter(
                Q(email__icontains=q)
                | Q(first_name__icontains=q)
                | Q(last_name__icontains=q)
                | Q(phone__icontains=q)
            )
        data = [
            {
                'id': u.id,
                'email': u.email,
                'full_name': u.full_name,
                'phone': u.phone,
                'city': u.customer_profile.city if hasattr(u, 'customer_profile') else '',
                'is_active': u.is_active,
                'booking_count': u.booking_count or 0,
                'total_spent': str(u.total_spent or '0.00'),
                'created_at': u.created_at,
            }
            for u in qs.order_by('-created_at')
        ]
        return Response({'count': len(data), 'results': data})


class AdminCustomerToggleStatusView(APIView):
    permission_classes = [IsAdminRole]

    def patch(self, request, user_id):
        user = User.objects.filter(pk=user_id, role=User.Role.CUSTOMER).first()
        if not user:
            return Response({'detail': 'Customer not found.'}, status=status.HTTP_404_NOT_FOUND)
        is_active = request.data.get('is_active')
        if is_active is None:
            user.is_active = not user.is_active
        else:
            user.is_active = bool(is_active)
        user.save(update_fields=['is_active'])
        return Response({'id': user.id, 'is_active': user.is_active})
