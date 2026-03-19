<div align="center">

<img src="assets/SmartClinic.jpg" alt="SmartClinic Banner" width="800"/>

# SmartClinic

### Mobile Clinic Management System

[![React Native](https://img.shields.io/badge/React_Native-0.83-61DAFB?style=for-the-badge&logo=react&logoColor=white)](https://reactnative.dev/)
[![Expo](https://img.shields.io/badge/Expo-55-000020?style=for-the-badge&logo=expo&logoColor=white)](https://expo.dev/)
[![Flask](https://img.shields.io/badge/Flask-3.1-000000?style=for-the-badge&logo=flask&logoColor=white)](https://flask.palletsprojects.com/)
[![SQL Server](https://img.shields.io/badge/SQL_Server-MSSQL-CC2927?style=for-the-badge&logo=microsoftsqlserver&logoColor=white)](https://www.microsoft.com/sql-server)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![JWT](https://img.shields.io/badge/JWT-Auth-000000?style=for-the-badge&logo=jsonwebtokens&logoColor=white)](https://jwt.io/)

**A full-stack mobile clinic management system with role-based access for Patients, Doctors, Staff, and Admins.**

*Book appointments, manage medical records, handle prescriptions, process payments, and generate reports — all from your phone.*

---

[Features](#-features) · [Tech Stack](#-tech-stack) · [Getting Started](#-getting-started) · [API Reference](#-api-reference) · [Architecture](#-architecture) · [License](#-license)

</div>

---

## Features

<table>
<tr>
<td width="50%">

### For Patients
- Register & login securely
- Book appointments with preferred doctors
- View upcoming & past appointments
- Access medical records & prescriptions
- Pay bills online (DuitNow QR, Touch N Go, Card, Cash)

</td>
<td width="50%">

### For Doctors
- View daily appointment schedule
- Record consultation notes & diagnoses
- Create digital prescriptions
- Access patient medical history

</td>
</tr>
<tr>
<td width="50%">

### For Staff
- Manage all appointments
- Generate patient bills
- View & filter all billing records
- Access operational reports

</td>
<td width="50%">

### For Admins
- Full system access
- Appointment & revenue reports
- Patient visit analytics
- Date-range filtered reporting

</td>
</tr>
</table>

---

## Tech Stack

<table>
<tr>
<td align="center" width="50%">

### Frontend (Mobile)

| Technology | Purpose |
|:--|:--|
| **React Native** 0.83 | Cross-platform mobile framework |
| **Expo** 55 | Development & build toolchain |
| **TypeScript** 5.9 | Type-safe development |
| **Expo Router** | File-based navigation |
| **React Navigation** | Tab & stack navigation |

</td>
<td align="center" width="50%">

### Backend (API)

| Technology | Purpose |
|:--|:--|
| **Flask** 3.1 | REST API framework |
| **SQLAlchemy** | ORM & database modeling |
| **MS SQL Server** | Relational database |
| **Flask-JWT-Extended** | Token-based authentication |
| **Marshmallow** | Request/response serialization |

</td>
</tr>
</table>

---

## Getting Started

### Prerequisites

- **Python** 3.10+
- **Node.js** 18+
- **SQL Server** with ODBC Driver 17
- **Expo CLI** (`npm install -g expo-cli`)

### 1. Clone the Repository

```bash
git clone https://github.com/meorezz/SmartClinic-Mobile-Clinic-Management-System.git
cd SmartClinic-Mobile-Clinic-Management-System
```

### 2. Backend Setup

```bash
cd FlaskAPI

# Install dependencies
pip install -r requirements.txt

# Configure environment
cp .env.example .env
# Edit .env with your database credentials

# Initialize the database
python init_db.py

# (Optional) Seed sample data
python seed_data.py

# Start the server
python run.py
```

> The API server will start at `http://localhost:5000`

### 3. Frontend Setup

```bash
cd SmartClinic

# Install dependencies
npm install

# Start the development server
npm start
```

#### Run on a specific platform:

```bash
npm run android    # Android emulator
npm run ios        # iOS simulator
npm run web        # Web browser
```

### Environment Variables

Create a `.env` file inside `FlaskAPI/` with the following:

```env
DB_SERVER=your-server-name
DB_NAME=SmartClinicDB
DB_DRIVER=ODBC Driver 17 for SQL Server
JWT_SECRET_KEY=your-secret-key
FLASK_ENV=development
FLASK_DEBUG=1
```

---

## API Reference

<details>
<summary><b>Authentication</b> — <code>/api/auth</code></summary>

| Method | Endpoint | Description |
|:--|:--|:--|
| `POST` | `/register` | Register a new user |
| `POST` | `/login` | Login & receive JWT token |
| `GET` | `/profile` | Get current user profile |

</details>

<details>
<summary><b>Appointments</b> — <code>/api/appointments</code></summary>

| Method | Endpoint | Description |
|:--|:--|:--|
| `POST` | `/` | Book a new appointment |
| `GET` | `/` | List appointments (role-filtered) |
| `GET` | `/:id` | Get appointment details |
| `PUT` | `/:id` | Update an appointment |
| `PUT` | `/:id/cancel` | Cancel an appointment |
| `GET` | `/available-slots` | Get available time slots |

</details>

<details>
<summary><b>Medical Records</b> — <code>/api/medical-records</code></summary>

| Method | Endpoint | Description |
|:--|:--|:--|
| `POST` | `/` | Create a medical record |
| `GET` | `/patient/:id` | Get records by patient |
| `GET` | `/:id` | Get specific record |
| `PUT` | `/:id` | Update a record |

</details>

<details>
<summary><b>Prescriptions</b> — <code>/api/prescriptions</code></summary>

| Method | Endpoint | Description |
|:--|:--|:--|
| `POST` | `/` | Create a prescription |
| `GET` | `/record/:id` | Get by medical record |
| `GET` | `/patient/:id` | Get by patient |
| `GET` | `/:id` | Get specific prescription |

</details>

<details>
<summary><b>Billing</b> — <code>/api/billing</code></summary>

| Method | Endpoint | Description |
|:--|:--|:--|
| `POST` | `/` | Generate a bill |
| `PUT` | `/:id/pay` | Process payment |
| `GET` | `/patient/:id` | Get patient bills |
| `GET` | `/:id` | Get specific bill |
| `GET` | `/` | List all bills (Staff only) |

</details>

<details>
<summary><b>Reports</b> — <code>/api/reports</code></summary>

| Method | Endpoint | Description |
|:--|:--|:--|
| `GET` | `/appointment-summary` | Appointment statistics |
| `GET` | `/revenue` | Revenue & payment reports |
| `GET` | `/patient-visits` | Patient visit analytics |

</details>

---

## Architecture

```
SmartClinic-Mobile-Clinic-Management-System/
│
├── FlaskAPI/                        # Backend
│   ├── app/
│   │   ├── __init__.py              # App factory (JWT, DB, CORS)
│   │   ├── models/                  # SQLAlchemy models
│   │   │   ├── user.py              #   User & role management
│   │   │   ├── patient.py           #   Patient profiles
│   │   │   ├── doctor.py            #   Doctor profiles
│   │   │   ├── clinic_staff.py      #   Staff profiles
│   │   │   ├── appointment.py       #   Appointment records
│   │   │   ├── medical_record.py    #   Consultation notes
│   │   │   ├── prescription.py      #   Prescriptions
│   │   │   └── billing.py           #   Invoices & payments
│   │   └── routes/                  # API blueprints
│   │       ├── auth.py              #   /api/auth
│   │       ├── patients.py          #   /api/patients
│   │       ├── doctors.py           #   /api/doctors
│   │       ├── staff.py             #   /api/staff
│   │       ├── appointments.py      #   /api/appointments
│   │       ├── medical_records.py   #   /api/medical-records
│   │       ├── prescriptions.py     #   /api/prescriptions
│   │       ├── billing.py           #   /api/billing
│   │       └── reports.py           #   /api/reports
│   ├── run.py                       # Dev server entry point
│   ├── init_db.py                   # DB initialization
│   ├── seed_data.py                 # Sample data seeder
│   └── requirements.txt             # Python dependencies
│
├── SmartClinic/                     # Frontend (React Native)
│   ├── src/
│   │   ├── app/                     # Expo Router pages
│   │   ├── components/              # Reusable UI components
│   │   ├── constants/               # Theme & config
│   │   └── hooks/                   # Custom React hooks
│   ├── assets/                      # Images & icons
│   ├── package.json                 # Node dependencies
│   └── app.json                     # Expo configuration
│
└── README.md
```

---

## Database Schema

```mermaid
erDiagram
    USER ||--o| PATIENT : has
    USER ||--o| DOCTOR : has
    USER ||--o| CLINIC_STAFF : has
    PATIENT ||--o{ APPOINTMENT : books
    DOCTOR ||--o{ APPOINTMENT : attends
    APPOINTMENT ||--o| MEDICAL_RECORD : generates
    MEDICAL_RECORD ||--o{ PRESCRIPTION : includes
    APPOINTMENT ||--o| BILLING : produces

    USER {
        int id PK
        string username
        string email
        string role
    }
    APPOINTMENT {
        int id PK
        date date
        time time
        string status
    }
    MEDICAL_RECORD {
        int id PK
        text symptoms
        text diagnosis
    }
    PRESCRIPTION {
        int id PK
        string medication
        string dosage
    }
    BILLING {
        int id PK
        float amount
        string payment_status
    }
```

---

## Payment Methods

| Method | Description |
|:--|:--|
| DuitNow QR | Instant bank transfer via QR code |
| Touch N Go | E-wallet payment |
| Card | Credit/Debit card payment |
| Cash | In-person cash payment |

---

## License

This project is licensed under the terms of the [MIT License](LICENSE).

---

<div align="center">

**Built with** &hearts; **by Meorezz, UNIMAS Final Year Software Engineering**

</div>
