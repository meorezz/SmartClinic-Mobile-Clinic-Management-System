from app import db


class ClinicStaff(db.Model):
    __tablename__ = "clinic_staff"

    staff_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    user_id = db.Column(db.Integer, db.ForeignKey("user.user_id"), nullable=False)
    full_name = db.Column(db.String(100), nullable=False)
    position = db.Column(db.String(50), nullable=False)
    department = db.Column(db.String(50), nullable=True)

    def to_dict(self):
        return {
            "staff_id": self.staff_id,
            "user_id": self.user_id,
            "full_name": self.full_name,
            "position": self.position,
            "department": self.department,
        }
