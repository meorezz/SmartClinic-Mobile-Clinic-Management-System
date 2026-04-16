from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt
from app import db
from app.models.appointment import Appointment
from app.models.doctor import Doctor
from datetime import datetime

appointments_bp = Blueprint("appointments", __name__)


@appointments_bp.route("/", methods=["POST"])
@jwt_required()
def book_appointment():
    """FR3: Appointment Booking - Allow patients to book appointments online."""
    claims = get_jwt()
    if claims.get("role") != "Patient":
        return jsonify({"error": "Only patients can book appointments"}), 403
    if not claims.get("patient_id"):
        return jsonify({"error": "Unauthorized"}), 403

    data = request.get_json()
    required = ["doctor_id", "appointment_date", "appointment_time"]
    for field in required:
        if not data.get(field):
            return jsonify({"error": f"{field} is required"}), 400

    doctor = Doctor.query.get(data["doctor_id"])
    if not doctor:
        return jsonify({"error": "Doctor not found"}), 404

    appt_date = datetime.strptime(data["appointment_date"], "%Y-%m-%d").date()
    appt_time = datetime.strptime(data["appointment_time"], "%H:%M").time()

    # Check for conflicting appointments
    conflict = Appointment.query.filter_by(
        doctor_id=data["doctor_id"],
        appointment_date=appt_date,
        appointment_time=appt_time,
    ).filter(Appointment.status.in_(["Pending", "Confirmed"])).first()

    if conflict:
        return jsonify({"error": "This time slot is already booked"}), 409

    appointment = Appointment(
        patient_id=claims["patient_id"],
        doctor_id=data["doctor_id"],
        appointment_date=appt_date,
        appointment_time=appt_time,
        status="Pending",
        reason=data.get("reason"),
        notes=data.get("notes"),
    )
    db.session.add(appointment)
    db.session.commit()

    return jsonify({
        "message": "Appointment booked successfully",
        "appointment": appointment.to_dict(),
    }), 201


@appointments_bp.route("/", methods=["GET"])
@jwt_required()
def get_appointments():
    """FR4: View Appointments - Allow patients and doctors to view schedules."""
    claims = get_jwt()
    role = claims.get("role")

    if role == "Patient":
        if not claims.get("patient_id"):
            return jsonify({"error": "Unauthorized"}), 403
        appointments = Appointment.query.filter_by(patient_id=claims["patient_id"]).order_by(
            Appointment.appointment_date.desc()
        ).all()
    elif role == "Doctor":
        if not claims.get("doctor_id"):
            return jsonify({"error": "Unauthorized"}), 403
        appointments = Appointment.query.filter_by(doctor_id=claims["doctor_id"]).order_by(
            Appointment.appointment_date.desc()
        ).all()
    elif role in ["Staff", "Admin"]:
        appointments = Appointment.query.order_by(Appointment.appointment_date.desc()).all()
    else:
        return jsonify({"error": "Unauthorized"}), 403

    return jsonify([a.to_dict() for a in appointments]), 200


@appointments_bp.route("/<int:appointment_id>", methods=["GET"])
@jwt_required()
def get_appointment(appointment_id):
    """Get a specific appointment."""
    appointment = Appointment.query.get_or_404(appointment_id)
    return jsonify(appointment.to_dict()), 200


@appointments_bp.route("/<int:appointment_id>", methods=["PUT"])
@jwt_required()
def update_appointment(appointment_id):
    """FR5: Appointment Management - Allow clinic staff to manage/update appointments."""
    claims = get_jwt()
    appointment = Appointment.query.get_or_404(appointment_id)

    # Staff/Admin can update any appointment; patients can only cancel their own
    if claims.get("role") == "Patient":
        if claims.get("patient_id") != appointment.patient_id:
            return jsonify({"error": "Unauthorized"}), 403

    data = request.get_json()

    if data.get("status"):
        if data["status"] not in ["Pending", "Confirmed", "Cancelled", "Completed"]:
            return jsonify({"error": "Invalid status"}), 400
        appointment.status = data["status"]

    if data.get("appointment_date"):
        appointment.appointment_date = datetime.strptime(data["appointment_date"], "%Y-%m-%d").date()
    if data.get("appointment_time"):
        appointment.appointment_time = datetime.strptime(data["appointment_time"], "%H:%M").time()
    if data.get("notes"):
        appointment.notes = data["notes"]
    if data.get("reason"):
        appointment.reason = data["reason"]

    db.session.commit()
    return jsonify({"message": "Appointment updated", "appointment": appointment.to_dict()}), 200


@appointments_bp.route("/<int:appointment_id>/cancel", methods=["PUT"])
@jwt_required()
def cancel_appointment(appointment_id):
    """Cancel an appointment."""
    claims = get_jwt()
    appointment = Appointment.query.get_or_404(appointment_id)

    if claims.get("role") == "Patient" and claims.get("patient_id") != appointment.patient_id:
        return jsonify({"error": "Unauthorized"}), 403

    appointment.status = "Cancelled"
    db.session.commit()
    return jsonify({"message": "Appointment cancelled", "appointment": appointment.to_dict()}), 200


@appointments_bp.route("/available-slots", methods=["GET"])
@jwt_required()
def get_available_slots():
    """Get available appointment slots for a specific doctor and date."""
    doctor_id = request.args.get("doctor_id")
    date_str = request.args.get("date")

    if not doctor_id or not date_str:
        return jsonify({"error": "doctor_id and date are required"}), 400

    appt_date = datetime.strptime(date_str, "%Y-%m-%d").date()

    booked = Appointment.query.filter_by(
        doctor_id=doctor_id,
        appointment_date=appt_date,
    ).filter(Appointment.status.in_(["Pending", "Confirmed"])).all()

    booked_times = [a.appointment_time.strftime("%H:%M") for a in booked]

    # Generate slots from 09:00 to 17:00 (30-min intervals)
    all_slots = []
    for hour in range(9, 17):
        for minute in [0, 30]:
            slot = f"{hour:02d}:{minute:02d}"
            all_slots.append(slot)

    available = [s for s in all_slots if s not in booked_times]
    return jsonify({"date": date_str, "doctor_id": doctor_id, "available_slots": available}), 200
