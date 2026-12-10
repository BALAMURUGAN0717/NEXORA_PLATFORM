from django.contrib import admin
from .models import (
    AvailabilitySlot,
    Booking,
    BookingItem,
    BookingStatusHistory,
    EventDetail,
    Vehicle,
)

admin.site.register(AvailabilitySlot)
admin.site.register(Booking)
admin.site.register(BookingItem)
admin.site.register(BookingStatusHistory)
admin.site.register(Vehicle)
admin.site.register(EventDetail)
