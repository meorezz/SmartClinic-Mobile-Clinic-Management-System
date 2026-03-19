from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app import db
from app.models.appointment import Appointment
from app.models.billing import Billing
from app.models.patient import Patient
from app.models.medical_record import MedicalRecord
from datetime import datetime, timedelta
from sqlalchemy import func

reports_bp = Blueprint("reports", __name__)


@reports_bp.route("/appointment-summary", methods=["GET"])
@jwt_required()
def appointment_summary():
    """FR11: Report Generation - Appointment summary report."""
    identity = get_jwt_identity()
    if identity["role"] not in ["Staff", "Admin"]:
        return jsonify({"error": "Unauthorized"}), 403

    start_date = request.args.get("start_date")
    end_date = request.args.get("end_date")

    query = Appointment.query
    if start_date:
        query = query.filter(Appointment.appointment_date >= datetime.strptime(start_date, "%Y-%m-%d").date())
    if end_date:
        query = query.filter(Appointment.appointment_date <= datetime.strptime(end_date, "%Y-%m-%d").date())

    appointments = query.all()

    total = len(appointments)
    by_status = {}
    for a in appointments:
        by_status[a.status] = by_status.get(a.status, 0) + 1

    return jsonify({
        "report_type": "appointment_summary",
        "total_appointments": total,
        "by_status": by_status,
        "start_date": start_date,
        "end_date": end_date,
        "generated_at": datetime.utcnow().isoformat(),
    }), 200


@reports_bp.route("/revenue", methods=["GET"])
@jwt_required()
def revenue_report():
    """Revenue/payment report for clinic staff."""
    identity = get_jwt_identity()
    if identity["role"] not in ["Staff", "Admin"]:
        return jsonify({"error": "Unauthorized"}), 403

    start_date = request.args.get("start_date")
    end_date = request.args.get("end_date")

    query = Billing.query
    if start_date:
        query = query.filter(Billing.created_at >= datetime.strptime(start_date, "%Y-%m-%d"))
    if end_date:
        query = query.filter(Billing.created_at <= datetime.strptime(end_date, "%Y-%m-%d") + timedelta(days=1))

    bills = query.all()

    total_revenue = sum(float(b.total_amount) for b in bills if b.payment_status == "Paid")
    total_unpaid = sum(float(b.total_amount) for b in bills if b.payment_status == "Unpaid")

    by_method = {}
    for b in bills:
        if b.payment_status == "Paid" and b.payment_method:
            by_method[b.payment_method] = by_method.get(b.payment_method, 0) + float(b.total_amount)

    return jsonify({
        "report_type": "revenue",
        "total_revenue": total_revenue,
        "total_unpaid": total_unpaid,
        "total_bills": len(bills),
        "by_payment_method": by_method,
        "start_date": start_date,
        "end_date": end_date,
        "generated_at": datetime.utcnow().isoformat(),
    }), 200


@reports_bp.route("/patient-visits", methods=["GET"])
@jwt_required()
def patient_visits_report():
    """Patient visits report."""
    identity = get_jwt_identity()
    if identity["role"] not in ["Staff", "Admin"]:
        return jsonify({"error": "Unauthorized"}), 403

    start_date = request.args.get("start_date")
    end_date = request.args.get("end_date")

    query = db.session.query(
        Patient.patient_id,
        Patient.full_name,
        func.count(Appointment.appointment_id).label("visit_count"),
    ).join(Appointment).filter(Appointment.status == "Completed")

    if start_date:
        query = query.filter(Appointment.appointment_date >= datetime.strptime(start_date, "%Y-%m-%d").date())
    if end_date:
        query = query.filter(Appointment.appointment_date <= datetime.strptime(end_date, "%Y-%m-%d").date())

    results = query.group_by(Patient.patient_id, Patient.full_name).all()

    visits = [
        {"patient_id": r.patient_id, "full_name": r.full_name, "visit_count": r.visit_count}
        for r in results
    ]

    return jsonify({
        "report_type": "patient_visits",
        "total_patients": len(visits),
        "visits": visits,
        "start_date": start_date,
        "end_date": end_date,
        "generated_at": datetime.utcnow().isoformat(),
    }), 200
