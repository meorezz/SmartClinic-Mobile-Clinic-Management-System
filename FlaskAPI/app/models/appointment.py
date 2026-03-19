from app import db
from datetime import datetime


class Appointment(db.Model):
    __tablename__ = "appointment"

    appointment_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    patient_id = db.Column(db.Integer, db.ForeignKey("patient.patient_id"), nullable=False)
    doctor_id = db.Column(db.Integer, db.ForeignKey("doctor.doctor_id"), nullable=False)
    appointment_date = db.Column(db.Date, nullable=False, index=True)
    appointment_time = db.Column(db.Time, nullable=False)
    status = db.Column(
        db.String(20), nullable=False, default="Pending", index=True
    )  # Pending / Confirmed / Cancelled / Completed
    reason = db.Column(db.String(255), nullable=True)
    notes = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    # Relationships
    medical_record = db.relationship("MedicalRecord", backref="appointment", uselist=False, lazy=True)
    billing = db.relationship("Billing", backref="appointment", uselist=False, lazy=True)

    def to_dict(self):
        return {
            "appointment_id": self.appointment_id,
            "patient_id": self.patient_id,
            "doctor_id": self.doctor_id,
            "appointment_date": self.appointment_date.isoformat() if self.appointment_date else None,
            "appointment_time": self.appointment_time.strftime("%H:%M:%S") if self.appointment_time else None,
            "status": self.status,
            "reason": self.reason,
            "notes": self.notes,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "patient_name": self.patient.full_name if self.patient else None,
            "doctor_name": self.doctor.full_name if self.doctor else None,
        }
