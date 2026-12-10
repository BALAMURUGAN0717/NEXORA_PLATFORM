from django.urls import path
from .views import (
    AdminProviderDocumentReviewView,
    AdminProviderListView,
    AdminProviderVerifyView,
    ProviderDocumentDeleteView,
    ProviderDocumentListCreateView,
    ProviderSelfProfileView,
    ProviderServiceDetailView,
    ProviderServiceListCreateView,
    PublicProviderDetailView,
    PublicProviderListView,
)

urlpatterns = [
    path('', PublicProviderListView.as_view(), name='provider-list'),
    path('me/profile/', ProviderSelfProfileView.as_view(), name='provider-self-profile'),
    path('me/documents/', ProviderDocumentListCreateView.as_view(), name='provider-documents'),
    path('me/documents/<int:pk>/', ProviderDocumentDeleteView.as_view(), name='provider-document-delete'),
    path('me/services/', ProviderServiceListCreateView.as_view(), name='provider-services'),
    path('me/services/<int:pk>/', ProviderServiceDetailView.as_view(), name='provider-service-detail'),
    path('admin/all/', AdminProviderListView.as_view(), name='admin-provider-list'),
    path('admin/<int:pk>/verify/', AdminProviderVerifyView.as_view(), name='admin-provider-verify'),
    path('admin/documents/<int:pk>/review/', AdminProviderDocumentReviewView.as_view(), name='admin-document-review'),
    path('<int:pk>/', PublicProviderDetailView.as_view(), name='provider-detail'),
]
