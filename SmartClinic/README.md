# SmartClinic — Mobile Clinic Management System

A mobile clinic management system built as a Final Year Project at **UNIMAS**.
SmartClinic streamlines day-to-day clinic operations for **patients, doctors, and staff**
on a single React Native app, backed by a Flask API on Azure and powered by
Claude AI assistants tailored to each role.

> Live backend: `https://smartclinic-api-fyp.azurewebsites.net/api`

---

## Highlights

- **Three role-based dashboards** — Patient, Doctor, and Clinic Staff, each with its own navigation, screens, and permissions.
- **Three AI assistants powered by Claude** (Anthropic, `claude-haiku-4-5`) with real-time tool use against the clinic database:
  - **Reyna** — patient health assistant (appointments, records, prescriptions, billing, general health Q&A)
  - **Balmond** — staff operations assistant (appointment management, billing, clinic reports)
  - **Violet** — doctor clinical assistant (schedules, patient info, prescriptions, medicine formulary)
- **Appointments**: book, reschedule, cancel, and confirm with conflict detection and available-slot lookup.
- **Medical records & prescriptions**: full CRUD, tied to appointments and the in-app medicine formulary.
- **Billing**: consultation fee + medicine total + automatic 6% SST, with DuitNow QR / Touch 'n Go / Cash / Card payment.
- **Clinic reports**: appointment summary, revenue (with month-over-month comparison), and patient visit counts.
- **Profile pictures, app branding, and themed UI** with the SmartClinic purple palette.

---

## Architecture

```
┌──────────────────────────┐    JWT/HTTPS    ┌────────────────────────┐
│  SmartClinic (Expo RN)   │ ──────────────► │  Flask API (Azure App  │
│  TypeScript + Expo Router│ ◄────────────── │  Service, Malaysia W.) │
└──────────────────────────┘                 └────────────┬───────────┘
                                                          │
                                              ┌───────────┴───────────┐
                                              │                       │
                                  Anthropic Claude API        Azure SQL Database
                                  (tool-use loop)             (SmartClinicDB)
```

- **Frontend** — React Native + Expo (SDK using Expo Router), TypeScript, themed UI components, AsyncStorage for token persistence.
- **Backend** — Flask + Flask-JWT-Extended + SQLAlchemy + `pymssql`, the official `anthropic` Python SDK for Claude tool use.
- **Database** — Azure SQL Server (`SmartClinicDB`) in Malaysia West.
- **AI** — Anthropic Claude with a per-role system prompt and a per-role tool set (see [`FlaskAPI/app/routes/chat.py`](../FlaskAPI/app/routes/chat.py)).
- **Hosting** — Azure App Service Linux + Gunicorn.

---

## Project Structure

```
SmartClinic-Mobile-Clinic-Management-System/
├── SmartClinic/              # Expo React Native app (frontend)
│   ├── app/                  # Expo Router screens (patient/doctor/staff tabs)
│   ├── src/
│   │   ├── components/       # Reusable UI
│   │   ├── context/          # Auth, PatientChat, StaffChat, DoctorChat
│   │   ├── services/         # api.ts, chatService.ts, etc.
│   │   └── constants/        # api endpoints, colors, theme
│   └── assets/               # Icons, logos, chatbot avatars
│
└── FlaskAPI/                 # Flask backend
    ├── app/
    │   ├── models/           # User, Patient, Doctor, Appointment, Billing…
    │   ├── routes/           # auth, patients, doctors, appointments,
    │   │                     # medical_records, prescriptions, medicines,
    │   │                     # billing, reports, notifications, chat
    │   └── services/         # notification_service, etc.
    ├── init_db.py            # Create tables on Azure SQL
    ├── seed_data.py          # Seed demo doctors/patients/medicines
    └── run.py                # Gunicorn entry point
```

---

## Tech Stack

| Layer       | Tech                                                                              |
| ----------- | --------------------------------------------------------------------------------- |
| Mobile      | React Native, Expo, Expo Router, TypeScript                                       |
| Backend     | Python 3.11, Flask, Flask-JWT-Extended, SQLAlchemy, `pymssql`                     |
| Database    | Azure SQL Database (Basic tier)                                                   |
| AI          | Anthropic Claude (`claude-haiku-4-5-20251001`) via tool use                       |
| Auth        | JWT (access tokens, persisted via AsyncStorage)                                   |
| Hosting     | Azure App Service Linux + Gunicorn                                                |
| Storage     | Supabase (profile pictures)                                                       |

