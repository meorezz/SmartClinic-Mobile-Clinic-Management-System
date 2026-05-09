from flask import Blueprint, request, jsonify
from flask_jwt_extended import create_access_token, jwt_required, get_jwt_identity, get_jwt
from app import db
from app.models.user import User
from app.models.patient import Patient
from app.models.doctor import Doctor
from app.models.clinic_staff import ClinicStaff
from datetime import datetime

auth_bp = Blueprint("auth", __name__)


@auth_bp.route("/register", methods=["POST"])
def register():
    """FR1: User Registration - Allow patients, doctors, and clinic staff to register."""
    data = request.get_json()

    required = ["username", "password", "email", "phone_number", "role", "full_name"]
    for field in required:
        if not data.get(field):
            return jsonify({"error": f"{field} is required"}), 400

    role = data["role"]
    if role not in ["Patient", "Doctor", "Staff", "Admin"]:
        return jsonify({"error": "Invalid role. Must be Patient, Doctor, Staff, or Admin"}), 400

    if User.query.filter_by(username=data["username"]).first():
        return jsonify({"error": "Username already exists"}), 409

    if User.query.filter_by(email=data["email"]).first():
        return jsonify({"error": "Email already exists"}), 409

    user = User(
        username=data["username"],
        email=data["email"],
        phone_number=data["phone_number"],
        role=role,
    )
    user.set_password(data["password"])
    db.session.add(user)
    db.session.flush()

    # Create role-specific profile
    if role == "Patient":
        if not data.get("date_of_birth") or not data.get("gender"):
            db.session.rollback()
            return jsonify({"error": "date_of_birth and gender are required for patients"}), 400
        patient = Patient(
            user_id=user.user_id,
            full_name=data["full_name"],
            date_of_birth=datetime.strptime(data["date_of_birth"], "%Y-%m-%d").date(),
            gender=data["gender"],
            address=data.get("address"),
        )
        db.session.add(patient)

    elif role == "Doctor":
        if not data.get("specialization") or not data.get("license_number"):
            db.session.rollback()
            return jsonify({"error": "specialization and license_number are required for doctors"}), 400
        doctor = Doctor(
            user_id=user.user_id,
            full_name=data["full_name"],
            specialization=data["specialization"],
            license_number=data["license_number"],
        )
        db.session.add(doctor)

    elif role == "Staff":
        if not data.get("position"):
            db.session.rollback()
            return jsonify({"error": "position is required for clinic staff"}), 400
        staff = ClinicStaff(
            user_id=user.user_id,
            full_name=data["full_name"],
            position=data["position"],
            department=data.get("department"),
        )
        db.session.add(staff)

    db.session.commit()
    return jsonify({"message": "Registration successful", "user": user.to_dict()}), 201


@auth_bp.route("/login", methods=["POST"])
def login():
    """FR2: User Login - Allow users to log in using valid credentials based on role."""
    data = request.get_json()

    if not data.get("username") or not data.get("password"):
        return jsonify({"error": "Username and password are required"}), 400

    user = User.query.filter_by(username=data["username"]).first()
    if not user or not user.check_password(data["password"]):
        return jsonify({"error": "Invalid username or password"}), 401

    identity = str(user.user_id)
    claims = {"role": user.role}
    if user.role == "Patient" and user.patient:
        claims["patient_id"] = user.patient.patient_id
    elif user.role == "Doctor" and user.doctor:
        claims["doctor_id"] = user.doctor.doctor_id
    elif user.role == "Staff" and user.clinic_staff:
        claims["staff_id"] = user.clinic_staff.staff_id

    access_token = create_access_token(identity=identity, additional_claims=claims)

    return jsonify({
        "message": "Login successful",
        "access_token": access_token,
        "user": _build_profile_response(user, user.role),
    }), 200


