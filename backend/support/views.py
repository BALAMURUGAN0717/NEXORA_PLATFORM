from rest_framework import generics, status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsAdminRole
from notifications.models import Notification
from notifications.utils import notify_user
from .models import FAQ, SupportTicket
from .serializers import FAQSerializer, SupportTicketSerializer


class FAQListCreateView(generics.ListCreateAPIView):
    serializer_class = FAQSerializer

    def get_permissions(self):
        if self.request.method == 'POST':
            return [IsAdminRole()]
        return [AllowAny()]

    def get_queryset(self):
        qs = FAQ.objects.all()
        if not (self.request.user.is_authenticated and self.request.user.role == 'admin'):
            qs = qs.filter(is_active=True)
        return qs


class FAQDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsAdminRole]
    serializer_class = FAQSerializer
    queryset = FAQ.objects.all()


class SupportTicketListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = SupportTicketSerializer

    def get_queryset(self):
        qs = SupportTicket.objects.select_related('user', 'booking')
        if self.request.user.role == 'admin' or self.request.user.is_staff:
            status_filter = self.request.query_params.get('status')
            if status_filter:
                qs = qs.filter(status=status_filter)
            return qs
        return qs.filter(user=self.request.user)

    def perform_create(self, serializer):
        ticket = serializer.save(user=self.request.user)
        notify_user(
            self.request.user,
            f'Support Ticket {ticket.ticket_number} Opened',
            f'We received your ticket "{ticket.subject}" and our team will respond shortly.',
            Notification.NotificationType.SUPPORT,
            '/support',
        )


class SupportTicketUpdateView(APIView):
    permission_classes = [IsAdminRole]

    def patch(self, request, pk):
        ticket = SupportTicket.objects.select_related('user').filter(pk=pk).first()
        if not ticket:
            return Response({'detail': 'Ticket not found.'}, status=status.HTTP_404_NOT_FOUND)
        for field in ('status', 'priority', 'admin_response'):
            if field in request.data:
                setattr(ticket, field, request.data[field])
        ticket.assigned_to = request.user
        ticket.save()
        notify_user(
            ticket.user,
            f'Ticket {ticket.ticket_number} Updated ({ticket.get_status_display()})',
            ticket.admin_response or f'Your support ticket status is now {ticket.get_status_display()}.',
            Notification.NotificationType.SUPPORT,
            '/support',
        )
        return Response(SupportTicketSerializer(ticket).data)
