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
  preferredPaymentMethod?: PaymentMethod;
  bkashNumber?: string;
  nagadNumber?: string;
  rocketNumber?: string;
  bankAccount?: string;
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
  checkInLat?: number; // live GPS latitude captured at punch-in
  checkInLng?: number; // live GPS longitude captured at punch-in
  checkInAccuracy?: number; // GPS accuracy in meters
  checkInLocationAt?: string; // ISO timestamp when GPS was captured
  checkInLocationLabel?: string; // optional location label
}

export interface Department {
  id: string;
  name: string;
  description: string;
  head: string;
}

export interface CompanySettings {
  companyName: string;
  publicPortalUrl?: string; // e.g. https://staff.runbd.org
  applicationWhatsAppNumber?: string; // e.g. +8801911334428
  workStartTime: string; // HH:mm (e.g. 10:00)
  workEndTime: string;   // HH:mm (e.g. 19:00)
  lateGraceMinutes: number; // configurable grace minutes after workStartTime
  currency: string;
  timezone: string;
}

export type UserRole = 'admin' | 'attendance_operator' | 'salary_manager' | 'employee_self';

export interface OperatorEmployee {
  id: string;
  name: string;
  role: string;
  department: string;
  status: EmploymentStatus;
  avatarUrl: string;
}

export interface SelfEmployeeProfile {
  id: string;
  name: string;
  role: string;
  department: string;
  status: EmploymentStatus;
  email: string;
  phone: string;
  hiredDate: string;
  avatarUrl: string;
}

export interface AdminAccount {
  name: string;
  email: string;
  passwordHash: string;
  salt: string;
  createdAt: string;
  role?: UserRole;
  employeeId?: string;
}

export interface IntegrationConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
  googleSheetsWebhookUrl: string;
  lastGoogleSheetsSyncAt?: string;
}

export type ApplicationType =
  | 'leave'
  | 'late_explanation'
  | 'work_from_home'
  | 'early_departure'
  | 'general';

export type LeaveSubtype = 'Casual' | 'Sick' | 'Annual' | 'Emergency' | 'Unpaid';

export type ApplicationLanguage = 'bn' | 'en';

export type ApplicationStatus = 'Pending' | 'Approved' | 'Rejected';

export interface EmployeeApplication {
  id: string;
  referenceNo: string;
  employeeId: string;
  employeeName: string;
  employeeRole: string;
  employeeDepartment: string;
  employeeEmail?: string;
  employeePhone?: string;
  type: ApplicationType;
  leaveSubtype?: LeaveSubtype;
  language: ApplicationLanguage;
  subject: string;
  body: string;
  fromDate: string; // YYYY-MM-DD
  toDate: string;   // YYYY-MM-DD
  totalDays: number;
  handoverNote?: string;
  emergencyContact?: string;
  status: ApplicationStatus;
  adminNote?: string;
  submittedAt: string; // ISO string
  reviewedAt?: string; // ISO string
  reviewedBy?: string;
}

export type PaymentMethod = 'bKash' | 'Nagad' | 'Rocket' | 'Bank' | 'Cash';

export interface SalaryPayment {
  id: string;
  employeeId: string;
  employeeName: string;
  salaryMonth: string; // YYYY-MM (which month's salary this installment counts toward)
  paymentDate: string; // YYYY-MM-DD (actual date paid)
  amount: number;      // positive amount in BDT
  method: PaymentMethod;
  accountNumber?: string; // optional bKash/Nagad/Rocket/Bank number
  transactionId?: string; // optional TrxID or receipt reference
  note?: string;
  createdAt: string;   // ISO string
  recordedBy?: string;
}
