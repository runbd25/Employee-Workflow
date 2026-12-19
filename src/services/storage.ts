import { Employee, AttendanceRecord, Department, CompanySettings } from '../types';
import { INITIAL_EMPLOYEES, INITIAL_DEPARTMENTS, INITIAL_SETTINGS, generateInitialAttendance } from '../data/initialData';

const KEYS = {
  EMPLOYEES: 'workforce_employees_v2',
  ATTENDANCE: 'workforce_attendance_v2',
  DEPARTMENTS: 'workforce_departments_v2',
  SETTINGS: 'workforce_settings_v2',
};

export const getEmployees = (): Employee[] => {
  const data = localStorage.getItem(KEYS.EMPLOYEES);
  if (!data) {
    localStorage.setItem(KEYS.EMPLOYEES, JSON.stringify(INITIAL_EMPLOYEES));
    return INITIAL_EMPLOYEES;
  }
  try {
    const parsed = JSON.parse(data) as Employee[];
    if (!Array.isArray(parsed)) return INITIAL_EMPLOYEES;
    return parsed.map((emp) => ({
      ...emp,
      fatherName: emp.fatherName || '',
      motherName: emp.motherName || '',
      nid: emp.nid || '',
    }));
  } catch {
    return INITIAL_EMPLOYEES;
  }
};

export const saveEmployees = (employees: Employee[]): void => {
  localStorage.setItem(KEYS.EMPLOYEES, JSON.stringify(employees));
};

export const getAttendanceRecords = (): AttendanceRecord[] => {
  const data = localStorage.getItem(KEYS.ATTENDANCE);
  if (!data) {
    const initial = generateInitialAttendance();
    localStorage.setItem(KEYS.ATTENDANCE, JSON.stringify(initial));
    return initial;
  }
  try {
    return JSON.parse(data);
  } catch {
    return generateInitialAttendance();
  }
};

export const saveAttendanceRecords = (records: AttendanceRecord[]): void => {
  localStorage.setItem(KEYS.ATTENDANCE, JSON.stringify(records));
};

export const getDepartments = (): Department[] => {
  const data = localStorage.getItem(KEYS.DEPARTMENTS);
  if (!data) {
    localStorage.setItem(KEYS.DEPARTMENTS, JSON.stringify(INITIAL_DEPARTMENTS));
    return INITIAL_DEPARTMENTS;
  }
  try {
    return JSON.parse(data);
  } catch {
    return INITIAL_DEPARTMENTS;
  }
};

export const saveDepartments = (depts: Department[]): void => {
  localStorage.setItem(KEYS.DEPARTMENTS, JSON.stringify(depts));
};

export const getCompanySettings = (): CompanySettings => {
  const data = localStorage.getItem(KEYS.SETTINGS);
  if (!data) {
    localStorage.setItem(KEYS.SETTINGS, JSON.stringify(INITIAL_SETTINGS));
    return INITIAL_SETTINGS;
  }
  try {
    const parsed = JSON.parse(data) as Partial<CompanySettings>;
    const merged = { ...INITIAL_SETTINGS, ...parsed };
    if (!merged.companyName || merged.companyName === 'WorkForce Pro Inc.') {
      merged.companyName = INITIAL_SETTINGS.companyName;
    }
    if (!merged.publicPortalUrl || !merged.publicPortalUrl.trim()) {
      merged.publicPortalUrl = INITIAL_SETTINGS.publicPortalUrl;
    }
    if (!merged.applicationWhatsAppNumber || !merged.applicationWhatsAppNumber.trim()) {
      merged.applicationWhatsAppNumber = INITIAL_SETTINGS.applicationWhatsAppNumber;
    }
    return merged;
  } catch {
    return INITIAL_SETTINGS;
  }
};

export const saveCompanySettings = (settings: CompanySettings): void => {
  localStorage.setItem(KEYS.SETTINGS, JSON.stringify(settings));
};

export const resetSampleDatabase = (): void => {
  localStorage.removeItem(KEYS.EMPLOYEES);
  localStorage.removeItem(KEYS.ATTENDANCE);
  localStorage.removeItem(KEYS.DEPARTMENTS);
  localStorage.removeItem(KEYS.SETTINGS);
};

export const resetAllData = (): void => {
  resetSampleDatabase();
  localStorage.removeItem('workforce_admin_account_v1');
  localStorage.removeItem('workforce_admin_session_v1');
};
