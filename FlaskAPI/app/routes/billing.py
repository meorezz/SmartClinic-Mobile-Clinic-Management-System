from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app import db
from app.models.billing import Billing
from app.models.appointment import Appointment
from datetime import datetime

billing_bp = Blueprint("billing", __name__)


@billing_bp.route("/", methods=["POST"])
@jwt_required()
def generate_bill():
    """FR8: Billing Generation - Allow clinic staff to generate bills."""
    identity = get_jwt_identity()
    if identity["role"] not in ["Staff", "Admin"]:
        return jsonify({"error": "Only clinic staff can generate bills"}), 403

    data = request.get_json()
    required = ["appointment_id", "total_amount"]
    for field in required:
        if not data.get(field):
            return jsonify({"error": f"{field} is required"}), 400

    appointment = Appointment.query.get(data["appointment_id"])
    if not appointment:
        return jsonify({"error": "Appointment not found"}), 404

    existing = Billing.query.filter_by(appointment_id=data["appointment_id"]).first()
    if existing:
        return jsonify({"error": "Bill already exists for this appointment"}), 409

    bill = Billing(
        appointment_id=data["appointment_id"],
        patient_id=appointment.patient_id,
        total_amount=data["total_amount"],
        description=data.get("description"),
        payment_status="Unpaid",
    )
    db.session.add(bill)
    db.session.commit()

    return jsonify({"message": "Bill generated", "billing": bill.to_dict()}), 201


@billing_bp.route("/<int:billing_id>/pay", methods=["PUT"])
@jwt_required()
def make_payment(billing_id):
    """FR9: Online Payment - Allow patients to make online payments."""
    identity = get_jwt_identity()
    bill = Billing.query.get_or_404(billing_id)

    # Patients can only pay their own bills
    if identity["role"] == "Patient" and identity.get("patient_id") != bill.patient_id:
        return jsonify({"error": "Unauthorized"}), 403

    data = request.get_json()
    if not data.get("payment_method"):
        return jsonify({"error": "payment_method is required"}), 400

    valid_methods = ["DuitNow QR", "Touch N Go", "Cash", "Card"]
    if data["payment_method"] not in valid_methods:
        return jsonify({"error": f"Invalid payment method. Use: {', '.join(valid_methods)}"}), 400

    bill.payment_status = "Paid"
    bill.payment_method = data["payment_method"]
    bill.payment_date = datetime.utcnow()
    db.session.commit()

    return jsonify({"message": "Payment successful", "billing": bill.to_dict()}), 200


@billing_bp.route("/patient/<int:patient_id>", methods=["GET"])
@jwt_required()
def get_patient_bills(patient_id):
    """Get all bills for a patient."""
    identity = get_jwt_identity()
    if identity["role"] == "Patient" and identity.get("patient_id") != patient_id:
        return jsonify({"error": "Unauthorized"}), 403

    bills = Billing.query.filter_by(patient_id=patient_id).order_by(
        Billing.created_at.desc()
    ).all()
    return jsonify([b.to_dict() for b in bills]), 200


@billing_bp.route("/<int:billing_id>", methods=["GET"])
@jwt_required()
def get_bill(billing_id):
    """Get a specific bill."""
    bill = Billing.query.get_or_404(billing_id)

    identity = get_jwt_identity()
    if identity["role"] == "Patient" and identity.get("patient_id") != bill.patient_id:
        return jsonify({"error": "Unauthorized"}), 403

    return jsonify(bill.to_dict()), 200


@billing_bp.route("/", methods=["GET"])
@jwt_required()
def get_all_bills():
    """Get all bills (staff/admin only)."""
    identity = get_jwt_identity()
    if identity["role"] not in ["Staff", "Admin"]:
        return jsonify({"error": "Unauthorized"}), 403

    bills = Billing.query.order_by(Billing.created_at.desc()).all()
    return jsonify([b.to_dict() for b in bills]), 200
