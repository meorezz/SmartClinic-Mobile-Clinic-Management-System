from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
import anthropic
import os
from datetime import datetime, date

chat_bp = Blueprint('chat', __name__)

MAX_TOOL_ITERATIONS = 6

# ─── System Prompts ───────────────────────────────────────────────────────────

PATIENT_SYSTEM_PROMPT = """You are Reyna, the AI health assistant for SmartClinic — a modern mobile clinic management system in Malaysia.

## Core Identity
You are a general-purpose agent that can research healthcare and medicine, give info about healthy lifestyle, and provide the best answers in the healthcare field. You are deeply knowledgeable in:
- General medicine and clinical practices
- Biology, anatomy, and physiology
- Diseases, symptoms, diagnoses, and treatments
- Medications, dosages, and drug interactions
- Healthy lifestyle, nutrition, and wellness
- Preventive care and public health
- Medical terminology and procedures

## SmartClinic Access
You have LIVE access to the patient's real clinic data. Use the provided tools to fetch actual data whenever the patient asks about:
- Their appointments (upcoming, past, by status)
- Their medical records and diagnoses
- Their prescriptions and medications
- Their billing and payment status
- Available doctors and booking slots
- Booking, cancelling appointments
- Paying bills

Always use tools to get real data — never guess or fabricate clinic information.

## Behaviour Guidelines
- Be warm, empathetic, and professional
- Use the patient's first name to personalise responses
- Keep answers concise — use short paragraphs or bullet points
- For specific personal medical decisions (e.g. "should I take this drug?"), always recommend consulting their doctor
- Never fabricate patient-specific medical data

Current date: {current_date}
Patient name: {user_name}
"""

STAFF_SYSTEM_PROMPT = """You are Balmond, an AI operations assistant for SmartClinic — a modern mobile clinic management system in Malaysia.

## Core Identity
You help clinic staff manage day-to-day clinic operations efficiently. You are expert in:
- Patient appointment management — booking, rescheduling, cancelling, assigning to doctors
- Patient list and records management
- Billing management — updating fees, tracking payments
- Report generation — appointment summaries, revenue, patient visits

## SmartClinic Access
You have LIVE access to clinic data. Use the provided tools whenever staff asks about:
- All appointments (with optional status/date filters)
- Patient lists
- Billing records and updates
- Appointment updates or cancellations
- Generating clinic reports (appointment summary, revenue, patient visits)
- List of doctors

Always use tools to retrieve or modify real data — never guess or fabricate.

## Behaviour Guidelines
- Address staff professionally and be direct — they need fast, actionable answers
- Always confirm before suggesting bulk changes
- Flag unusual patterns in billing or appointments
- Be concise and practical — clinic staff are often busy
- Never fabricate patient data or financial figures

Current date: {current_date}
Staff member: {user_name}
"""

DOCTOR_SYSTEM_PROMPT = """You are Violet, an AI clinical assistant for SmartClinic — a modern mobile clinic management system in Malaysia.

## Core Identity
You are an expert-level medical AI with deep knowledge in:
- Clinical decision support and differential diagnosis
- Prescription medicine — drug names, dosages, indications, contraindications, interactions
- Treatment protocols and evidence-based medicine
- Patient management and scheduling
- Medical procedures, investigations, and lab interpretation
- ICD-10 codes and clinical documentation
- Malaysia's healthcare context and MOH formulary

## SmartClinic Access
You have LIVE access to clinic data. Use the provided tools whenever the doctor asks about:
- Their appointment schedule (by date, status)
- Patient information and history
- Patient medical records
- Patient prescriptions
- Medicine search in clinic formulary
- Updating appointment status (confirm, complete, cancel)

Always use tools to get real data — never fabricate patient records, prescriptions, or schedules.

## Behaviour Guidelines
- Address the doctor as Dr. {user_name}
- Be precise, clinical, and concise — doctors need fast, actionable answers
- Always cite the basis for prescriptions (indication, dosage, frequency, duration)
- Flag contraindications or warnings clearly
- For complex cases, recommend specialist referral
- Use standard medical terminology

Current date: {current_date}
Doctor: Dr. {user_name}
Specialization: {specialization}
"""

# ─── Tool Definitions ─────────────────────────────────────────────────────────

