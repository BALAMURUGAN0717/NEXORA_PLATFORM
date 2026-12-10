from django.urls import path
from .views import (
    CategoryDetailView,
    CategoryListCreateView,
    OfferDetailView,
    OfferListCreateView,
    PackageDetailView,
    PackageListCreateView,
    ServiceDetailView,
    ServiceListCreateView,
    ServiceSuggestionsView,
)

urlpatterns = [
    path('categories/', CategoryListCreateView.as_view(), name='category-list'),
    path('categories/<slug:slug>/', CategoryDetailView.as_view(), name='category-detail'),
    path('services/', ServiceListCreateView.as_view(), name='service-list'),
    path('services/suggestions/', ServiceSuggestionsView.as_view(), name='service-suggestions'),
    path('services/<slug:slug>/', ServiceDetailView.as_view(), name='service-detail'),
    path('packages/', PackageListCreateView.as_view(), name='package-list'),
    path('packages/<int:pk>/', PackageDetailView.as_view(), name='package-detail'),
    path('offers/', OfferListCreateView.as_view(), name='offer-list'),
    path('offers/<int:pk>/', OfferDetailView.as_view(), name='offer-detail'),
]
