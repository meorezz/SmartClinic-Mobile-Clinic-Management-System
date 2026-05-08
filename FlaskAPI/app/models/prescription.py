from app import db
from datetime import datetime


class Prescription(db.Model):
    __tablename__ = "prescription"

    prescription_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    record_id = db.Column(db.Integer, db.ForeignKey("medical_records.record_id"), nullable=False)
    doctor_id = db.Column(db.Integer, db.ForeignKey("doctor.doctor_id"), nullable=False)
    medicine_id = db.Column(db.Integer, db.ForeignKey("medicines.medicine_id"), nullable=False)
    dosage = db.Column(db.String(50), nullable=False)
    frequency = db.Column(db.String(50), nullable=False)
    duration = db.Column(db.String(50), nullable=True)
    instructions = db.Column(db.Text, nullable=True)
    date_issued = db.Column(db.Date, nullable=False, default=datetime.utcnow)

    def to_dict(self):
        med = self.medicine
        return {
            "prescription_id": self.prescription_id,
            "record_id": self.record_id,
            "doctor_id": self.doctor_id,
            "medicine_id": self.medicine_id,
            # Convenience fields so the frontend doesn't need a second lookup
            "medication_name": f"{med.generic_name} {med.strength or ''}".strip() if med else None,
            "brand_name": med.brand_name if med else None,
            "dosage_form": med.dosage_form if med else None,
            "dosage": self.dosage,
            "frequency": self.frequency,
            "duration": self.duration,
            "instructions": self.instructions,
            "date_issued": self.date_issued.isoformat() if self.date_issued else None,
            "doctor_name": self.doctor.full_name if self.doctor else None,
        }