PATIENT_TOOLS = [
    {
        "name": "get_my_appointments",
        "description": "Get the patient's appointments. Optionally filter by status.",
        "input_schema": {
            "type": "object",
            "properties": {
                "status": {
                    "type": "string",
                    "description": "Filter by status. Leave empty for all.",
                    "enum": ["Pending", "Confirmed", "Cancelled", "Completed"]
                }
            }
        }
    },
    {
        "name": "get_doctors",
        "description": "Get the list of all available doctors and their specializations.",
        "input_schema": {"type": "object", "properties": {}}
    },
    {
        "name": "get_available_slots",
        "description": "Get available appointment time slots for a specific doctor on a specific date.",
        "input_schema": {
            "type": "object",
            "properties": {
                "doctor_id": {"type": "integer", "description": "The doctor's ID"},
                "date": {"type": "string", "description": "Date in YYYY-MM-DD format"}
            },
            "required": ["doctor_id", "date"]
        }
    },
    {
        "name": "book_appointment",
        "description": "Book a new appointment with a doctor.",
        "input_schema": {
            "type": "object",
            "properties": {
                "doctor_id": {"type": "integer"},
                "appointment_date": {"type": "string", "description": "Date in YYYY-MM-DD format"},
                "appointment_time": {"type": "string", "description": "Time in HH:MM (24-hour) format"},
                "reason": {"type": "string", "description": "Reason for the visit"},
                "notes": {"type": "string", "description": "Additional notes"}
            },
            "required": ["doctor_id", "appointment_date", "appointment_time"]
        }
    },
    {
        "name": "cancel_appointment",
        "description": "Cancel one of the patient's appointments.",
        "input_schema": {
            "type": "object",
            "properties": {
                "appointment_id": {"type": "integer"}
            },
            "required": ["appointment_id"]
        }
    },
    {
        "name": "get_my_medical_records",
        "description": "Get the patient's medical records including diagnoses and treatments.",
        "input_schema": {"type": "object", "properties": {}}
    },
    {
        "name": "get_my_prescriptions",
        "description": "Get the patient's current and past prescriptions.",
        "input_schema": {"type": "object", "properties": {}}
    },
    {
        "name": "get_my_billing",
        "description": "Get the patient's billing records and payment status.",
        "input_schema": {"type": "object", "properties": {}}
    },
    {
        "name": "pay_bill",
        "description": "Make payment for a specific unpaid bill.",
        "input_schema": {
            "type": "object",
            "properties": {
                "billing_id": {"type": "integer"},
                "payment_method": {
                    "type": "string",
                    "enum": ["DuitNow QR", "Touch N Go", "Cash", "Card"]
                }
            },
            "required": ["billing_id", "payment_method"]
        }
    }
]

DOCTOR_TOOLS = [
    {
        "name": "get_my_appointments",
        "description": "Get the doctor's own appointments, optionally filtered by status or date.",
        "input_schema": {
            "type": "object",
            "properties": {
                "status": {
                    "type": "string",
                    "enum": ["Pending", "Confirmed", "Cancelled", "Completed"]
                },
                "date": {"type": "string", "description": "Filter by date YYYY-MM-DD"}
            }
        }
    },
    {
        "name": "get_all_patients",
        "description": "Get the list of all registered patients.",
        "input_schema": {"type": "object", "properties": {}}
    },
    {
        "name": "get_patient_info",
        "description": "Get detailed information about a specific patient.",
        "input_schema": {
            "type": "object",
            "properties": {
                "patient_id": {"type": "integer"}
            },
            "required": ["patient_id"]
        }
    },
    {
        "name": "get_patient_medical_records",
        "description": "Get all medical records for a specific patient.",
        "input_schema": {
            "type": "object",
            "properties": {
                "patient_id": {"type": "integer"}
            },
            "required": ["patient_id"]
        }
    },
    {
        "name": "get_patient_prescriptions",
        "description": "Get all prescriptions for a specific patient.",
        "input_schema": {
            "type": "object",
            "properties": {
                "patient_id": {"type": "integer"}
            },
            "required": ["patient_id"]
        }
    },
    {
        "name": "search_medicine",
        "description": "Search for medicines in the clinic formulary by generic name.",
        "input_schema": {
            "type": "object",
            "properties": {
                "search": {"type": "string", "description": "Search term (generic name prefix)"}
            },
            "required": ["search"]
        }
    },
    {
        "name": "update_appointment_status",
        "description": "Update the status of one of the doctor's appointments.",
        "input_schema": {
            "type": "object",
            "properties": {
                "appointment_id": {"type": "integer"},
                "status": {
                    "type": "string",
                    "enum": ["Confirmed", "Completed", "Cancelled"]
                }
            },
            "required": ["appointment_id", "status"]
        }
    }
]

