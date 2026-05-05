from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt
from app import db
from app.models.appointment import Appointment
from app.models.doctor import Doctor
from app.services.notification_service import create_notification, notify_all_staff
from datetime import datetime

appointments_bp = Blueprint("appointments", __name__)


@appointments_bp.route("/", methods=["POST"])
@jwt_required()
def book_appointment():
    claims = get_jwt()
    if claims.get("role") != "Patient":
        return jsonify({"error": "Only patients can book appointments"}), 403
    if not claims.get("patient_id"):
        return jsonify({"error": "Unauthorized"}), 403

    data = request.get_json()
    for field in ["doctor_id", "appointment_date", "appointment_time"]:
        if not data.get(field):
            return jsonify({"error": f"{field} is required"}), 400

    doctor = Doctor.query.get(data["doctor_id"])
    if not doctor:
        return jsonify({"error": "Doctor not found"}), 404

    appt_date = datetime.strptime(data["appointment_date"], "%Y-%m-%d").date()
    appt_time = datetime.strptime(data["appointment_time"], "%H:%M").time()

    conflict = Appointment.query.filter_by(
        doctor_id=data["doctor_id"], appointment_date=appt_date, appointment_time=appt_time,
    ).filter(Appointment.status.in_(["Pending", "Confirmed"])).first()
    if conflict:
        return jsonify({"error": "This time slot is already booked"}), 409

    appointment = Appointment(
        patient_id=claims["patient_id"], doctor_id=data["doctor_id"],
        appointment_date=appt_date, appointment_time=appt_time, status="Pending",
        reason=data.get("reason"), notes=data.get("notes"),
    )
    db.session.add(appointment)
    db.session.flush()

    patient_name = appointment.patient.full_name if appointment.patient else "A patient"
    date_str = appt_date.strftime("%d %b %Y")
    time_str = appt_time.strftime("%I:%M %p")

    create_notification(
        user_id=doctor.user_id, title="New Appointment Booked",
        message=patient_name + " booked an appointment on " + date_str + " at " + time_str + ".",
        notif_type="appointment", related_id=appointment.appointment_id,
    )
    notify_all_staff(
        title="New Appointment Booked",
        message=patient_name + " booked with Dr. " + doctor.full_name + " on " + date_str + " at " + time_str + ".",
        notif_type="appointment", related_id=appointment.appointment_id,
    )
    db.session.commit()
    return jsonify({"message": "Appointment booked successfully", "appointment": appointment.to_dict()}), 201


@appointments_bp.route("/", methods=["GET"])
@jwt_required()
def get_appointments():
    claims = get_jwt()
    role = claims.get("role")
    if role == "Patient":
        if not claims.get("patient_id"):
            return jsonify({"error": "Unauthorized"}), 403
        appointments = Appointment.query.filter_by(patient_id=claims["patient_id"]).order_by(Appointment.appointment_date.desc()).all()
    elif role == "Doctor":
        if not claims.get("doctor_id"):
            return jsonify({"error": "Unauthorized"}), 403
        appointments = Appointment.query.filter_by(doctor_id=claims["doctor_id"]).order_by(Appointment.appointment_date.desc()).all()
    elif role in ["Staff", "Admin"]:
        appointments = Appointment.query.order_by(Appointment.appointment_date.desc()).all()
    else:
        return jsonify({"error": "Unauthorized"}), 403
    return jsonify([a.to_dict() for a in appointments]), 200


@appointments_bp.route("/<int:appointment_id>", methods=["GET"])
@jwt_required()
def get_appointment(appointment_id):
    appointment = Appointment.query.get_or_404(appointment_id)
    return jsonify(appointment.to_dict()), 200


