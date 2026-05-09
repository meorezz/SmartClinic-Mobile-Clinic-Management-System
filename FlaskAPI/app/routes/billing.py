from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt
from app import db
from app.models.billing import Billing
from app.models.appointment import Appointment
from app.services.notification_service import create_notification, notify_all_staff
from datetime import datetime

billing_bp = Blueprint("billing", __name__)


@billing_bp.route("/", methods=["POST"])
@jwt_required()
def generate_bill():
    claims = get_jwt()
    # Doctors auto-create bills (amount=0) at end of consultation; Staff create manually
    if claims.get("role") not in ["Staff", "Admin", "Doctor"]:
        return jsonify({"error": "Unauthorized"}), 403

    data = request.get_json()
    if not data.get("appointment_id"):
        return jsonify({"error": "appointment_id is required"}), 400

    # Doctors auto-generate with amount 0; staff must supply an amount
    if claims.get("role") in ["Staff", "Admin"] and not data.get("total_amount"):
        return jsonify({"error": "total_amount is required"}), 400

    appointment = Appointment.query.get(data["appointment_id"])
    if not appointment:
        return jsonify({"error": "Appointment not found"}), 404

    existing = Billing.query.filter_by(appointment_id=data["appointment_id"]).first()
    if existing:
        return jsonify({"error": "Bill already exists for this appointment"}), 409

    bill = Billing(
        appointment_id=data["appointment_id"],
        patient_id=appointment.patient_id,
        total_amount=data.get("total_amount") or 0,
        description=data.get("description"),
        payment_status="Unpaid",
    )
    db.session.add(bill)
    db.session.flush()

    patient_uid = appointment.patient.user_id if appointment.patient else None
    doctor_name = appointment.doctor.full_name if appointment.doctor else "Doctor"
    amount = float(bill.total_amount)

    # Notify patient only when a real amount is set
    if patient_uid and amount > 0:
        create_notification(
            user_id=patient_uid, title="New Bill Generated",
            message=f"A bill of RM {amount:.2f} has been generated for your appointment with Dr. {doctor_name}. Please make payment.",
            notif_type="billing", related_id=bill.billing_id,
        )

    # Notify all staff whenever a bill is created (auto or manual)
    notify_all_staff(
        title="New Bill Pending",
        message=f"A bill has been created for {appointment.patient.full_name if appointment.patient else 'a patient'} (Appointment #{data['appointment_id']}). Please set the amount and collect payment.",
        notif_type="billing", related_id=bill.billing_id,
    )

    db.session.commit()
    return jsonify({"message": "Bill generated", "billing": bill.to_dict()}), 201


@billing_bp.route("/<int:billing_id>/update", methods=["PUT"])
@jwt_required()
def update_bill(billing_id):
    claims = get_jwt()
    if claims.get("role") not in ["Staff", "Admin"]:
        return jsonify({"error": "Only clinic staff can update bills"}), 403

    bill = Billing.query.get_or_404(billing_id)
    data = request.get_json()

    consultation_fee = float(data.get("consultation_fee", 0))
    medicine_total   = float(data.get("medicine_total", float(bill.total_amount)))
    SST_RATE         = 0.06

    subtotal         = consultation_fee + medicine_total
    sst_amount       = subtotal * SST_RATE
    total            = subtotal + sst_amount

    bill.total_amount = round(total, 2)

    # Rebuild description with full breakdown
    existing_desc = data.get("description", bill.description or "")
    breakdown = (
        f"\n--- Fee Breakdown ---"
        f"\nConsultation Fee : RM {consultation_fee:.2f}"
        f"\nMedicine Total   : RM {medicine_total:.2f}"
        f"\nSST (6%)         : RM {sst_amount:.2f}"
        f"\nTotal            : RM {total:.2f}"
    )
    # Replace any old breakdown block if present
    base_desc = existing_desc.split("\n--- Fee Breakdown ---")[0].strip()
    bill.description = base_desc + breakdown

    db.session.commit()

    patient_uid = bill.patient.user_id if bill.patient else None
    if patient_uid:
        create_notification(
            user_id=patient_uid, title="Bill Ready",
            message=f"Your bill of RM {total:.2f} is ready (incl. 6% SST). Please proceed to the payment counter.",
            notif_type="billing", related_id=bill.billing_id,
        )

    return jsonify({"message": "Bill updated", "billing": bill.to_dict()}), 200


@billing_bp.route("/<int:billing_id>/pay", methods=["PUT"])
@jwt_required()
def make_payment(billing_id):
    claims = get_jwt()
    bill = Billing.query.get_or_404(billing_id)
    if claims.get("role") == "Patient" and claims.get("patient_id") != bill.patient_id:
        return jsonify({"error": "Unauthorized"}), 403

    data = request.get_json()
    if not data.get("payment_method"):
        return jsonify({"error": "payment_method is required"}), 400

    valid_methods = ["DuitNow QR", "Touch N Go", "Cash", "Card"]
    if data["payment_method"] not in valid_methods:
        return jsonify({"error": "Invalid payment method. Use: " + ", ".join(valid_methods)}), 400

    bill.payment_status = "Paid"
    bill.payment_method = data["payment_method"]
    bill.payment_date = datetime.utcnow()
    db.session.flush()

    patient_name = bill.patient.full_name if bill.patient else "Patient"
    amount = float(bill.total_amount)
    patient_uid = bill.patient.user_id if bill.patient else None
    method = data["payment_method"]

    if patient_uid:
        create_notification(
            user_id=patient_uid, title="Payment Successful",
            message="Your payment of RM " + f"{amount:.2f}" + " via " + method + " has been received. Thank you!",
            notif_type="billing", related_id=bill.billing_id,
        )

    notify_all_staff(
        title="Payment Received",
        message=patient_name + " paid RM " + f"{amount:.2f}" + " via " + method + " (Bill #" + str(bill.billing_id) + ").",
        notif_type="billing", related_id=bill.billing_id,
    )

    db.session.commit()
    return jsonify({"message": "Payment successful", "billing": bill.to_dict()}), 200


@billing_bp.route("/patient/<int:patient_id>", methods=["GET"])
@jwt_required()
def get_patient_bills(patient_id):
    claims = get_jwt()
    if claims.get("role") == "Patient" and claims.get("patient_id") != patient_id:
        return jsonify({"error": "Unauthorized"}), 403
    bills = Billing.query.filter_by(patient_id=patient_id).order_by(Billing.created_at.desc()).all()
    return jsonify([b.to_dict() for b in bills]), 200


@billing_bp.route("/<int:billing_id>", methods=["GET"])
@jwt_required()
def get_bill(billing_id):
    bill = Billing.query.get_or_404(billing_id)
    claims = get_jwt()
    if claims.get("role") == "Patient" and claims.get("patient_id") != bill.patient_id:
        return jsonify({"error": "Unauthorized"}), 403
    return jsonify(bill.to_dict()), 200


@billing_bp.route("/", methods=["GET"])
@jwt_required()
def get_all_bills():
    claims = get_jwt()
    if claims.get("role") not in ["Staff", "Admin"]:
        return jsonify({"error": "Unauthorized"}), 403
    bills = Billing.query.order_by(Billing.created_at.desc()).all()
    return jsonify([b.to_dict() for b in bills]), 200
