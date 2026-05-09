import * as SecureStore from 'expo-secure-store';
import { API_ENDPOINTS } from '@/constants/api';
import type {
  LoginResponse,
  User,
  Appointment,
  Doctor,
  Patient,
  Medicine,
  MedicalRecord,
  Prescription,
  Billing,
  AppointmentSummaryReport,
  RevenueReport,
  PatientVisitsReport,
  Notification,
} from '@/types';

const TOKEN_KEY = 'auth_token';

// In-memory cache — avoids a SecureStore read on every API call
let _tokenCache: string | null = null;

export async function getToken(): Promise<string | null> {
  if (_tokenCache !== null) return _tokenCache;
  _tokenCache = await SecureStore.getItemAsync(TOKEN_KEY);
  return _tokenCache;
}

export async function setToken(token: string): Promise<void> {
  _tokenCache = token;
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

export async function removeToken(): Promise<void> {
  _tokenCache = null;
  await SecureStore.deleteItemAsync(TOKEN_KEY);
}

async function authFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const token = await getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return fetch(url, { ...options, headers });
}

async function handleResponse<T>(response: Response): Promise<T> {
  const contentType = response.headers.get('content-type') ?? '';

  // If the server returned HTML (404 page, 500 error page, wrong URL, etc.)
  // don't try to parse it as JSON — give a clear error instead.
  if (!contentType.includes('application/json')) {
    const text = await response.text().catch(() => '');
    if (!response.ok) {
      if (response.status === 404) {
        throw new Error('API endpoint not found. Make sure the Flask server is running.');
      }
      if (response.status === 500) {
        throw new Error('Server error. Check Flask logs — the database may need migration.');
      }
      throw new Error(`Unexpected server response (${response.status}). Check your API URL and server.`);
    }
    // 2xx but not JSON — shouldn't happen but handle gracefully
    throw new Error('Server returned an unexpected non-JSON response.');
  }

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || data.message || `Request failed (${response.status})`);
  }
  return data as T;
}

