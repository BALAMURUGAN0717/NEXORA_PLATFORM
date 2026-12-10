from django.urls import path
from .views import (
    FAQDetailView,
    FAQListCreateView,
    SupportTicketListCreateView,
    SupportTicketUpdateView,
)

urlpatterns = [
    path('faqs/', FAQListCreateView.as_view(), name='faq-list-create'),
    path('faqs/<int:pk>/', FAQDetailView.as_view(), name='faq-detail'),
    path('tickets/', SupportTicketListCreateView.as_view(), name='ticket-list-create'),
    path('tickets/<int:pk>/', SupportTicketUpdateView.as_view(), name='ticket-update'),
]
