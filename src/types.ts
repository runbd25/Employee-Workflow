export type EmploymentStatus = 'Active' | 'Inactive' | 'On Leave';

export interface Employee {
  id: string;
  name: string;
  fatherName?: string;
  motherName?: string;
  nid?: string;
  role: string;
  department: string;
  email: string;
  phone: string;
  hiredDate: string;
  salary: number;
  address: string;
  status: EmploymentStatus;
  avatarUrl: string;
}

export type AttendanceStatus = 'Present' | 'Late' | 'Absent' | 'Leave';

export interface AttendanceRecord {
  id: string;
  employeeId: string;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  checkInTime?: string; // HH:mm
  checkOutTime?: string; // HH:mm
  notes?: string;
  workingHours?: number; // calculated hours
  overtimeHours?: number; // overtime beyond official shift
}

export interface Department {
  id: string;
  name: string;
  description: string;
  head: string;
}

export interface CompanySettings {
  companyName: string;
  workStartTime: string; // HH:mm (e.g. 10:00)
  workEndTime: string;   // HH:mm (e.g. 19:00)
  lateGraceMinutes: number; // configurable grace minutes after workStartTime
  currency: string;
  timezone: string;
}

export interface AdminAccount {
  name: string;
  email: string;
  passwordHash: string;
  salt: string;
  createdAt: string;
}

export interface IntegrationConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
  googleSheetsWebhookUrl: string;
  lastGoogleSheetsSyncAt?: string;
}
