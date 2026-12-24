import { UserRole } from '../types';

export type AppTab =
  | 'dashboard'
  | 'attendance'
  | 'applications'
  | 'employee-sheets'
  | 'salary'
  | 'employees'
  | 'analytics'
  | 'settings';

export const OPERATOR_PORTAL_PATH = '/attendance-portal';
export const SALARY_PORTAL_PATH = '/salary-portal';
export const EMPLOYEE_SELF_PORTAL_PATH = '/checkin';
export const EMPLOYEE_APPLY_PORTAL_PATH = '/apply';
export const LEGACY_EMPLOYEE_SELF_PORTAL_PATH = '/my-attendance';
export const SALARY_RECEIPT_PATH = '/receipt';
export const SHORT_SALARY_RECEIPT_PATH = '/r';
export const OFFER_LETTER_PATH = '/offer';
export const SHORT_OFFER_LETTER_PATH = '/o';

export interface ParsedAppRoute {
  tab: AppTab;
  employeeId?: string;
  isLoginPath: boolean;
  needsCanonicalReplace: boolean;
}

export const TAB_ROUTE_PATHS: Record<AppTab, string> = {
  dashboard: '/dashboard',
  attendance: '/daily-attendance',
  applications: '/applications',
  'employee-sheets': '/employee-sheets',
  salary: '/salary',
  employees: '/employee-list',
  analytics: '/analytics',
  settings: '/settings',
};

const TAB_PAGE_TITLES: Record<AppTab, string> = {
  dashboard: 'Dashboard Overview',
  attendance: 'Daily Attendance',
  applications: 'Applications & Leave',
  'employee-sheets': 'Employee Sheets',
  salary: 'Salary & Payouts',
  employees: 'Employee List',
  analytics: 'Analytics & Reports',
  settings: 'Settings',
};

function normalizePathname(rawPathname: string): string {
  const withoutQuery = (rawPathname || '/').split('?')[0].split('#')[0];
  const trimmed = withoutQuery.replace(/\/+$/, '');
  return trimmed === '' ? '/' : trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
}

export function buildRoutePath(tab: AppTab, options?: { employeeId?: string | null }): string {
  const basePath = TAB_ROUTE_PATHS[tab] || TAB_ROUTE_PATHS.dashboard;
  if (
    (tab === 'employee-sheets' || tab === 'salary') &&
    options?.employeeId &&
    options.employeeId.trim()
  ) {
    return `${basePath}/${encodeURIComponent(options.employeeId.trim())}`;
  }
  return basePath;
}

export function parsePathname(rawPathname: string): ParsedAppRoute {
  const normalized = normalizePathname(rawPathname);
  const lower = normalized.toLowerCase();

  if (lower === '/login') {
    return {
      tab: 'dashboard',
      isLoginPath: true,
      needsCanonicalReplace: normalized !== '/login',
    };
  }

  if (lower === '/' || lower === '/dashboard') {
    return {
      tab: 'dashboard',
      isLoginPath: false,
      needsCanonicalReplace: normalized !== '/dashboard',
    };
  }

  if (lower === '/daily-attendance' || lower === '/attendance') {
    return {
      tab: 'attendance',
      isLoginPath: false,
      needsCanonicalReplace: normalized !== '/daily-attendance',
    };
  }

  if (lower === '/applications' || lower === '/leave-applications') {
    return {
      tab: 'applications',
      isLoginPath: false,
      needsCanonicalReplace: normalized !== '/applications',
    };
  }

  if (lower === '/employee-sheets') {
    return {
      tab: 'employee-sheets',
      isLoginPath: false,
      needsCanonicalReplace: normalized !== '/employee-sheets',
    };
  }

  if (lower.startsWith('/employee-sheets/')) {
    const rawSegment = normalized.slice('/employee-sheets/'.length);
    const firstPart = rawSegment.split('/')[0] || '';
    let decodedId = firstPart;
    try {
      decodedId = decodeURIComponent(firstPart);
    } catch {
      decodedId = firstPart;
    }
    const cleanId = decodedId.trim();
    if (!cleanId) {
      return {
        tab: 'employee-sheets',
        isLoginPath: false,
        needsCanonicalReplace: true,
      };
    }
    const canonical = buildRoutePath('employee-sheets', { employeeId: cleanId });
    return {
      tab: 'employee-sheets',
      employeeId: cleanId,
      isLoginPath: false,
      needsCanonicalReplace: normalized !== canonical,
    };
  }

  if (lower === '/salary' || lower === '/payroll' || lower === '/salaries') {
    return {
      tab: 'salary',
      isLoginPath: false,
      needsCanonicalReplace: normalized !== '/salary',
    };
  }

  if (lower.startsWith('/salary/')) {
    const rawSegment = normalized.slice('/salary/'.length);
    const firstPart = rawSegment.split('/')[0] || '';
    let decodedId = firstPart;
    try {
      decodedId = decodeURIComponent(firstPart);
    } catch {
      decodedId = firstPart;
    }
    const cleanId = decodedId.trim();
    if (!cleanId) {
      return {
        tab: 'salary',
        isLoginPath: false,
        needsCanonicalReplace: true,
      };
    }
    const canonical = buildRoutePath('salary', { employeeId: cleanId });
    return {
      tab: 'salary',
      employeeId: cleanId,
      isLoginPath: false,
      needsCanonicalReplace: normalized !== canonical,
    };
  }

  if (lower === '/employee-list' || lower === '/employees' || lower === '/employee-directory') {
    return {
      tab: 'employees',
      isLoginPath: false,
      needsCanonicalReplace: normalized !== '/employee-list',
    };
  }

  if (lower === '/analytics' || lower === '/analytics-reports') {
    return {
      tab: 'analytics',
      isLoginPath: false,
      needsCanonicalReplace: normalized !== '/analytics',
    };
  }

  if (lower === '/settings') {
    return {
      tab: 'settings',
      isLoginPath: false,
      needsCanonicalReplace: normalized !== '/settings',
    };
  }

  // Fallback for unknown routes
  return {
    tab: 'dashboard',
    isLoginPath: false,
    needsCanonicalReplace: true,
  };
}

