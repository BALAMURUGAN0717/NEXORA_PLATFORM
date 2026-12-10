from datetime import timedelta
from decimal import Decimal
from django.contrib.auth import get_user_model
from django.db.models import Count, Sum
from django.db.models.functions import TruncMonth
from django.utils import timezone
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsAdminRole, IsCustomer, IsProvider
from bookings.models import AvailabilitySlot, Booking, BookingStatusHistory
from bookings.serializers import BookingSerializer
from customers.models import RecentlyViewedService, Wishlist
from notifications.models import Notification
from payments.models import Payment, Refund
from providers.models import ProviderProfile
from reviews.models import Review
from reviews.serializers import ReviewSerializer
from services.models import ProviderService, Service
from support.models import SupportTicket

User = get_user_model()


class CustomerDashboardView(APIView):
    permission_classes = [IsCustomer]

    def get(self, request):
        user = request.user
        today = timezone.localdate()
        bookings_qs = Booking.objects.filter(customer=user).select_related(
            'service', 'service__category', 'provider', 'package'
        )

        total_bookings = bookings_qs.count()
        active_bookings = bookings_qs.filter(
            status__in=[Booking.Status.PENDING, Booking.Status.CONFIRMED, Booking.Status.IN_PROGRESS, Booking.Status.RESCHEDULED]
        ).count()
        completed_bookings = bookings_qs.filter(status=Booking.Status.COMPLETED).count()
        cancelled_bookings = bookings_qs.filter(
            status__in=[Booking.Status.CANCELLED, Booking.Status.REJECTED]
        ).count()

        upcoming = bookings_qs.filter(
            booking_date__gte=today,
            status__in=[Booking.Status.PENDING, Booking.Status.CONFIRMED, Booking.Status.RESCHEDULED],
        ).order_by('booking_date', 'start_time')[:5]

        # Upcoming reminders within the next 48 hours
        reminder_cutoff = today + timedelta(days=2)
        reminders = bookings_qs.filter(
            booking_date__range=[today, reminder_cutoff],
            status__in=[Booking.Status.PENDING, Booking.Status.CONFIRMED],
        ).order_by('booking_date', 'start_time')

        recent_history = BookingStatusHistory.objects.select_related('booking', 'booking__service').filter(
            booking__customer=user
        ).order_by('-created_at')[:8]

        total_spent = Payment.objects.filter(
            customer=user,
            status=Payment.Status.PAID,
        ).aggregate(total=Sum('amount'))['total'] or Decimal('0.00')

        wishlist_count = Wishlist.objects.filter(customer=user).count()
        unread_notifications = Notification.objects.filter(user=user, is_read=False).count()
        open_tickets = SupportTicket.objects.filter(
            user=user,
            status__in=[SupportTicket.Status.OPEN, SupportTicket.Status.IN_PROGRESS],
        ).count()
        recent_views = RecentlyViewedService.objects.select_related('service', 'service__category').filter(
            customer=user
        )[:4]

        return Response({
            'stats': {
                'total_bookings': total_bookings,
                'active_bookings': active_bookings,
                'completed_bookings': completed_bookings,
                'cancelled_bookings': cancelled_bookings,
                'wishlist_count': wishlist_count,
                'unread_notifications': unread_notifications,
                'open_tickets': open_tickets,
                'total_spent': str(total_spent),
            },
            'upcoming_appointments': BookingSerializer(upcoming, many=True).data,
            'booking_reminders': [
                {
                    'id': b.id,
                    'booking_reference': b.booking_reference,
                    'service_name': b.service.name,
                    'booking_date': b.booking_date,
                    'start_time': b.start_time,
                    'status': b.status,
                }
                for b in reminders
            ],
            'recent_activities': [
                {
                    'id': h.id,
                    'booking_reference': h.booking.booking_reference,
                    'service_name': h.booking.service.name,
                    'old_status': h.old_status,
                    'new_status': h.new_status,
                    'notes': h.notes,
                    'created_at': h.created_at,
                }
                for h in recent_history
            ],
            'recently_viewed': [
                {
                    'id': rv.service.id,
                    'name': rv.service.name,
                    'slug': rv.service.slug,
                    'category_name': rv.service.category.name,
                    'base_price': str(rv.service.base_price),
                    'image_url': rv.service.image_url,
                }
                for rv in recent_views
            ],
            'submitted_reviews': ReviewSerializer(
                Review.objects.filter(customer=user).select_related('service', 'provider', 'booking'),
                many=True,
            ).data,
        })