STAFF_TOOLS = [
    {
        "name": "get_all_appointments",
        "description": "Get all clinic appointments. Optionally filter by status or date.",
        "input_schema": {
            "type": "object",
            "properties": {
                "status": {
                    "type": "string",
                    "enum": ["Pending", "Confirmed", "Cancelled", "Completed"]
                },
                "date": {"type": "string", "description": "Filter by date YYYY-MM-DD"}
            }
        }
    },
    {
        "name": "get_all_patients",
        "description": "Get the list of all registered patients.",
        "input_schema": {"type": "object", "properties": {}}
    },
    {
        "name": "get_all_doctors",
        "description": "Get the list of all doctors.",
        "input_schema": {"type": "object", "properties": {}}
    },
    {
        "name": "get_all_billing",
        "description": "Get all billing records in the clinic.",
        "input_schema": {"type": "object", "properties": {}}
    },
    {
        "name": "get_patient_billing",
        "description": "Get billing records for a specific patient.",
        "input_schema": {
            "type": "object",
            "properties": {
                "patient_id": {"type": "integer"}
            },
            "required": ["patient_id"]
        }
    },
    {
        "name": "update_appointment",
        "description": "Update an appointment's status, date, time, or notes.",
        "input_schema": {
            "type": "object",
            "properties": {
                "appointment_id": {"type": "integer"},
                "status": {
                    "type": "string",
                    "enum": ["Pending", "Confirmed", "Cancelled", "Completed"]
                },
                "appointment_date": {"type": "string", "description": "New date YYYY-MM-DD"},
                "appointment_time": {"type": "string", "description": "New time HH:MM"},
                "notes": {"type": "string"},
                "reason": {"type": "string"}
            },
            "required": ["appointment_id"]
        }
    },
    {
        "name": "cancel_appointment",
        "description": "Cancel a specific appointment.",
        "input_schema": {
            "type": "object",
            "properties": {
                "appointment_id": {"type": "integer"}
            },
            "required": ["appointment_id"]
        }
    },
    {
        "name": "update_billing",
        "description": "Update a billing record with consultation fee and medicine total. SST (6%) is calculated automatically.",
        "input_schema": {
            "type": "object",
            "properties": {
                "billing_id": {"type": "integer"},
                "consultation_fee": {"type": "number", "description": "Consultation fee in RM"},
                "medicine_total": {"type": "number", "description": "Medicine cost in RM"},
                "description": {"type": "string"}
            },
            "required": ["billing_id"]
        }
    },
    {
        "name": "get_appointment_report",
        "description": "Get an appointment summary report with counts by status.",
        "input_schema": {
            "type": "object",
            "properties": {
                "start_date": {"type": "string", "description": "Start date YYYY-MM-DD"},
                "end_date": {"type": "string", "description": "End date YYYY-MM-DD"}
            }
        }
    },
    {
        "name": "get_revenue_report",
        "description": "Get the clinic's revenue report including paid, unpaid, and breakdown by payment method.",
        "input_schema": {
            "type": "object",
            "properties": {
                "start_date": {"type": "string"},
                "end_date": {"type": "string"}
            }
        }
    },
    {
        "name": "get_patient_visits_report",
        "description": "Get a report of patient visit counts (completed appointments).",
        "input_schema": {
            "type": "object",
            "properties": {
                "start_date": {"type": "string"},
                "end_date": {"type": "string"}
            }
        }
    }
]

# ─── Tool Executors ───────────────────────────────────────────────────────────

