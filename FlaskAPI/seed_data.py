"""
Seed the database with sample data for testing.

Run after init_db.py:
    python seed_data.py
"""
from app import create_app, db
from app.models.user import User
from app.models.patient import Patient
from app.models.doctor import Doctor
from app.models.clinic_staff import ClinicStaff
from datetime import date


def seed():
    app = create_app()
    with app.app_context():
        # Check if data already exists
        if User.query.first():
            print("Database already has data. Skipping seed.")
            return

        # Create Admin user
        admin = User(username="admin", email="admin@smartclinic.com", phone_number="0123456789", role="Admin")
        admin.set_password("admin123")
        db.session.add(admin)

        # Create sample doctors
        doc1_user = User(username="dr.ahmad", email="ahmad@smartclinic.com", phone_number="0111111111", role="Doctor")
        doc1_user.set_password("doctor123")
        db.session.add(doc1_user)
        db.session.flush()

        doc1 = Doctor(
            user_id=doc1_user.user_id,
            full_name="Dr. Ahmad Bin Ibrahim",
            specialization="General Practitioner",
            license_number="GP-2024-001",
        )
        db.session.add(doc1)

        doc2_user = User(username="dr.sarah", email="sarah@smartclinic.com", phone_number="0122222222", role="Doctor")
        doc2_user.set_password("doctor123")
        db.session.add(doc2_user)
        db.session.flush()

        doc2 = Doctor(
            user_id=doc2_user.user_id,
            full_name="Dr. Sarah Binti Abdullah",
            specialization="Pediatrician",
            license_number="PD-2024-002",
        )
        db.session.add(doc2)

        # Create sample clinic staff
        staff_user = User(username="nurse.aini", email="aini@smartclinic.com", phone_number="0133333333", role="Staff")
        staff_user.set_password("staff123")
        db.session.add(staff_user)
        db.session.flush()

        staff = ClinicStaff(
            user_id=staff_user.user_id,
            full_name="Aini Binti Hassan",
            position="Nurse",
            department="General",
        )
        db.session.add(staff)

        # Create sample patient
        patient_user = User(username="ali.patient", email="ali@email.com", phone_number="0144444444", role="Patient")
        patient_user.set_password("patient123")
        db.session.add(patient_user)
        db.session.flush()

        patient = Patient(
            user_id=patient_user.user_id,
            full_name="Ali Bin Abu",
            date_of_birth=date(1990, 5, 15),
            gender="Male",
            address="123 Jalan Mawar, 93050 Kuching, Sarawak",
        )
        db.session.add(patient)

        db.session.commit()
        print("Sample data seeded successfully!")
        print("\nTest Accounts:")
        print("  Admin:   admin / admin123")
        print("  Doctor:  dr.ahmad / doctor123")
        print("  Doctor:  dr.sarah / doctor123")
        print("  Staff:   nurse.aini / staff123")
        print("  Patient: ali.patient / patient123")


if __name__ == "__main__":
    seed()
