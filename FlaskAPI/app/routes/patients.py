from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app import db
from app.models.patient import Patient

patients_bp = Blueprint("patients", __name__)


@patients_bp.route("/", methods=["GET"])
@jwt_required()
def get_all_patients():
    """Get all patients (staff/doctor/admin access)."""
    identity = get_jwt_identity()
    if identity["role"] not in ["Doctor", "Staff", "Admin"]:
        return jsonify({"error": "Unauthorized"}), 403

    patients = Patient.query.all()
    return jsonify([p.to_dict() for p in patients]), 200


@patients_bp.route("/<int:patient_id>", methods=["GET"])
@jwt_required()
def get_patient(patient_id):
    """Get patient by ID."""
    identity = get_jwt_identity()
    # Patients can only view their own profile
    if identity["role"] == "Patient" and identity.get("patient_id") != patient_id:
        return jsonify({"error": "Unauthorized"}), 403

    patient = Patient.query.get_or_404(patient_id)
    return jsonify(patient.to_dict()), 200


@patients_bp.route("/<int:patient_id>", methods=["PUT"])
@jwt_required()
def update_patient(patient_id):
    """Update patient details."""
    identity = get_jwt_identity()
    if identity["role"] == "Patient" and identity.get("patient_id") != patient_id:
        return jsonify({"error": "Unauthorized"}), 403

    patient = Patient.query.get_or_404(patient_id)
    data = request.get_json()

    if data.get("full_name"):
        patient.full_name = data["full_name"]
    if data.get("gender"):
        patient.gender = data["gender"]
    if data.get("address"):
        patient.address = data["address"]

    db.session.commit()
    return jsonify({"message": "Patient updated", "patient": patient.to_dict()}), 200
