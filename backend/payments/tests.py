from datetime import timedelta
from decimal import Decimal
from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from bookings.models import Booking
from services.models import Service, ServiceCategory

User = get_user_model()


class PaymentVerificationTests(APITestCase):
    def setUp(self):
        self.customer = User.objects.create_user(
            email='paycust@example.com', username='paycust', password='Password!123', role='customer'
        )
        self.cat = ServiceCategory.objects.create(
            name='Beauty Services', slug='beauty-services', module_type='beauty', description='Salon'
        )
        self.service = Service.objects.create(
            category=self.cat,
            name='Facial',
            slug='facial',
            short_description='Glow facial',
            description='Skin care',
            base_price=Decimal('100.00'),
        )
        self.booking = Booking.objects.create(
            customer=self.customer,
            service=self.service,
            booking_date=timezone.localdate() + timedelta(days=2),
            service_address='55 Park Ave',
            city='New York',
            subtotal=Decimal('100.00'),
            tax_amount=Decimal('8.00'),
            total_amount=Decimal('108.00'),
            payment_method=Booking.PaymentMethod.ONLINE,
        )

    def test_payment_requires_server_hmac_verification(self):
        self.client.force_authenticate(user=self.customer)
        init_res = self.client.post('/api/payments/initiate/', {'booking_id': self.booking.id}, format='json')
        self.assertEqual(init_res.status_code, status.HTTP_200_OK)
        txn_ref = init_res.data['payment']['transaction_reference']
        challenge = init_res.data['verification_challenge']

        # Tampered/forged signature MUST be rejected
        bad_res = self.client.post('/api/payments/verify/', {
            'transaction_reference': txn_ref,
            'signature': 'forged-client-signature',
            'outcome': 'success',
        }, format='json')
        self.assertEqual(bad_res.status_code, status.HTTP_400_BAD_REQUEST)

        # Valid server-issued challenge succeeds
        ok_res = self.client.post('/api/payments/verify/', {
            'transaction_reference': txn_ref,
            'signature': challenge,
            'outcome': 'success',
        }, format='json')
        self.assertEqual(ok_res.status_code, status.HTTP_200_OK)
        self.assertEqual(ok_res.data['payment']['status'], 'paid')
        self.assertTrue(ok_res.data['payment']['receipt_number'].startswith('RCP-'))
        self.booking.refresh_from_db()
        self.assertEqual(self.booking.status, Booking.Status.CONFIRMED)
