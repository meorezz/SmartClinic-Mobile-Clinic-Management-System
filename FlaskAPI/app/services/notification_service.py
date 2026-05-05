from app import db
from app.models.notification import Notification
from app.models.user import User


def create_notification(user_id, title, message, notif_type="general", related_id=None):
    """
    Create a single in-app notification for a user.
    NOTE: Does NOT commit — caller must call db.session.commit().
    """
    notif = Notification(
        user_id=user_id,
        title=title,
        message=message,
        type=notif_type,
        related_id=related_id,
    )
    db.session.add(notif)


def notify_all_staff(title, message, notif_type="general", related_id=None):
    """
    Create a notification for every Staff and Admin user.
    NOTE: Does NOT commit — caller must call db.session.commit().
    """
    staff_users = User.query.filter(User.role.in_(["Staff", "Admin"])).all()
    for user in staff_users:
        create_notification(user.user_id, title, message, notif_type, related_id)
