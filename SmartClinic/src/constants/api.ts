// Azure App Service backend — works on all platforms (emulator, physical device, web)
const AZURE_API_URL = 'https://smartclinic-api-fyp.azurewebsites.net/api';

export const API_BASE_URL = AZURE_API_URL;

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

  // Chat / Reyna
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
