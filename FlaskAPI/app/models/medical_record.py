from app import db
from datetime import datetime


class MedicalRecord(db.Model):
    __tablename__ = "medical_records"

    record_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    patient_id = db.Column(db.Integer, db.ForeignKey("patient.patient_id"), nullable=False)
    appointment_id = db.Column(db.Integer, db.ForeignKey("appointment.appointment_id"), nullable=False)
    created_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)
    symptoms = db.Column(db.Text, nullable=True)
    diagnosis = db.Column(db.Text, nullable=False)
    treatment = db.Column(db.Text, nullable=True)

    # Relationships
    prescriptions = db.relationship("Prescription", backref="medical_record", lazy=True)

    def to_dict(self):
        return {
            "record_id": self.record_id,
            "patient_id": self.patient_id,
            "appointment_id": self.appointment_id,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "symptoms": self.symptoms,
            "diagnosis": self.diagnosis,
            "treatment": self.treatment,
            "patient_name": self.patient.full_name if self.patient else None,
        }
