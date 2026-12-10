from django.urls import path
from .views import (
    AvailabilitySlotDeleteView,
    AvailabilitySlotListCreateView,
    BookingActionView,
    BookingDetailView,
    BookingInvoiceView,
    BookingListCreateView,
    ProviderOwnSlotsView,
    VehicleStageUpdateView,
)

urlpatterns = [
    path('availability/', AvailabilitySlotListCreateView.as_view(), name='availability-list-create'),
    path('availability/mine/', ProviderOwnSlotsView.as_view(), name='availability-mine'),
    path('availability/<int:pk>/', AvailabilitySlotDeleteView.as_view(), name='availability-delete'),
    path('bookings/', BookingListCreateView.as_view(), name='booking-list-create'),
    path('bookings/<int:pk>/', BookingDetailView.as_view(), name='booking-detail'),
    path('bookings/<int:pk>/action/', BookingActionView.as_view(), name='booking-action'),
    path('bookings/<int:pk>/invoice/', BookingInvoiceView.as_view(), name='booking-invoice'),
    path('bookings/<int:booking_id>/vehicle-stage/', VehicleStageUpdateView.as_view(), name='booking-vehicle-stage'),
]
