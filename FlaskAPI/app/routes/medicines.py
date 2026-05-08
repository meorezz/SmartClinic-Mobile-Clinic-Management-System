from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from app.models.medicine import Medicine

medicines_bp = Blueprint("medicines", __name__)


@medicines_bp.route("/", methods=["GET"])
@jwt_required()
def get_medicines():
    search = request.args.get("search", "").strip()
    query = Medicine.query.filter_by(is_active=True)

    if search:
        like = f"%{search}%"
        query = query.filter(
            Medicine.generic_name.ilike(like) | Medicine.brand_name.ilike(like)
        )

    medicines = query.order_by(Medicine.generic_name).limit(50).all()
    return jsonify([m.to_dict() for m in medicines]), 200


@medicines_bp.route("/<int:medicine_id>", methods=["GET"])
@jwt_required()
def get_medicine(medicine_id):
    medicine = Medicine.query.get_or_404(medicine_id)
    return jsonify(medicine.to_dict()), 200
