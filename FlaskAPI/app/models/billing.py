from app import db
from datetime import datetime


class Billing(db.Model):
    __tablename__ = "billing"

    billing_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    appointment_id = db.Column(db.Integer, db.ForeignKey("appointment.appointment_id"), nullable=False)
    patient_id = db.Column(db.Integer, db.ForeignKey("patient.patient_id"), nullable=False)
    total_amount = db.Column(db.Numeric(10, 2), nullable=False)
    payment_status = db.Column(
        db.String(20), nullable=False, default="Unpaid"
    )  # Unpaid / Paid / Partial
    payment_method = db.Column(db.String(50), nullable=True)  # DuitNow QR / Touch N Go / Cash / Card
    payment_date = db.Column(db.DateTime, nullable=True)
    description = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    # Relationship
    patient = db.relationship("Patient", backref="billings", lazy=True)

    def to_dict(self):
        return {
            "billing_id": self.billing_id,
            "appointment_id": self.appointment_id,
            "patient_id": self.patient_id,
            "total_amount": float(self.total_amount) if self.total_amount else 0,
            "payment_status": self.payment_status,
            "payment_method": self.payment_method,
            "payment_date": self.payment_date.isoformat() if self.payment_date else None,
            "description": self.description,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "patient_name": self.patient.full_name if self.patient else None,
        }
