from django.urls import path
from .views import AdminReviewModerateView, ReviewListCreateView, ReviewProviderReplyView

urlpatterns = [
    path('', ReviewListCreateView.as_view(), name='review-list-create'),
    path('<int:pk>/reply/', ReviewProviderReplyView.as_view(), name='review-provider-reply'),
    path('<int:pk>/moderate/', AdminReviewModerateView.as_view(), name='review-admin-moderate'),
]
