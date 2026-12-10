from django.urls import path
from .views import (
    AdminRefundProcessView,
    CouponDetailView,
    CouponListCreateView,
    CouponValidateView,
    PaymentInitiateView,
    PaymentListView,
    PaymentReceiptView,
    PaymentVerifyView,
    RefundListCreateView,
)

urlpatterns = [
    path('', PaymentListView.as_view(), name='payment-list'),
    path('initiate/', PaymentInitiateView.as_view(), name='payment-initiate'),
    path('verify/', PaymentVerifyView.as_view(), name='payment-verify'),
    path('<int:pk>/receipt/', PaymentReceiptView.as_view(), name='payment-receipt'),
    path('coupons/', CouponListCreateView.as_view(), name='coupon-list-create'),
    path('coupons/validate/', CouponValidateView.as_view(), name='coupon-validate'),
    path('coupons/<int:pk>/', CouponDetailView.as_view(), name='coupon-detail'),
    path('refunds/', RefundListCreateView.as_view(), name='refund-list-create'),
    path('refunds/<int:pk>/process/', AdminRefundProcessView.as_view(), name='admin-refund-process'),
]
