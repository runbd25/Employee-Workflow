import {
  ApplicationLanguage,
  ApplicationStatus,
  ApplicationType,
  AttendanceRecord,
  Employee,
  EmployeeApplication,
  LeaveSubtype,
} from '../types';
import { getLocalDateString } from './dateUtils';

export const APPLICATION_TYPE_OPTIONS: Array<{
  value: ApplicationType;
  labelEn: string;
  labelBn: string;
  shortLabel: string;
}> = [
  {
    value: 'leave',
    labelEn: 'Leave Application',
    labelBn: 'ছুটির আবেদন',
    shortLabel: 'Leave',
  },
  {
    value: 'late_explanation',
    labelEn: 'Late / Absent Explanation',
    labelBn: 'দেরি / অনুপস্থিতির কারণ দর্শানো',
    shortLabel: 'Late / Absent',
  },
  {
    value: 'work_from_home',
    labelEn: 'Work From Home',
    labelBn: 'বাসা থেকে কাজ (WFH)',
    shortLabel: 'WFH',
  },
  {
    value: 'early_departure',
    labelEn: 'Early Departure',
    labelBn: 'আগে অফিস ত্যাগের আবেদন',
    shortLabel: 'Early Out',
  },
  {
    value: 'general',
    labelEn: 'General Request',
    labelBn: 'সাধারণ আবেদন',
    shortLabel: 'General',
  },
];

export const LEAVE_SUBTYPE_OPTIONS: Array<{
  value: LeaveSubtype;
  labelEn: string;
  labelBn: string;
}> = [
  { value: 'Sick', labelEn: 'Sick Leave', labelBn: 'অসুস্থতাজনিত ছুটি' },
  { value: 'Casual', labelEn: 'Casual Leave', labelBn: 'নৈমিত্তিক ছুটি' },
  { value: 'Emergency', labelEn: 'Emergency Leave', labelBn: 'জরুরি ছুটি' },
  { value: 'Annual', labelEn: 'Annual Leave', labelBn: 'বার্ষিক ছুটি' },
  { value: 'Unpaid', labelEn: 'Unpaid Leave', labelBn: 'বিনা বেতনে ছুটি' },
];

export function getApplicationTypeLabel(
  type: ApplicationType,
  language: ApplicationLanguage = 'en'
): string {
  const found = APPLICATION_TYPE_OPTIONS.find((item) => item.value === type);
  if (!found) return language === 'bn' ? 'আবেদন' : 'Application';
  return language === 'bn' ? found.labelBn : found.labelEn;
}

export function getLeaveSubtypeLabel(
  subtype?: LeaveSubtype,
  language: ApplicationLanguage = 'en'
): string {
  if (!subtype) return language === 'bn' ? 'ছুটি' : 'Leave';
  const found = LEAVE_SUBTYPE_OPTIONS.find((item) => item.value === subtype);
  if (!found) return subtype;
  return language === 'bn' ? found.labelBn : found.labelEn;
}

