from rest_framework.permissions import BasePermission


class IsCustomer(BasePermission):
    """Allow access only to authenticated users with customer role."""

    message = 'Customer account access is required.'

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.role == 'customer'
        )


class IsProvider(BasePermission):
    """Allow access only to authenticated users with provider role."""

    message = 'Service provider account access is required.'

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.role == 'provider'
        )


class IsVerifiedProvider(BasePermission):
    """Allow access only to approved/verified providers."""

    message = 'Your provider account must be verified by an administrator.'

    def has_permission(self, request, view):
        if not (request.user and request.user.is_authenticated and request.user.role == 'provider'):
            return False
        profile = getattr(request.user, 'provider_profile', None)
        return bool(profile and profile.verification_status == 'approved')


class IsAdminRole(BasePermission):
    """Allow access only to NEXORA administrators."""

    message = 'Administrator privileges are required.'

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and (request.user.role == 'admin' or request.user.is_staff or request.user.is_superuser)
        )


class IsCustomerOrAdmin(BasePermission):
    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and (request.user.role in ('customer', 'admin') or request.user.is_staff)
        )
