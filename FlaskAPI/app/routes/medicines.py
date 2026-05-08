from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from app.models.medicine import Medicine

medicines_bp = Blueprint("medicines", __name__)


@medicines_bp.route("/", methods=["GET"])
@jwt_required()
def get_medicines():
    try:
        search = request.args.get("search", "").strip()

        base = Medicine.query.filter_by(is_active=True)

        if search:
            starts = f"{search}%"
            medicines = (
                base.filter(
                    Medicine.generic_name.ilike(starts)
                )
                .order_by(Medicine.generic_name)
                .limit(100)
                .all()
            )
        else:
            medicines = []
        return jsonify([m.to_dict() for m in medicines]), 200

    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500


@medicines_bp.route("/<int:medicine_id>", methods=["GET"])
@jwt_required()
def get_medicine(medicine_id):
    medicine = Medicine.query.get_or_404(medicine_id)
    return jsonify(medicine.to_dict()), 200
