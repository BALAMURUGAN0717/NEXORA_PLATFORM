from rest_framework import serializers
from .models import FAQ, SupportTicket


class FAQSerializer(serializers.ModelSerializer):
    class Meta:
        model = FAQ
        fields = ['id', 'question', 'answer', 'category', 'display_order', 'is_active']


class SupportTicketSerializer(serializers.ModelSerializer):
    user_email = serializers.EmailField(source='user.email', read_only=True)
    user_name = serializers.CharField(source='user.full_name', read_only=True)
    booking_reference = serializers.CharField(
        source='booking.booking_reference',
        read_only=True,
        default='',
    )

    class Meta:
        model = SupportTicket
        fields = [
            'id',
            'ticket_number',
            'user',
            'user_email',
            'user_name',
            'booking',
            'booking_reference',
            'subject',
            'category',
            'priority',
            'status',
            'description',
            'admin_response',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'ticket_number', 'user', 'created_at', 'updated_at']