def _build_profile_response(user, role):
    """Helper: build the full profile dict returned to the client."""
    profile = user.to_dict()
    if role == "Patient" and user.patient:
        profile["patient"] = user.patient.to_dict()
    elif role == "Doctor" and user.doctor:
        profile["doctor"] = user.doctor.to_dict()
    elif role == "Staff" and user.clinic_staff:
        # Key must be clinic_staff to match the frontend TypeScript type
        profile["clinic_staff"] = user.clinic_staff.to_dict()
    return profile


@auth_bp.route("/profile", methods=["GET"])
@jwt_required()
def get_profile():
    """Get current user profile."""
    user_id = int(get_jwt_identity())
    claims = get_jwt()
    role = claims.get("role")

    user = User.query.get(user_id)
    if not user:
        return jsonify({"error": "User not found"}), 404

    return jsonify(_build_profile_response(user, role)), 200


@auth_bp.route("/profile", methods=["PUT"])
@jwt_required()
def update_profile():
    """Update current user profile fields (phone, full_name, and role-specific fields)."""
    user_id = int(get_jwt_identity())
    claims = get_jwt()
    role = claims.get("role")

    user = User.query.get(user_id)
    if not user:
        return jsonify({"error": "User not found"}), 404

    data = request.get_json() or {}

    # --- Update shared User fields ---
    if "phone_number" in data and data["phone_number"]:
        user.phone_number = data["phone_number"].strip()

    # Email update: ensure uniqueness
    if "email" in data and data["email"]:
        new_email = data["email"].strip().lower()
        if new_email != user.email:
            if User.query.filter(User.email == new_email, User.user_id != user_id).first():
                return jsonify({"error": "Email already in use by another account"}), 409
            user.email = new_email

    # --- Update role-specific fields ---
    if role == "Patient" and user.patient:
        patient = user.patient
        if "full_name" in data and data["full_name"]:
            patient.full_name = data["full_name"].strip()
        if "gender" in data and data["gender"]:
            patient.gender = data["gender"].strip()
        if "address" in data:
            patient.address = data["address"].strip() if data["address"] else None
        if "date_of_birth" in data and data["date_of_birth"]:
            try:
                patient.date_of_birth = datetime.strptime(data["date_of_birth"], "%Y-%m-%d").date()
            except ValueError:
                return jsonify({"error": "Invalid date_of_birth format, expected YYYY-MM-DD"}), 400

    elif role == "Doctor" and user.doctor:
        doctor = user.doctor
        if "full_name" in data and data["full_name"]:
            doctor.full_name = data["full_name"].strip()
        if "specialization" in data and data["specialization"]:
            doctor.specialization = data["specialization"].strip()

    elif role == "Staff" and user.clinic_staff:
        staff = user.clinic_staff
        if "full_name" in data and data["full_name"]:
            staff.full_name = data["full_name"].strip()
        if "position" in data and data["position"]:
            staff.position = data["position"].strip()
        if "department" in data:
            staff.department = data["department"].strip() if data["department"] else None

    db.session.commit()
    return jsonify({
        "message": "Profile updated successfully",
        "user": _build_profile_response(user, role),
    }), 200


@auth_bp.route("/profile/picture", methods=["POST"])
@jwt_required()
def upload_profile_picture():
    """Upload / replace profile picture. Expects JSON: { "profile_picture": "<base64 data URI>" }"""
    user_id = int(get_jwt_identity())
    claims = get_jwt()
    role = claims.get("role")

    user = User.query.get(user_id)
    if not user:
        return jsonify({"error": "User not found"}), 404

    data = request.get_json() or {}
    picture = data.get("profile_picture")
    if not picture:
        return jsonify({"error": "profile_picture is required"}), 400

    # Basic validation: must be a data URI or raw base64
    if not (picture.startswith("data:image/") or len(picture) > 100):
        return jsonify({"error": "Invalid image data"}), 400

    user.profile_picture = picture
    db.session.commit()

    return jsonify({
        "message": "Profile picture updated successfully",
        "user": _build_profile_response(user, role),
    }), 200
