from .models import Notification


def notify_user(user, title: str, message: str, notification_type: str = Notification.NotificationType.SYSTEM, link: str = ''):
    """Create a persistent notification record for a user."""
    if not user:
        return None
    return Notification.objects.create(
        user=user,
        notification_type=notification_type,
        title=title[:160],
        message=message,
        link=link[:255],
    )
