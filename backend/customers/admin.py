from django.contrib import admin
from .models import CustomerProfile, RecentlyViewedService, Wishlist

admin.site.register(CustomerProfile)
admin.site.register(Wishlist)
admin.site.register(RecentlyViewedService)