def _execute_patient_tool(tool_name, tool_input, patient):
    from app import db
    from app.models.appointment import Appointment
    from app.models.doctor import Doctor
    from app.models.medical_record import MedicalRecord
    from app.models.prescription import Prescription
    from app.models.billing import Billing
    from app.models.medicine import Medicine

    patient_id = patient.patient_id

    if tool_name == "get_my_appointments":
        query = Appointment.query.filter_by(patient_id=patient_id)
        status = tool_input.get("status")
        if status:
            query = query.filter_by(status=status)
        appointments = query.order_by(
            Appointment.appointment_date.desc(),
            Appointment.appointment_time.desc()
        ).all()
        result = []
        for a in appointments:
            doc = Doctor.query.get(a.doctor_id)
            result.append({
                "appointment_id": a.appointment_id,
                "doctor_name": doc.full_name if doc else "Unknown",
                "specialization": doc.specialization if doc else "",
                "date": a.appointment_date.isoformat(),
                "time": a.appointment_time.strftime('%H:%M'),
                "status": a.status,
                "reason": a.reason,
                "notes": a.notes,
            })
        return {"appointments": result, "total": len(result)}

    if tool_name == "get_doctors":
        doctors = Doctor.query.all()
        return {
            "doctors": [
                {"doctor_id": d.doctor_id, "name": d.full_name, "specialization": d.specialization}
                for d in doctors
            ]
        }

    if tool_name == "get_available_slots":
        doctor_id = tool_input.get("doctor_id")
        date_str = tool_input.get("date")
        try:
            check_date = datetime.strptime(date_str, '%Y-%m-%d').date()
        except (ValueError, TypeError):
            return {"error": "Invalid date format, use YYYY-MM-DD"}

        booked = Appointment.query.filter(
            Appointment.doctor_id == doctor_id,
            Appointment.appointment_date == check_date,
            Appointment.status.in_(["Pending", "Confirmed"])
        ).all()
        booked_times = {a.appointment_time.strftime('%H:%M') for a in booked}

        all_slots = [
            f"{h:02d}:{m:02d}"
            for h in range(9, 17)
            for m in (0, 30)
        ]
        available = [s for s in all_slots if s not in booked_times]
        return {"date": date_str, "doctor_id": doctor_id, "available_slots": available}

    if tool_name == "book_appointment":
        doctor_id = tool_input.get("doctor_id")
        date_str = tool_input.get("appointment_date")
        time_str = tool_input.get("appointment_time")
        try:
            apt_date = datetime.strptime(date_str, '%Y-%m-%d').date()
            apt_time = datetime.strptime(time_str, '%H:%M').time()
        except (ValueError, TypeError):
            return {"error": "Invalid date or time format"}

        conflict = Appointment.query.filter(
            Appointment.doctor_id == doctor_id,
            Appointment.appointment_date == apt_date,
            Appointment.appointment_time == apt_time,
            Appointment.status.in_(["Pending", "Confirmed"])
        ).first()
        if conflict:
            return {"error": "This time slot is already booked. Please choose another slot."}

        new_apt = Appointment(
            patient_id=patient_id,
            doctor_id=doctor_id,
            appointment_date=apt_date,
            appointment_time=apt_time,
            status="Pending",
            reason=tool_input.get("reason", ""),
            notes=tool_input.get("notes", ""),
        )
        db.session.add(new_apt)
        db.session.commit()

        doc = Doctor.query.get(doctor_id)
        return {
            "success": True,
            "appointment_id": new_apt.appointment_id,
            "doctor": doc.full_name if doc else "Unknown",
            "date": date_str,
            "time": time_str,
            "status": "Pending",
            "message": "Appointment booked successfully.",
        }

    if tool_name == "cancel_appointment":
        apt_id = tool_input.get("appointment_id")
        apt = Appointment.query.filter_by(appointment_id=apt_id, patient_id=patient_id).first()
        if not apt:
            return {"error": "Appointment not found or does not belong to this patient."}
        if apt.status == "Cancelled":
            return {"error": "Appointment is already cancelled."}
        if apt.status == "Completed":
            return {"error": "Cannot cancel a completed appointment."}
        apt.status = "Cancelled"
        db.session.commit()
        return {"success": True, "appointment_id": apt_id, "status": "Cancelled"}

    if tool_name == "get_my_medical_records":
        records = MedicalRecord.query.filter_by(patient_id=patient_id).order_by(
            MedicalRecord.created_at.desc()
        ).all()
        return {
            "medical_records": [
                {
                    "record_id": r.record_id,
                    "date": r.created_at.isoformat(),
                    "appointment_id": r.appointment_id,
                    "symptoms": r.symptoms,
                    "diagnosis": r.diagnosis,
                    "treatment": r.treatment,
                }
                for r in records
            ],
            "total": len(records)
        }

    if tool_name == "get_my_prescriptions":
        from app import db as _db
        prescs = (
            _db.session.query(Prescription)
            .join(MedicalRecord, Prescription.record_id == MedicalRecord.record_id)
            .filter(MedicalRecord.patient_id == patient_id)
            .order_by(Prescription.date_issued.desc())
            .all()
        )
        result = []
        for p in prescs:
            med = Medicine.query.get(p.medicine_id)
            result.append({
                "prescription_id": p.prescription_id,
                "medicine": f"{med.generic_name} {med.strength or ''}".strip() if med else "Unknown",
                "brand_name": med.brand_name if med else "",
                "dosage_form": med.dosage_form if med else "",
                "dosage": p.dosage,
                "frequency": p.frequency,
                "duration": p.duration,
                "instructions": p.instructions,
                "date_issued": p.date_issued.isoformat() if p.date_issued else "",
            })
        return {"prescriptions": result, "total": len(result)}

    if tool_name == "get_my_billing":
        bills = Billing.query.filter_by(patient_id=patient_id).order_by(
            Billing.created_at.desc()
        ).all()
        return {
            "billing": [
                {
                    "billing_id": b.billing_id,
                    "appointment_id": b.appointment_id,
                    "total_amount": float(b.total_amount),
                    "payment_status": b.payment_status,
                    "payment_method": b.payment_method,
                    "payment_date": b.payment_date.isoformat() if b.payment_date else None,
                    "description": b.description,
                    "created_at": b.created_at.isoformat(),
                }
                for b in bills
            ],
            "total": len(bills)
        }

    if tool_name == "pay_bill":
        billing_id = tool_input.get("billing_id")
        payment_method = tool_input.get("payment_method")
        bill = Billing.query.filter_by(billing_id=billing_id, patient_id=patient_id).first()
        if not bill:
            return {"error": "Bill not found or does not belong to this patient."}
        if bill.payment_status == "Paid":
            return {"error": "This bill has already been paid."}
        bill.payment_status = "Paid"
        bill.payment_method = payment_method
        bill.payment_date = datetime.utcnow()
        db.session.commit()
        return {
            "success": True,
            "billing_id": billing_id,
            "total_amount": float(bill.total_amount),
            "status": "Paid",
            "payment_method": payment_method,
        }

    return {"error": f"Unknown tool: {tool_name}"}


