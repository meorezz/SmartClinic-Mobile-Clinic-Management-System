export type UserRole = 'Patient' | 'Doctor' | 'Staff';

export interface User {
  user_id: number;
  username: string;
  email: string;
  phone_number: string;
  role: UserRole;
  profile_picture?: string | null;
  created_at: string;
  patient?: Patient;
  doctor?: Doctor;
  clinic_staff?: ClinicStaff;
}

export interface Patient {
  patient_id: number;
  user_id: number;
  full_name: string;
  date_of_birth: string;
  gender: string;
  address?: string;
}

export interface Doctor {
  doctor_id: number;
  user_id: number;
  full_name: string;
  specialization: string;
  license_number: string;
}

export interface ClinicStaff {
  staff_id: number;
  user_id: number;
  full_name: string;
  position: string;
  department?: string;
}

export interface Appointment {
  appointment_id: number;
  patient_id: number;
  doctor_id: number;
  patient_name?: string;
  doctor_name?: string;
  appointment_date: string;
  appointment_time: string;
  status: 'Pending' | 'Confirmed' | 'Cancelled' | 'Completed';
  reason?: string;
  notes?: string;
  created_at: string;
  patient?: Patient;
  doctor?: Doctor;
}

export interface MedicalRecord {
  record_id: number;
  patient_id: number;
  appointment_id: number;
  patient_name?: string;
  created_at: string;
  symptoms?: string;
  diagnosis: string;
  treatment?: string;
  prescriptions?: Prescription[];
}

export interface Medicine {
  medicine_id: number;
  registration_number?: string | null;
  generic_name: string;
  brand_name?: string | null;
  dosage_form?: string | null;
  strength?: string | null;
  packaging_description?: string | null;
  quantity?: number | null;
  retail_price?: number | null;
  is_active: boolean;
}

export interface Prescription {
  prescription_id: number;
  record_id: number;
  doctor_id: number;
  medicine_id: number;
  // Convenience fields returned by the backend to_dict()
  medication_name?: string | null;
  brand_name?: string | null;
  dosage_form?: string | null;
  doctor_name?: string;
  dosage: string;
  frequency: string;
  duration?: string;
  instructions?: string;
  date_issued: string;
  doctor?: Doctor;
}

export interface Billing {
  billing_id: number;
  appointment_id: number;
  patient_id: number;
  patient_name?: string;
  total_amount: number;
  payment_status: 'Unpaid' | 'Paid' | 'Partial';
  payment_method?: string;
  payment_date?: string;
  description?: string;
  created_at: string;
  patient?: Patient;
  appointment?: Appointment;
}

export interface LoginResponse {
  access_token: string;
  user: User;
  message: string;
}

export interface AvailableSlot {
  time: string;
  available: boolean;
}

export interface AppointmentSummaryReport {
  total_appointments: number;
  by_status: Record<string, number>;
  start_date: string;
  end_date: string;
  generated_at: string;
}

export interface RevenueReport {
  total_revenue: number;
  total_unpaid: number;
  by_payment_method: Record<string, number>;
  start_date: string;
  end_date: string;
  generated_at: string;
}

export interface PatientVisitsReport {
  total_patients: number;
  patients: Array<{
    patient_id: number;
    full_name: string;
    visit_count: number;
  }>;
  start_date: string;
  end_date: string;
  generated_at: string;
}

export type NotificationType = 'appointment' | 'billing' | 'prescription' | 'medical_record' | 'general';

export interface Notification {
  notification_id: number;
  user_id: number;
  title: string;
  message: string;
  type: NotificationType;
  related_id?: number;
  is_read: boolean;
  created_at: string;
}