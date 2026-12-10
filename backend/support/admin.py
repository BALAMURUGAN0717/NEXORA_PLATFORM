from django.contrib import admin
from .models import FAQ, SupportTicket

admin.site.register(SupportTicket)
admin.site.register(FAQ)
