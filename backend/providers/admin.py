from django.contrib import admin
from .models import ProviderDocument, ProviderProfile


@admin.register(ProviderProfile)
class ProviderProfileAdmin(admin.ModelAdmin):
    list_display = ('business_name', 'city', 'verification_status', 'is_featured', 'average_rating')
    list_filter = ('verification_status', 'is_featured', 'city')
    search_fields = ('business_name', 'user__email', 'city')


@admin.register(ProviderDocument)
class ProviderDocumentAdmin(admin.ModelAdmin):
    list_display = ('provider', 'document_type', 'title', 'status', 'uploaded_at')
    list_filter = ('status', 'document_type')