export function isOperatorPortalPathname(rawPathname: string): boolean {
  const normalized = normalizePathname(rawPathname).toLowerCase();
  return normalized === OPERATOR_PORTAL_PATH;
}

export function isSalaryPortalPathname(rawPathname: string): boolean {
  const normalized = normalizePathname(rawPathname).toLowerCase();
  return normalized === SALARY_PORTAL_PATH;
}

export function isEmployeeApplyPortalPathname(rawPathname: string): boolean {
  const normalized = normalizePathname(rawPathname).toLowerCase();
  return (
    normalized === EMPLOYEE_APPLY_PORTAL_PATH ||
    normalized.startsWith(`${EMPLOYEE_APPLY_PORTAL_PATH}/`)
  );
}

export function isEmployeeSelfPortalPathname(rawPathname: string): boolean {
  const normalized = normalizePathname(rawPathname).toLowerCase();
  return (
    normalized === EMPLOYEE_SELF_PORTAL_PATH ||
    normalized.startsWith(`${EMPLOYEE_SELF_PORTAL_PATH}/`) ||
    normalized === LEGACY_EMPLOYEE_SELF_PORTAL_PATH ||
    isEmployeeApplyPortalPathname(rawPathname)
  );
}

export function parseEmployeeSelfSlug(rawPathname: string): string | null {
  const normalized = normalizePathname(rawPathname);
  const lower = normalized.toLowerCase();
  const basePrefix = lower.startsWith(`${EMPLOYEE_APPLY_PORTAL_PATH}/`)
    ? `${EMPLOYEE_APPLY_PORTAL_PATH}/`
    : lower.startsWith(`${EMPLOYEE_SELF_PORTAL_PATH}/`)
      ? `${EMPLOYEE_SELF_PORTAL_PATH}/`
      : null;
  if (!basePrefix) return null;
  const rawSlug = normalized.slice(basePrefix.length).split('/')[0] || '';
  if (!rawSlug) return null;
  try {
    return decodeURIComponent(rawSlug).trim() || null;
  } catch {
    return rawSlug.trim() || null;
  }
}

export function isSalaryReceiptPathname(rawPathname: string): boolean {
  const normalized = normalizePathname(rawPathname).toLowerCase();
  return (
    normalized === SALARY_RECEIPT_PATH ||
    normalized.startsWith(`${SALARY_RECEIPT_PATH}/`) ||
    normalized === SHORT_SALARY_RECEIPT_PATH ||
    normalized.startsWith(`${SHORT_SALARY_RECEIPT_PATH}/`)
  );
}

export function parseSalaryReceiptPath(
  rawPathname: string
): { kind: 'payment' | 'statement'; targetId: string; salaryMonth?: string } | null {
  const normalized = normalizePathname(rawPathname);
  const lower = normalized.toLowerCase();

  let rest = '';
  let isShortPrefix = false;
  if (lower.startsWith(`${SHORT_SALARY_RECEIPT_PATH}/`)) {
    rest = normalized.slice(SHORT_SALARY_RECEIPT_PATH.length + 1);
    isShortPrefix = true;
  } else if (lower.startsWith(`${SALARY_RECEIPT_PATH}/`)) {
    rest = normalized.slice(SALARY_RECEIPT_PATH.length + 1);
  } else {
    return null;
  }

  const segments = rest.split('/').filter(Boolean);
  if (segments.length === 0) return null;

  const decodeSeg = (seg: string) => {
    try {
      return decodeURIComponent(seg).trim();
    } catch {
      return seg.trim();
    }
  };

  const firstLower = segments[0].toLowerCase();
  if (firstLower === 'statement' || (isShortPrefix && firstLower === 's')) {
    const empId = segments[1] ? decodeSeg(segments[1]) : '';
    if (!empId) return null;
    const rawMonth = segments[2] ? decodeSeg(segments[2]) : '';
    const salaryMonth = /^\d{4}-\d{2}$/.test(rawMonth) ? rawMonth : undefined;
    return salaryMonth
      ? { kind: 'statement', targetId: empId, salaryMonth }
      : { kind: 'statement', targetId: empId };
  }

  const paymentId = decodeSeg(segments[0]);
  if (!paymentId) return null;
  return { kind: 'payment', targetId: paymentId };
}