@appointments_bp.route("/<int:appointment_id>", methods=["PUT"])
@jwt_required()
def update_appointment(appointment_id):
    claims = get_jwt()
    appointment = Appointment.query.get_or_404(appointment_id)
    if claims.get("role") == "Patient" and claims.get("patient_id") != appointment.patient_id:
        return jsonify({"error": "Unauthorized"}), 403

    data = request.get_json()
    old_status = appointment.status

    if data.get("status"):
        if data["status"] not in ["Pending", "Confirmed", "Cancelled", "Completed"]:
            return jsonify({"error": "Invalid status"}), 400
        appointment.status = data["status"]

    rescheduled = False
    if data.get("appointment_date"):
        appointment.appointment_date = datetime.strptime(data["appointment_date"], "%Y-%m-%d").date()
        rescheduled = True
    if data.get("appointment_time"):
        appointment.appointment_time = datetime.strptime(data["appointment_time"], "%H:%M").time()
        rescheduled = True
    if data.get("notes"):
        appointment.notes = data["notes"]
    if data.get("reason"):
        appointment.reason = data["reason"]

    db.session.flush()

    new_status = appointment.status
    patient_name = appointment.patient.full_name if appointment.patient else "Patient"
    doctor_name = appointment.doctor.full_name if appointment.doctor else "Doctor"
    date_str = appointment.appointment_date.strftime("%d %b %Y")
    time_str = appointment.appointment_time.strftime("%I:%M %p")
    patient_uid = appointment.patient.user_id if appointment.patient else None
    doctor_uid = appointment.doctor.user_id if appointment.doctor else None

    if new_status != old_status:
        if new_status == "Confirmed":
            if patient_uid:
                create_notification(user_id=patient_uid, title="Appointment Confirmed",
                    message="Your appointment with Dr. " + doctor_name + " on " + date_str + " at " + time_str + " has been confirmed.",
                    notif_type="appointment", related_id=appointment.appointment_id)
            if doctor_uid:
                create_notification(user_id=doctor_uid, title="Appointment Confirmed",
                    message="Appointment with " + patient_name + " on " + date_str + " at " + time_str + " confirmed.",
                    notif_type="appointment", related_id=appointment.appointment_id)
        elif new_status == "Cancelled":
            if patient_uid:
                create_notification(user_id=patient_uid, title="Appointment Cancelled",
                    message="Your appointment with Dr. " + doctor_name + " on " + date_str + " has been cancelled.",
                    notif_type="appointment", related_id=appointment.appointment_id)
            if doctor_uid:
                create_notification(user_id=doctor_uid, title="Appointment Cancelled",
                    message="Appointment with " + patient_name + " on " + date_str + " has been cancelled.",
                    notif_type="appointment", related_id=appointment.appointment_id)
        elif new_status == "Completed":
            if patient_uid:
                create_notification(user_id=patient_uid, title="Appointment Completed",
                    message="Your appointment with Dr. " + doctor_name + " on " + date_str + " has been marked completed.",
                    notif_type="appointment", related_id=appointment.appointment_id)

    if rescheduled and new_status == old_status:
        if patient_uid:
            create_notification(user_id=patient_uid, title="Appointment Rescheduled",
                message="Your appointment with Dr. " + doctor_name + " has been rescheduled to " + date_str + " at " + time_str + ".",
                notif_type="appointment", related_id=appointment.appointment_id)
        if doctor_uid:
            create_notification(user_id=doctor_uid, title="Appointment Rescheduled",
                message="Appointment with " + patient_name + " rescheduled to " + date_str + " at " + time_str + ".",
                notif_type="appointment", related_id=appointment.appointment_id)

    db.session.commit()
    return jsonify({"message": "Appointment updated", "appointment": appointment.to_dict()}), 200


@appointments_bp.route("/<int:appointment_id>/cancel", methods=["PUT"])
@jwt_required()
def cancel_appointment(appointment_id):
    claims = get_jwt()
    appointment = Appointment.query.get_or_404(appointment_id)
    if claims.get("role") == "Patient" and claims.get("patient_id") != appointment.patient_id:
        return jsonify({"error": "Unauthorized"}), 403

    appointment.status = "Cancelled"
    db.session.flush()

    patient_name = appointment.patient.full_name if appointment.patient else "Patient"
    doctor_name = appointment.doctor.full_name if appointment.doctor else "Doctor"
    date_str = appointment.appointment_date.strftime("%d %b %Y")
    patient_uid = appointment.patient.user_id if appointment.patient else None
    doctor_uid = appointment.doctor.user_id if appointment.doctor else None

    if patient_uid and claims.get("role") != "Patient":
        create_notification(user_id=patient_uid, title="Appointment Cancelled",
            message="Your appointment with Dr. " + doctor_name + " on " + date_str + " was cancelled by the clinic.",
            notif_type="appointment", related_id=appointment.appointment_id)

    if doctor_uid:
        who = patient_name if claims.get("role") == "Patient" else "the clinic"
        create_notification(user_id=doctor_uid, title="Appointment Cancelled",
            message="Appointment with " + patient_name + " on " + date_str + " was cancelled by " + who + ".",
            notif_type="appointment", related_id=appointment.appointment_id)

    if claims.get("role") == "Patient":
        notify_all_staff(title="Appointment Cancelled by Patient",
            message=patient_name + " cancelled their appointment with Dr. " + doctor_name + " on " + date_str + ".",
            notif_type="appointment", related_id=appointment.appointment_id)

    db.session.commit()
    return jsonify({"message": "Appointment cancelled", "appointment": appointment.to_dict()}), 200


@appointments_bp.route("/available-slots", methods=["GET"])
@jwt_required()
def get_available_slots():
    doctor_id = request.args.get("doctor_id")
    date_str = request.args.get("date")
    if not doctor_id or not date_str:
        return jsonify({"error": "doctor_id and date are required"}), 400

    appt_date = datetime.strptime(date_str, "%Y-%m-%d").date()
    booked = Appointment.query.filter_by(doctor_id=doctor_id, appointment_date=appt_date,
    ).filter(Appointment.status.in_(["Pending", "Confirmed"])).all()
    booked_times = [a.appointment_time.strftime("%H:%M") for a in booked]

    all_slots = []
    for hour in range(9, 17):
        for minute in [0, 30]:
            all_slots.append(f"{hour:02d}:{minute:02d}")

    available = [s for s in all_slots if s not in booked_times]
    return jsonify({"date": date_str, "doctor_id": doctor_id, "available_slots": available}), 200
