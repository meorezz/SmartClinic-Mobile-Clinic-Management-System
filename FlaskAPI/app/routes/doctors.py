from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app import db
from app.models.doctor import Doctor

doctors_bp = Blueprint("doctors", __name__)


@doctors_bp.route("/", methods=["GET"])
@jwt_required()
def get_all_doctors():
    """Get all doctors (available for appointment booking)."""
    doctors = Doctor.query.all()
    return jsonify([d.to_dict() for d in doctors]), 200


@doctors_bp.route("/<int:doctor_id>", methods=["GET"])
@jwt_required()
def get_doctor(doctor_id):
    """Get doctor by ID."""
    doctor = Doctor.query.get_or_404(doctor_id)
    return jsonify(doctor.to_dict()), 200


@doctors_bp.route("/<int:doctor_id>", methods=["PUT"])
@jwt_required()
def update_doctor(doctor_id):
    """Update doctor details."""
    identity = get_jwt_identity()
    if identity["role"] == "Doctor" and identity.get("doctor_id") != doctor_id:
        return jsonify({"error": "Unauthorized"}), 403
    if identity["role"] not in ["Doctor", "Admin"]:
        return jsonify({"error": "Unauthorized"}), 403

    doctor = Doctor.query.get_or_404(doctor_id)
    data = request.get_json()

    if data.get("full_name"):
        doctor.full_name = data["full_name"]
    if data.get("specialization"):
        doctor.specialization = data["specialization"]

    db.session.commit()
    return jsonify({"message": "Doctor updated", "doctor": doctor.to_dict()}), 200