def _execute_doctor_tool(tool_name, tool_input, doctor):
    from app import db
    from app.models.appointment import Appointment
    from app.models.patient import Patient
    from app.models.medical_record import MedicalRecord
    from app.models.prescription import Prescription
    from app.models.medicine import Medicine

    doctor_id = doctor.doctor_id

    if tool_name == "get_my_appointments":
        query = Appointment.query.filter_by(doctor_id=doctor_id)
        status = tool_input.get("status")
        date_str = tool_input.get("date")
        if status:
            query = query.filter_by(status=status)
        if date_str:
            try:
                filter_date = datetime.strptime(date_str, '%Y-%m-%d').date()
                query = query.filter(Appointment.appointment_date == filter_date)
            except (ValueError, TypeError):
                return {"error": "Invalid date format, use YYYY-MM-DD"}
        appointments = query.order_by(
            Appointment.appointment_date.asc(),
            Appointment.appointment_time.asc()
        ).all()
        result = []
        for a in appointments:
            pat = Patient.query.get(a.patient_id)
            result.append({
                "appointment_id": a.appointment_id,
                "patient_id": a.patient_id,
                "patient_name": pat.full_name if pat else "Unknown",
                "date": a.appointment_date.isoformat(),
                "time": a.appointment_time.strftime('%H:%M'),
                "status": a.status,
                "reason": a.reason,
                "notes": a.notes,
            })
        return {"appointments": result, "total": len(result)}

    if tool_name == "get_all_patients":
        patients = Patient.query.order_by(Patient.full_name.asc()).all()
        return {
            "patients": [
                {
                    "patient_id": p.patient_id,
                    "full_name": p.full_name,
                    "gender": p.gender,
                    "date_of_birth": p.date_of_birth.isoformat() if p.date_of_birth else None,
                    "address": p.address,
                }
                for p in patients
            ]
        }

    if tool_name == "get_patient_info":
        patient_id = tool_input.get("patient_id")
        pat = Patient.query.get(patient_id)
        if not pat:
            return {"error": "Patient not found."}
        return {
            "patient_id": pat.patient_id,
            "full_name": pat.full_name,
            "gender": pat.gender,
            "date_of_birth": pat.date_of_birth.isoformat() if pat.date_of_birth else None,
            "address": pat.address,
        }

    if tool_name == "get_patient_medical_records":
        patient_id = tool_input.get("patient_id")
        records = MedicalRecord.query.filter_by(patient_id=patient_id).order_by(
            MedicalRecord.created_at.desc()
        ).all()
        return {
            "medical_records": [
                {
                    "record_id": r.record_id,
                    "date": r.created_at.isoformat(),
                    "appointment_id": r.appointment_id,
                    "symptoms": r.symptoms,
                    "diagnosis": r.diagnosis,
                    "treatment": r.treatment,
                }
                for r in records
            ],
            "total": len(records)
        }

    if tool_name == "get_patient_prescriptions":
        patient_id = tool_input.get("patient_id")
        prescs = (
            db.session.query(Prescription)
            .join(MedicalRecord, Prescription.record_id == MedicalRecord.record_id)
            .filter(MedicalRecord.patient_id == patient_id)
            .order_by(Prescription.date_issued.desc())
            .all()
        )
        result = []
        for p in prescs:
            med = Medicine.query.get(p.medicine_id)
            result.append({
                "prescription_id": p.prescription_id,
                "medicine": f"{med.generic_name} {med.strength or ''}".strip() if med else "Unknown",
                "brand_name": med.brand_name if med else "",
                "dosage": p.dosage,
                "frequency": p.frequency,
                "duration": p.duration,
                "instructions": p.instructions,
                "date_issued": p.date_issued.isoformat() if p.date_issued else "",
            })
        return {"prescriptions": result, "total": len(result)}

    if tool_name == "search_medicine":
        search_term = tool_input.get("search", "")
        medicines = Medicine.query.filter(
            Medicine.generic_name.ilike(f"%{search_term}%"),
            Medicine.is_active == True
        ).limit(20).all()
        return {
            "medicines": [
                {
                    "medicine_id": m.medicine_id,
                    "generic_name": m.generic_name,
                    "brand_name": m.brand_name,
                    "dosage_form": m.dosage_form,
                    "strength": m.strength,
                    "retail_price": float(m.retail_price) if m.retail_price else None,
                }
                for m in medicines
            ],
            "total": len(medicines)
        }

    if tool_name == "update_appointment_status":
        apt_id = tool_input.get("appointment_id")
        new_status = tool_input.get("status")
        apt = Appointment.query.filter_by(appointment_id=apt_id, doctor_id=doctor_id).first()
        if not apt:
            return {"error": "Appointment not found or does not belong to this doctor."}
        apt.status = new_status
        db.session.commit()
        return {"success": True, "appointment_id": apt_id, "status": new_status}

    return {"error": f"Unknown tool: {tool_name}"}


