import { Platform } from 'react-native';

// ─── HOW TO SET THE CORRECT IP ────────────────────────────────────────────────
// Android EMULATOR  → leave PHYSICAL_DEVICE_IP as null  (10.0.2.2 is used)
// Android PHYSICAL  → set PHYSICAL_DEVICE_IP to your PC's local IP, e.g.:
//                     const PHYSICAL_DEVICE_IP = '192.168.1.5';
// Find your PC IP:  run  ipconfig  (Windows) or  ifconfig  (Mac/Linux)
// ─────────────────────────────────────────────────────────────────────────────
const PHYSICAL_DEVICE_IP: string | null = null; // ← change this for physical device

const getBaseUrl = () => {
  if (Platform.OS === 'android') {
    const host = PHYSICAL_DEVICE_IP ?? '10.0.2.2';
    return `http://${host}:5000/api`;
  }
  return 'http://localhost:5000/api';
};

export const API_BASE_URL = getBaseUrl();

export const API_ENDPOINTS = {
  // Auth
  register: `${API_BASE_URL}/auth/register`,
  login: `${API_BASE_URL}/auth/login`,
  profile: `${API_BASE_URL}/auth/profile`,
  profileUpdate: `${API_BASE_URL}/auth/profile`,
  profilePicture: `${API_BASE_URL}/auth/profile/picture`,

  // Patients
  patients: `${API_BASE_URL}/patients`,

  // Doctors
  doctors: `${API_BASE_URL}/doctors`,

  // Staff
  staff: `${API_BASE_URL}/staff`,

  // Appointments
  appointments: `${API_BASE_URL}/appointments`,
  availableSlots: `${API_BASE_URL}/appointments/available-slots`,

  // Medical Records
  medicalRecords: `${API_BASE_URL}/medical-records`,

  // Medicines
  medicines: `${API_BASE_URL}/medicines`,

  // Prescriptions
  prescriptions: `${API_BASE_URL}/prescriptions`,

  // Billing
  billing: `${API_BASE_URL}/billing`,

  // Chat / SmartBot
  chat: `${API_BASE_URL}/chat`,

  // Reports
  reports: {
    appointmentSummary: `${API_BASE_URL}/reports/appointment-summary`,
    revenue: `${API_BASE_URL}/reports/revenue`,
    patientVisits: `${API_BASE_URL}/reports/patient-visits`,
  },

  // Notifications
  notifications: `${API_BASE_URL}/notifications`,
} as const;
