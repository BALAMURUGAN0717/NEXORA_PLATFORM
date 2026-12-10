from datetime import timedelta
from decimal import Decimal
from django.db import transaction
from django.db.models import F
from django.utils import timezone
from rest_framework import generics, status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsAdminRole, IsProvider
from deliveries.models import DeliveryShipment, TrackingEvent
from notifications.models import Notification
from notifications.utils import notify_user
from payments.models import Coupon, Payment, Refund
from providers.models import ProviderProfile
from services.models import ProviderService, Service, ServicePackage
from .models import (
    AvailabilitySlot,
    Booking,
    BookingItem,
    BookingStatusHistory,
    EventDetail,
    Vehicle,
)
from .serializers import (
    AvailabilitySlotSerializer,
    BookingCreateSerializer,
    BookingSerializer,
)

ACTIVE_BOOKING_STATUSES = {
    Booking.Status.PENDING,
    Booking.Status.CONFIRMED,
    Booking.Status.IN_PROGRESS,
    Booking.Status.RESCHEDULED,
}
TAX_RATE = Decimal('0.08')


class AvailabilitySlotListCreateView(APIView):
    def get_permissions(self):
        if self.request.method == 'POST':
            return [IsProvider()]
        return [AllowAny()]

    def get(self, request):
        qs = AvailabilitySlot.objects.select_related('provider', 'provider__user').filter(
            provider__verification_status='approved',
            provider__user__is_active=True,
        )
        provider_id = request.query_params.get('provider')
        if provider_id:
            qs = qs.filter(provider_id=provider_id)
        date_val = request.query_params.get('date')
        if date_val:
            qs = qs.filter(date=date_val)
        available_only = request.query_params.get('available_only', 'true')
        if available_only in ('1', 'true', 'True'):
            qs = qs.filter(is_available=True, is_booked=False, date__gte=timezone.localdate())
        return Response(AvailabilitySlotSerializer(qs[:100], many=True).data)

    def post(self, request):
        profile = request.user.provider_profile
        serializer = AvailabilitySlotSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if serializer.validated_data['end_time'] <= serializer.validated_data['start_time']:
            return Response(
                {'detail': 'End time must be after start time.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        slot, created = AvailabilitySlot.objects.get_or_create(
            provider=profile,
            date=serializer.validated_data['date'],
            start_time=serializer.validated_data['start_time'],
            end_time=serializer.validated_data['end_time'],
            defaults={
                'is_available': serializer.validated_data.get('is_available', True),
                'max_capacity': serializer.validated_data.get('max_capacity', 1),
            },
        )
        if not created:
            return Response(
                {'detail': 'An identical time slot already exists for this date.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(AvailabilitySlotSerializer(slot).data, status=status.HTTP_201_CREATED)


class ProviderOwnSlotsView(APIView):
    permission_classes = [IsProvider]

    def get(self, request):
        slots = AvailabilitySlot.objects.filter(provider=request.user.provider_profile).order_by('date', 'start_time')
        return Response(AvailabilitySlotSerializer(slots, many=True).data)


class AvailabilitySlotDeleteView(APIView):
    permission_classes = [IsProvider]

    def delete(self, request, pk):
        slot = AvailabilitySlot.objects.filter(pk=pk, provider=request.user.provider_profile).first()
        if not slot:
            return Response({'detail': 'Slot not found.'}, status=status.HTTP_404_NOT_FOUND)
        if slot.is_booked or slot.booked_count > 0:
            return Response(
                {'detail': 'Cannot delete a slot that already has active bookings.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        slot.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class BookingListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = BookingSerializer

    def get_queryset(self):
        user = self.request.user
        qs = Booking.objects.select_related(
            'customer',
            'provider',
            'provider__user',
            'service',
            'service__category',
            'package',
            'availability_slot',
        ).prefetch_related('items', 'status_history', 'payments')

        if user.role == 'admin' or user.is_staff:
            pass
        elif user.role == 'provider':
            qs = qs.filter(provider__user=user)
        else:
            qs = qs.filter(customer=user)

        status_filter = self.request.query_params.get('status', '').strip()
        if status_filter:
            qs = qs.filter(status=status_filter)
        module = self.request.query_params.get('module', '').strip()
        if module:
            qs = qs.filter(service__category__module_type=module)
        return qs

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        if request.user.role == 'provider':
            return Response(
                {'detail': 'Switch to a customer account to place a service booking.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        payload_serializer = BookingCreateSerializer(data=request.data)
        payload_serializer.is_valid(raise_exception=True)
        data = payload_serializer.validated_data

        service = Service.objects.select_related('category').filter(
            pk=data['service_id'],
            is_active=True,
        ).first()
        if not service:
            return Response({'detail': 'Selected service is unavailable.'}, status=status.HTTP_404_NOT_FOUND)

        if data['booking_date'] < timezone.localdate():
            return Response(
                {'detail': 'Booking date cannot be in the past.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        package = None
        if data.get('package_id'):
            package = ServicePackage.objects.filter(
                pk=data['package_id'],
                service=service,
                is_active=True,
            ).first()
            if not package:
                return Response({'detail': 'Invalid service package selected.'}, status=status.HTTP_400_BAD_REQUEST)

        provider = None
        if data.get('provider_id'):
            provider = ProviderProfile.objects.select_related('user').filter(
                pk=data['provider_id'],
                verification_status=ProviderProfile.VerificationStatus.APPROVED,
                user__is_active=True,
            ).first()
            if not provider:
                return Response(
                    {'detail': 'Selected provider is not verified or unavailable for bookings.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        slot = None
        booking_date = data['booking_date']
        start_time = data.get('start_time')
        end_time = data.get('end_time')

        if data.get('availability_slot_id'):
            try:
                slot = AvailabilitySlot.objects.select_for_update().get(pk=data['availability_slot_id'])
            except AvailabilitySlot.DoesNotExist:
                return Response({'detail': 'Availability slot not found.'}, status=status.HTTP_404_NOT_FOUND)

            if provider and slot.provider_id != provider.id:
                return Response(
                    {'detail': 'Selected time slot does not belong to the chosen provider.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if not provider:
                provider = slot.provider
                if provider.verification_status != ProviderProfile.VerificationStatus.APPROVED or not provider.user.is_active:
                    return Response(
                        {'detail': 'Provider for this slot is not verified.'},
                        status=status.HTTP_400_BAD_REQUEST,
                    )

            if not slot.is_available or slot.is_booked or slot.booked_count >= slot.max_capacity:
                return Response(
                    {'detail': 'This time slot is already booked. Please choose another available slot.'},
                    status=status.HTTP_409_CONFLICT,
                )

            booking_date = slot.date
            start_time = slot.start_time
            end_time = slot.end_time

        if provider and start_time:
            conflict_exists = Booking.objects.select_for_update().filter(
                provider=provider,
                booking_date=booking_date,
                start_time=start_time,
                status__in=ACTIVE_BOOKING_STATUSES,
            ).exists()
            if conflict_exists:
                return Response(
                    {'detail': 'Double booking prevented: provider already has an active booking at this time.'},
                    status=status.HTTP_409_CONFLICT,
                )

        # Server-side price computation
        unit_price = service.base_price
        item_title = service.name
        if package:
            unit_price = package.price
            item_title = f'{service.name} ({package.name})'
        elif provider:
            ps = ProviderService.objects.filter(
                provider=provider,
                service=service,
                is_available=True,
            ).first()
            if ps:
                unit_price = ps.custom_price

        # Delivery weight surcharge if delivery module
        delivery_payload = data.get('delivery_detail') or {}
        if service.category.module_type == 'delivery' and delivery_payload:
            weight = Decimal(str(delivery_payload.get('package_weight_kg', '1.0')))
            extra_weight = max(Decimal('0.00'), weight - Decimal('1.00'))
            unit_price = (unit_price + extra_weight * Decimal('3.50')).quantize(Decimal('0.01'))

        subtotal = unit_price
        discount_amount = Decimal('0.00')
        coupon = None
        coupon_code = data.get('coupon_code', '').strip().upper()
        if coupon_code:
            coupon = Coupon.objects.select_for_update().filter(code=coupon_code).first()
            if not coupon:
                return Response({'detail': 'Invalid coupon code.'}, status=status.HTTP_400_BAD_REQUEST)
            discount_amount = coupon.calculate_discount(subtotal, category_id=service.category_id)
            if discount_amount <= Decimal('0.00'):
                return Response(
                    {'detail': 'Coupon is expired, inactive, or not applicable to this order.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            coupon.used_count = F('used_count') + 1
            coupon.save(update_fields=['used_count'])

        taxable = max(Decimal('0.00'), subtotal - discount_amount)
        tax_amount = (taxable * TAX_RATE).quantize(Decimal('0.01'))
        total_amount = (taxable + tax_amount).quantize(Decimal('0.01'))

        booking = Booking.objects.create(
            customer=request.user,
            provider=provider,
            service=service,
            package=package,
            availability_slot=slot,
            booking_date=booking_date,
            start_time=start_time,
            end_time=end_time,
            status=Booking.Status.PENDING,
            service_address=data['service_address'],
            city=data['city'],
            postal_code=data.get('postal_code', ''),
            notes=data.get('notes', ''),
            subtotal=subtotal,
            discount_amount=discount_amount,
            tax_amount=tax_amount,
            total_amount=total_amount,
            coupon=coupon,
            payment_method=data['payment_method'],
        )

        BookingItem.objects.create(
            booking=booking,
            service=service,
            package=package,
            title=item_title,
            quantity=1,
            unit_price=unit_price,
            total_price=unit_price,
        )

        BookingStatusHistory.objects.create(
            booking=booking,
            old_status='',
            new_status=Booking.Status.PENDING,
            changed_by=request.user,
            notes='Booking created by customer.',
        )

        if slot:
            slot.booked_count += 1
            if slot.booked_count >= slot.max_capacity:
                slot.is_booked = True
            slot.save(update_fields=['booked_count', 'is_booked', 'updated_at'])

        # Module-specific detail records
        module_type = service.category.module_type
        if module_type == 'vehicle' and data.get('vehicle_detail'):
            vd = data['vehicle_detail']
            Vehicle.objects.create(
                booking=booking,
                customer=request.user,
                vehicle_type=vd.get('vehicle_type', Vehicle.VehicleType.CAR),
                make=vd.get('make', 'Generic'),
                model=vd.get('model', 'Standard'),
                year=vd.get('year') or None,
                registration_number=vd.get('registration_number', 'PENDING-REG'),
                fuel_type=vd.get('fuel_type', 'Petrol'),
                service_center_name=vd.get(
                    'service_center_name',
                    provider.business_name if provider else 'NEXORA Certified Auto Hub',
                ),
                estimated_cost=total_amount,
            )

        if module_type == 'event' and data.get('event_detail'):
            ed = data['event_detail']
            EventDetail.objects.create(
                booking=booking,
                event_type=ed.get('event_type', service.name),
                event_date=ed.get('event_date') or booking_date,
                venue_name=ed.get('venue_name', 'To Be Confirmed'),
                venue_address=ed.get('venue_address', data['service_address']),
                guest_count=int(ed.get('guest_count') or 50),
                estimated_budget=Decimal(str(ed.get('estimated_budget') or total_amount)),
                custom_requirements=ed.get('custom_requirements', data.get('notes', '')),
            )

        if module_type == 'delivery' and delivery_payload:
            shipment = DeliveryShipment.objects.create(
                booking=booking,
                customer=request.user,
                delivery_type=delivery_payload.get('delivery_type', DeliveryShipment.DeliveryType.LOCAL_PARCEL),
                sender_name=delivery_payload.get('sender_name', request.user.full_name),
                sender_phone=delivery_payload.get('sender_phone', request.user.phone or '0000000000'),
                pickup_address=delivery_payload.get('pickup_address', data['service_address']),
                pickup_city=delivery_payload.get('pickup_city', data['city']),
                receiver_name=delivery_payload.get('receiver_name', 'Recipient'),
                receiver_phone=delivery_payload.get('receiver_phone', '0000000000'),
                delivery_address=delivery_payload.get('delivery_address', data['service_address']),
                delivery_city=delivery_payload.get('delivery_city', data['city']),
                package_weight_kg=Decimal(str(delivery_payload.get('package_weight_kg') or '1.00')),
                package_description=delivery_payload.get('package_description', 'Standard Parcel'),
                delivery_charge=total_amount,
                current_status=DeliveryShipment.TrackingStatus.SHIPMENT_CREATED,
                estimated_delivery_date=booking_date + timedelta(days=1),
            )
            TrackingEvent.objects.create(
                shipment=shipment,
                status=DeliveryShipment.TrackingStatus.SHIPMENT_CREATED,
                location=shipment.pickup_city,
                description='Shipment order registered in NEXORA dispatch system.',
                updated_by=request.user,
            )

        # Create initial Payment record
        payment_mode = (
            Payment.PaymentMode.CASH
            if data['payment_method'] in (Booking.PaymentMethod.CASH_ON_SERVICE, Booking.PaymentMethod.CASH_ON_DELIVERY)
            else Payment.PaymentMode.SIMULATION_TEST
        )
        Payment.objects.create(
            booking=booking,
            customer=request.user,
            payment_method=data['payment_method'],
            payment_mode=payment_mode,
            amount=total_amount,
            status=Payment.Status.PENDING,
        )

        # Increment service popularity metric
        Service.objects.filter(pk=service.pk).update(total_bookings=F('total_bookings') + 1)

        # Emit notifications
        notify_user(
            request.user,
            f'Booking {booking.booking_reference} Created',
            f'Your booking for {service.name} on {booking.booking_date} is awaiting confirmation.',
            Notification.NotificationType.BOOKING,
            '/customer/dashboard',
        )
        if provider:
            notify_user(
                provider.user,
                f'New Booking Request: {booking.booking_reference}',
                f'{request.user.full_name} requested {service.name} for {booking.booking_date}.',
                Notification.NotificationType.BOOKING,
                '/provider/dashboard',
            )

        return Response(BookingSerializer(booking).data, status=status.HTTP_201_CREATED)


class BookingDetailView(generics.RetrieveAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = BookingSerializer

    def get_queryset(self):
        user = self.request.user
        qs = Booking.objects.select_related(
            'customer',
            'provider',
            'service',
            'service__category',
            'package',
        ).prefetch_related('items', 'status_history', 'payments')
        if user.role == 'admin' or user.is_staff:
            return qs
        if user.role == 'provider':
            return qs.filter(provider__user=user)
        return qs.filter(customer=user)


class BookingActionView(APIView):
    """Handles accept, reject, start, complete, cancel, and reschedule transitions."""

    permission_classes = [IsAuthenticated]

    @transaction.atomic
    def post(self, request, pk):
        try:
            booking = Booking.objects.select_for_update().select_related(
                'customer',
                'provider',
                'provider__user',
                'service',
                'availability_slot',
            ).get(pk=pk)
        except Booking.DoesNotExist:
            return Response({'detail': 'Booking not found.'}, status=status.HTTP_404_NOT_FOUND)

        user = request.user
        is_admin = user.role == 'admin' or user.is_staff
        is_owner_customer = booking.customer_id == user.id
        is_assigned_provider = bool(booking.provider and booking.provider.user_id == user.id)

        if not (is_admin or is_owner_customer or is_assigned_provider):
            return Response({'detail': 'You do not have permission to modify this booking.'}, status=status.HTTP_403_FORBIDDEN)

        action = request.data.get('action')
        notes = request.data.get('notes', '')
        old_status = booking.status

        if action == 'accept':
            if not (is_assigned_provider or is_admin):
                return Response({'detail': 'Only the assigned provider or admin can accept.'}, status=status.HTTP_403_FORBIDDEN)
            if booking.status not in (Booking.Status.PENDING, Booking.Status.RESCHEDULED):
                return Response({'detail': 'Booking cannot be accepted from its current state.'}, status=status.HTTP_400_BAD_REQUEST)
            booking.status = Booking.Status.CONFIRMED

        elif action == 'reject':
            if not (is_assigned_provider or is_admin):
                return Response({'detail': 'Only the assigned provider or admin can reject.'}, status=status.HTTP_403_FORBIDDEN)
            if booking.status not in (Booking.Status.PENDING, Booking.Status.RESCHEDULED):
                return Response({'detail': 'Only pending bookings can be rejected.'}, status=status.HTTP_400_BAD_REQUEST)
            booking.status = Booking.Status.REJECTED
            booking.cancellation_reason = notes or 'Declined by service provider.'
            booking.cancelled_by = 'provider' if is_assigned_provider else 'admin'
            booking.cancelled_at = timezone.now()
            self._release_slot(booking)

        elif action == 'start':
            if not (is_assigned_provider or is_admin):
                return Response({'detail': 'Only the assigned provider or admin can start work.'}, status=status.HTTP_403_FORBIDDEN)
            if booking.status != Booking.Status.CONFIRMED:
                return Response({'detail': 'Booking must be confirmed before starting.'}, status=status.HTTP_400_BAD_REQUEST)
            booking.status = Booking.Status.IN_PROGRESS

        elif action == 'complete':
            if not (is_assigned_provider or is_admin):
                return Response({'detail': 'Only the assigned provider or admin can complete work.'}, status=status.HTTP_403_FORBIDDEN)
            if booking.status not in (Booking.Status.CONFIRMED, Booking.Status.IN_PROGRESS):
                return Response({'detail': 'Booking must be confirmed or in progress to complete.'}, status=status.HTTP_400_BAD_REQUEST)
            booking.status = Booking.Status.COMPLETED
            if booking.provider:
                ProviderProfile.objects.filter(pk=booking.provider_id).update(
                    total_completed_jobs=F('total_completed_jobs') + 1
                )
            # Mark offline cash payments as collected upon completion
            booking.payments.filter(
                payment_method__in=[Booking.PaymentMethod.CASH_ON_SERVICE, Booking.PaymentMethod.CASH_ON_DELIVERY],
                status=Payment.Status.PENDING,
            ).update(status=Payment.Status.PAID, verified_at=timezone.now())

        elif action == 'cancel':
            if booking.status in (Booking.Status.COMPLETED, Booking.Status.CANCELLED, Booking.Status.REJECTED):
                return Response(
                    {'detail': f'Bookings in "{booking.status}" status cannot be cancelled.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if is_owner_customer and not is_admin:
                # Cancellation policy: customers can cancel pending, confirmed, or rescheduled bookings
                if booking.status == Booking.Status.IN_PROGRESS:
                    return Response(
                        {'detail': 'Cannot cancel a booking that is already in progress. Please contact support.'},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
            booking.status = Booking.Status.CANCELLED
            booking.cancellation_reason = notes or 'Cancelled upon request.'
            booking.cancelled_by = 'admin' if is_admin else ('provider' if is_assigned_provider else 'customer')
            booking.cancelled_at = timezone.now()
            self._release_slot(booking)

            paid_payment = booking.payments.filter(status=Payment.Status.PAID).first()
            if paid_payment and not booking.refunds.exists():
                Refund.objects.create(
                    payment=paid_payment,
                    booking=booking,
                    amount=paid_payment.amount,
                    reason=f'Automatic refund request for cancelled booking {booking.booking_reference}.',
                    status=Refund.Status.REQUESTED,
                )

        elif action == 'reschedule':
            if booking.status not in (Booking.Status.PENDING, Booking.Status.CONFIRMED):
                return Response({'detail': 'Only pending or confirmed bookings can be rescheduled.'}, status=status.HTTP_400_BAD_REQUEST)
            new_slot_id = request.data.get('availability_slot_id')
            new_date = request.data.get('booking_date')
            new_start = request.data.get('start_time')
            new_end = request.data.get('end_time')

            if new_slot_id:
                try:
                    new_slot = AvailabilitySlot.objects.select_for_update().get(pk=new_slot_id)
                except AvailabilitySlot.DoesNotExist:
                    return Response({'detail': 'New availability slot not found.'}, status=status.HTTP_404_NOT_FOUND)
                if not new_slot.is_available or new_slot.is_booked or new_slot.booked_count >= new_slot.max_capacity:
                    return Response({'detail': 'New time slot is already booked.'}, status=status.HTTP_409_CONFLICT)
                self._release_slot(booking)
                new_slot.booked_count += 1
                if new_slot.booked_count >= new_slot.max_capacity:
                    new_slot.is_booked = True
                new_slot.save(update_fields=['booked_count', 'is_booked', 'updated_at'])
                booking.availability_slot = new_slot
                booking.provider = new_slot.provider
                booking.booking_date = new_slot.date
                booking.start_time = new_slot.start_time
                booking.end_time = new_slot.end_time
            elif new_date:
                booking.booking_date = new_date
                if new_start:
                    booking.start_time = new_start
                if new_end:
                    booking.end_time = new_end
            else:
                return Response({'detail': 'Provide availability_slot_id or booking_date to reschedule.'}, status=status.HTTP_400_BAD_REQUEST)

            booking.status = Booking.Status.RESCHEDULED

        else:
            return Response(
                {'detail': 'Invalid action. Use accept, reject, start, complete, cancel, or reschedule.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        booking.save()
        BookingStatusHistory.objects.create(
            booking=booking,
            old_status=old_status,
            new_status=booking.status,
            changed_by=user,
            notes=notes or f'Action "{action}" performed.',
        )

        # Update vehicle progress if vehicle booking
        if hasattr(booking, 'vehicle_detail'):
            stage_map = {
                Booking.Status.CONFIRMED: Vehicle.ServiceProgress.INSPECTION,
                Booking.Status.IN_PROGRESS: Vehicle.ServiceProgress.SERVICING,
                Booking.Status.COMPLETED: Vehicle.ServiceProgress.COMPLETED,
            }
            if booking.status in stage_map:
                booking.vehicle_detail.service_progress = stage_map[booking.status]
                booking.vehicle_detail.save(update_fields=['service_progress', 'updated_at'])

        notify_user(
            booking.customer,
            f'Booking {booking.booking_reference} {booking.get_status_display()}',
            f'Your booking for {booking.service.name} is now {booking.get_status_display()}.',
            Notification.NotificationType.BOOKING,
            '/customer/dashboard',
        )
        if booking.provider and booking.provider.user_id != user.id:
            notify_user(
                booking.provider.user,
                f'Booking {booking.booking_reference} Updated',
                f'Booking status changed to {booking.get_status_display()}.',
                Notification.NotificationType.BOOKING,
                '/provider/dashboard',
            )

        return Response(BookingSerializer(booking).data)

    def _release_slot(self, booking):
        if booking.availability_slot_id:
            slot = AvailabilitySlot.objects.select_for_update().filter(pk=booking.availability_slot_id).first()
            if slot:
                slot.booked_count = max(0, slot.booked_count - 1)
                slot.is_booked = slot.booked_count >= slot.max_capacity
                slot.save(update_fields=['booked_count', 'is_booked', 'updated_at'])


class BookingInvoiceView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        booking = Booking.objects.select_related(
            'customer',
            'provider',
            'service',
            'service__category',
            'package',
        ).prefetch_related('items', 'payments').filter(pk=pk).first()
        if not booking:
            return Response({'detail': 'Booking not found.'}, status=status.HTTP_404_NOT_FOUND)

        user = request.user
        is_allowed = (
            user.role == 'admin'
            or user.is_staff
            or booking.customer_id == user.id
            or (booking.provider and booking.provider.user_id == user.id)
        )
        if not is_allowed:
            return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)

        latest_payment = booking.payments.order_by('-created_at').first()
        return Response({
            'invoice_number': f'INV-{booking.booking_reference}',
            'issued_at': booking.created_at,
            'booking_reference': booking.booking_reference,
            'status': booking.status,
            'customer': {
                'name': booking.customer.full_name,
                'email': booking.customer.email,
                'phone': booking.customer.phone,
                'address': booking.service_address,
                'city': booking.city,
            },
            'provider': {
                'business_name': booking.provider.business_name if booking.provider else 'NEXORA Fulfilment',
                'city': booking.provider.city if booking.provider else booking.city,
            },
            'items': [
                {
                    'title': item.title,
                    'quantity': item.quantity,
                    'unit_price': str(item.unit_price),
                    'total_price': str(item.total_price),
                }
                for item in booking.items.all()
            ],
            'subtotal': str(booking.subtotal),
            'discount_amount': str(booking.discount_amount),
            'tax_amount': str(booking.tax_amount),
            'total_amount': str(booking.total_amount),
            'payment': {
                'method': booking.get_payment_method_display(),
                'status': latest_payment.status if latest_payment else 'pending',
                'transaction_reference': latest_payment.transaction_reference if latest_payment else '',
                'receipt_number': latest_payment.receipt_number if latest_payment else '',
                'payment_mode': latest_payment.payment_mode if latest_payment else '',
            },
        })


class VehicleStageUpdateView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, booking_id):
        booking = Booking.objects.select_related('provider', 'vehicle_detail').filter(pk=booking_id).first()
        if not booking or not hasattr(booking, 'vehicle_detail'):
            return Response({'detail': 'Vehicle booking not found.'}, status=status.HTTP_404_NOT_FOUND)
        user = request.user
        if not (user.role == 'admin' or (booking.provider and booking.provider.user_id == user.id)):
            return Response({'detail': 'Only the assigned provider or admin can update service progress.'}, status=status.HTTP_403_FORBIDDEN)
        stage = request.data.get('service_progress')
        valid = {choice[0] for choice in Vehicle.ServiceProgress.choices}
        if stage not in valid:
            return Response({'detail': 'Invalid service progress stage.'}, status=status.HTTP_400_BAD_REQUEST)
        booking.vehicle_detail.service_progress = stage
        booking.vehicle_detail.save(update_fields=['service_progress', 'updated_at'])
        notify_user(
            booking.customer,
            f'Vehicle Service Update: {booking.booking_reference}',
            f'Your vehicle ({booking.vehicle_detail.registration_number}) is now at stage: {booking.vehicle_detail.get_service_progress_display()}.',
            Notification.NotificationType.BOOKING,
            '/customer/dashboard',
        )
        return Response({'service_progress': stage})
