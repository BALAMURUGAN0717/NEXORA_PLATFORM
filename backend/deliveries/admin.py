from django.contrib import admin
from .models import DeliveryShipment, TrackingEvent

admin.site.register(DeliveryShipment)
admin.site.register(TrackingEvent)
