from app import db


class Patient(db.Model):
    __tablename__ = "patient"

    patient_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    user_id = db.Column(db.Integer, db.ForeignKey("user.user_id"), nullable=False)
    full_name = db.Column(db.String(100), nullable=False)
    date_of_birth = db.Column(db.Date, nullable=False)
    gender = db.Column(db.String(10), nullable=False)  # Male / Female / Other
    address = db.Column(db.String(255), nullable=True)

    # Relationships
    appointments = db.relationship("Appointment", backref="patient", lazy=True)
    medical_records = db.relationship("MedicalRecord", backref="patient", lazy=True)

    def to_dict(self):
        return {
            "patient_id": self.patient_id,
            "user_id": self.user_id,
            "full_name": self.full_name,
            "date_of_birth": self.date_of_birth.isoformat() if self.date_of_birth else None,
            "gender": self.gender,
            "address": self.address,
        }
