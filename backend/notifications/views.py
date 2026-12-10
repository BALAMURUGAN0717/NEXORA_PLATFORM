from django.utils import timezone
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Notification
from .serializers import NotificationSerializer


class NotificationListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = Notification.objects.filter(user=request.user)
        unread_only = request.query_params.get('unread')
        if unread_only in ('1', 'true', 'True'):
            qs = qs.filter(is_read=False)
        unread_count = Notification.objects.filter(user=request.user, is_read=False).count()
        serializer = NotificationSerializer(qs[:50], many=True)
        return Response({
            'unread_count': unread_count,
            'results': serializer.data,
        })


class NotificationMarkReadView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk=None):
        now = timezone.now()
        if pk is not None:
            updated = Notification.objects.filter(pk=pk, user=request.user).update(
                is_read=True,
                read_at=now,
            )
            if not updated:
                return Response({'detail': 'Notification not found.'}, status=status.HTTP_404_NOT_FOUND)
        else:
            Notification.objects.filter(user=request.user, is_read=False).update(
                is_read=True,
                read_at=now,
            )
        unread_count = Notification.objects.filter(user=request.user, is_read=False).count()
        return Response({'message': 'Notifications marked as read.', 'unread_count': unread_count})
