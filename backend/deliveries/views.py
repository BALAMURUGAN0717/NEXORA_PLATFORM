from datetime import timedelta
from decimal import Decimal
from django.db import transaction
from django.utils import timezone
from rest_framework import generics, status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from notifications.models import Notification
from notifications.utils import notify_user
from .models import DeliveryShipment, TrackingEvent
from .serializers import DeliveryShipmentSerializer, TrackingEventSerializer

BASE_DELIVERY_RATES = {
    DeliveryShipment.DeliveryType.LOCAL_PARCEL: Decimal('12.00'),
    DeliveryShipment.DeliveryType.SAME_DAY: Decimal('22.00'),
    DeliveryShipment.DeliveryType.DOCUMENT: Decimal('9.50'),
    DeliveryShipment.DeliveryType.PACKAGE_PICKUP: Decimal('14.00'),
    DeliveryShipment.DeliveryType.BUSINESS: Decimal('28.00'),
}


class DeliveryListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = DeliveryShipmentSerializer

    def get_queryset(self):
        user = self.request.user
        qs = DeliveryShipment.objects.prefetch_related('tracking_events')
        if user.role == 'admin' or user.is_staff:
            return qs
        if user.role == 'provider':
            return qs.filter(booking__provider__user=user)
        return qs.filter(customer=user)

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        weight = Decimal(str(serializer.validated_data.get('package_weight_kg', '1.00')))
        delivery_type = serializer.validated_data.get(
            'delivery_type',
            DeliveryShipment.DeliveryType.LOCAL_PARCEL,
        )
        base_rate = BASE_DELIVERY_RATES.get(delivery_type, Decimal('12.00'))
        extra_kg = max(Decimal('0.00'), weight - Decimal('1.00'))
        charge = (base_rate + extra_kg * Decimal('3.50')).quantize(Decimal('0.01'))
        eta_days = 0 if delivery_type == DeliveryShipment.DeliveryType.SAME_DAY else 1

        shipment = serializer.save(
            customer=request.user,
            delivery_charge=charge,
            current_status=DeliveryShipment.TrackingStatus.SHIPMENT_CREATED,
            estimated_delivery_date=timezone.localdate() + timedelta(days=eta_days),
        )
        TrackingEvent.objects.create(
            shipment=shipment,
            status=DeliveryShipment.TrackingStatus.SHIPMENT_CREATED,
            location=shipment.pickup_city,
            description='Shipment created and dispatch label generated.',
            updated_by=request.user,
        )
        notify_user(
            request.user,
            f'Shipment {shipment.tracking_id} Created',
            f'Your parcel from {shipment.pickup_city} to {shipment.delivery_city} is scheduled.',
            Notification.NotificationType.DELIVERY,
            f'/delivery/track?id={shipment.tracking_id}',
        )
        return Response(DeliveryShipmentSerializer(shipment).data, status=status.HTTP_201_CREATED)


class TrackingLookupView(APIView):
    permission_classes = [AllowAny]

    def get(self, request, tracking_id):
        shipment = DeliveryShipment.objects.prefetch_related('tracking_events').filter(
            tracking_id__iexact=tracking_id.strip()
        ).first()
        if not shipment:
            return Response(
                {'detail': f'No shipment found for tracking ID "{tracking_id}".'},
                status=status.HTTP_404_NOT_FOUND,
            )
        return Response(DeliveryShipmentSerializer(shipment).data)


class DeliveryAddTrackingEventView(APIView):
    permission_classes = [IsAuthenticated]

    @transaction.atomic
    def post(self, request, pk):
        shipment = DeliveryShipment.objects.select_for_update().select_related(
            'customer',
            'booking__provider',
        ).filter(pk=pk).first()
        if not shipment:
            return Response({'detail': 'Delivery shipment not found.'}, status=status.HTTP_404_NOT_FOUND)

        user = request.user
        is_admin = user.role == 'admin' or user.is_staff
        is_assigned_provider = bool(
            shipment.booking and shipment.booking.provider and shipment.booking.provider.user_id == user.id
        )
        if not (is_admin or is_assigned_provider):
            return Response(
                {'detail': 'Only administrators or assigned delivery providers can update tracking events.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        new_status = request.data.get('status')
        valid_statuses = {choice[0] for choice in DeliveryShipment.TrackingStatus.choices}
        if new_status not in valid_statuses:
            return Response({'detail': 'Invalid tracking status.'}, status=status.HTTP_400_BAD_REQUEST)

        location = request.data.get('location') or shipment.delivery_city
        description = request.data.get('description') or f'Status updated to {dict(DeliveryShipment.TrackingStatus.choices)[new_status]}.'

        event = TrackingEvent.objects.create(
            shipment=shipment,
            status=new_status,
            location=location,
            description=description,
            updated_by=user,
        )
        shipment.current_status = new_status
        if new_status == DeliveryShipment.TrackingStatus.DELIVERED:
            shipment.delivered_at = timezone.now()
            if shipment.booking and shipment.booking.status != 'completed':
                shipment.booking.status = 'completed'
                shipment.booking.save(update_fields=['status', 'updated_at'])
        elif new_status == DeliveryShipment.TrackingStatus.CANCELLED:
            if shipment.booking and shipment.booking.status not in ('completed', 'cancelled'):
                shipment.booking.status = 'cancelled'
                shipment.booking.save(update_fields=['status', 'updated_at'])

        shipment.save(update_fields=['current_status', 'delivered_at', 'updated_at'])

        notify_user(
            shipment.customer,
            f'Delivery Update ({shipment.tracking_id})',
            f'{dict(DeliveryShipment.TrackingStatus.choices)[new_status]} at {location}: {description}',
            Notification.NotificationType.DELIVERY,
            f'/delivery/track?id={shipment.tracking_id}',
        )

        return Response(
            {
                'event': TrackingEventSerializer(event).data,
                'shipment': DeliveryShipmentSerializer(shipment).data,
            },
            status=status.HTTP_201_CREATED,
        )