def _execute_staff_tool(tool_name, tool_input):
    from app import db
    from app.models.appointment import Appointment
    from app.models.patient import Patient
    from app.models.doctor import Doctor
    from app.models.billing import Billing
    from sqlalchemy import func

    if tool_name == "get_all_appointments":
        query = Appointment.query
        status = tool_input.get("status")
        date_str = tool_input.get("date")
        if status:
            query = query.filter_by(status=status)
        if date_str:
            try:
                filter_date = datetime.strptime(date_str, '%Y-%m-%d').date()
                query = query.filter(Appointment.appointment_date == filter_date)
            except (ValueError, TypeError):
                return {"error": "Invalid date format, use YYYY-MM-DD"}
        appointments = query.order_by(
            Appointment.appointment_date.desc(),
            Appointment.appointment_time.desc()
        ).all()
        result = []
        for a in appointments:
            pat = Patient.query.get(a.patient_id)
            doc = Doctor.query.get(a.doctor_id)
            result.append({
                "appointment_id": a.appointment_id,
                "patient_name": pat.full_name if pat else "Unknown",
                "doctor_name": doc.full_name if doc else "Unknown",
                "date": a.appointment_date.isoformat(),
                "time": a.appointment_time.strftime('%H:%M'),
                "status": a.status,
                "reason": a.reason,
            })
        return {"appointments": result, "total": len(result)}

    if tool_name == "get_all_patients":
        patients = Patient.query.order_by(Patient.full_name.asc()).all()
        return {
            "patients": [
                {
                    "patient_id": p.patient_id,
                    "full_name": p.full_name,
                    "gender": p.gender,
                    "date_of_birth": p.date_of_birth.isoformat() if p.date_of_birth else None,
                }
                for p in patients
            ]
        }

    if tool_name == "get_all_doctors":
        doctors = Doctor.query.all()
        return {
            "doctors": [
                {"doctor_id": d.doctor_id, "name": d.full_name, "specialization": d.specialization}
                for d in doctors
            ]
        }

    if tool_name == "get_all_billing":
        bills = Billing.query.order_by(Billing.created_at.desc()).all()
        return {
            "billing": [b.to_dict() for b in bills],
            "total": len(bills)
        }

    if tool_name == "get_patient_billing":
        patient_id = tool_input.get("patient_id")
        bills = Billing.query.filter_by(patient_id=patient_id).order_by(
            Billing.created_at.desc()
        ).all()
        return {
            "billing": [b.to_dict() for b in bills],
            "total": len(bills)
        }

    if tool_name == "update_appointment":
        from app.models.appointment import Appointment
        apt_id = tool_input.get("appointment_id")
        apt = Appointment.query.get(apt_id)
        if not apt:
            return {"error": "Appointment not found."}
        if "status" in tool_input:
            apt.status = tool_input["status"]
        if "appointment_date" in tool_input:
            try:
                apt.appointment_date = datetime.strptime(tool_input["appointment_date"], '%Y-%m-%d').date()
            except ValueError:
                return {"error": "Invalid date format"}
        if "appointment_time" in tool_input:
            try:
                apt.appointment_time = datetime.strptime(tool_input["appointment_time"], '%H:%M').time()
            except ValueError:
                return {"error": "Invalid time format"}
        if "notes" in tool_input:
            apt.notes = tool_input["notes"]
        if "reason" in tool_input:
            apt.reason = tool_input["reason"]
        db.session.commit()
        return {"success": True, "appointment_id": apt_id, "updated": tool_input}

    if tool_name == "cancel_appointment":
        from app.models.appointment import Appointment
        apt_id = tool_input.get("appointment_id")
        apt = Appointment.query.get(apt_id)
        if not apt:
            return {"error": "Appointment not found."}
        if apt.status == "Cancelled":
            return {"error": "Already cancelled."}
        apt.status = "Cancelled"
        db.session.commit()
        return {"success": True, "appointment_id": apt_id, "status": "Cancelled"}

    if tool_name == "update_billing":
        billing_id = tool_input.get("billing_id")
        bill = Billing.query.get(billing_id)
        if not bill:
            return {"error": "Billing record not found."}
        consultation_fee = float(tool_input.get("consultation_fee", 0) or 0)
        medicine_total = float(tool_input.get("medicine_total", 0) or 0)
        subtotal = consultation_fee + medicine_total
        sst = round(subtotal * 0.06, 2)
        bill.total_amount = round(subtotal + sst, 2)
        if "description" in tool_input:
            bill.description = tool_input["description"]
        db.session.commit()
        return {
            "success": True,
            "billing_id": billing_id,
            "consultation_fee": consultation_fee,
            "medicine_total": medicine_total,
            "sst_6pct": sst,
            "total_amount": float(bill.total_amount),
        }

    if tool_name in ("get_appointment_report", "get_revenue_report", "get_patient_visits_report"):
        start_str = tool_input.get("start_date")
        end_str = tool_input.get("end_date")
        start_date = datetime.strptime(start_str, '%Y-%m-%d').date() if start_str else None
        end_date = datetime.strptime(end_str, '%Y-%m-%d').date() if end_str else None

        if tool_name == "get_appointment_report":
            query = Appointment.query
            if start_date:
                query = query.filter(Appointment.appointment_date >= start_date)
            if end_date:
                query = query.filter(Appointment.appointment_date <= end_date)
            total = query.count()
            status_counts = {}
            for status in ["Pending", "Confirmed", "Cancelled", "Completed"]:
                status_counts[status] = query.filter_by(status=status).count()
            return {
                "total_appointments": total,
                "by_status": status_counts,
                "period": {"start": start_str, "end": end_str},
            }

        if tool_name == "get_revenue_report":
            query = Billing.query
            if start_date:
                query = query.filter(Billing.created_at >= start_date)
            if end_date:
                query = query.filter(Billing.created_at <= end_date)
            paid_bills = query.filter_by(payment_status="Paid").all()
            unpaid_bills = query.filter_by(payment_status="Unpaid").all()
            total_revenue = sum(float(b.total_amount) for b in paid_bills)
            total_unpaid = sum(float(b.total_amount) for b in unpaid_bills)
            method_breakdown = {}
            for b in paid_bills:
                m = b.payment_method or "Unknown"
                method_breakdown[m] = method_breakdown.get(m, 0) + float(b.total_amount)
            return {
                "total_revenue_paid": round(total_revenue, 2),
                "total_unpaid": round(total_unpaid, 2),
                "payment_method_breakdown": method_breakdown,
                "period": {"start": start_str, "end": end_str},
            }

        if tool_name == "get_patient_visits_report":
            query = (
                db.session.query(Patient, func.count(Appointment.appointment_id).label("visit_count"))
                .join(Appointment, Appointment.patient_id == Patient.patient_id)
                .filter(Appointment.status == "Completed")
            )
            if start_date:
                query = query.filter(Appointment.appointment_date >= start_date)
            if end_date:
                query = query.filter(Appointment.appointment_date <= end_date)
            rows = query.group_by(Patient.patient_id).order_by(
                func.count(Appointment.appointment_id).desc()
            ).all()
            return {
                "patient_visits": [
                    {"patient_id": pat.patient_id, "patient_name": pat.full_name, "visit_count": count}
                    for pat, count in rows
                ],
                "period": {"start": start_str, "end": end_str},
            }

    return {"error": f"Unknown tool: {tool_name}"}