---

## Getting Started

### Prerequisites

- Node.js 18+ and npm
- Python 3.11
- An Anthropic API key (https://console.anthropic.com/settings/keys)
- (Optional) Android Studio / Xcode for emulators, or the Expo Go app on a physical device

### 1. Backend — Flask API

```bash
cd FlaskAPI
python -m venv venv
venv\Scripts\activate            # Windows
# source venv/bin/activate        # macOS/Linux

pip install -r requirements.txt

# Copy and edit the env file (DO NOT commit .env)
copy .env.example .env
# Edit .env and set ANTHROPIC_API_KEY + DB credentials + JWT secret

python init_db.py                # creates tables on Azure SQL (first time only)
python seed_data.py              # optional: load demo data
python run.py                    # start the API on http://localhost:5000
```

> The frontend points at the live Azure backend by default
> (`SmartClinic/src/constants/api.ts`). To test against a local Flask server,
> change `API_BASE_URL` there.

### 2. Frontend — Expo app

```bash
cd SmartClinic
npm install
npx expo start
```

Then open on:
- a physical phone via the Expo Go app (scan the QR code),
- an Android emulator (`a`), or
- an iOS simulator (`i`).

---

## Environment Variables (`FlaskAPI/.env`)

```env
# Azure SQL
DB_SERVER=smartclinic-sql-2026.database.windows.net
DB_NAME=SmartClinicDB
DB_USERNAME=...
DB_PASSWORD=...

# JWT
JWT_SECRET_KEY=...

# Flask
FLASK_ENV=development
FLASK_DEBUG=1

# Claude AI
ANTHROPIC_API_KEY=sk-ant-api03-...

# Supabase (profile pictures)
SUPABASE_URL=...
SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
```

`FlaskAPI/.env` is **gitignored** — never commit it. Use `.env.example` as the template.

---

## AI Assistants — Tool Catalog

Each assistant calls real backend functions via the Claude tool-use loop
(`_run_tool_loop` in [`FlaskAPI/app/routes/chat.py`](../FlaskAPI/app/routes/chat.py)).

**Reyna (Patient)**
`get_my_appointments` · `get_doctors` · `get_available_slots` ·
`book_appointment` · `cancel_appointment` · `get_my_medical_records` ·
`get_my_prescriptions` · `get_my_billing` · `pay_bill`

**Balmond (Staff)**
`get_all_appointments` · `get_all_patients` · `get_all_doctors` ·
`get_all_billing` · `get_patient_billing` · `update_appointment` ·
`cancel_appointment` · `update_billing` · `get_appointment_report` ·
`get_revenue_report` · `get_patient_visits_report`

**Violet (Doctor)**
`get_my_appointments` · `get_all_patients` · `get_patient_info` ·
`get_patient_medical_records` · `get_patient_prescriptions` ·
`search_medicine` · `update_appointment_status`

---

## Deployment

The Flask backend is deployed to Azure App Service:

```bash
cd FlaskAPI
az webapp up --name smartclinic-api-fyp \
             --resource-group smartclinic-rg \
             --runtime "PYTHON:3.11"
```

Environment variables (including `ANTHROPIC_API_KEY`) are set as
**App Service Application Settings**, not committed to the repo.

To restart after changing a setting:

```bash
az webapp restart --name smartclinic-api-fyp --resource-group smartclinic-rg
```

---

## Recent Changes

- Chatbot connectivity fix (rotated Anthropic API key, removed `.env` from git tracking)
- Revenue dashboard now shows current vs previous month
- Logos on welcome / login / dashboards
- Renamed in-app assistants: SmartAssist → **Balmond** (staff) and **Violet** (doctor); patient assistant **Reyna** retained
- Bug fix: patient visits report generation
- New app icon across Android/iOS

---

## License

This project is a Final Year Project submitted to **Universiti Malaysia Sarawak (UNIMAS)** and is intended for academic use.
