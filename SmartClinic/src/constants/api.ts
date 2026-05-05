import { Platform } from 'react-native';

// Android emulator uses 10.0.2.2 to reach host machine's localhost
// For physical device, use your computer's local IP address
const getBaseUrl = () => {
  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:5000/api';
  }
  return 'http://localhost:5000/api';
};

export const API_BASE_URL = getBaseUrl();

export const API_ENDPOINTS = {
  // Auth
  register: `${API_BASE_URL}/auth/register`,
  login: `${API_BASE_URL}/auth/login`,
  profile: `${API_BASE_URL}/auth/profile`,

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