// Auth
export async function login(username: string, password: string): Promise<LoginResponse> {
  const res = await fetch(API_ENDPOINTS.login, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  return handleResponse<LoginResponse>(res);
}

export async function register(data: Record<string, string>): Promise<User> {
  const res = await fetch(API_ENDPOINTS.register, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  return handleResponse<User>(res);
}

export async function getProfile(): Promise<User> {
  const res = await authFetch(API_ENDPOINTS.profile);
  return handleResponse<User>(res);
}

export async function updateProfile(data: {
  phone_number?: string;
  email?: string;
  full_name?: string;
  gender?: string;
  address?: string;
  date_of_birth?: string;
  specialization?: string;
  position?: string;
  department?: string;
}): Promise<User> {
  const res = await authFetch(API_ENDPOINTS.profileUpdate, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
  const result = await handleResponse<{ user: User }>(res);
  return result.user;
}

export async function uploadProfilePicture(base64DataUri: string): Promise<User> {
  const res = await authFetch(API_ENDPOINTS.profilePicture, {
    method: 'POST',
    body: JSON.stringify({ profile_picture: base64DataUri }),
  });
  const result = await handleResponse<{ user: User }>(res);
  return result.user;
}

// Doctors
export async function getDoctors(): Promise<Doctor[]> {
  const res = await authFetch(API_ENDPOINTS.doctors);
  return handleResponse<Doctor[]>(res);
}

export async function getDoctor(id: number): Promise<Doctor> {
  const res = await authFetch(`${API_ENDPOINTS.doctors}/${id}`);
  return handleResponse<Doctor>(res);
}

// Patients
export async function getPatients(): Promise<Patient[]> {
  const res = await authFetch(API_ENDPOINTS.patients);
  return handleResponse<Patient[]>(res);
}

export async function getPatient(id: number): Promise<Patient> {
  const res = await authFetch(`${API_ENDPOINTS.patients}/${id}`);
  return handleResponse<Patient>(res);
}

// Appointments
export async function getAppointments(): Promise<Appointment[]> {
  const res = await authFetch(API_ENDPOINTS.appointments);
  return handleResponse<Appointment[]>(res);
}

export async function getAppointment(id: number): Promise<Appointment> {
  const res = await authFetch(`${API_ENDPOINTS.appointments}/${id}`);
  return handleResponse<Appointment>(res);
}

export async function bookAppointment(data: {
  doctor_id: number;
  appointment_date: string;
  appointment_time: string;
  reason?: string;
  notes?: string;
}): Promise<Appointment> {
  const res = await authFetch(API_ENDPOINTS.appointments, {
    method: 'POST',
    body: JSON.stringify(data),
  });
  return handleResponse<Appointment>(res);
}

export async function updateAppointment(
  id: number,
  data: Partial<Appointment>
): Promise<Appointment> {
  const res = await authFetch(`${API_ENDPOINTS.appointments}/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
  return handleResponse<Appointment>(res);
}

export async function cancelAppointment(id: number): Promise<Appointment> {
  const res = await authFetch(`${API_ENDPOINTS.appointments}/${id}/cancel`, {
    method: 'PUT',
  });
  return handleResponse<Appointment>(res);
}

export async function getAvailableSlots(
  doctorId: number,
  date: string
): Promise<string[]> {
  const res = await authFetch(
    `${API_ENDPOINTS.availableSlots}?doctor_id=${doctorId}&date=${date}`
  );
  const data = await handleResponse<{ available_slots: string[] }>(res);
  return data.available_slots;
}

// Medical Records
export async function getPatientMedicalRecords(patientId: number): Promise<MedicalRecord[]> {
  const res = await authFetch(`${API_ENDPOINTS.medicalRecords}/patient/${patientId}`);
  return handleResponse<MedicalRecord[]>(res);
}

export async function getMedicalRecord(id: number): Promise<MedicalRecord> {
  const res = await authFetch(`${API_ENDPOINTS.medicalRecords}/${id}`);
  return handleResponse<MedicalRecord>(res);
}

export async function createMedicalRecord(data: {
  patient_id: number;
  appointment_id: number;
  diagnosis: string;
  symptoms?: string;
  treatment?: string;
}): Promise<MedicalRecord> {
  const res = await authFetch(API_ENDPOINTS.medicalRecords, {
    method: 'POST',
    body: JSON.stringify(data),
  });
  const result = await handleResponse<{ record: MedicalRecord }>(res);
  return result.record;
}

// Medicines
export async function getMedicines(search?: string): Promise<Medicine[]> {
  const params = search ? `?search=${encodeURIComponent(search)}` : '';
  try {
    const res = await authFetch(`${API_ENDPOINTS.medicines}/${params}`);
    return handleResponse<Medicine[]>(res);
  } catch (err: any) {
    if (err.message === 'Network request failed') {
      throw new Error('Cannot reach server. Make sure Flask is running and the IP is correct.');
    }
    throw err;
  }
}

// Prescriptions
export async function getPatientPrescriptions(patientId: number): Promise<Prescription[]> {
  const res = await authFetch(`${API_ENDPOINTS.prescriptions}/patient/${patientId}`);
  return handleResponse<Prescription[]>(res);
}

export async function getRecordPrescriptions(recordId: number): Promise<Prescription[]> {
  const res = await authFetch(`${API_ENDPOINTS.prescriptions}/record/${recordId}`);
  return handleResponse<Prescription[]>(res);
}

export async function createPrescription(data: {
  record_id: number;
  medicine_id: number;
  dosage: string;
  frequency: string;
  duration?: string;
  instructions?: string;
}): Promise<Prescription> {
  const res = await authFetch(API_ENDPOINTS.prescriptions, {
    method: 'POST',
    body: JSON.stringify(data),
  });
  const result = await handleResponse<{ prescription: Prescription }>(res);
  return result.prescription;
}

// Billing
export async function getPatientBillings(patientId: number): Promise<Billing[]> {
  const res = await authFetch(`${API_ENDPOINTS.billing}/patient/${patientId}`);
  return handleResponse<Billing[]>(res);
}

export async function getAllBillings(): Promise<Billing[]> {
  const res = await authFetch(API_ENDPOINTS.billing);
  return handleResponse<Billing[]>(res);
}

export async function getBilling(id: number): Promise<Billing> {
  const res = await authFetch(`${API_ENDPOINTS.billing}/${id}`);
  return handleResponse<Billing>(res);
}

export async function createBilling(data: {
  appointment_id: number;
  total_amount: number;
  description?: string;
}): Promise<Billing> {
  const res = await authFetch(API_ENDPOINTS.billing, {
    method: 'POST',
    body: JSON.stringify(data),
  });
  return handleResponse<Billing>(res);
}

export async function updateBillingAmount(
  id: number,
  consultationFee: number,
  medicineTotal: number,
  description?: string
): Promise<Billing> {
  const res = await authFetch(`${API_ENDPOINTS.billing}/${id}/update`, {
    method: 'PUT',
    body: JSON.stringify({ consultation_fee: consultationFee, medicine_total: medicineTotal, description }),
  });
  return handleResponse<Billing>(res);
}

export async function payBilling(
  id: number,
  paymentMethod: string
): Promise<Billing> {
  const res = await authFetch(`${API_ENDPOINTS.billing}/${id}/pay`, {
    method: 'PUT',
    body: JSON.stringify({ payment_method: paymentMethod }),
  });
  return handleResponse<Billing>(res);
}

// Notifications
export async function getNotifications(): Promise<Notification[]> {
  const res = await authFetch(API_ENDPOINTS.notifications);
  return handleResponse<Notification[]>(res);
}

export async function getUnreadCount(): Promise<number> {
  const res = await authFetch(`${API_ENDPOINTS.notifications}/unread-count`);
  const data = await handleResponse<{ unread_count: number }>(res);
  return data.unread_count;
}

export async function markNotificationRead(id: number): Promise<void> {
  const res = await authFetch(`${API_ENDPOINTS.notifications}/${id}/read`, {
    method: 'PUT',
  });
  await handleResponse<unknown>(res);
}

export async function markAllNotificationsRead(): Promise<void> {
  const res = await authFetch(`${API_ENDPOINTS.notifications}/read-all`, {
    method: 'PUT',
  });
  await handleResponse<unknown>(res);
}

// Reports
export async function getAppointmentSummary(
  startDate?: string,
  endDate?: string
): Promise<AppointmentSummaryReport> {
  const params = new URLSearchParams();
  if (startDate) params.append('start_date', startDate);
  if (endDate) params.append('end_date', endDate);
  const res = await authFetch(
    `${API_ENDPOINTS.reports.appointmentSummary}?${params.toString()}`
  );
  return handleResponse<AppointmentSummaryReport>(res);
}

export async function getRevenueReport(
  startDate?: string,
  endDate?: string
): Promise<RevenueReport> {
  const params = new URLSearchParams();
  if (startDate) params.append('start_date', startDate);
  if (endDate) params.append('end_date', endDate);
  const res = await authFetch(
    `${API_ENDPOINTS.reports.revenue}?${params.toString()}`
  );
  return handleResponse<RevenueReport>(res);
}

export async function getPatientVisitsReport(
  startDate?: string,
  endDate?: string
): Promise<PatientVisitsReport> {
  const params = new URLSearchParams();
  if (startDate) params.append('start_date', startDate);
  if (endDate) params.append('end_date', endDate);
  const res = await authFetch(
    `${API_ENDPOINTS.reports.patientVisits}?${params.toString()}`
  );
  return handleResponse<PatientVisitsReport>(res);
}
