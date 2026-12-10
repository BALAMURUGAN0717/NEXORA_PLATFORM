from django.urls import path
from .views import (
    AdminCustomerListView,
    AdminCustomerToggleStatusView,
    CustomerProfileView,
    RecentlyViewedListView,
    WishlistDeleteView,
    WishlistListToggleView,
)

urlpatterns = [
    path('profile/', CustomerProfileView.as_view(), name='customer-profile'),
    path('wishlist/', WishlistListToggleView.as_view(), name='customer-wishlist'),
    path('wishlist/<int:service_id>/', WishlistDeleteView.as_view(), name='customer-wishlist-delete'),
    path('recently-viewed/', RecentlyViewedListView.as_view(), name='customer-recently-viewed'),
    path('admin/all/', AdminCustomerListView.as_view(), name='admin-customer-list'),
    path('admin/<int:user_id>/status/', AdminCustomerToggleStatusView.as_view(), name='admin-customer-status'),
]
