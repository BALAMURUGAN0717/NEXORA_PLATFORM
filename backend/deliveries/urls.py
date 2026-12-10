from django.urls import path
from .views import (
    DeliveryAddTrackingEventView,
    DeliveryListCreateView,
    TrackingLookupView,
)

urlpatterns = [
    path('deliveries/', DeliveryListCreateView.as_view(), name='delivery-list-create'),
    path('deliveries/<int:pk>/events/', DeliveryAddTrackingEventView.as_view(), name='delivery-add-event'),
    path('tracking/<str:tracking_id>/', TrackingLookupView.as_view(), name='tracking-lookup'),
]