export function isOfferLetterPathname(rawPathname: string): boolean {
  const normalized = normalizePathname(rawPathname).toLowerCase();
  return (
    normalized === OFFER_LETTER_PATH ||
    normalized.startsWith(`${OFFER_LETTER_PATH}/`) ||
    normalized === SHORT_OFFER_LETTER_PATH ||
    normalized.startsWith(`${SHORT_OFFER_LETTER_PATH}/`)
  );
}

export function parseOfferLetterPath(rawPathname: string): { employeeId: string } | null {
  const normalized = normalizePathname(rawPathname);
  const lower = normalized.toLowerCase();

  let rest = '';
  if (lower.startsWith(`${SHORT_OFFER_LETTER_PATH}/`)) {
    rest = normalized.slice(SHORT_OFFER_LETTER_PATH.length + 1);
  } else if (lower.startsWith(`${OFFER_LETTER_PATH}/`)) {
    rest = normalized.slice(OFFER_LETTER_PATH.length + 1);
  } else {
    return null;
  }

  const firstSeg = rest.split('/').filter(Boolean)[0] || '';
  if (!firstSeg) return null;

  try {
    const decoded = decodeURIComponent(firstSeg).trim();
    return decoded ? { employeeId: decoded } : null;
  } catch {
    const trimmed = firstSeg.trim();
    return trimmed ? { employeeId: trimmed } : null;
  }
}

export function resolveCanonicalPathForRole(
  rawPathname: string,
  isAuthenticated: boolean,
  role: UserRole
): {
  path: string;
  tab: AppTab;
  employeeId?: string;
  isOperatorPortal: boolean;
  isEmployeeSelfPortal: boolean;
  needsReplace: boolean;
} {
  const normalized = normalizePathname(rawPathname);

  if (!isAuthenticated) {
    return {
      path: '/login',
      tab: 'dashboard',
      isOperatorPortal: false,
      isEmployeeSelfPortal: false,
      needsReplace: normalized !== '/login',
    };
  }

  if (role === 'attendance_operator') {
    return {
      path: OPERATOR_PORTAL_PATH,
      tab: 'attendance',
      isOperatorPortal: true,
      isEmployeeSelfPortal: false,
      needsReplace: normalized !== OPERATOR_PORTAL_PATH,
    };
  }

  if (role === 'salary_manager') {
    return {
      path: SALARY_PORTAL_PATH,
      tab: 'salary',
      isOperatorPortal: false,
      isEmployeeSelfPortal: false,
      needsReplace: normalized !== SALARY_PORTAL_PATH,
    };
  }

  if (role === 'employee_self') {
    return {
      path: EMPLOYEE_SELF_PORTAL_PATH,
      tab: 'attendance',
      isOperatorPortal: false,
      isEmployeeSelfPortal: true,
      needsReplace: normalized !== EMPLOYEE_SELF_PORTAL_PATH,
    };
  }

  if (
    isOperatorPortalPathname(normalized) ||
    isSalaryPortalPathname(normalized) ||
    isEmployeeSelfPortalPathname(normalized)
  ) {
    return {
      path: TAB_ROUTE_PATHS.dashboard,
      tab: 'dashboard',
      isOperatorPortal: false,
      isEmployeeSelfPortal: false,
      needsReplace: true,
    };
  }

  const parsed = parsePathname(normalized);
  if (parsed.isLoginPath) {
    return {
      path: TAB_ROUTE_PATHS.dashboard,
      tab: 'dashboard',
      isOperatorPortal: false,
      isEmployeeSelfPortal: false,
      needsReplace: true,
    };
  }

  const canonical = buildRoutePath(parsed.tab, {
    employeeId: parsed.employeeId ?? null,
  });

  return {
    path: canonical,
    tab: parsed.tab,
    employeeId: parsed.employeeId,
    isOperatorPortal: false,
    isEmployeeSelfPortal: false,
    needsReplace: parsed.needsCanonicalReplace || normalized !== canonical,
  };
}

export function getRouteTitle(
  tab: AppTab,
  companyName: string = 'RunBD',
  isAuthenticated: boolean = true,
  role: UserRole = 'admin'
): string {
  const brand = companyName.trim() || 'RunBD';
  if (!isAuthenticated) {
    return `Workspace Login · ${brand}`;
  }
  if (role === 'attendance_operator') {
    return `Daily Attendance Portal · ${brand}`;
  }
  if (role === 'salary_manager') {
    return `Salary & Payouts Portal · ${brand}`;
  }
  if (role === 'employee_self') {
    return `My Attendance Portal · ${brand}`;
  }
  const pageTitle = TAB_PAGE_TITLES[tab] || TAB_PAGE_TITLES.dashboard;
  return `${pageTitle} · ${brand}`;
}
