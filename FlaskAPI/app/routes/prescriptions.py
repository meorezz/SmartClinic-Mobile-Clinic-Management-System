from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt
from app import db
from app.models.prescription import Prescription
from app.models.medicine import Medicine
from app.models.medical_record import MedicalRecord
from app.services.notification_service import create_notification
from datetime import datetime

prescriptions_bp = Blueprint("prescriptions", __name__)


@prescriptions_bp.route("/", methods=["POST"])
@jwt_required()
def create_prescription():
    claims = get_jwt()
    if claims.get("role") != "Doctor":
        return jsonify({"error": "Only doctors can create prescriptions"}), 403

    data = request.get_json()
    for field in ["record_id", "medicine_id", "dosage", "frequency"]:
        if not data.get(field):
            return jsonify({"error": f"{field} is required"}), 400

    record = MedicalRecord.query.get(data["record_id"])
    if not record:
        return jsonify({"error": "Medical record not found"}), 404

    medicine = Medicine.query.get(data["medicine_id"])
    if not medicine:
        return jsonify({"error": "Medicine not found"}), 404

    prescription = Prescription(
        record_id=data["record_id"],
        doctor_id=claims["doctor_id"],
        medicine_id=data["medicine_id"],
        dosage=data["dosage"],
        frequency=data["frequency"],
        duration=data.get("duration"),
        instructions=data.get("instructions"),
        date_issued=datetime.utcnow().date(),
    )
    db.session.add(prescription)
    db.session.flush()

    patient_uid = record.patient.user_id if record.patient else None
    doctor_name = prescription.doctor.full_name if prescription.doctor else "Your doctor"
    med_label = f"{medicine.generic_name} {medicine.strength or ''}".strip()

    if patient_uid:
        create_notification(
            user_id=patient_uid,
            title="New Prescription Issued",
            message=f"Dr. {doctor_name} has issued a prescription for {med_label} ({data['dosage']}, {data['frequency']}).",
            notif_type="prescription",
            related_id=prescription.prescription_id,
        )

    db.session.commit()
    return jsonify({"message": "Prescription created", "prescription": prescription.to_dict()}), 201


@prescriptions_bp.route("/record/<int:record_id>", methods=["GET"])
@jwt_required()
def get_prescriptions_by_record(record_id):
    prescriptions = Prescription.query.filter_by(record_id=record_id).all()
    return jsonify([p.to_dict() for p in prescriptions]), 200


@prescriptions_bp.route("/patient/<int:patient_id>", methods=["GET"])
@jwt_required()
def get_patient_prescriptions(patient_id):
    claims = get_jwt()
    if claims.get("role") == "Patient" and claims.get("patient_id") != patient_id:
        return jsonify({"error": "Unauthorized"}), 403
    prescriptions = (
        Prescription.query.join(MedicalRecord)
        .filter(MedicalRecord.patient_id == patient_id)
        .order_by(Prescription.date_issued.desc())
        .all()
    )
    return jsonify([p.to_dict() for p in prescriptions]), 200


@prescriptions_bp.route("/<int:prescription_id>", methods=["GET"])
@jwt_required()
def get_prescription(prescription_id):
    prescription = Prescription.query.get_or_404(prescription_id)
    return jsonify(prescription.to_dict()), 200
