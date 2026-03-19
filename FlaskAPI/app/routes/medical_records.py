from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app import db
from app.models.medical_record import MedicalRecord
from app.models.appointment import Appointment

medical_records_bp = Blueprint("medical_records", __name__)


@medical_records_bp.route("/", methods=["POST"])
@jwt_required()
def create_medical_record():
    """FR6: Consultation Recording - Allow doctors to record consultation details."""
    identity = get_jwt_identity()
    if identity["role"] != "Doctor":
        return jsonify({"error": "Only doctors can create medical records"}), 403

    data = request.get_json()
    required = ["patient_id", "appointment_id", "diagnosis"]
    for field in required:
        if not data.get(field):
            return jsonify({"error": f"{field} is required"}), 400

    # Verify the appointment exists and belongs to this doctor
    appointment = Appointment.query.get(data["appointment_id"])
    if not appointment:
        return jsonify({"error": "Appointment not found"}), 404
    if appointment.doctor_id != identity.get("doctor_id"):
        return jsonify({"error": "This appointment is not assigned to you"}), 403

    record = MedicalRecord(
        patient_id=data["patient_id"],
        appointment_id=data["appointment_id"],
        symptoms=data.get("symptoms"),
        diagnosis=data["diagnosis"],
        treatment=data.get("treatment"),
    )
    db.session.add(record)

    # Mark appointment as completed
    appointment.status = "Completed"
    db.session.commit()

    return jsonify({
        "message": "Medical record created",
        "record": record.to_dict(),
    }), 201


@medical_records_bp.route("/patient/<int:patient_id>", methods=["GET"])
@jwt_required()
def get_patient_records(patient_id):
    """View medical history for a patient."""
    identity = get_jwt_identity()

    # Patients can only view their own records
    if identity["role"] == "Patient" and identity.get("patient_id") != patient_id:
        return jsonify({"error": "Unauthorized"}), 403

    records = MedicalRecord.query.filter_by(patient_id=patient_id).order_by(
        MedicalRecord.created_at.desc()
    ).all()

    return jsonify([r.to_dict() for r in records]), 200


@medical_records_bp.route("/<int:record_id>", methods=["GET"])
@jwt_required()
def get_medical_record(record_id):
    """Get a specific medical record."""
    record = MedicalRecord.query.get_or_404(record_id)

    identity = get_jwt_identity()
    if identity["role"] == "Patient" and identity.get("patient_id") != record.patient_id:
        return jsonify({"error": "Unauthorized"}), 403

    result = record.to_dict()
    result["prescriptions"] = [p.to_dict() for p in record.prescriptions]
    return jsonify(result), 200


@medical_records_bp.route("/<int:record_id>", methods=["PUT"])
@jwt_required()
def update_medical_record(record_id):
    """Update a medical record (doctor only)."""
    identity = get_jwt_identity()
    if identity["role"] != "Doctor":
        return jsonify({"error": "Only doctors can update medical records"}), 403

    record = MedicalRecord.query.get_or_404(record_id)
    data = request.get_json()

    if data.get("symptoms"):
        record.symptoms = data["symptoms"]
    if data.get("diagnosis"):
        record.diagnosis = data["diagnosis"]
    if data.get("treatment"):
        record.treatment = data["treatment"]

    db.session.commit()
    return jsonify({"message": "Record updated", "record": record.to_dict()}), 200