class ProviderDashboardView(APIView):
    permission_classes = [IsProvider]

    def get(self, request):
        profile = request.user.provider_profile
        bookings_qs = Booking.objects.filter(provider=profile).select_related(
            'customer', 'service', 'service__category', 'package'
        )

        total_requests = bookings_qs.count()
        pending_requests = bookings_qs.filter(
            status__in=[Booking.Status.PENDING, Booking.Status.RESCHEDULED]
        ).count()
        active_jobs = bookings_qs.filter(
            status__in=[Booking.Status.CONFIRMED, Booking.Status.IN_PROGRESS]
        ).count()
        completed_jobs = bookings_qs.filter(status=Booking.Status.COMPLETED).count()

        gross_earnings = bookings_qs.filter(status=Booking.Status.COMPLETED).aggregate(
            total=Sum('total_amount')
        )['total'] or Decimal('0.00')
        commission_factor = Decimal('1.00') - (profile.commission_rate / Decimal('100.00'))
        net_earnings = (gross_earnings * commission_factor).quantize(Decimal('0.01'))

        services_count = ProviderService.objects.filter(provider=profile, is_available=True).count()
        available_slots_count = AvailabilitySlot.objects.filter(
            provider=profile,
            date__gte=timezone.localdate(),
            is_available=True,
            is_booked=False,
        ).count()

        recent_bookings = bookings_qs.order_by('-created_at')[:8]
        recent_reviews = Review.objects.filter(provider=profile, is_published=True).select_related(
            'customer', 'service', 'booking'
        )[:6]

        return Response({
            'verification_status': profile.verification_status,
            'business_name': profile.business_name,
            'stats': {
                'total_requests': total_requests,
                'pending_requests': pending_requests,
                'active_jobs': active_jobs,
                'completed_jobs': completed_jobs,
                'gross_earnings': str(gross_earnings),
                'net_earnings': str(net_earnings),
                'commission_rate': str(profile.commission_rate),
                'average_rating': str(profile.average_rating),
                'total_reviews': profile.total_reviews,
                'services_count': services_count,
                'available_slots_count': available_slots_count,
            },
            'incoming_bookings': BookingSerializer(recent_bookings, many=True).data,
            'recent_reviews': ReviewSerializer(recent_reviews, many=True).data,
        })


class AdminDashboardView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        total_customers = User.objects.filter(role=User.Role.CUSTOMER).count()
        total_providers = ProviderProfile.objects.count()
        verified_providers = ProviderProfile.objects.filter(
            verification_status=ProviderProfile.VerificationStatus.APPROVED
        ).count()
        pending_verifications = ProviderProfile.objects.filter(
            verification_status__in=[
                ProviderProfile.VerificationStatus.PENDING,
                ProviderProfile.VerificationStatus.UNDER_REVIEW,
            ]
        ).count()

        total_bookings = Booking.objects.count()
        pending_bookings = Booking.objects.filter(status=Booking.Status.PENDING).count()
        completed_bookings = Booking.objects.filter(status=Booking.Status.COMPLETED).count()
        cancelled_bookings = Booking.objects.filter(
            status__in=[Booking.Status.CANCELLED, Booking.Status.REJECTED]
        ).count()

        total_revenue = Payment.objects.filter(status=Payment.Status.PAID).aggregate(
            total=Sum('amount')
        )['total'] or Decimal('0.00')

        monthly_qs = (
            Payment.objects.filter(status=Payment.Status.PAID)
            .annotate(month=TruncMonth('created_at'))
            .values('month')
            .annotate(revenue=Sum('amount'), count=Count('id'))
            .order_by('month')
        )
        monthly_revenue = [
            {
                'month': item['month'].strftime('%Y-%m') if item['month'] else '',
                'revenue': str(item['revenue'] or Decimal('0.00')),
                'transactions': item['count'],
            }
            for item in monthly_qs
        ]

        category_qs = (
            Booking.objects.values('service__category__name', 'service__category__module_type')
            .annotate(count=Count('id'), revenue=Sum('total_amount'))
            .order_by('-count')
        )
        category_wise_bookings = [
            {
                'category': row['service__category__name'],
                'module_type': row['service__category__module_type'],
                'bookings': row['count'],
                'revenue': str(row['revenue'] or Decimal('0.00')),
            }
            for row in category_qs
        ]

        recent_bookings = Booking.objects.select_related(
            'customer', 'provider', 'service', 'service__category'
        ).order_by('-created_at')[:10]

        open_tickets = SupportTicket.objects.filter(
            status__in=[SupportTicket.Status.OPEN, SupportTicket.Status.IN_PROGRESS]
        ).count()
        pending_refunds = Refund.objects.filter(status=Refund.Status.REQUESTED).count()
        total_services = Service.objects.filter(is_active=True).count()
        popular_services = [
            {
                'id': s.id,
                'name': s.name,
                'category': s.category.name,
                'total_bookings': s.total_bookings,
                'average_rating': str(s.average_rating),
                'base_price': str(s.base_price),
            }
            for s in Service.objects.select_related('category').filter(is_active=True).order_by('-total_bookings')[:6]
        ]

        return Response({
            'stats': {
                'total_customers': total_customers,
                'total_providers': total_providers,
                'verified_providers': verified_providers,
                'pending_verifications': pending_verifications,
                'total_services': total_services,
                'total_bookings': total_bookings,
                'pending_bookings': pending_bookings,
                'completed_bookings': completed_bookings,
                'cancelled_bookings': cancelled_bookings,
                'total_revenue': str(total_revenue),
                'open_tickets': open_tickets,
                'pending_refunds': pending_refunds,
            },
            'monthly_revenue': monthly_revenue,
            'category_wise_bookings': category_wise_bookings,
            'popular_services': popular_services,
            'recent_bookings': BookingSerializer(recent_bookings, many=True).data,
        })
