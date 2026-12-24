import { Employee, AttendanceRecord, Department, CompanySettings } from '../types';
import { getLocalDateString } from '../utils/dateUtils';

export const INITIAL_DEPARTMENTS: Department[] = [
  { id: 'd1', name: 'Engineering', description: 'Software engineering, QA, and infrastructure', head: 'Department Lead' },
  { id: 'd2', name: 'Product & Design', description: 'Product management, UX/UI design, and user research', head: 'Department Lead' },
  { id: 'd3', name: 'Marketing', description: 'Growth, content marketing, and brand strategy', head: 'Department Lead' },
  { id: 'd4', name: 'Sales & Success', description: 'Account management, enterprise sales, and customer support', head: 'Department Lead' },
  { id: 'd5', name: 'Human Resources', description: 'People ops, talent acquisition, and culture', head: 'Department Lead' },
  { id: 'd6', name: 'Finance & Legal', description: 'Accounting, payroll, and corporate compliance', head: 'Department Lead' },
];

export const INITIAL_EMPLOYEES: Employee[] = [];

export const INITIAL_SETTINGS: CompanySettings = {
  companyName: 'RunBD',
  publicPortalUrl: 'https://staff.runbd.org',
  applicationWhatsAppNumber: '+8801911334428',
  workStartTime: '10:00',
  workEndTime: '19:00',
  lateGraceMinutes: 0,
  currency: 'BDT (৳)',
  timezone: 'Asia/Dhaka (BST)',
};

export const getDateString = (daysAgo: number = 0, timezone?: string): string => {
  return getLocalDateString(daysAgo, timezone || INITIAL_SETTINGS.timezone);
};

export const generateInitialAttendance = (): AttendanceRecord[] => {
  return [];
};
