import hashlib
import hmac
import uuid
from decimal import Decimal
from django.conf import settings
from django.db import transaction
from django.utils import timezone
from rest_framework import generics, status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsAdminRole
from bookings.models import Booking, BookingStatusHistory
from notifications.models import Notification
from notifications.utils import notify_user
from services.models import Service
from .models import Coupon, Payment, Refund
from .serializers import CouponSerializer, PaymentSerializer, RefundSerializer


def _compute_hmac(secret: str, payload: str) -> str:
    return hmac.new(
        secret.encode('utf-8'),
        payload.encode('utf-8'),
        hashlib.sha256,
    ).hexdigest()


class CouponListCreateView(generics.ListCreateAPIView):
    serializer_class = CouponSerializer

    def get_permissions(self):
        if self.request.method == 'POST':
            return [IsAdminRole()]
        return [AllowAny()]

    def get_queryset(self):
        qs = Coupon.objects.select_related('category')
        if not (self.request.user.is_authenticated and self.request.user.role == 'admin'):
            qs = qs.filter(is_active=True)
        return qs


class CouponDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsAdminRole]
    serializer_class = CouponSerializer
    queryset = Coupon.objects.all()


class CouponValidateView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        code = str(request.data.get('code', '')).strip().upper()
        subtotal_raw = request.data.get('subtotal', '0')
        service_id = request.data.get('service_id')

        if not code:
            return Response({'detail': 'Coupon code is required.'}, status=status.HTTP_400_BAD_REQUEST)

        coupon = Coupon.objects.filter(code=code).first()
        if not coupon:
            return Response({'valid': False, 'detail': 'Coupon code not found.'}, status=status.HTTP_404_NOT_FOUND)

        category_id = None
        if service_id:
            svc = Service.objects.filter(pk=service_id).first()
            if svc:
                category_id = svc.category_id

        subtotal = Decimal(str(subtotal_raw or '0'))
        discount = coupon.calculate_discount(subtotal, category_id=category_id)
        if discount <= Decimal('0.00'):
            return Response(
                {
                    'valid': False,
                    'detail': 'Coupon is expired, below minimum order, or inapplicable.',
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response({
            'valid': True,
            'code': coupon.code,
            'discount_amount': str(discount),
            'description': coupon.description,
        })


class PaymentListView(generics.ListAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = PaymentSerializer

    def get_queryset(self):
        user = self.request.user
        qs = Payment.objects.select_related('booking', 'booking__service', 'customer')
        if user.role == 'admin' or user.is_staff:
            return qs
        if user.role == 'provider':
            return qs.filter(booking__provider__user=user)
        return qs.filter(customer=user)


class PaymentInitiateView(APIView):
    permission_classes = [IsAuthenticated]

    @transaction.atomic
    def post(self, request):
        booking_id = request.data.get('booking_id')
        booking = Booking.objects.select_for_update().filter(pk=booking_id).first()
        if not booking:
            return Response({'detail': 'Booking not found.'}, status=status.HTTP_404_NOT_FOUND)

        if booking.customer_id != request.user.id and request.user.role != 'admin':
            return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)

        if booking.status in (Booking.Status.CANCELLED, Booking.Status.REJECTED):
            return Response(
                {'detail': 'Cannot initiate payment for a cancelled or rejected booking.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        existing_paid = booking.payments.filter(status=Payment.Status.PAID).first()
        if existing_paid:
            return Response(
                {'detail': 'This booking is already paid.', 'payment': PaymentSerializer(existing_paid).data},
                status=status.HTTP_400_BAD_REQUEST,
            )

        has_gateway = bool(settings.PAYMENT_GATEWAY_KEY and settings.PAYMENT_GATEWAY_SECRET)
        mode = (
            Payment.PaymentMode.GATEWAY_SANDBOX
            if has_gateway
            else Payment.PaymentMode.SIMULATION_TEST
        )

        payment = booking.payments.filter(status__in=[Payment.Status.PENDING, Payment.Status.INITIATED]).first()
        if not payment:
            payment = Payment.objects.create(
                booking=booking,
                customer=booking.customer,
                payment_method=Payment.PaymentMethod.ONLINE,
                payment_mode=mode,
                amount=booking.total_amount,
                status=Payment.Status.INITIATED,
            )
        else:
            payment.payment_method = Payment.PaymentMethod.ONLINE
            payment.payment_mode = mode
            payment.status = Payment.Status.INITIATED

        if not payment.gateway_order_id:
            payment.gateway_order_id = f'ORD-{uuid.uuid4().hex[:12].upper()}'

        secret = settings.PAYMENT_GATEWAY_SECRET or settings.SECRET_KEY
        challenge_payload = f'{payment.transaction_reference}:{payment.gateway_order_id}:{payment.amount}'
        challenge_token = _compute_hmac(secret, challenge_payload)
        payment.metadata = {
            **payment.metadata,
            'mode_notice': (
                'Gateway Sandbox Configured'
                if has_gateway
                else 'Test Simulation Mode — No real money is charged'
            ),
            'initiated_at': timezone.now().isoformat(),
        }
        payment.save()

        return Response({
            'payment': PaymentSerializer(payment).data,
            'is_simulation': not has_gateway,
            'mode_label': (
                f'Gateway Sandbox ({settings.PAYMENT_GATEWAY_PROVIDER})'
                if has_gateway
                else 'NEXORA Payment Simulation / Test Mode (Not a Real Transaction)'
            ),
            'verification_challenge': challenge_token,
        })


class PaymentVerifyView(APIView):
    """Server-side verified payment confirmation. Never trusts raw client success flags."""

    permission_classes = [IsAuthenticated]

    @transaction.atomic
    def post(self, request):
        txn_ref = request.data.get('transaction_reference', '').strip()
        gateway_payment_id = request.data.get('gateway_payment_id', '').strip()
        provided_signature = request.data.get('signature', '').strip()
        outcome = request.data.get('outcome', 'success').strip().lower()

        payment = Payment.objects.select_for_update().select_related('booking', 'customer').filter(
            transaction_reference=txn_ref
        ).first()
        if not payment:
            return Response({'detail': 'Payment transaction not found.'}, status=status.HTTP_404_NOT_FOUND)

        if payment.customer_id != request.user.id and request.user.role != 'admin':
            return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)

        if payment.status == Payment.Status.PAID:
            return Response(
                {'message': 'Payment already verified.', 'payment': PaymentSerializer(payment).data}
            )

        has_gateway = bool(settings.PAYMENT_GATEWAY_KEY and settings.PAYMENT_GATEWAY_SECRET)
        secret = settings.PAYMENT_GATEWAY_SECRET or settings.SECRET_KEY

        if has_gateway:
            # Verify HMAC signature issued by gateway webhook/callback
            expected = _compute_hmac(
                settings.PAYMENT_WEBHOOK_SECRET or secret,
                f'{payment.gateway_order_id}|{gateway_payment_id}',
            )
            if not gateway_payment_id or not hmac.compare_digest(expected, provided_signature):
                payment.status = Payment.Status.FAILED
                payment.save(update_fields=['status', 'updated_at'])
                return Response(
                    {'detail': 'Gateway signature verification failed. Payment rejected.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
        else:
            # Simulation mode still requires valid server-issued HMAC challenge token
            expected_challenge = _compute_hmac(
                secret,
                f'{payment.transaction_reference}:{payment.gateway_order_id}:{payment.amount}',
            )
            if not provided_signature or not hmac.compare_digest(expected_challenge, provided_signature):
                return Response(
                    {'detail': 'Invalid server payment verification token. Payment cannot be marked paid.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if outcome == 'failed':
                payment.status = Payment.Status.FAILED
                payment.metadata = {**payment.metadata, 'simulated_outcome': 'failed'}
                payment.save(update_fields=['status', 'metadata', 'updated_at'])
                notify_user(
                    payment.customer,
                    f'Payment Failed ({payment.transaction_reference})',
                    f'Simulated test payment for booking {payment.booking.booking_reference} failed.',
                    Notification.NotificationType.PAYMENT,
                    '/customer/dashboard',
                )
                return Response(
                    {'detail': 'Test payment failed as simulated.', 'payment': PaymentSerializer(payment).data},
                    status=status.HTTP_402_PAYMENT_REQUIRED,
                )

        payment.gateway_payment_id = gateway_payment_id or f'SIM-{uuid.uuid4().hex[:10].upper()}'
        payment.gateway_signature = provided_signature
        payment.status = Payment.Status.PAID
        payment.verified_at = timezone.now()
        payment.receipt_number = f'RCP-{uuid.uuid4().hex[:8].upper()}'
        payment.save()

        booking = payment.booking
        if booking.status == Booking.Status.PENDING:
            old_status = booking.status
            booking.status = Booking.Status.CONFIRMED
            booking.save(update_fields=['status', 'updated_at'])
            BookingStatusHistory.objects.create(
                booking=booking,
                old_status=old_status,
                new_status=Booking.Status.CONFIRMED,
                changed_by=request.user,
                notes=f'Confirmed after verified payment {payment.transaction_reference}.',
            )

        notify_user(
            payment.customer,
            f'Payment Verified ({payment.receipt_number})',
            f'Payment of ${payment.amount} for booking {booking.booking_reference} verified.',
            Notification.NotificationType.PAYMENT,
            '/customer/dashboard',
        )
        return Response({
            'message': 'Payment verified successfully.',
            'payment': PaymentSerializer(payment).data,
        })


class PaymentReceiptView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        payment = Payment.objects.select_related('booking', 'booking__service', 'customer').filter(pk=pk).first()
        if not payment:
            return Response({'detail': 'Payment not found.'}, status=status.HTTP_404_NOT_FOUND)
        if payment.customer_id != request.user.id and request.user.role != 'admin':
            return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)
        return Response({
            'receipt_number': payment.receipt_number or f'PENDING-{payment.transaction_reference}',
            'transaction_reference': payment.transaction_reference,
            'booking_reference': payment.booking.booking_reference,
            'service': payment.booking.service.name,
            'customer_name': payment.customer.full_name,
            'customer_email': payment.customer.email,
            'amount': str(payment.amount),
            'currency': payment.currency,
            'payment_method': payment.get_payment_method_display(),
            'payment_mode': payment.get_payment_mode_display(),
            'status': payment.status,
            'verified_at': payment.verified_at,
        })


class RefundListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = RefundSerializer

    def get_queryset(self):
        qs = Refund.objects.select_related('payment', 'booking', 'booking__customer')
        if self.request.user.role == 'admin' or self.request.user.is_staff:
            return qs
        return qs.filter(booking__customer=self.request.user)

    def create(self, request, *args, **kwargs):
        payment_id = request.data.get('payment')
        reason = request.data.get('reason', '').strip()
        payment = Payment.objects.select_related('booking').filter(pk=payment_id).first()
        if not payment:
            return Response({'detail': 'Payment not found.'}, status=status.HTTP_404_NOT_FOUND)
        if payment.customer_id != request.user.id and request.user.role != 'admin':
            return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)
        if payment.status != Payment.Status.PAID:
            return Response({'detail': 'Only paid transactions can be refunded.'}, status=status.HTTP_400_BAD_REQUEST)
        refund = Refund.objects.create(
            payment=payment,
            booking=payment.booking,
            amount=payment.amount,
            reason=reason or 'Customer refund request',
        )
        return Response(RefundSerializer(refund).data, status=status.HTTP_201_CREATED)


class AdminRefundProcessView(APIView):
    permission_classes = [IsAdminRole]

    @transaction.atomic
    def post(self, request, pk):
        refund = Refund.objects.select_for_update().select_related('payment', 'booking__customer').filter(pk=pk).first()
        if not refund:
            return Response({'detail': 'Refund not found.'}, status=status.HTTP_404_NOT_FOUND)
        action = request.data.get('action')
        if action == 'process':
            refund.status = Refund.Status.PROCESSED
            refund.processed_by = request.user
            refund.processed_at = timezone.now()
            refund.save()
            refund.payment.status = Payment.Status.REFUNDED
            refund.payment.save(update_fields=['status', 'updated_at'])
            notify_user(
                refund.booking.customer,
                f'Refund Processed ({refund.refund_reference})',
                f'Your refund of ${refund.amount} for booking {refund.booking.booking_reference} has been processed.',
                Notification.NotificationType.PAYMENT,
                '/customer/dashboard',
            )
        elif action == 'reject':
            refund.status = Refund.Status.REJECTED
            refund.processed_by = request.user
            refund.processed_at = timezone.now()
            refund.save()
        else:
            return Response({'detail': 'Invalid action. Use process or reject.'}, status=status.HTTP_400_BAD_REQUEST)
        return Response(RefundSerializer(refund).data)
