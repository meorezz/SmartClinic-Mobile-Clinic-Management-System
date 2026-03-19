from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app import db
from app.models.clinic_staff import ClinicStaff

staff_bp = Blueprint("staff", __name__)


@staff_bp.route("/", methods=["GET"])
@jwt_required()
def get_all_staff():
    """Get all clinic staff (admin access)."""
    identity = get_jwt_identity()
    if identity["role"] not in ["Staff", "Admin"]:
        return jsonify({"error": "Unauthorized"}), 403

    staff_list = ClinicStaff.query.all()
    return jsonify([s.to_dict() for s in staff_list]), 200


@staff_bp.route("/<int:staff_id>", methods=["GET"])
@jwt_required()
def get_staff(staff_id):
    """Get staff member by ID."""
    identity = get_jwt_identity()
    if identity["role"] not in ["Staff", "Admin"]:
        return jsonify({"error": "Unauthorized"}), 403

    staff = ClinicStaff.query.get_or_404(staff_id)
    return jsonify(staff.to_dict()), 200
