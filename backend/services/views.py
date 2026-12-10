from decimal import Decimal, InvalidOperation
from django.db.models import Q
from rest_framework import generics, status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsAdminRole
from customers.models import RecentlyViewedService
from providers.models import ProviderProfile
from .models import Offer, Service, ServiceCategory, ServicePackage
from .serializers import (
    OfferSerializer,
    ServiceCategorySerializer,
    ServiceDetailSerializer,
    ServiceListSerializer,
    ServicePackageSerializer,
)


class CategoryListCreateView(generics.ListCreateAPIView):
    serializer_class = ServiceCategorySerializer

    def get_permissions(self):
        if self.request.method == 'POST':
            return [IsAdminRole()]
        return [AllowAny()]

    def get_queryset(self):
        qs = ServiceCategory.objects.all()
        if not (self.request.user.is_authenticated and self.request.user.role == 'admin'):
            qs = qs.filter(is_active=True)
        return qs


class CategoryDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = ServiceCategorySerializer
    lookup_field = 'slug'

    def get_permissions(self):
        if self.request.method in ('PUT', 'PATCH', 'DELETE'):
            return [IsAdminRole()]
        return [AllowAny()]

    def get_queryset(self):
        return ServiceCategory.objects.all()


class ServiceListCreateView(generics.ListCreateAPIView):
    def get_permissions(self):
        if self.request.method == 'POST':
            return [IsAdminRole()]
        return [AllowAny()]

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return ServiceDetailSerializer
        return ServiceListSerializer

    def get_queryset(self):
        qs = Service.objects.select_related('category')
        is_admin = self.request.user.is_authenticated and self.request.user.role == 'admin'
        if not is_admin:
            qs = qs.filter(is_active=True, category__is_active=True)

        params = self.request.query_params
        q = params.get('q', '').strip()
        if q:
            qs = qs.filter(
                Q(name__icontains=q)
                | Q(short_description__icontains=q)
                | Q(description__icontains=q)
                | Q(category__name__icontains=q)
            )

        category = params.get('category', '').strip()
        if category:
            qs = qs.filter(Q(category__slug=category) | Q(category__module_type=category))

        popular = params.get('popular')
        if popular in ('1', 'true', 'True'):
            qs = qs.filter(is_popular=True)

        location = params.get('location', '').strip()
        if location:
            qs = qs.filter(
                provider_offerings__is_available=True,
                provider_offerings__provider__verification_status='approved',
                provider_offerings__provider__user__is_active=True,
            ).filter(
                Q(provider_offerings__provider__city__icontains=location)
                | Q(provider_offerings__provider__service_area__icontains=location)
            )

        provider_id = params.get('provider')
        if provider_id:
            qs = qs.filter(
                provider_offerings__provider_id=provider_id,
                provider_offerings__is_available=True,
                provider_offerings__provider__verification_status='approved',
            )

        available_date = params.get('date', '').strip()
        if available_date:
            qs = qs.filter(
                provider_offerings__is_available=True,
                provider_offerings__provider__verification_status='approved',
                provider_offerings__provider__availability_slots__date=available_date,
                provider_offerings__provider__availability_slots__is_available=True,
                provider_offerings__provider__availability_slots__is_booked=False,
            )

        min_price = params.get('min_price')
        if min_price:
            try:
                qs = qs.filter(base_price__gte=Decimal(min_price))
            except (InvalidOperation, ValueError):
                pass

        max_price = params.get('max_price')
        if max_price:
            try:
                qs = qs.filter(base_price__lte=Decimal(max_price))
            except (InvalidOperation, ValueError):
                pass

        min_rating = params.get('min_rating')
        if min_rating:
            try:
                qs = qs.filter(average_rating__gte=Decimal(min_rating))
            except (InvalidOperation, ValueError):
                pass

        sort = params.get('sort', 'popular')
        sort_map = {
            'popular': ('-is_popular', '-total_bookings', '-average_rating'),
            'price_asc': ('base_price', 'name'),
            'price_desc': ('-base_price', 'name'),
            'rating': ('-average_rating', '-total_bookings'),
            'newest': ('-created_at',),
        }
        return qs.distinct().order_by(*sort_map.get(sort, sort_map['popular']))


class ServiceDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = ServiceDetailSerializer
    lookup_field = 'slug'

    def get_permissions(self):
        if self.request.method in ('PUT', 'PATCH', 'DELETE'):
            return [IsAdminRole()]
        return [AllowAny()]

    def get_queryset(self):
        return Service.objects.select_related('category').prefetch_related('packages')

    def retrieve(self, request, *args, **kwargs):
        instance = self.get_object()
        if request.user.is_authenticated and request.user.role == 'customer':
            RecentlyViewedService.objects.update_or_create(
                customer=request.user,
                service=instance,
            )
        serializer = self.get_serializer(instance)
        return Response(serializer.data)


class ServiceSuggestionsView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        q = request.query_params.get('q', '').strip()
        services_qs = Service.objects.filter(is_active=True)
        categories_qs = ServiceCategory.objects.filter(is_active=True)
        cities_qs = ProviderProfile.objects.filter(
            verification_status='approved',
            user__is_active=True,
        )
        if q:
            services_qs = services_qs.filter(Q(name__icontains=q) | Q(short_description__icontains=q))
            categories_qs = categories_qs.filter(name__icontains=q)
            cities_qs = cities_qs.filter(city__icontains=q)

        cities = list(cities_qs.values_list('city', flat=True).distinct()[:6])
        return Response({
            'services': [
                {'id': s.id, 'name': s.name, 'slug': s.slug, 'category_slug': s.category.slug}
                for s in services_qs.select_related('category')[:6]
            ],
            'categories': [
                {'id': c.id, 'name': c.name, 'slug': c.slug, 'module_type': c.module_type}
                for c in categories_qs[:5]
            ],
            'locations': cities,
        })


class PackageListCreateView(generics.ListCreateAPIView):
    serializer_class = ServicePackageSerializer

    def get_permissions(self):
        if self.request.method == 'POST':
            return [IsAdminRole()]
        return [AllowAny()]

    def get_queryset(self):
        qs = ServicePackage.objects.select_related('service')
        service_id = self.request.query_params.get('service')
        if service_id:
            qs = qs.filter(service_id=service_id)
        if not (self.request.user.is_authenticated and self.request.user.role == 'admin'):
            qs = qs.filter(is_active=True)
        return qs


class PackageDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = ServicePackageSerializer
    queryset = ServicePackage.objects.all()

    def get_permissions(self):
        if self.request.method in ('PUT', 'PATCH', 'DELETE'):
            return [IsAdminRole()]
        return [AllowAny()]


class OfferListCreateView(generics.ListCreateAPIView):
    serializer_class = OfferSerializer

    def get_permissions(self):
        if self.request.method == 'POST':
            return [IsAdminRole()]
        return [AllowAny()]

    def get_queryset(self):
        qs = Offer.objects.select_related('category')
        if not (self.request.user.is_authenticated and self.request.user.role == 'admin'):
            qs = qs.filter(is_active=True)
        return qs


class OfferDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = OfferSerializer
    queryset = Offer.objects.all()

    def get_permissions(self):
        if self.request.method in ('PUT', 'PATCH', 'DELETE'):
            return [IsAdminRole()]
        return [AllowAny()]
