from flask import Flask
from flask_sqlalchemy import SQLAlchemy
from flask_migrate import Migrate
from flask_jwt_extended import JWTManager
from flask_cors import CORS
from flask_marshmallow import Marshmallow
from dotenv import load_dotenv
import os
import urllib.parse

load_dotenv()

db = SQLAlchemy()
migrate = Migrate()
jwt = JWTManager()
ma = Marshmallow()


def create_app():
    app = Flask(__name__)

    # Database configuration for MSSQL (Windows Authentication)
    db_server = os.getenv("DB_SERVER", "DESKTOP-TMC0KEH")
    db_name = os.getenv("DB_NAME", "SmartClinicDB")
    db_driver = os.getenv("DB_DRIVER", "ODBC Driver 17 for SQL Server")

    params = urllib.parse.quote_plus(
        f"DRIVER={{{db_driver}}};"
        f"SERVER={db_server};"
        f"DATABASE={db_name};"
        f"Trusted_Connection=yes;"
        f"TrustServerCertificate=yes;"
    )
    app.config["SQLALCHEMY_DATABASE_URI"] = f"mssql+pyodbc:///?odbc_connect={params}"
    app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False

    # JWT configuration
    app.config["JWT_SECRET_KEY"] = os.getenv("JWT_SECRET_KEY", "change-this-secret")
    app.config["JWT_ACCESS_TOKEN_EXPIRES"] = 86400  # 24 hours

    # Initialize extensions
    db.init_app(app)
    migrate.init_app(app, db)
    jwt.init_app(app)
    ma.init_app(app)
    CORS(app)

    # Register blueprints
    from app.routes.auth import auth_bp
    from app.routes.patients import patients_bp
    from app.routes.doctors import doctors_bp
    from app.routes.staff import staff_bp
    from app.routes.appointments import appointments_bp
    from app.routes.medical_records import medical_records_bp
    from app.routes.prescriptions import prescriptions_bp
    from app.routes.billing import billing_bp
    from app.routes.reports import reports_bp
    from app.routes.chat import chat_bp
    from app.routes.notifications import notifications_bp

    app.register_blueprint(auth_bp, url_prefix="/api/auth")
    app.register_blueprint(patients_bp, url_prefix="/api/patients")
    app.register_blueprint(doctors_bp, url_prefix="/api/doctors")
    app.register_blueprint(staff_bp, url_prefix="/api/staff")
    app.register_blueprint(appointments_bp, url_prefix="/api/appointments")
    app.register_blueprint(medical_records_bp, url_prefix="/api/medical-records")
    app.register_blueprint(prescriptions_bp, url_prefix="/api/prescriptions")
    app.register_blueprint(billing_bp, url_prefix="/api/billing")
    app.register_blueprint(reports_bp, url_prefix="/api/reports")
    app.register_blueprint(chat_bp, url_prefix="/api")
    app.register_blueprint(notifications_bp, url_prefix="/api/notifications")

    # Ensure all models are imported so Flask-Migrate picks them up
    from app.models import notification  # noqa: F401

    return app
