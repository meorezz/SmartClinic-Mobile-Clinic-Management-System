from app import db


class Medicine(db.Model):
    __tablename__ = "medicines"

    medicine_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    registration_number = db.Column(db.String(50), nullable=True)
    generic_name = db.Column(db.String(1000), nullable=False)
    brand_name = db.Column(db.String(500), nullable=True)
    dosage_form = db.Column(db.String(100), nullable=True)
    strength = db.Column(db.String(200), nullable=True)
    packaging_description = db.Column(db.String(500), nullable=True)
    quantity = db.Column(db.Numeric(10, 2), nullable=True)
    retail_price = db.Column(db.Numeric(10, 2), nullable=True)
    is_active = db.Column(db.Boolean, nullable=False, default=True)

    prescriptions = db.relationship("Prescription", backref="medicine", lazy=True)

    def to_dict(self):
        return {
            "medicine_id": self.medicine_id,
            "registration_number": self.registration_number,
            "generic_name": self.generic_name,
            "brand_name": self.brand_name,
            "dosage_form": self.dosage_form,
            "strength": self.strength,
            "packaging_description": self.packaging_description,
            "quantity": float(self.quantity) if self.quantity is not None else None,
            "retail_price": float(self.retail_price) if self.retail_price is not None else None,
            "is_active": self.is_active,
        }
