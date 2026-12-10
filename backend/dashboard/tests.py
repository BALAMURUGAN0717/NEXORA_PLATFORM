from datetime import time, timedelta
from decimal import Decimal
from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from bookings.models import AvailabilitySlot
from providers.models import ProviderProfile
from services.models import ServiceCategory

User = get_user_model()


class FullStackE2EWorkflowTests(APITestCase):
    """End-to-end verification of auth, CRUD, 5 booking modules, payments/refunds, tracking, reviews, support & dashboards."""

    def setUp(self):
        self.admin = User.objects.create_user(
            email='e2eadmin@nexora.com',
            username='e2eadmin',
            password='AdminPass!123',
            role='admin',
            is_staff=True,
            first_name='Admin',
            last_name='User',
        )
        self.categories = {}
        for mod, name, slug in [
            ('home', 'Home Services', 'home-services'),
            ('vehicle', 'Vehicle Services', 'vehicle-services'),
            ('event', 'Event Services', 'event-services'),
            ('delivery', 'Delivery Services', 'delivery-services'),
            ('beauty', 'Beauty Services', 'beauty-services'),
        ]:
            self.categories[mod] = ServiceCategory.objects.create(
                name=name,
                slug=slug,
                module_type=mod,
                description=f'{name} desc',
            )

    def test_complete_end_to_end_platform_lifecycle(self):
        # 1. Customer Register + Profile CRUD
        reg_c = self.client.post('/api/auth/register/', {
            'email': 'e2ecust@nexora.com',
            'username': 'e2ecust',
            'first_name': 'Riley',
            'last_name': 'Brooks',
            'phone': '+15550001111',
            'password': 'CustomerPass!123',
            'confirm_password': 'CustomerPass!123',
            'city': 'Chicago',
            'default_address': '100 Lake Shore Dr',
        }, format='json')
        self.assertEqual(reg_c.status_code, status.HTTP_201_CREATED)
        cust_token = reg_c.data['tokens']['access']

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {cust_token}')
        self.assertEqual(
            self.client.patch('/api/customers/profile/', {'city': 'New York'}, format='json').status_code,
            status.HTTP_200_OK,
        )

        # 2. Provider Register + Document Upload + Admin Verification
        self.client.credentials()
        reg_p = self.client.post('/api/auth/register/provider/', {
            'email': 'e2eprov@nexora.com',
            'username': 'e2eprov',
            'first_name': 'Morgan',
            'last_name': 'Reed',
            'phone': '+15550002222',
            'business_name': 'Elite MultiCare Co',
            'city': 'New York',
            'service_area': 'Manhattan',
            'experience_years': 6,
            'password': 'ProviderPass!123',
            'confirm_password': 'ProviderPass!123',
        }, format='json')
        self.assertEqual(reg_p.status_code, status.HTTP_201_CREATED)
        prov_token = reg_p.data['tokens']['access']
        prov_user = User.objects.get(email='e2eprov@nexora.com')
        prov_profile = ProviderProfile.objects.get(user=prov_user)

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {prov_token}')
        doc_file = SimpleUploadedFile('license.pdf', b'%PDF-1.4 test doc', content_type='application/pdf')
        doc_res = self.client.post(
            '/api/providers/me/documents/',
            {'document_type': 'business_license', 'title': 'NY Trade License', 'file': doc_file},
            format='multipart',
        )
        self.assertEqual(doc_res.status_code, status.HTTP_201_CREATED)

        # Verify unapproved provider is NOT publicly listed
        pub_before = self.client.get('/api/providers/')
        self.assertEqual(pub_before.data['count'], 0)

        # Admin approves provider + creates services, coupons, offers
        self.client.force_authenticate(user=self.admin)
        self.client.credentials()
        self.client.force_authenticate(user=self.admin)
        self.assertEqual(
            self.client.post(f'/api/providers/admin/{prov_profile.id}/verify/', {'action': 'approve', 'is_featured': True}, format='json').status_code,
            status.HTTP_200_OK,
        )

        # Admin creates 5 services (one per module) + updates one + creates & deletes an extra test service
        svc_ids = {}
        for mod, sname, slug, price in [
            ('home', 'AC Repair', 'ac-repair', '100.00'),
            ('vehicle', 'Car Service', 'car-service', '140.00'),
            ('event', 'Birthday Decoration', 'birthday-decoration', '250.00'),
            ('delivery', 'Same-Day Delivery', 'same-day-delivery', '25.00'),
            ('beauty', 'Facial', 'facial', '80.00'),
        ]:
            sres = self.client.post('/api/services/', {
                'category': self.categories[mod].id,
                'name': sname,
                'slug': slug,
                'short_description': f'{sname} short',
                'description': f'{sname} full description',
                'base_price': price,
                'duration_minutes': 60,
            }, format='json')
            self.assertEqual(sres.status_code, status.HTTP_201_CREATED)
            svc_ids[mod] = sres.data['id']

        # Admin updates & deletes a temporary service (full CRUD)
        temp_svc = self.client.post('/api/services/', {
            'category': self.categories['home'].id,
            'name': 'Temp Service',
            'slug': 'temp-service',
            'short_description': 'Temp',
            'description': 'Temp desc',
            'base_price': '50.00',
        }, format='json')
        self.assertEqual(temp_svc.status_code, status.HTTP_201_CREATED)
        self.assertEqual(
            self.client.patch('/api/services/temp-service/', {'base_price': '55.00'}, format='json').status_code,
            status.HTTP_200_OK,
        )
        self.assertEqual(self.client.delete('/api/services/temp-service/').status_code, status.HTTP_204_NO_CONTENT)

        # Admin creates coupon & offer
        coup_res = self.client.post('/api/payments/coupons/', {
            'code': 'E2E10',
            'description': '10% off E2E',
            'discount_type': 'percent',
            'discount_value': '10.00',
            'min_order_amount': '20.00',
        }, format='json')
        self.assertEqual(coup_res.status_code, status.HTTP_201_CREATED)

        # 3. Provider adds services + slots
        self.client.force_authenticate(user=prov_user)
        for mod, sid in svc_ids.items():
            ps = self.client.post('/api/providers/me/services/', {
                'service': sid,
                'custom_price': '100.00' if mod == 'home' else '120.00',
            }, format='json')
            self.assertIn(ps.status_code, (status.HTTP_200_OK, status.HTTP_201_CREATED))

        tomorrow = timezone.localdate() + timedelta(days=1)
        slots = []
        for hr in (9, 11, 13, 15, 17):
            sl = self.client.post('/api/availability/', {
                'date': str(tomorrow),
                'start_time': f'{hr:02d}:00:00',
                'end_time': f'{hr + 1:02d}:00:00',
            }, format='json')
            self.assertEqual(sl.status_code, status.HTTP_201_CREATED)
            slots.append(sl.data['id'])

        # 4. Customer books across ALL 5 modules + tests wishlist, coupon, payment, refund, delivery tracking, review, support
        cust_user = User.objects.get(email='e2ecust@nexora.com')
        self.client.force_authenticate(user=cust_user)

        # Wishlist toggle
        self.assertTrue(
            self.client.post('/api/customers/wishlist/', {'service': svc_ids['home']}, format='json').data['wishlisted']
        )

        # Booking 1: Home (paid online, completed, reviewed)
        b_home = self.client.post('/api/bookings/', {
            'service_id': svc_ids['home'],
            'provider_id': prov_profile.id,
            'availability_slot_id': slots[0],
            'booking_date': str(tomorrow),
            'service_address': '100 Lake Shore Dr',
            'city': 'New York',
            'coupon_code': 'E2E10',
            'payment_method': 'online',
        }, format='json')
        self.assertEqual(b_home.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Decimal(b_home.data['discount_amount']), Decimal('10.00'))
        home_booking_id = b_home.data['id']

        # Double booking same slot must fail with 409
        dup = self.client.post('/api/bookings/', {
            'service_id': svc_ids['home'],
            'provider_id': prov_profile.id,
            'availability_slot_id': slots[0],
            'booking_date': str(tomorrow),
            'service_address': '200 Main',
            'city': 'New York',
        }, format='json')
        self.assertEqual(dup.status_code, status.HTTP_409_CONFLICT)

        # Online payment initiation + HMAC verification
        pay_init = self.client.post('/api/payments/initiate/', {'booking_id': home_booking_id}, format='json')
        self.assertEqual(pay_init.status_code, status.HTTP_200_OK)
        self.assertTrue(pay_init.data['is_simulation'])
        pay_verify = self.client.post('/api/payments/verify/', {
            'transaction_reference': pay_init.data['payment']['transaction_reference'],
            'signature': pay_init.data['verification_challenge'],
            'outcome': 'success',
        }, format='json')
        self.assertEqual(pay_verify.status_code, status.HTTP_200_OK)
        self.assertEqual(pay_verify.data['payment']['status'], 'paid')

        # Booking 2: Vehicle + stage update
        b_veh = self.client.post('/api/bookings/', {
            'service_id': svc_ids['vehicle'],
            'provider_id': prov_profile.id,
            'availability_slot_id': slots[1],
            'booking_date': str(tomorrow),
            'service_address': 'Garage Bay 1',
            'city': 'New York',
            'vehicle_detail': {'vehicle_type': 'car', 'make': 'Honda', 'model': 'Accord', 'registration_number': 'NY-E2E-1'},
        }, format='json')
        self.assertEqual(b_veh.status_code, status.HTTP_201_CREATED)
        self.assertEqual(b_veh.data['vehicle_detail']['registration_number'], 'NY-E2E-1')

        # Booking 3: Event
        b_evt = self.client.post('/api/bookings/', {
            'service_id': svc_ids['event'],
            'provider_id': prov_profile.id,
            'availability_slot_id': slots[2],
            'booking_date': str(tomorrow),
            'service_address': 'Grand Hall',
            'city': 'New York',
            'event_detail': {'event_type': 'Birthday', 'event_date': str(tomorrow), 'venue_name': 'Grand Hall', 'guest_count': 80, 'estimated_budget': '1500'},
        }, format='json')
        self.assertEqual(b_evt.status_code, status.HTTP_201_CREATED)
        self.assertEqual(b_evt.data['event_detail']['guest_count'], 80)

        # Booking 4: Delivery + 7-stage tracking progression
        b_del = self.client.post('/api/bookings/', {
            'service_id': svc_ids['delivery'],
            'provider_id': prov_profile.id,
            'availability_slot_id': slots[3],
            'booking_date': str(tomorrow),
            'service_address': '100 Lake Shore Dr',
            'city': 'New York',
            'delivery_detail': {
                'delivery_type': 'same_day',
                'sender_name': 'Riley Brooks',
                'sender_phone': '5551111',
                'pickup_address': '100 Lake Shore Dr',
                'pickup_city': 'New York',
                'receiver_name': 'Sam Lee',
                'receiver_phone': '5559999',
                'delivery_address': '250 Broadway',
                'delivery_city': 'New York',
                'package_weight_kg': '2.0',
            },
        }, format='json')
        self.assertEqual(b_del.status_code, status.HTTP_201_CREATED)
        ship_id = b_del.data['delivery_shipment']['id']
        track_id = b_del.data['delivery_shipment']['tracking_id']
        self.assertTrue(track_id.startswith('NXD-'))

        # Booking 5: Beauty (paid online, then cancelled -> refund requested -> admin processes refund)
        b_bty = self.client.post('/api/bookings/', {
            'service_id': svc_ids['beauty'],
            'provider_id': prov_profile.id,
            'availability_slot_id': slots[4],
            'booking_date': str(tomorrow),
            'service_address': 'Studio 5',
            'city': 'New York',
            'payment_method': 'online',
        }, format='json')
        self.assertEqual(b_bty.status_code, status.HTTP_201_CREATED)
        bty_id = b_bty.data['id']
        p_bty = self.client.post('/api/payments/initiate/', {'booking_id': bty_id}, format='json').data
        self.client.post('/api/payments/verify/', {
            'transaction_reference': p_bty['payment']['transaction_reference'],
            'signature': p_bty['verification_challenge'],
            'outcome': 'success',
        }, format='json')
        cancel_res = self.client.post(f'/api/bookings/{bty_id}/action/', {'action': 'cancel', 'notes': 'Rescheduling'}, format='json')
        self.assertEqual(cancel_res.status_code, status.HTTP_200_OK)
        self.assertFalse(AvailabilitySlot.objects.get(pk=slots[4]).is_booked)

        # Provider starts & completes Home booking, updates Delivery to reached_destination_hub -> delivered
        self.client.force_authenticate(user=prov_user)
        self.assertEqual(self.client.post(f'/api/bookings/{home_booking_id}/action/', {'action': 'start'}, format='json').status_code, status.HTTP_200_OK)
        self.assertEqual(self.client.post(f'/api/bookings/{home_booking_id}/action/', {'action': 'complete'}, format='json').status_code, status.HTTP_200_OK)
        for st_key in ('pickup_scheduled', 'picked_up', 'in_transit', 'reached_destination_hub', 'out_for_delivery', 'delivered'):
            ev_res = self.client.post(f'/api/deliveries/{ship_id}/events/', {'status': st_key, 'location': 'NYC Hub'}, format='json')
            self.assertEqual(ev_res.status_code, status.HTTP_201_CREATED)

        # Customer reviews completed Home booking & opens Support ticket
        self.client.force_authenticate(user=cust_user)
        rev_res = self.client.post('/api/reviews/', {'booking': home_booking_id, 'rating': 5, 'title': 'Great!', 'comment': 'Awesome E2E service'}, format='json')
        self.assertEqual(rev_res.status_code, status.HTTP_201_CREATED)
        tkt_res = self.client.post('/api/support/tickets/', {'subject': 'Need invoice copy', 'category': 'payment', 'priority': 'low', 'description': 'Please verify'}, format='json')
        self.assertEqual(tkt_res.status_code, status.HTTP_201_CREATED)

        # Admin processes refund + resolves ticket + checks real DB dashboard stats
        self.client.force_authenticate(user=self.admin)
        refunds = self.client.get('/api/payments/refunds/').data['results']
        self.assertEqual(len(refunds), 1)
        proc = self.client.post(f'/api/payments/refunds/{refunds[0]["id"]}/process/', {'action': 'process'}, format='json')
        self.assertEqual(proc.status_code, status.HTTP_200_OK)
        self.assertEqual(proc.data['status'], 'processed')

        self.assertEqual(
            self.client.patch(f'/api/support/tickets/{tkt_res.data["id"]}/', {'status': 'resolved', 'admin_response': 'Done'}, format='json').status_code,
            status.HTTP_200_OK,
        )

        admin_dash = self.client.get('/api/dashboard/admin/').data
        self.assertEqual(admin_dash['stats']['total_bookings'], 5)
        self.assertEqual(admin_dash['stats']['completed_bookings'], 2)  # Home + Delivery marked delivered
        self.assertEqual(admin_dash['stats']['cancelled_bookings'], 1)
        self.assertEqual(admin_dash['stats']['total_services'], 5)

        # Customer dashboard matches real DB
        self.client.force_authenticate(user=cust_user)
        cust_dash = self.client.get('/api/dashboard/customer/').data
        self.assertEqual(cust_dash['stats']['total_bookings'], 5)
        self.assertEqual(cust_dash['stats']['completed_bookings'], 2)
        self.assertEqual(cust_dash['stats']['cancelled_bookings'], 1)
        self.assertEqual(len(cust_dash['submitted_reviews']), 1)

        # Provider dashboard matches real DB (Home + Delivery both completed)
        self.client.force_authenticate(user=prov_user)
        prov_dash = self.client.get('/api/dashboard/provider/').data
        self.assertEqual(prov_dash['stats']['completed_jobs'], 2)
        self.assertEqual(prov_dash['stats']['services_count'], 5)