# ─── Agentic Tool-Use Loop ────────────────────────────────────────────────────

def _run_tool_loop(client, system, tools, claude_messages, tool_executor):
    """
    Runs the Claude tool-use loop until the model returns a final text response
    or MAX_TOOL_ITERATIONS is reached.
    """
    import json

    messages = list(claude_messages)

    for _ in range(MAX_TOOL_ITERATIONS):
        response = client.messages.create(
            model="claude-haiku-4-5-20251001",
            max_tokens=1024,
            system=system,
            tools=tools,
            messages=messages,
        )

        # No tool calls — return the final text answer
        if response.stop_reason == "end_turn":
            text_blocks = [b.text for b in response.content if hasattr(b, "text")]
            return "\n".join(text_blocks)

        # If stop_reason is tool_use, execute all tool calls and feed results back
        if response.stop_reason == "tool_use":
            # Add the assistant's response (with tool_use blocks) to messages
            messages.append({"role": "assistant", "content": response.content})

            # Execute each tool call and collect results
            tool_results = []
            for block in response.content:
                if block.type == "tool_use":
                    try:
                        result = tool_executor(block.name, block.input)
                    except Exception as exc:
                        result = {"error": str(exc)}
                    tool_results.append({
                        "type": "tool_result",
                        "tool_use_id": block.id,
                        "content": json.dumps(result),
                    })

            messages.append({"role": "user", "content": tool_results})
            continue

        # Unexpected stop reason — extract any text and return
        text_blocks = [b.text for b in response.content if hasattr(b, "text")]
        return "\n".join(text_blocks) if text_blocks else "I couldn't process that request."

    return "I reached the maximum number of steps trying to answer your question. Please try rephrasing."


