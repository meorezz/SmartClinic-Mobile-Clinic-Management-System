from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt
from app import db
from app.models.medical_record import MedicalRecord
from app.models.appointment import Appointment
from app.services.notification_service import create_notification

medical_records_bp = Blueprint("medical_records", __name__)


@medical_records_bp.route("/", methods=["POST"])
@jwt_required()
def create_medical_record():
    claims = get_jwt()
    if claims.get("role") != "Doctor":
        return jsonify({"error": "Only doctors can create medical records"}), 403

    data = request.get_json()
    for field in ["patient_id", "appointment_id", "diagnosis"]:
        if not data.get(field):
            return jsonify({"error": f"{field} is required"}), 400

    appointment = Appointment.query.get(data["appointment_id"])
    if not appointment:
        return jsonify({"error": "Appointment not found"}), 404
    if appointment.doctor_id != claims.get("doctor_id"):
        return jsonify({"error": "This appointment is not assigned to you"}), 403

    record = MedicalRecord(
        patient_id=data["patient_id"],
        appointment_id=data["appointment_id"],
        symptoms=data.get("symptoms"),
        diagnosis=data["diagnosis"],
        treatment=data.get("treatment"),
    )
    db.session.add(record)
    appointment.status = "Completed"
    db.session.flush()

    patient_uid = record.patient.user_id if record.patient else None
    doctor_name = appointment.doctor.full_name if appointment.doctor else "Your doctor"

    if patient_uid:
        create_notification(
            user_id=patient_uid, title="Consultation Record Added",
            message="Dr. " + doctor_name + " has added your consultation record. Diagnosis: " + data["diagnosis"] + ".",
            notif_type="medical_record", related_id=record.record_id,
        )

    db.session.commit()
    return jsonify({"message": "Medical record created", "record": record.to_dict()}), 201


@medical_records_bp.route("/patient/<int:patient_id>", methods=["GET"])
@jwt_required()
def get_patient_records(patient_id):
    claims = get_jwt()
    if claims.get("role") == "Patient" and claims.get("patient_id") != patient_id:
        return jsonify({"error": "Unauthorized"}), 403
    records = MedicalRecord.query.filter_by(patient_id=patient_id).order_by(MedicalRecord.created_at.desc()).all()
    return jsonify([r.to_dict() for r in records]), 200


@medical_records_bp.route("/<int:record_id>", methods=["GET"])
@jwt_required()
def get_medical_record(record_id):
    record = MedicalRecord.query.get_or_404(record_id)
    claims = get_jwt()
    if claims.get("role") == "Patient" and claims.get("patient_id") != record.patient_id:
        return jsonify({"error": "Unauthorized"}), 403
    result = record.to_dict()
    result["prescriptions"] = [p.to_dict() for p in record.prescriptions]
    return jsonify(result), 200


@medical_records_bp.route("/<int:record_id>", methods=["PUT"])
@jwt_required()
def update_medical_record(record_id):
    claims = get_jwt()
    if claims.get("role") != "Doctor":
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
