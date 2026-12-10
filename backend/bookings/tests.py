from datetime import time, timedelta
from decimal import Decimal
from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from bookings.models import AvailabilitySlot, Booking
from deliveries.models import DeliveryShipment
from providers.models import ProviderProfile
from services.models import ProviderService, Service, ServiceCategory

User = get_user_model()


class BookingDeliveryAndReviewTests(APITestCase):
    def setUp(self):
        self.customer = User.objects.create_user(
            email='bookcust@example.com', username='bookcust', password='Password!123', role='customer',
            first_name='Maya', last_name='Lin'
        )
        self.other_customer = User.objects.create_user(
            email='othercust@example.com', username='othercust', password='Password!123', role='customer'
        )
        self.prov_user = User.objects.create_user(
            email='bookprov@example.com', username='bookprov', password='Password!123', role='provider'
        )
        self.other_prov_user = User.objects.create_user(
            email='otherprov@example.com', username='otherprov', password='Password!123', role='provider'
        )
        self.unverified_user = User.objects.create_user(
            email='unverprov@example.com', username='unverprov', password='Password!123', role='provider'
        )
        self.admin_user = User.objects.create_user(
            email='bookadmin@example.com', username='bookadmin', password='Password!123', role='admin', is_staff=True
        )

        self.verified_provider = ProviderProfile.objects.create(
            user=self.prov_user, business_name='Verified Fixers', city='Austin', verification_status='approved'
        )
        self.other_provider = ProviderProfile.objects.create(
            user=self.other_prov_user, business_name='Other Fixers', city='Austin', verification_status='approved'
        )
        self.unverified_provider = ProviderProfile.objects.create(
            user=self.unverified_user, business_name='Unverified Co', city='Austin', verification_status='pending'
        )

        self.home_cat = ServiceCategory.objects.create(
            name='Home Services', slug='home-services', module_type='home', description='Home care'
        )
        self.del_cat = ServiceCategory.objects.create(
            name='Delivery Services', slug='delivery-services', module_type='delivery', description='Courier'
        )

        self.ac_service = Service.objects.create(
            category=self.home_cat,
            name='AC Repair',
            slug='ac-repair',
            short_description='AC repair',
            description='AC diagnostics',
            base_price=Decimal('80.00'),
        )
        self.parcel_service = Service.objects.create(
            category=self.del_cat,
            name='Local Parcel Delivery',
            slug='local-parcel-delivery',
            short_description='Local parcel',
            description='Local parcel dispatch',
            base_price=Decimal('12.00'),
        )
        ProviderService.objects.create(
            provider=self.verified_provider, service=self.ac_service, custom_price=Decimal('85.00'), is_available=True
        )
        self.tomorrow = timezone.localdate() + timedelta(days=1)
        self.slot = AvailabilitySlot.objects.create(
            provider=self.verified_provider,
            date=self.tomorrow,
            start_time=time(10, 0),
            end_time=time(11, 30),
        )

    def test_service_listing_and_filtering(self):
        res_all = self.client.get('/api/services/')
        self.assertEqual(res_all.status_code, status.HTTP_200_OK)
        self.assertEqual(res_all.data['count'], 2)

        res_filtered = self.client.get('/api/services/?category=home&location=Austin&min_price=50&max_price=100&q=AC')
        self.assertEqual(res_filtered.status_code, status.HTTP_200_OK)
        self.assertEqual(res_filtered.data['count'], 1)
        self.assertEqual(res_filtered.data['results'][0]['slug'], 'ac-repair')

    def test_unverified_provider_blocked_and_double_booking_prevented(self):
        self.client.force_authenticate(user=self.customer)

        # Unverified provider must not accept public bookings
        unver_res = self.client.post('/api/bookings/', {
            'service_id': self.ac_service.id,
            'provider_id': self.unverified_provider.id,
            'booking_date': str(self.tomorrow),
            'service_address': '123 Oak St',
            'city': 'Austin',
        }, format='json')
        self.assertEqual(unver_res.status_code, status.HTTP_400_BAD_REQUEST)

        # First valid booking succeeds
        book_res = self.client.post('/api/bookings/', {
            'service_id': self.ac_service.id,
            'provider_id': self.verified_provider.id,
            'availability_slot_id': self.slot.id,
            'booking_date': str(self.tomorrow),
            'service_address': '123 Oak St',
            'city': 'Austin',
            'payment_method': 'cash_on_service',
        }, format='json')
        self.assertEqual(book_res.status_code, status.HTTP_201_CREATED)
        booking_id = book_res.data['id']

        # Second booking on same slot MUST fail with 409 Conflict
        self.client.force_authenticate(user=self.other_customer)
        dup_res = self.client.post('/api/bookings/', {
            'service_id': self.ac_service.id,
            'provider_id': self.verified_provider.id,
            'availability_slot_id': self.slot.id,
            'booking_date': str(self.tomorrow),
            'service_address': '456 Pine St',
            'city': 'Austin',
        }, format='json')
        self.assertEqual(dup_res.status_code, status.HTTP_409_CONFLICT)

        # Customer cancels first booking -> slot is released and second customer can book
        self.client.force_authenticate(user=self.customer)
        cancel_res = self.client.post(f'/api/bookings/{booking_id}/action/', {'action': 'cancel', 'notes': 'Plans changed'}, format='json')
        self.assertEqual(cancel_res.status_code, status.HTTP_200_OK)
        self.assertEqual(cancel_res.data['status'], 'cancelled')

        self.client.force_authenticate(user=self.other_customer)
        rebook_res = self.client.post('/api/bookings/', {
            'service_id': self.ac_service.id,
            'provider_id': self.verified_provider.id,
            'availability_slot_id': self.slot.id,
            'booking_date': str(self.tomorrow),
            'service_address': '456 Pine St',
            'city': 'Austin',
        }, format='json')
        self.assertEqual(rebook_res.status_code, status.HTTP_201_CREATED)

    def test_provider_authorization_and_review_submission(self):
        self.client.force_authenticate(user=self.customer)
        res = self.client.post('/api/bookings/', {
            'service_id': self.ac_service.id,
            'provider_id': self.verified_provider.id,
            'availability_slot_id': self.slot.id,
            'booking_date': str(self.tomorrow),
            'service_address': '123 Oak St',
            'city': 'Austin',
        }, format='json')
        booking_id = res.data['id']

        # Unrelated provider cannot accept or view
        self.client.force_authenticate(user=self.other_prov_user)
        self.assertEqual(
            self.client.post(f'/api/bookings/{booking_id}/action/', {'action': 'accept'}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Assigned provider accepts and completes
        self.client.force_authenticate(user=self.prov_user)
        self.assertEqual(
            self.client.post(f'/api/bookings/{booking_id}/action/', {'action': 'accept'}, format='json').status_code,
            status.HTTP_200_OK,
        )
        self.assertEqual(
            self.client.post(f'/api/bookings/{booking_id}/action/', {'action': 'complete'}, format='json').status_code,
            status.HTTP_200_OK,
        )

        # Customer submits review on completed booking
        self.client.force_authenticate(user=self.customer)
        rev_res = self.client.post('/api/reviews/', {
            'booking': booking_id,
            'rating': 5,
            'title': 'Excellent repair',
            'comment': 'Fast and clean service.',
        }, format='json')
        self.assertEqual(rev_res.status_code, status.HTTP_201_CREATED)
        self.verified_provider.refresh_from_db()
        self.assertEqual(self.verified_provider.total_reviews, 1)
        self.assertEqual(self.verified_provider.average_rating, Decimal('5.00'))

    def test_delivery_creation_and_tracking_updates(self):
        self.client.force_authenticate(user=self.customer)
        del_res = self.client.post('/api/deliveries/', {
            'delivery_type': 'same_day',
            'sender_name': 'Maya Lin',
            'sender_phone': '+15551110000',
            'pickup_address': '100 Main St',
            'pickup_city': 'Austin',
            'receiver_name': 'Liam Cole',
            'receiver_phone': '+15552220000',
            'delivery_address': '200 Congress Ave',
            'delivery_city': 'Austin',
            'package_weight_kg': '3.00',
            'package_description': 'Blueprints',
        }, format='json')
        self.assertEqual(del_res.status_code, status.HTTP_201_CREATED)
        tracking_id = del_res.data['tracking_id']
        shipment_id = del_res.data['id']

        # Admin updates tracking event
        self.client.force_authenticate(user=self.admin_user)
        evt_res = self.client.post(f'/api/deliveries/{shipment_id}/events/', {
            'status': 'out_for_delivery',
            'location': 'Downtown Austin Hub',
            'description': 'Courier is 2 stops away.',
        }, format='json')
        self.assertEqual(evt_res.status_code, status.HTTP_201_CREATED)

        # Public tracking lookup reflects updated milestone
        self.client.credentials()
        lookup_res = self.client.get(f'/api/tracking/{tracking_id}/')
        self.assertEqual(lookup_res.status_code, status.HTTP_200_OK)
        self.assertEqual(lookup_res.data['current_status'], 'out_for_delivery')
        self.assertEqual(len(lookup_res.data['tracking_events']), 2)