function parseDateUtc(dateStr: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec((dateStr || '').trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const d = new Date(Date.UTC(year, month - 1, day));
  if (
    d.getUTCFullYear() !== year ||
    d.getUTCMonth() !== month - 1 ||
    d.getUTCDate() !== day
  ) {
    return null;
  }
  return d;
}

function formatUtcDateIso(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Calculates inclusive calendar days between two YYYY-MM-DD dates.
 * Returns 0 if either date is invalid or toDate < fromDate.
 */
export function calculateInclusiveDays(fromDate: string, toDate: string): number {
  const start = parseDateUtc(fromDate);
  const end = parseDateUtc(toDate);
  if (!start || !end) return 0;
  const diffMs = end.getTime() - start.getTime();
  if (diffMs < 0) return 0;
  return Math.round(diffMs / (24 * 60 * 60 * 1000)) + 1;
}

/**
 * Returns an array of YYYY-MM-DD date strings inclusive from fromDate to toDate (capped safely).
 */
export function expandDateRange(
  fromDate: string,
  toDate: string,
  maxDays: number = 60
): string[] {
  const start = parseDateUtc(fromDate);
  const end = parseDateUtc(toDate);
  if (!start || !end || end.getTime() < start.getTime()) return [];
  const total = Math.min(calculateInclusiveDays(fromDate, toDate), Math.max(1, maxDays));
  const dates: string[] = [];
  for (let i = 0; i < total; i += 1) {
    const next = new Date(start.getTime() + i * 24 * 60 * 60 * 1000);
    dates.push(formatUtcDateIso(next));
  }
  return dates;
}

export function formatDisplayDate(
  dateStr: string,
  language: ApplicationLanguage = 'en'
): string {
  const parsed = parseDateUtc(dateStr);
  if (!parsed) return dateStr;
  return parsed.toLocaleDateString(language === 'bn' ? 'bn-BD' : 'en-US', {
    timeZone: 'UTC',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatApplicationDateRange(
  fromDate: string,
  toDate: string,
  language: ApplicationLanguage = 'en'
): string {
  if (!fromDate) return '';
  if (!toDate || fromDate === toDate) {
    return formatDisplayDate(fromDate, language);
  }
  return `${formatDisplayDate(fromDate, language)} – ${formatDisplayDate(toDate, language)}`;
}

export function generateApplicationReferenceNo(
  existingCount: number = 0,
  dateStr?: string
): string {
  const compactDate = (dateStr || getLocalDateString(0)).replace(/-/g, '').slice(2);
  const seq = String(Math.max(1, existingCount + 1)).padStart(3, '0');
  const tail = String(Math.floor(10 + Math.random() * 89));
  return `APP-${compactDate}-${seq}${tail}`;
}

export interface DraftApplicationTemplateParams {
  employeeName: string;
  employeeRole: string;
  employeeDepartment: string;
  companyName?: string;
  type: ApplicationType;
  leaveSubtype?: LeaveSubtype;
  language: ApplicationLanguage;
  fromDate: string;
  toDate: string;
  reasonHint?: string;
}

export function buildApplicationTemplate(params: DraftApplicationTemplateParams): {
  subject: string;
  body: string;
} {
  const {
    employeeName,
    employeeRole,
    employeeDepartment,
    companyName = 'RunBD',
    type,
    leaveSubtype = 'Casual',
    language,
    fromDate,
    toDate,
    reasonHint,
  } = params;

  const days = Math.max(1, calculateInclusiveDays(fromDate, toDate) || 1);
  const isSingleDay = days === 1;
  const dateRangeEn = formatApplicationDateRange(fromDate, toDate, 'en');
  const dateRangeBn = formatApplicationDateRange(fromDate, toDate, 'bn');
  const dayWordEn = isSingleDay ? '1 day' : `${days} days`;
  const dayWordBn = `${days} দিন`;
  const cleanName = employeeName.trim() || 'Employee';
  const cleanRole = employeeRole.trim() || 'Staff';
  const cleanDept = employeeDepartment.trim() || 'Office';
  const hint = (reasonHint || '').trim();

  if (language === 'bn') {
    if (type === 'leave') {
      const subtypeBn = getLeaveSubtypeLabel(leaveSubtype, 'bn');
      const reasonLine =
        hint ||
        (leaveSubtype === 'Sick'
          ? 'হঠাৎ শারীরিক অসুস্থতার কারণে'
          : leaveSubtype === 'Emergency'
            ? 'জরুরি পারিবারিক প্রয়োজনে'
            : leaveSubtype === 'Annual'
              ? 'ব্যক্তিগত ও পারিবারিক প্রয়োজনে'
              : leaveSubtype === 'Unpaid'
                ? 'বিশেষ ব্যক্তিগত প্রয়োজনে'
                : 'ব্যক্তিগত প্রয়োজনে');
      return {
        subject: `${dayWordBn}ের ${subtypeBn}র জন্য আবেদন (${dateRangeBn})`,
        body: [
          `সম্মানিত কর্তৃপক্ষ,`,
          ``,
          `যথাযথ সম্মান প্রদর্শনপূর্বক বিনীত নিবেদন এই যে, আমি ${cleanName}, ${cleanDept} বিভাগের ${cleanRole} হিসেবে ${companyName}-এ কর্মরত আছি। ${reasonLine} আগামী ${dateRangeBn} (${dayWordBn}) তারিখে আমার পক্ষে অফিসে উপস্থিত থাকা সম্ভব হবে না।`,
          ``,
          `অতএব, অনুগ্রহপূর্বক আমাকে উক্ত ${dayWordBn} (${dateRangeBn}) ${subtypeBn} মঞ্জুর করলে আমি কৃতজ্ঞ থাকবো। ছুটিকালীন জরুরি প্রয়োজনে আমি ফোনে যোগাযোগযোগ্য থাকবো এবং ছুটি শেষে যথাসময়ে কাজে যোগদান করবো।`,
        ].join('\n'),
      };
    }

    if (type === 'late_explanation') {
      return {
        subject: `দেরিতে উপস্থিতি / অনুপস্থিতির কারণ দর্শানো (${dateRangeBn})`,
        body: [
          `সম্মানিত কর্তৃপক্ষ,`,
          ``,
          `বিনীত নিবেদন এই যে, আমি ${cleanName} (${cleanRole}, ${cleanDept})। ${hint || 'অনিবার্য ব্যক্তিগত/যানজটজনিত সমস্যার কারণে'} ${dateRangeBn} তারিখে আমি নির্ধারিত সময়ে অফিসে উপস্থিত হতে পারিনি।`,
          ``,
          `উক্ত অনিচ্ছাকৃত অসুবিধার জন্য আমি আন্তরিকভাবে দুঃখিত এবং ভবিষ্যতে সময়মতো উপস্থিত থাকার ব্যাপারে সচেষ্ট থাকবো। অনুগ্রহপূর্বক বিষয়টি সহানুভূতির সাথে বিবেচনা করার জন্য অনুরোধ করছি।`,
        ].join('\n'),
      };
    }

    if (type === 'work_from_home') {
      return {
        subject: `বাসা থেকে কাজ (Work From Home) করার অনুমতি (${dateRangeBn})`,
        body: [
          `সম্মানিত কর্তৃপক্ষ,`,
          ``,
          `বিনীত নিবেদন এই যে, ${hint || 'ব্যক্তিগত প্রয়োজনের কারণে'} আগামী ${dateRangeBn} (${dayWordBn}) তারিখে আমি অফিসের পরিবর্তে বাসা থেকে কাজ (Work From Home) করার অনুমতি প্রার্থনা করছি।`,
          ``,
          `উক্ত সময়ে আমি আমার নির্ধারিত সকল দায়িত্ব যথাসময়ে সম্পন্ন করবো এবং প্রয়োজন অনুযায়ী অনলাইনে ও ফোনে সক্রিয় থাকবো।`,
        ].join('\n'),
      };
    }

    if (type === 'early_departure') {
      return {
        subject: `নির্ধারিত সময়ের আগে অফিস ত্যাগের আবেদন (${dateRangeBn})`,
        body: [
          `সম্মানিত কর্তৃপক্ষ,`,
          ``,
          `বিনীত নিবেদন এই যে, ${hint || 'জরুরি ব্যক্তিগত প্রয়োজনে'} ${dateRangeBn} তারিখে নির্ধারিত অফিস সময় শেষ হওয়ার আগেই আমাকে অফিস ত্যাগ করতে হবে।`,
          ``,
          `অতএব, অনুগ্রহপূর্বক আমাকে উক্ত দিন আগে অফিস ত্যাগের অনুমতি প্রদান করলে বাধিত থাকবো।`,
        ].join('\n'),
      };
    }

    return {
      subject: `সাধারণ আবেদন — ${cleanName}`,
      body: [
        `সম্মানিত কর্তৃপক্ষ,`,
        ``,
        `যথাযথ সম্মান প্রদর্শনপূর্বক বিনীত নিবেদন এই যে, আমি ${cleanName} (${cleanRole}, ${cleanDept})। ${hint || 'এখানে আপনার আবেদনের বিস্তারিত কারণ লিখুন।'}`,
        ``,
        `অতএব, বিষয়টি বিবেচনা করে প্রয়োজনীয় ব্যবস্থা গ্রহণের জন্য বিনীত অনুরোধ জানাচ্ছি।`,
      ].join('\n'),
    };
  }

  // English templates
  if (type === 'leave') {
    const subtypeEn = getLeaveSubtypeLabel(leaveSubtype, 'en');
    const reasonLine =
      hint ||
      (leaveSubtype === 'Sick'
        ? 'I am currently unwell and have been advised to take rest.'
        : leaveSubtype === 'Emergency'
          ? 'I have an urgent personal/family matter that requires my immediate attention.'
          : leaveSubtype === 'Annual'
            ? 'I would like to take planned personal time off.'
            : leaveSubtype === 'Unpaid'
              ? 'Due to personal circumstances, I need to request unpaid time off.'
              : 'I have personal commitments to attend to.');
    return {
      subject: `Application for ${subtypeEn} (${dayWordEn}: ${dateRangeEn})`,
      body: [
        `Dear Management,`,
        ``,
        `I am writing to formally request ${subtypeEn.toLowerCase()} for ${dayWordEn}, from ${dateRangeEn}. ${reasonLine}`,
        ``,
        `I will ensure that my pending responsibilities are organized before my leave and remain reachable for urgent matters. I kindly request your approval and look forward to resuming my duties promptly after the leave period.`,
      ].join('\n'),
    };
  }

  if (type === 'late_explanation') {
    return {
      subject: `Explanation for Late Arrival / Absence (${dateRangeEn})`,
      body: [
        `Dear Management,`,
        ``,
        `I am writing to explain the reason for my late arrival / absence on ${dateRangeEn}. ${hint || 'Due to an unavoidable situation (e.g., traffic delay or personal emergency), I could not report on time.'}`,
        ``,
        `I sincerely apologize for the inconvenience caused and assure you that I will maintain punctuality moving forward. Thank you for your understanding.`,
      ].join('\n'),
    };
  }

  if (type === 'work_from_home') {
    return {
      subject: `Work From Home Request (${dayWordEn}: ${dateRangeEn})`,
      body: [
        `Dear Management,`,
        ``,
        `I kindly request permission to work from home for ${dayWordEn} (${dateRangeEn}). ${hint || 'Due to personal circumstances, working remotely will help me stay productive without interrupting ongoing deliverables.'}`,
        ``,
        `I will remain available online and by phone during official shift hours and complete all assigned tasks on schedule.`,
      ].join('\n'),
    };
  }

  if (type === 'early_departure') {
    return {
      subject: `Request for Early Departure (${dateRangeEn})`,
      body: [
        `Dear Management,`,
        ``,
        `I respectfully request permission to leave the office early on ${dateRangeEn}. ${hint || 'I have an urgent personal appointment that requires my presence.'}`,
        ``,
        `I will finish my priority tasks before leaving and remain reachable if anything urgent arises. Thank you for your kind consideration.`,
      ].join('\n'),
    };
  }

  return {
    subject: `General Application — ${cleanName}`,
    body: [
      `Dear Management,`,
      ``,
      `I am writing regarding a request for your consideration. ${hint || 'Please write the details of your request here.'}`,
      ``,
      `Thank you for your time and support.`,
    ].join('\n'),
  };
}

export interface ApplicationValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

export function validateApplicationInput(input: {
  employeeId: string;
  subject: string;
  body: string;
  fromDate: string;
  toDate: string;
}): ApplicationValidationResult {
  const errors: Record<string, string> = {};
  if (!input.employeeId.trim()) {
    errors.employeeId = 'Please select an employee.';
  }
  if (!input.subject.trim() || input.subject.trim().length < 3) {
    errors.subject = 'Subject must be at least 3 characters.';
  }
  if (!input.body.trim() || input.body.trim().length < 10) {
    errors.body = 'Application letter body must be at least 10 characters.';
  }
  const days = calculateInclusiveDays(input.fromDate, input.toDate);
  if (!parseDateUtc(input.fromDate)) {
    errors.fromDate = 'Enter a valid start date.';
  }
  if (!parseDateUtc(input.toDate)) {
    errors.toDate = 'Enter a valid end date.';
  } else if (days <= 0) {
    errors.toDate = 'End date must be on or after start date.';
  } else if (days > 60) {
    errors.toDate = 'Single application cannot exceed 60 days.';
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export interface ApplicationSummaryCounts {
  total: number;
  pending: number;
  approved: number;
  rejected: number;
  pendingLeave: number;
}

export function computeApplicationCounts(
  applications: EmployeeApplication[]
): ApplicationSummaryCounts {
  let pending = 0;
  let approved = 0;
  let rejected = 0;
  let pendingLeave = 0;

  for (const app of applications) {
    if (app.status === 'Pending') {
      pending += 1;
      if (app.type === 'leave') pendingLeave += 1;
    } else if (app.status === 'Approved') {
      approved += 1;
    } else if (app.status === 'Rejected') {
      rejected += 1;
    }
  }

  return {
    total: applications.length,
    pending,
    approved,
    rejected,
    pendingLeave,
  };
}

export function filterApplications(
  applications: EmployeeApplication[],
  filters: {
    searchQuery?: string;
    status?: 'All' | ApplicationStatus;
    type?: 'All' | ApplicationType;
    employeeId?: string;
  }
): EmployeeApplication[] {
  const q = (filters.searchQuery || '').trim().toLowerCase();
  const status = filters.status || 'All';
  const type = filters.type || 'All';
  const employeeId = filters.employeeId?.trim();

  return applications
    .filter((app) => {
      if (employeeId && app.employeeId !== employeeId) return false;
      if (status !== 'All' && app.status !== status) return false;
      if (type !== 'All' && app.type !== type) return false;
      if (!q) return true;
      return (
        app.employeeName.toLowerCase().includes(q) ||
        app.employeeDepartment.toLowerCase().includes(q) ||
        app.subject.toLowerCase().includes(q) ||
        app.referenceNo.toLowerCase().includes(q) ||
        app.body.toLowerCase().includes(q)
      );
    })
    .slice()
    .sort((a, b) => (b.submittedAt || '').localeCompare(a.submittedAt || ''));
}

/**
 * Builds AttendanceRecord entries marked 'Leave' for every date covered by an approved Leave Application.
 */
export function buildLeaveAttendanceRecordsFromApplication(
  application: EmployeeApplication
): AttendanceRecord[] {
  if (application.type !== 'leave') return [];
  const dates = expandDateRange(application.fromDate, application.toDate, 60);
  const label = getLeaveSubtypeLabel(application.leaveSubtype, 'en');
  const noteText = `Approved ${label} (${application.referenceNo})`;

  return dates.map((date) => ({
    id: `att-${application.employeeId}-${date}`,
    employeeId: application.employeeId,
    date,
    status: 'Leave',
    checkInTime: undefined,
    checkOutTime: undefined,
    notes: noteText,
    workingHours: 0,
    overtimeHours: 0,
  }));
}

/**
 * Formats an application as a clean plain-text formal letter ready for Copy / WhatsApp / Email.
 */
export function formatApplicationPlainText(
  app: EmployeeApplication,
  companyName: string = 'RunBD'
): string {
  const isBn = app.language === 'bn';
  const dateLabel = formatDisplayDate(app.submittedAt.slice(0, 10), app.language);
  const rangeLabel = formatApplicationDateRange(app.fromDate, app.toDate, app.language);
  const typeLabel = getApplicationTypeLabel(app.type, app.language);
  const subtypePart =
    app.type === 'leave' && app.leaveSubtype
      ? ` — ${getLeaveSubtypeLabel(app.leaveSubtype, app.language)}`
      : '';

  const lines = [
    `${companyName} — ${isBn ? 'অফিসিয়াল আবেদনপত্র' : 'Official Application Letter'}`,
    `${isBn ? 'রেফারেন্স নং' : 'Ref No'}: ${app.referenceNo}`,
    `${isBn ? 'তারিখ' : 'Date'}: ${dateLabel}`,
    ``,
    `${isBn ? 'বরাবর' : 'To'}: ${isBn ? 'ব্যবস্থাপনা কর্তৃপক্ষ' : 'Management / HR Department'}, ${companyName}`,
    `${isBn ? 'ধরন' : 'Type'}: ${typeLabel}${subtypePart}`,
    `${isBn ? 'আবেদনের তারিখসমূহ' : 'Applicable Date(s)'}: ${rangeLabel} (${app.totalDays} ${isBn ? 'দিন' : app.totalDays === 1 ? 'day' : 'days'})`,
    `${isBn ? 'বিষয়' : 'Subject'}: ${app.subject}`,
    ``,
    app.body.trim(),
  ];

  if (app.handoverNote?.trim()) {
    lines.push('', `${isBn ? 'দায়িত্ব হস্তান্তর' : 'Handover Note'}: ${app.handoverNote.trim()}`);
  }
  if (app.emergencyContact?.trim()) {
    lines.push(`${isBn ? 'জরুরি যোগাযোগ' : 'Emergency Contact'}: ${app.emergencyContact.trim()}`);
  }

  lines.push(
    '',
    isBn ? 'বিনীত নিবেদক,' : 'Sincerely,',
    app.employeeName,
    `${app.employeeRole} · ${app.employeeDepartment}`,
    app.employeePhone ? `${isBn ? 'ফোন' : 'Phone'}: ${app.employeePhone}` : '',
    '',
    `${isBn ? 'অবস্থা' : 'Status'}: ${app.status}${app.adminNote?.trim() ? ` (${app.adminNote.trim()})` : ''}`
  );

  return lines.filter((line, idx, arr) => !(line === '' && arr[idx - 1] === '')).join('\n');
}

export function buildApplicationFromEmployee(
  employee: Pick<Employee, 'id' | 'name' | 'role' | 'department' | 'email' | 'phone'>,
  input: {
    type: ApplicationType;
    leaveSubtype?: LeaveSubtype;
    language: ApplicationLanguage;
    subject: string;
    body: string;
    fromDate: string;
    toDate: string;
    handoverNote?: string;
    emergencyContact?: string;
  },
  existingCount: number = 0
): EmployeeApplication {
  const nowIso = new Date().toISOString();
  const totalDays = Math.max(1, calculateInclusiveDays(input.fromDate, input.toDate) || 1);
  return {
    id: `app-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    referenceNo: generateApplicationReferenceNo(existingCount, nowIso.slice(0, 10)),
    employeeId: employee.id,
    employeeName: employee.name,
    employeeRole: employee.role,
    employeeDepartment: employee.department,
    employeeEmail: employee.email || '',
    employeePhone: employee.phone || '',
    type: input.type,
    leaveSubtype: input.type === 'leave' ? (input.leaveSubtype || 'Casual') : undefined,
    language: input.language,
    subject: input.subject.trim(),
    body: input.body.trim(),
    fromDate: input.fromDate,
    toDate: input.toDate,
    totalDays,
    handoverNote: input.handoverNote?.trim() || '',
    emergencyContact: input.emergencyContact?.trim() || '',
    status: 'Pending',
    submittedAt: nowIso,
  };
}

export const DEFAULT_APPLICATION_WHATSAPP_NUMBER = '+8801911334428';

/**
 * Normalizes a WhatsApp phone number into wa.me-compatible digits (e.g. "8801911334428").
 */
export function normalizeWhatsAppDigits(rawPhone?: string): string {
  const digits = (rawPhone || '').replace(/\D/g, '');
  if (!digits) {
    return DEFAULT_APPLICATION_WHATSAPP_NUMBER.replace(/\D/g, '');
  }
  if (digits.startsWith('01') && digits.length === 11) {
    return `88${digits}`;
  }
  if (digits.startsWith('1') && digits.length === 10) {
    return `880${digits}`;
  }
  return digits;
}

/**
 * Formats a concise, structured WhatsApp notification message when an application is submitted.
 */
export function formatApplicationWhatsAppMessage(
  app: EmployeeApplication,
  companyName: string = 'RunBD',
  portalOrigin: string = 'https://staff.runbd.org'
): string {
  const isBn = app.language === 'bn';
  const typeLabel = getApplicationTypeLabel(app.type, app.language);
  const subtypePart =
    app.type === 'leave' && app.leaveSubtype
      ? ` (${getLeaveSubtypeLabel(app.leaveSubtype, app.language)})`
      : '';
  const rangeLabel = formatApplicationDateRange(app.fromDate, app.toDate, app.language);
  const cleanOrigin = (portalOrigin || 'https://staff.runbd.org').trim().replace(/\/+$/, '');
  const reviewLink = `${cleanOrigin}/applications`;
  const officerLink = `${cleanOrigin}/attendance-portal`;
  const rawBody = (app.body || '').replace(/\s+/g, ' ').trim();
  const shortBody = rawBody.length > 220 ? `${rawBody.slice(0, 217)}...` : rawBody;

  if (isBn) {
    return [
      `নতুন আবেদন এসেছে — ${companyName}`,
      `রেফারেন্স: ${app.referenceNo}`,
      `এমপ্লয়ি: ${app.employeeName} (${app.employeeRole} · ${app.employeeDepartment})`,
      `ধরন: ${typeLabel}${subtypePart}`,
      `তারিখ: ${rangeLabel} (${app.totalDays} দিন)`,
      `বিষয়: ${app.subject}`,
      `স্ট্যাটাস: ${app.status === 'Pending' ? 'বিবেচনাধীন (Pending)' : app.status}`,
      shortBody ? `সংক্ষিপ্ত বিবরণ: ${shortBody}` : '',
      ``,
      `রিভিউ ও অনুমোদন লিংক:`,
      `অ্যাডমিন: ${reviewLink}`,
      `অ্যাটেন্ডেন্স পোর্টাল: ${officerLink}`,
    ]
      .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
      .join('\n');
  }

  return [
    `New Application Submitted — ${companyName}`,
    `Ref: ${app.referenceNo}`,
    `Employee: ${app.employeeName} (${app.employeeRole} · ${app.employeeDepartment})`,
    `Type: ${typeLabel}${subtypePart}`,
    `Dates: ${rangeLabel} (${app.totalDays} ${app.totalDays === 1 ? 'day' : 'days'})`,
    `Subject: ${app.subject}`,
    `Status: ${app.status}`,
    shortBody ? `Message: ${shortBody}` : '',
    ``,
    `Review & Approve:`,
    `Admin: ${reviewLink}`,
    `Attendance Portal: ${officerLink}`,
  ]
    .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
    .join('\n');
}

/**
 * Builds an instant click-to-send WhatsApp notification URL targeting the configured number.
 */
export function buildApplicationWhatsAppUrl(
  app: EmployeeApplication,
  whatsappNumber?: string,
  companyName: string = 'RunBD',
  portalOrigin: string = 'https://staff.runbd.org'
): string {
  const digits = normalizeWhatsAppDigits(whatsappNumber);
  const message = formatApplicationWhatsAppMessage(app, companyName, portalOrigin);
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