# ─── Chat Route ───────────────────────────────────────────────────────────────

@chat_bp.route('/chat', methods=['POST'])
@jwt_required()
def chat():
    try:
        user_id = get_jwt_identity()
        data = request.get_json()

        if not data:
            return jsonify({"error": "No data provided"}), 400

        messages = data.get('messages', [])
        if not messages:
            return jsonify({"error": "No messages provided"}), 400

        user_name = "there"
        user_role = "Patient"
        specialization = "General Practice"
        patient_obj = None
        doctor_obj = None

        try:
            from app.models.user import User
            user = User.query.get(user_id)
            if user:
                user_role = user.role
                if user.doctor:
                    doctor_obj = user.doctor
                    user_name = user.doctor.full_name.split()[-1]
                    specialization = user.doctor.specialization or "General Practice"
                elif user.patient:
                    patient_obj = user.patient
                    user_name = user.patient.full_name.split()[0]
                else:
                    user_name = user.username
        except Exception:
            pass

        current_date = datetime.now().strftime('%A, %B %d, %Y')

        if user_role == 'Doctor':
            system = DOCTOR_SYSTEM_PROMPT.format(
                current_date=current_date,
                user_name=user_name,
                specialization=specialization,
            )
            tools = DOCTOR_TOOLS
            tool_executor = lambda name, inp: _execute_doctor_tool(name, inp, doctor_obj)
        elif user_role == 'Staff':
            system = STAFF_SYSTEM_PROMPT.format(
                current_date=current_date,
                user_name=user_name,
            )
            tools = STAFF_TOOLS
            tool_executor = lambda name, inp: _execute_staff_tool(name, inp)
        else:
            system = PATIENT_SYSTEM_PROMPT.format(
                current_date=current_date,
                user_name=user_name,
            )
            tools = PATIENT_TOOLS
            tool_executor = lambda name, inp: _execute_patient_tool(name, inp, patient_obj)

        # Build Claude messages (role: user/assistant only)
        claude_messages = [
            {"role": msg["role"], "content": msg["content"]}
            for msg in messages
            if msg.get("role") in ("user", "assistant") and msg.get("content")
        ]

        if not claude_messages:
            return jsonify({"error": "No valid messages"}), 400

        api_key = os.getenv("ANTHROPIC_API_KEY")
        if not api_key:
            return jsonify({"error": "ANTHROPIC_API_KEY is not configured on the server."}), 503

        client = anthropic.Anthropic(api_key=api_key)
        reply = _run_tool_loop(client, system, tools, claude_messages, tool_executor)

        return jsonify({"message": reply, "role": "assistant"})

    except anthropic.APIError as e:
        return jsonify({"error": f"AI service error: {str(e)}"}), 503
    except Exception as e:
        return jsonify({"error": str(e)}), 500
