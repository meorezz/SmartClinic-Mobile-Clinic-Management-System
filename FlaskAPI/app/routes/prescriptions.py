from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app import db
from app.models.prescription import Prescription
from app.models.medical_record import MedicalRecord
from datetime import datetime

prescriptions_bp = Blueprint("prescriptions", __name__)


@prescriptions_bp.route("/", methods=["POST"])
@jwt_required()
def create_prescription():
    """FR7: Prescription Management - Allow doctors to create digital prescriptions."""
    identity = get_jwt_identity()
    if identity["role"] != "Doctor":
        return jsonify({"error": "Only doctors can create prescriptions"}), 403

    data = request.get_json()
    required = ["record_id", "medication_name", "dosage", "frequency"]
    for field in required:
        if not data.get(field):
            return jsonify({"error": f"{field} is required"}), 400

    record = MedicalRecord.query.get(data["record_id"])
    if not record:
        return jsonify({"error": "Medical record not found"}), 404

    prescription = Prescription(
        record_id=data["record_id"],
        doctor_id=identity["doctor_id"],
        medication_name=data["medication_name"],
        dosage=data["dosage"],
        frequency=data["frequency"],
        duration=data.get("duration"),
        instructions=data.get("instructions"),
        date_issued=datetime.utcnow().date(),
    )
    db.session.add(prescription)
    db.session.commit()

    return jsonify({
        "message": "Prescription created",
        "prescription": prescription.to_dict(),
    }), 201


@prescriptions_bp.route("/record/<int:record_id>", methods=["GET"])
@jwt_required()
def get_prescriptions_by_record(record_id):
    """Get all prescriptions for a medical record."""
    prescriptions = Prescription.query.filter_by(record_id=record_id).all()
    return jsonify([p.to_dict() for p in prescriptions]), 200


@prescriptions_bp.route("/patient/<int:patient_id>", methods=["GET"])
@jwt_required()
def get_patient_prescriptions(patient_id):
    """FR10 (View Prescription): Get all prescriptions for a patient."""
    identity = get_jwt_identity()
    if identity["role"] == "Patient" and identity.get("patient_id") != patient_id:
        return jsonify({"error": "Unauthorized"}), 403

    prescriptions = (
        Prescription.query
        .join(MedicalRecord)
        .filter(MedicalRecord.patient_id == patient_id)
        .order_by(Prescription.date_issued.desc())
        .all()
    )
    return jsonify([p.to_dict() for p in prescriptions]), 200


@prescriptions_bp.route("/<int:prescription_id>", methods=["GET"])
@jwt_required()
def get_prescription(prescription_id):
    """Get a specific prescription."""
    prescription = Prescription.query.get_or_404(prescription_id)
    return jsonify(prescription.to_dict()), 200
