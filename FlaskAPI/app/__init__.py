from flask import Flask, jsonify
from flask_sqlalchemy import SQLAlchemy
from flask_migrate import Migrate
from flask_jwt_extended import JWTManager
from flask_cors import CORS
from flask_marshmallow import Marshmallow
from sqlalchemy import text
from dotenv import load_dotenv
import os
import urllib.parse

load_dotenv()

db = SQLAlchemy()
migrate = Migrate()
jwt = JWTManager()
ma = Marshmallow()


def _auto_migrate(app):
    """
    Automatically add any new columns that exist in SQLAlchemy models
    but are missing from the live SQL Server tables.
    Safe to run on every startup — skips columns that already exist.
    """
    # List of (table_name, column_name, column_definition) to ensure exist
    REQUIRED_COLUMNS = [
        ("user", "profile_picture", "NVARCHAR(MAX) NULL"),
    ]

    with app.app_context():
        try:
            with db.engine.connect() as conn:
                for table, column, definition in REQUIRED_COLUMNS:
                    result = conn.execute(text("""
                        SELECT COUNT(*)
                        FROM INFORMATION_SCHEMA.COLUMNS
                        WHERE TABLE_NAME   = :table
                          AND COLUMN_NAME  = :column
                    """), {"table": table, "column": column})
                    exists = result.scalar()

                    if not exists:
                        conn.execute(text(
                            f"ALTER TABLE [{table}] ADD [{column}] {definition}"
                        ))
                        conn.commit()
                        app.logger.info(
                            f"[auto-migrate] Added column [{column}] to [{table}]"
                        )
        except Exception as exc:
            # Log but don't crash the server — DB might not be reachable yet
            app.logger.warning(f"[auto-migrate] Could not run migration: {exc}")


def create_app():
    app = Flask(__name__)

    # Database configuration for MSSQL (SQL Server Authentication)
    db_server = os.getenv("DB_SERVER", "DESKTOP-TMC0KEH")
    db_name = os.getenv("DB_NAME", "SmartClinicDB")
    db_driver = os.getenv("DB_DRIVER", "ODBC Driver 17 for SQL Server")
    db_username = os.getenv("DB_USERNAME", "sa")
    db_password = os.getenv("DB_PASSWORD", "")

    params = urllib.parse.quote_plus(
        f"DRIVER={{{db_driver}}};"
        f"SERVER={db_server};"
        f"DATABASE={db_name};"
        f"UID={db_username};"
        f"PWD={db_password};"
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
    from app.routes.medicines import medicines_bp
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
    app.register_blueprint(medicines_bp, url_prefix="/api/medicines")
    app.register_blueprint(prescriptions_bp, url_prefix="/api/prescriptions")
    app.register_blueprint(billing_bp, url_prefix="/api/billing")
    app.register_blueprint(reports_bp, url_prefix="/api/reports")
    app.register_blueprint(chat_bp, url_prefix="/api")
    app.register_blueprint(notifications_bp, url_prefix="/api/notifications")

    # Ensure all models are imported so Flask-Migrate picks them up
    from app.models import notification  # noqa: F401

    # ── Auto-migrate: add any missing columns to existing tables ──────────────
    _auto_migrate(app)

    # ── Global JSON error handlers ─────────────────────────────────────────
    # Ensures ALL errors (404, 405, 500, unhandled exceptions) return JSON
    # instead of Flask's default HTML error pages.

    @app.errorhandler(400)
    def bad_request(e):
        return jsonify({"error": "Bad request", "message": str(e)}), 400

    @app.errorhandler(401)
    def unauthorized(e):
        return jsonify({"error": "Unauthorized", "message": str(e)}), 401

    @app.errorhandler(403)
    def forbidden(e):
        return jsonify({"error": "Forbidden", "message": str(e)}), 403

    @app.errorhandler(404)
    def not_found(e):
        return jsonify({"error": "Endpoint not found", "message": str(e)}), 404

    @app.errorhandler(405)
    def method_not_allowed(e):
        return jsonify({"error": "Method not allowed", "message": str(e)}), 405

    @app.errorhandler(500)
    def internal_error(e):
        return jsonify({"error": "Internal server error", "message": str(e)}), 500

    @app.errorhandler(Exception)
    def handle_exception(e):
        """Catch-all: return JSON for any unhandled exception."""
        import traceback
        app.logger.error(traceback.format_exc())
        # Avoid leaking stack traces to the client in production
        return jsonify({
            "error": "Server error",
            "message": str(e),
        }), 500

    return app
