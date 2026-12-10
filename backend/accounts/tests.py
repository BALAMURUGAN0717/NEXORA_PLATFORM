from django.contrib.auth import get_user_model
from django.contrib.auth.tokens import default_token_generator
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode
from rest_framework import status
from rest_framework.test import APITestCase

from providers.models import ProviderProfile

User = get_user_model()


class AuthenticationAndPermissionsTests(APITestCase):
    def test_customer_registration_login_logout_and_password_reset(self):
        # Register customer
        reg_res = self.client.post('/api/auth/register/', {
            'email': 'newcust@example.com',
            'username': 'newcust',
            'first_name': 'Sam',
            'last_name': 'Taylor',
            'phone': '+15551112222',
            'password': 'StrongPassword!99',
            'confirm_password': 'StrongPassword!99',
            'city': 'Boston',
        }, format='json')
        self.assertEqual(reg_res.status_code, status.HTTP_201_CREATED)
        self.assertIn('access', reg_res.data['tokens'])

        # Login
        login_res = self.client.post('/api/auth/login/', {
            'email': 'newcust@example.com',
            'password': 'StrongPassword!99',
        }, format='json')
        self.assertEqual(login_res.status_code, status.HTTP_200_OK)
        access = login_res.data['tokens']['access']
        refresh = login_res.data['tokens']['refresh']

        # Authenticated /me check
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {access}')
        me_res = self.client.get('/api/auth/me/')
        self.assertEqual(me_res.status_code, status.HTTP_200_OK)
        self.assertEqual(me_res.data['role'], 'customer')

        # Logout
        logout_res = self.client.post('/api/auth/logout/', {'refresh': refresh}, format='json')
        self.assertEqual(logout_res.status_code, status.HTTP_200_OK)

        # Forgot + Reset Password
        self.client.credentials()
        forgot_res = self.client.post('/api/auth/forgot-password/', {'email': 'newcust@example.com'}, format='json')
        self.assertEqual(forgot_res.status_code, status.HTTP_200_OK)

        user = User.objects.get(email='newcust@example.com')
        uid = urlsafe_base64_encode(force_bytes(user.pk))
        token = default_token_generator.make_token(user)
        reset_res = self.client.post('/api/auth/reset-password/', {
            'uid': uid,
            'token': token,
            'new_password': 'ResetPassword!2026',
            'confirm_password': 'ResetPassword!2026',
        }, format='json')
        self.assertEqual(reset_res.status_code, status.HTTP_200_OK)

        # Login with new password
        relogin = self.client.post('/api/auth/login/', {
            'email': 'newcust@example.com',
            'password': 'ResetPassword!2026',
        }, format='json')
        self.assertEqual(relogin.status_code, status.HTTP_200_OK)

    def test_role_based_admin_and_provider_authorization(self):
        cust = User.objects.create_user(
            email='custrole@example.com', username='custrole', password='Password!123', role='customer'
        )
        prov_user = User.objects.create_user(
            email='provrole@example.com', username='provrole', password='Password!123', role='provider'
        )
        prov = ProviderProfile.objects.create(
            user=prov_user, business_name='Pending Co', city='Miami', verification_status='pending'
        )
        admin_user = User.objects.create_user(
            email='adminrole@example.com', username='adminrole', password='Password!123', role='admin', is_staff=True
        )

        # Customer blocked from admin dashboard and provider verification
        self.client.force_authenticate(user=cust)
        self.assertEqual(self.client.get('/api/dashboard/admin/').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(
            self.client.post(f'/api/providers/admin/{prov.id}/verify/', {'action': 'approve'}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Provider blocked from admin endpoint
        self.client.force_authenticate(user=prov_user)
        self.assertEqual(self.client.get('/api/dashboard/admin/').status_code, status.HTTP_403_FORBIDDEN)

        # Admin can approve provider
        self.client.force_authenticate(user=admin_user)
        verify_res = self.client.post(
            f'/api/providers/admin/{prov.id}/verify/',
            {'action': 'approve', 'is_featured': True},
            format='json',
        )
        self.assertEqual(verify_res.status_code, status.HTTP_200_OK)
        prov.refresh_from_db()
        self.assertEqual(prov.verification_status, 'approved')
        self.assertTrue(prov.is_featured)
