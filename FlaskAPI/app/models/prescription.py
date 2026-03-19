from app import db
from datetime import datetime


class Prescription(db.Model):
    __tablename__ = "prescription"

    prescription_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    record_id = db.Column(db.Integer, db.ForeignKey("medical_records.record_id"), nullable=False)
    doctor_id = db.Column(db.Integer, db.ForeignKey("doctor.doctor_id"), nullable=False)
    medication_name = db.Column(db.String(100), nullable=False)
    dosage = db.Column(db.String(50), nullable=False)
    frequency = db.Column(db.String(50), nullable=False)
    duration = db.Column(db.String(50), nullable=True)
    instructions = db.Column(db.Text, nullable=True)
    date_issued = db.Column(db.Date, nullable=False, default=datetime.utcnow)

    def to_dict(self):
        return {
            "prescription_id": self.prescription_id,
            "record_id": self.record_id,
            "doctor_id": self.doctor_id,
            "medication_name": self.medication_name,
            "dosage": self.dosage,
            "frequency": self.frequency,
            "duration": self.duration,
            "instructions": self.instructions,
            "date_issued": self.date_issued.isoformat() if self.date_issued else None,
            "doctor_name": self.doctor.full_name if self.doctor else None,
        }
