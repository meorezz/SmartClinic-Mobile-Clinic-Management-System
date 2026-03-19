from app import db


class Doctor(db.Model):
    __tablename__ = "doctor"

    doctor_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    user_id = db.Column(db.Integer, db.ForeignKey("user.user_id"), nullable=False)
    full_name = db.Column(db.String(100), nullable=False)
    specialization = db.Column(db.String(100), nullable=False)
    license_number = db.Column(db.String(50), unique=True, nullable=False)

    # Relationships
    appointments = db.relationship("Appointment", backref="doctor", lazy=True)
    prescriptions = db.relationship("Prescription", backref="doctor", lazy=True)

    def to_dict(self):
        return {
            "doctor_id": self.doctor_id,
            "user_id": self.user_id,
            "full_name": self.full_name,
            "specialization": self.specialization,
            "license_number": self.license_number,
        }
