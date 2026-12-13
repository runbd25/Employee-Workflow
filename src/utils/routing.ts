export type AppTab =
  | 'dashboard'
  | 'attendance'
  | 'employee-sheets'
  | 'employees'
  | 'analytics'
  | 'settings';

export interface ParsedAppRoute {
  tab: AppTab;
  employeeId?: string;
  isLoginPath: boolean;
  needsCanonicalReplace: boolean;
}

export const TAB_ROUTE_PATHS: Record<AppTab, string> = {
  dashboard: '/dashboard',
  attendance: '/daily-attendance',
  'employee-sheets': '/employee-sheets',
  employees: '/employee-list',
  analytics: '/analytics',
  settings: '/settings',
};

const TAB_PAGE_TITLES: Record<AppTab, string> = {
  dashboard: 'Dashboard Overview',
  attendance: 'Daily Attendance',
  'employee-sheets': 'Employee Sheets',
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
  if (tab === 'employee-sheets' && options?.employeeId && options.employeeId.trim()) {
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

export function getRouteTitle(
  tab: AppTab,
  companyName: string = 'RunBD',
  isAuthenticated: boolean = true
): string {
  const brand = companyName.trim() || 'RunBD';
  if (!isAuthenticated) {
    return `Admin Login · ${brand}`;
  }
  const pageTitle = TAB_PAGE_TITLES[tab] || TAB_PAGE_TITLES.dashboard;
  return `${pageTitle} · ${brand}`;
}
