from rest_framework import serializers
from .models import DeliveryShipment, TrackingEvent


class TrackingEventSerializer(serializers.ModelSerializer):
    status_label = serializers.CharField(source='get_status_display', read_only=True)

    class Meta:
        model = TrackingEvent
        fields = ['id', 'status', 'status_label', 'location', 'description', 'event_time', 'created_at']


class DeliveryShipmentSerializer(serializers.ModelSerializer):
    tracking_events = TrackingEventSerializer(many=True, read_only=True)
    delivery_type_label = serializers.CharField(source='get_delivery_type_display', read_only=True)
    current_status_label = serializers.CharField(source='get_current_status_display', read_only=True)
    tracking_mode = serializers.SerializerMethodField()

    class Meta:
        model = DeliveryShipment
        fields = [
            'id',
            'booking',
            'customer',
            'tracking_id',
            'delivery_type',
            'delivery_type_label',
            'sender_name',
            'sender_phone',
            'pickup_address',
            'pickup_city',
            'receiver_name',
            'receiver_phone',
            'delivery_address',
            'delivery_city',
            'package_weight_kg',
            'package_description',
            'delivery_charge',
            'current_status',
            'current_status_label',
            'estimated_delivery_date',
            'delivered_at',
            'tracking_mode',
            'tracking_events',
            'created_at',
            'updated_at',
        ]
        read_only_fields = [
            'id',
            'customer',
            'tracking_id',
            'delivery_charge',
            'current_status',
            'delivered_at',
            'created_at',
            'updated_at',
        ]

    def get_tracking_mode(self, _obj):
        return 'Backend-Simulated Milestone Tracking (Not Live GPS)'
