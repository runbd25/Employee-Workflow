/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Employee,
  AttendanceRecord,
  Department,
  CompanySettings,
  AdminAccount,
  IntegrationConfig,
  UserRole,
  EmployeeApplication,
  SalaryPayment,
} from './types';
import {
  getEmployees,
  saveEmployees,
  getAttendanceRecords,
  saveAttendanceRecords,
  getDepartments,
  saveDepartments,
  getCompanySettings,
  saveCompanySettings,
  resetSampleDatabase,
} from './services/storage';
import {
  FIXED_ADMIN_ACCOUNT,
  getActiveSession,
  clearAdminSession,
  authenticateEmployeeSelfByLink,
} from './services/auth';
import {
  getIntegrationConfig,
  clearIntegrationConfig,
  isSupabaseConfigured,
  isGoogleSheetsConfigured,
} from './services/integrations';
import {
  getSupabaseClient,
  fetchEmployeesFromSupabase,
  insertEmployeeToSupabase,
  updateEmployeeInSupabase,
  deleteEmployeeFromSupabase,
  fetchAttendanceFromSupabase,
  upsertAttendanceInSupabase,
} from './services/supabaseClient';
import {
  syncEmployeeToGoogleSheets,
  syncAttendanceBatchToGoogleSheets,
  syncAllEmployeeSheetTabsToGoogleSheets,
  syncEmployeeSheetTabToGoogleSheets,
  syncAllEmployeeSalaryTabsToGoogleSheets,
  syncEmployeeSalarySheetTabToGoogleSheets,
  notifyApplicationWebhook,
  notifySalaryPaymentWebhook,
  getSyncedAttendanceLedger,
  filterUnsyncedAttendanceRecords,
} from './services/googleSheets';
import {
  APPLICATIONS_STORAGE_KEY,
  fetchApplications,
  getLocalApplications,
  upsertApplication,
  deleteApplication,
} from './services/applications';
import {
  SALARY_PAYMENTS_STORAGE_KEY,
  fetchSalaryPayments,
  getLocalSalaryPayments,
  upsertSalaryPayment,
  deleteSalaryPayment,
} from './services/salary';
import {
  WorkspaceTableStatus,
  clearWorkspaceSyncMissingCache,
  deleteDepartmentFromSupabase,
  fetchCompanySettingsFromSupabase,
  fetchDepartmentsFromSupabase,
  fetchOfferLettersFromSupabase,
  probeWorkspaceTableStatuses,
  syncAllDepartmentsToSupabase,
  syncAllLocalOfferLettersToSupabase,
  upsertCompanySettingsToSupabase,
  upsertDepartmentToSupabase,
} from './services/workspaceSync';
import { getLocalDateString } from './utils/dateUtils';
import {
  buildLeaveAttendanceRecordsFromApplication,
  computeApplicationCounts,
} from './utils/applicationUtils';
import { findDuplicateTransactionPayment } from './utils/salaryUtils';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { Dashboard } from './components/Dashboard';
import { AttendanceView } from './components/AttendanceView';
import { ApplicationsView } from './components/ApplicationsView';
import { EmployeeSheetsView } from './components/EmployeeSheetsView';
import { SalaryView } from './components/SalaryView';
import { EmployeeList } from './components/EmployeeList';
import { EmployeeModal } from './components/EmployeeModal';
import { EmployeeDetailModal } from './components/EmployeeDetailModal';
import { AnalyticsView } from './components/AnalyticsView';
import { SettingsView } from './components/SettingsView';
import { NotificationModal, buildTodayNotifications } from './components/NotificationModal';
import { AuthScreen } from './components/AuthScreen';
import { OperatorAttendancePortal } from './components/OperatorAttendancePortal';
import { SalaryManagerPortal } from './components/SalaryManagerPortal';
import { EmployeeSelfAttendancePortal } from './components/EmployeeSelfAttendancePortal';
import { ToastContainer, ToastMessage } from './components/Toast';
import { INITIAL_SETTINGS, getDateString } from './data/initialData';
import {
  buildEmployeesCsvContent,
  getDailyAttendanceEmployees,
  sanitizeEmployeesForOperator,
  sanitizeEmployeesForSalary,
  filterOperatorSubmittableRecords,
  sanitizeSingleEmployeeForSelf,
  validateEmployeeSelfSubmission,
} from './utils/attendanceUtils';
import {
  AppTab,
  TAB_ROUTE_PATHS,
  OPERATOR_PORTAL_PATH,
  SALARY_PORTAL_PATH,
  EMPLOYEE_SELF_PORTAL_PATH,
  EMPLOYEE_APPLY_PORTAL_PATH,
  buildRoutePath,
  parsePathname,
  isOperatorPortalPathname,
  isSalaryPortalPathname,
  isEmployeeSelfPortalPathname,
  isEmployeeApplyPortalPathname,
  isSalaryReceiptPathname,
  parseSalaryReceiptPath,
  isOfferLetterPathname,
  parseOfferLetterPath,
  parseEmployeeSelfSlug,
  resolveCanonicalPathForRole,
  getRouteTitle,
} from './utils/routing';
import { PublicSalaryReceiptRoute } from './components/PublicSalaryReceiptRoute';
import { PublicOfferLetterRoute } from './components/PublicOfferLetterRoute';
import { OfferLetterModal } from './components/OfferLetterModal';
import { Loader2 } from 'lucide-react';

function isValidAppTab(tab: string): tab is AppTab {
  return tab in TAB_ROUTE_PATHS;
}

export default function App() {
  const initialPathname =
    typeof window !== 'undefined' ? window.location.pathname : '/dashboard';
  const initialSearch =
    typeof window !== 'undefined' ? window.location.search : '';
  const initialSearchParams = new URLSearchParams(initialSearch);
  const initialLinkEmpId =
    initialSearchParams.get('emp')?.trim() || parseEmployeeSelfSlug(initialPathname) || '';
  const initialLinkCode =
    initialSearchParams.get('pin')?.trim() || initialSearchParams.get('code')?.trim() || '';
  const initialParsedRoute = parsePathname(initialPathname);
  const initialSession = (() => {
    try {
      return getActiveSession();
    } catch {
      return null;
    }
  })();

  const [activeTab, setActiveTab] = useState<AppTab>(() => initialParsedRoute.tab);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);

  // Auth states (initialized synchronously so there is no dashboard flash)
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() =>
    Boolean(initialSession?.authenticated)
  );
  const [sessionRole, setSessionRole] = useState<UserRole>(
    () => initialSession?.role ?? 'admin'
  );
  const [sessionAccount, setSessionAccount] = useState<AdminAccount>(
    () => initialSession?.account ?? FIXED_ADMIN_ACCOUNT
  );
  const adminAccount: AdminAccount = FIXED_ADMIN_ACCOUNT;
  const [selfPortalInitialView, setSelfPortalInitialView] = useState<'checkin' | 'applications'>(() =>
    isEmployeeApplyPortalPathname(initialPathname) ? 'applications' : 'checkin'
  );
  const pendingSelfLinkRef = useRef<{ empId: string; code: string; openApply: boolean } | null>(
    isEmployeeSelfPortalPathname(initialPathname) && initialLinkEmpId && initialLinkCode
      ? {
          empId: initialLinkEmpId,
          code: initialLinkCode,
          openApply: isEmployeeApplyPortalPathname(initialPathname),
        }
      : null
  );
  const pendingRedirectRef = useRef<{ tab: AppTab; employeeId?: string } | null>(
    !initialParsedRoute.isLoginPath &&
      !isOperatorPortalPathname(initialPathname) &&
      !isSalaryPortalPathname(initialPathname) &&
      !isEmployeeSelfPortalPathname(initialPathname) &&
      !isSalaryReceiptPathname(initialPathname) &&
      !isOfferLetterPathname(initialPathname)
      ? { tab: initialParsedRoute.tab, employeeId: initialParsedRoute.employeeId }
      : null
  );

  // Integration & loading states
  const [integrationConfig, setIntegrationConfig] = useState<IntegrationConfig>(() => getIntegrationConfig());
  const [isLoadingData, setIsLoadingData] = useState<boolean>(false);
  const [isEmployeesReady, setIsEmployeesReady] = useState<boolean>(false);
  const [isSavingAttendance, setIsSavingAttendance] = useState<boolean>(false);
  const [isSavingApplication, setIsSavingApplication] = useState<boolean>(false);
  const [isSavingSalary, setIsSavingSalary] = useState<boolean>(false);
  const [isSyncingSheets, setIsSyncingSheets] = useState<boolean>(false);
  const [isSyncingEmployeeTabs, setIsSyncingEmployeeTabs] = useState<boolean>(false);
  const [isSyncingSalaryTabs, setIsSyncingSalaryTabs] = useState<boolean>(false);
  const [isGoogleSheetsSynced, setIsGoogleSheetsSynced] = useState<boolean>(() =>
    Boolean(getIntegrationConfig().lastGoogleSheetsSyncAt)
  );
  const [sheetsSyncedLedger, setSheetsSyncedLedger] = useState<Record<string, string>>(() =>
    getSyncedAttendanceLedger()
  );

  // Data states
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [applications, setApplications] = useState<EmployeeApplication[]>([]);
  const [applicationsSource, setApplicationsSource] = useState<'supabase' | 'local'>('local');
  const [salaryPayments, setSalaryPayments] = useState<SalaryPayment[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [companySettings, setCompanySettings] = useState<CompanySettings>(INITIAL_SETTINGS);
  const [tableStatuses, setTableStatuses] = useState<WorkspaceTableStatus | null>(null);
  const [isSyncingWorkspace, setIsSyncingWorkspace] = useState<boolean>(false);
  const [selectedSheetEmployeeId, setSelectedSheetEmployeeId] = useState<string | null>(
    () => (initialParsedRoute.tab === 'employee-sheets' ? (initialParsedRoute.employeeId ?? null) : null)
  );
  const [selectedSalaryEmployeeId, setSelectedSalaryEmployeeId] = useState<string | null>(
    () => (initialParsedRoute.tab === 'salary' ? (initialParsedRoute.employeeId ?? null) : null)
  );

  // Modal states
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [employeeToEdit, setEmployeeToEdit] = useState<Employee | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState<boolean>(false);
  const [selectedEmployeeDetail, setSelectedEmployeeDetail] = useState<Employee | null>(null);
  const [isNotificationOpen, setIsNotificationOpen] = useState<boolean>(false);
  const [offerLetterEmployee, setOfferLetterEmployee] = useState<Employee | null>(null);

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Case A Google Maps Platform quota notice state
  const [isGmpQuotaExceeded, setIsGmpQuotaExceeded] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleQuotaExceeded = () => setIsGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
  }, []);

  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    const newToast: ToastMessage = {
      id: `toast-${Date.now()}-${Math.random()}`,
      type,
      message,
    };
    setToasts((prev) => [...prev, newToast]);
  }, []);

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const loadWorkspaceData = useCallback(async (config: IntegrationConfig) => {
    setDepartments(getDepartments());
    setCompanySettings(getCompanySettings());

    if (isSupabaseConfigured(config)) {
      setIsLoadingData(true);
      try {
        const [empResult, attResult, appResult, deptResult, settingsResult, statusResult] =
          await Promise.allSettled([
            fetchEmployeesFromSupabase(),
            fetchAttendanceFromSupabase(),
            fetchApplications(config),
            fetchDepartmentsFromSupabase(config),
            fetchCompanySettingsFromSupabase(config),
            probeWorkspaceTableStatuses(config),
          ]);

        if (empResult.status === 'fulfilled') {
          setEmployees(empResult.value);
        } else {
          showToast(
            empResult.reason instanceof Error
              ? `Supabase employees fetch failed: ${empResult.reason.message}`
              : 'Failed to load employees from Supabase.',
            'error'
          );
          setEmployees(getEmployees());
        }

        if (attResult.status === 'fulfilled') {
          setAttendanceRecords(attResult.value);
        } else {
          showToast(
            attResult.reason instanceof Error
              ? `Supabase attendance fetch failed: ${attResult.reason.message}`
              : 'Failed to load attendance from Supabase.',
            'error'
          );
          setAttendanceRecords(getAttendanceRecords());
        }

        if (appResult.status === 'fulfilled') {
          setApplications(appResult.value.applications);
          setApplicationsSource(appResult.value.source);
        } else {
          setApplications(getLocalApplications());
          setApplicationsSource('local');
        }

        if (deptResult.status === 'fulfilled') {
          setDepartments(deptResult.value.departments);
        } else {
          setDepartments(getDepartments());
        }

        if (settingsResult.status === 'fulfilled') {
          setCompanySettings(settingsResult.value.settings);
        } else {
          setCompanySettings(getCompanySettings());
        }

        if (statusResult.status === 'fulfilled') {
          setTableStatuses(statusResult.value);
          if (statusResult.value.offerLetters) {
            void fetchOfferLettersFromSupabase(config).catch(() => {});
          }
        }
      } finally {
        setIsLoadingData(false);
        setIsEmployeesReady(true);
      }
    } else {
      setEmployees(getEmployees());
      setAttendanceRecords(getAttendanceRecords());
      setApplications(getLocalApplications());
      setApplicationsSource('local');
      setTableStatuses(null);
      setIsEmployeesReady(true);
    }
  }, [showToast]);

  // Initial load (skip loading private HR tables on public digital receipt / offer letter links)
  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      (isSalaryReceiptPathname(window.location.pathname) ||
        isOfferLetterPathname(window.location.pathname))
    ) {
      setCompanySettings(getCompanySettings());
      return;
    }
    void loadWorkspaceData(integrationConfig);
  }, [integrationConfig, loadWorkspaceData]);

  // Role isolation: load salary records only for Admin, Attendance Manager & Salary Manager (blocked for employee_self)
  useEffect(() => {
    if (
      !isAuthenticated ||
      (sessionRole !== 'admin' &&
        sessionRole !== 'attendance_operator' &&
        sessionRole !== 'salary_manager')
    ) {
      setSalaryPayments([]);
      return;
    }

    let cancelled = false;
    const loadAdminSalary = async () => {
      if (isSupabaseConfigured(integrationConfig)) {
        try {
          const result = await fetchSalaryPayments(integrationConfig);
          if (!cancelled) setSalaryPayments(result.payments);
        } catch {
          if (!cancelled) setSalaryPayments(getLocalSalaryPayments());
        }
      } else {
        setSalaryPayments(getLocalSalaryPayments());
      }
    };

    void loadAdminSalary();
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, sessionRole, integrationConfig]);

  // Process direct Employee Self Check-In / Apply link once employees are loaded
  useEffect(() => {
    if (!isEmployeesReady || !pendingSelfLinkRef.current) return;
    const { empId, code, openApply } = pendingSelfLinkRef.current;
    pendingSelfLinkRef.current = null;

    const result = authenticateEmployeeSelfByLink(empId, code, employees);
    if (result.success && result.account) {
      setIsAuthenticated(true);
      setSessionRole('employee_self');
      setSessionAccount(result.account);
      setSelfPortalInitialView(openApply ? 'applications' : 'checkin');
      const targetPath = openApply ? EMPLOYEE_APPLY_PORTAL_PATH : EMPLOYEE_SELF_PORTAL_PATH;
      if (typeof window !== 'undefined' && window.location.pathname !== targetPath) {
        window.history.replaceState({ isEmployeeSelfPortal: true }, '', targetPath);
      }
      showToast(`Signed in as ${result.account.name}.`, 'success');
    } else {
      if (!isAuthenticated && typeof window !== 'undefined' && window.location.pathname !== '/login') {
        window.history.replaceState({ isLoginPath: true }, '', '/login');
      }
      showToast(result.error || 'Invalid employee portal link.', 'error');
    }
  }, [isEmployeesReady, employees, isAuthenticated, showToast]);

  // Cross-tab localStorage live sync
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleStorageChange = (event: StorageEvent) => {
      if (event.key === APPLICATIONS_STORAGE_KEY) {
        setApplications(getLocalApplications());
        return;
      }
      if (event.key === SALARY_PAYMENTS_STORAGE_KEY) {
        if (
          sessionRole === 'admin' ||
          sessionRole === 'attendance_operator' ||
          sessionRole === 'salary_manager'
        ) {
          setSalaryPayments(getLocalSalaryPayments());
        }
        return;
      }
      if (isSupabaseConfigured(integrationConfig)) return;
      if (event.key === 'workforce_attendance_v2') {
        setAttendanceRecords(getAttendanceRecords());
      } else if (event.key === 'workforce_employees_v2') {
        setEmployees(getEmployees());
      } else if (event.key === 'workforce_settings_v2') {
        setCompanySettings(getCompanySettings());
      } else if (event.key === 'workforce_departments_v2') {
        setDepartments(getDepartments());
      }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [integrationConfig, sessionRole]);

  // Real-time Supabase subscriptions for all workforce tables
  useEffect(() => {
    const client = getSupabaseClient(integrationConfig);
    if (!client) return;

    const channel = client
      .channel('workforce-realtime-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'employees' }, () => {
        void fetchEmployeesFromSupabase().then(setEmployees).catch(() => {});
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'attendance' }, () => {
        void fetchAttendanceFromSupabase().then(setAttendanceRecords).catch(() => {});
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'departments' }, () => {
        void fetchDepartmentsFromSupabase(integrationConfig)
          .then((res) => setDepartments(res.departments))
          .catch(() => {});
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'company_settings' }, () => {
        void fetchCompanySettingsFromSupabase(integrationConfig)
          .then((res) => setCompanySettings(res.settings))
          .catch(() => {});
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'employee_applications' }, () => {
        void fetchApplications(integrationConfig)
          .then((res) => {
            setApplications(res.applications);
            setApplicationsSource(res.source);
          })
          .catch(() => {});
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'salary_payments' }, () => {
        if (
          sessionRole === 'admin' ||
          sessionRole === 'attendance_operator' ||
          sessionRole === 'salary_manager'
        ) {
          void fetchSalaryPayments(integrationConfig)
            .then((res) => setSalaryPayments(res.payments))
            .catch(() => {});
        }
      })
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  }, [integrationConfig, sessionRole]);

  const navigateToTab = useCallback(
    (
      nextTab: string,
      options?: { employeeId?: string | null; replace?: boolean }
    ) => {
      const targetTab: AppTab = isValidAppTab(nextTab) ? nextTab : 'dashboard';
      const nextEmployeeId =
        options && 'employeeId' in options
          ? (options.employeeId ?? null)
          : targetTab === 'employee-sheets'
            ? selectedSheetEmployeeId
            : targetTab === 'salary'
              ? selectedSalaryEmployeeId
              : null;

      setActiveTab(targetTab);
      if (targetTab === 'employee-sheets') {
        setSelectedSheetEmployeeId(nextEmployeeId);
      } else if (targetTab === 'salary') {
        setSelectedSalaryEmployeeId(nextEmployeeId);
      }

      if (typeof window !== 'undefined') {
        const targetPath = buildRoutePath(targetTab, {
          employeeId:
            targetTab === 'employee-sheets' || targetTab === 'salary'
              ? nextEmployeeId
              : null,
        });
        if (window.location.pathname !== targetPath) {
          const method = options?.replace ? 'replaceState' : 'pushState';
          window.history[method](
            { tab: targetTab, employeeId: nextEmployeeId },
            '',
            targetPath
          );
        }
      }
    },
    [selectedSheetEmployeeId, selectedSalaryEmployeeId]
  );

  // Sync URL canonical path & handle browser Back/Forward navigation with strict role isolation
  useEffect(() => {
    if (typeof window === 'undefined') return;

    if (
      isSalaryReceiptPathname(window.location.pathname) ||
      isOfferLetterPathname(window.location.pathname)
    ) {
      return;
    }

    if (!isAuthenticated) {
      const keepSharedPortal =
        window.location.pathname === EMPLOYEE_SELF_PORTAL_PATH ||
        window.location.pathname === EMPLOYEE_APPLY_PORTAL_PATH;
      if (!pendingSelfLinkRef.current && !keepSharedPortal && window.location.pathname !== '/login') {
        window.history.replaceState({ isLoginPath: true }, '', '/login');
      }
    } else if (sessionRole === 'attendance_operator') {
      if (window.location.pathname !== OPERATOR_PORTAL_PATH) {
        window.history.replaceState({ isOperatorPortal: true }, '', OPERATOR_PORTAL_PATH);
      }
    } else if (sessionRole === 'salary_manager') {
      if (window.location.pathname !== SALARY_PORTAL_PATH) {
        window.history.replaceState({ isSalaryPortal: true }, '', SALARY_PORTAL_PATH);
      }
    } else if (sessionRole === 'employee_self') {
      const isValidSelfPath =
        window.location.pathname === EMPLOYEE_SELF_PORTAL_PATH ||
        window.location.pathname === EMPLOYEE_APPLY_PORTAL_PATH;
      if (!pendingSelfLinkRef.current && !isValidSelfPath) {
        window.history.replaceState({ isEmployeeSelfPortal: true }, '', EMPLOYEE_SELF_PORTAL_PATH);
      }
    } else {
      const activeEmpId =
        activeTab === 'employee-sheets'
          ? selectedSheetEmployeeId
          : activeTab === 'salary'
            ? selectedSalaryEmployeeId
            : null;
      const targetPath = buildRoutePath(activeTab, {
        employeeId: activeEmpId,
      });
      const resolved = resolveCanonicalPathForRole(window.location.pathname, true, 'admin');
      if (
        !pendingSelfLinkRef.current &&
        (window.location.pathname === '/' ||
          window.location.pathname === '/login' ||
          isOperatorPortalPathname(window.location.pathname) ||
          isSalaryPortalPathname(window.location.pathname) ||
          isEmployeeSelfPortalPathname(window.location.pathname) ||
          resolved.needsReplace)
      ) {
        window.history.replaceState(
          { tab: activeTab, employeeId: activeEmpId },
          '',
          targetPath
        );
      }
    }

    const handlePopState = () => {
      if (
        isSalaryReceiptPathname(window.location.pathname) ||
        isOfferLetterPathname(window.location.pathname)
      ) {
        return;
      }

      if (!isAuthenticated) {
        if (
          window.location.pathname !== '/login' &&
          window.location.pathname !== EMPLOYEE_SELF_PORTAL_PATH &&
          window.location.pathname !== EMPLOYEE_APPLY_PORTAL_PATH
        ) {
          window.history.replaceState({ isLoginPath: true }, '', '/login');
        }
        return;
      }

      if (sessionRole === 'attendance_operator') {
        if (window.location.pathname !== OPERATOR_PORTAL_PATH) {
          window.history.replaceState({ isOperatorPortal: true }, '', OPERATOR_PORTAL_PATH);
        }
        return;
      }

      if (sessionRole === 'salary_manager') {
        if (window.location.pathname !== SALARY_PORTAL_PATH) {
          window.history.replaceState({ isSalaryPortal: true }, '', SALARY_PORTAL_PATH);
        }
        return;
      }

      if (sessionRole === 'employee_self') {
        if (
          window.location.pathname !== EMPLOYEE_SELF_PORTAL_PATH &&
          window.location.pathname !== EMPLOYEE_APPLY_PORTAL_PATH
        ) {
          window.history.replaceState({ isEmployeeSelfPortal: true }, '', EMPLOYEE_SELF_PORTAL_PATH);
        }
        return;
      }

      const resolved = resolveCanonicalPathForRole(window.location.pathname, true, 'admin');
      setActiveTab(resolved.tab);
      setSelectedSheetEmployeeId(
        resolved.tab === 'employee-sheets' ? (resolved.employeeId ?? null) : null
      );
      setSelectedSalaryEmployeeId(
        resolved.tab === 'salary' ? (resolved.employeeId ?? null) : null
      );
      if (resolved.needsReplace) {
        window.history.replaceState(
          { tab: resolved.tab, employeeId: resolved.employeeId ?? null },
          '',
          resolved.path
        );
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [isAuthenticated, sessionRole, activeTab, selectedSheetEmployeeId, selectedSalaryEmployeeId]);

  // Keep browser tab title synchronized with the active route and role
  useEffect(() => {
    if (typeof document !== 'undefined') {
      if (typeof window !== 'undefined' && isSalaryReceiptPathname(window.location.pathname)) {
        const parsedReceipt = parseSalaryReceiptPath(window.location.pathname);
        const brand = companySettings.companyName.trim() || 'RunBD';
        document.title =
          parsedReceipt?.kind === 'statement'
            ? `Salary Statement · ${brand}`
            : `Salary Payment Receipt · ${brand}`;
        return;
      }
      if (typeof window !== 'undefined' && isOfferLetterPathname(window.location.pathname)) {
        const brand = companySettings.companyName.trim() || 'RunBD';
        document.title = `Offer Letter · ${brand}`;
        return;
      }
      document.title = getRouteTitle(
        activeTab,
        companySettings.companyName,
        isAuthenticated,
        sessionRole
      );
    }
  }, [activeTab, companySettings.companyName, isAuthenticated, sessionRole]);

  // Auth Handlers
  const handleAuthenticated = (account: AdminAccount, role: UserRole) => {
    const redirectTarget = pendingRedirectRef.current;
    pendingRedirectRef.current = null;
    pendingSelfLinkRef.current = null;
    setIsAuthenticated(true);
    setSessionRole(role);
    setSessionAccount(account);

    if (role === 'attendance_operator') {
      setActiveTab('attendance');
      setSelectedSheetEmployeeId(null);
      if (typeof window !== 'undefined' && window.location.pathname !== OPERATOR_PORTAL_PATH) {
        window.history.replaceState({ isOperatorPortal: true }, '', OPERATOR_PORTAL_PATH);
      }
      showToast(`Signed in as ${account.name}.`, 'success');
      return;
    }

    if (role === 'salary_manager') {
      setActiveTab('salary');
      setSelectedSheetEmployeeId(null);
      setSelectedSalaryEmployeeId(null);
      if (typeof window !== 'undefined' && window.location.pathname !== SALARY_PORTAL_PATH) {
        window.history.replaceState({ isSalaryPortal: true }, '', SALARY_PORTAL_PATH);
      }
      showToast(`Signed in as ${account.name}.`, 'success');
      return;
    }

    if (role === 'employee_self') {
      const openedFromApply =
        typeof window !== 'undefined' && isEmployeeApplyPortalPathname(window.location.pathname);
      setActiveTab('attendance');
      setSelectedSheetEmployeeId(null);
      setSelfPortalInitialView(openedFromApply ? 'applications' : 'checkin');
      const targetPath = openedFromApply ? EMPLOYEE_APPLY_PORTAL_PATH : EMPLOYEE_SELF_PORTAL_PATH;
      if (typeof window !== 'undefined' && window.location.pathname !== targetPath) {
        window.history.replaceState({ isEmployeeSelfPortal: true }, '', targetPath);
      }
      showToast(`Signed in as ${account.name}.`, 'success');
      return;
    }

    const targetTab = redirectTarget?.tab || 'dashboard';
    const targetEmpId = redirectTarget?.employeeId ?? null;
    navigateToTab(targetTab, { employeeId: targetEmpId, replace: true });
    showToast(`Welcome back, ${account.name}!`, 'success');
  };

  const handleLogout = () => {
    clearAdminSession();
    pendingRedirectRef.current = null;
    setIsAuthenticated(false);
    setSessionRole('admin');
    setSessionAccount(FIXED_ADMIN_ACCOUNT);
    setActiveTab('dashboard');
    setSelectedSheetEmployeeId(null);
    setSelectedSalaryEmployeeId(null);
    if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
      window.history.pushState({ isLoginPath: true }, '', '/login');
    }
    showToast('You have been logged out.', 'success');
  };

  // Data Handlers
  const handleSaveEmployee = async (emp: Employee) => {
    const exists = employees.some((e) => e.id === emp.id);
    const usingSupabase = isSupabaseConfigured(integrationConfig);

    try {
      let savedEmp = emp;
      if (usingSupabase) {
        savedEmp = exists ? await updateEmployeeInSupabase(emp) : await insertEmployeeToSupabase(emp);
      }

      const updated = exists
        ? employees.map((e) => (e.id === savedEmp.id ? savedEmp : e))
        : [savedEmp, ...employees];

      setEmployees(updated);
      if (!usingSupabase) {
        saveEmployees(updated);
      }

      showToast(
        exists
          ? `Successfully updated profile for ${savedEmp.name}!`
          : `Successfully added new employee ${savedEmp.name}!`,
        'success'
      );

      // Automatic background Google Sheets webhook sync when a new employee is added
      if (!exists && isGoogleSheetsConfigured(integrationConfig)) {
        void syncEmployeeToGoogleSheets(savedEmp, integrationConfig).then((res) => {
          if (res.synced) {
            setIsGoogleSheetsSynced(true);
            setIntegrationConfig(getIntegrationConfig());
            showToast(`Synced ${savedEmp.name} to Google Sheets!`, 'success');
          } else if (res.error) {
            showToast(`Google Sheets sync skipped: ${res.error}`, 'error');
          }
        });
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to save employee record.',
        'error'
      );
    }
  };

  const handleDeleteEmployee = async (id: string) => {
    const target = employees.find((e) => e.id === id);
    const usingSupabase = isSupabaseConfigured(integrationConfig);

    try {
      if (usingSupabase) {
        await deleteEmployeeFromSupabase(id);
      }
      const updated = employees.filter((e) => e.id !== id);
      const updatedAttendance = attendanceRecords.filter((r) => r.employeeId !== id);
      setEmployees(updated);
      setAttendanceRecords(updatedAttendance);
      if (!usingSupabase) {
        saveEmployees(updated);
        saveAttendanceRecords(updatedAttendance);
      }
      showToast(`Deleted employee ${target ? target.name : id}`, 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to delete employee.',
        'error'
      );
    }
  };

  const mergeAttendanceRecords = (
    existing: AttendanceRecord[],
    incoming: AttendanceRecord[]
  ): AttendanceRecord[] => {
    const next = [...existing];
    incoming.forEach((rec) => {
      const idx = next.findIndex((r) => r.employeeId === rec.employeeId && r.date === rec.date);
      if (idx >= 0) {
        next[idx] = rec;
      } else {
        next.push(rec);
      }
    });
    return next;
  };

  const handleSaveAttendance = async (dateRecords: AttendanceRecord[], selectedDate: string) => {
    const todayStr = getDateString(0, companySettings.timezone);
    const recordsToSave =
      sessionRole === 'attendance_operator'
        ? filterOperatorSubmittableRecords(dateRecords, attendanceRecords, todayStr)
        : dateRecords;

    if (sessionRole === 'attendance_operator' && recordsToSave.length === 0) {
      showToast('Saved attendance entries are locked and can only be edited by Admin.', 'error');
      return;
    }

    const effectiveDate = sessionRole === 'attendance_operator' ? todayStr : selectedDate;
    const usingSupabase = isSupabaseConfigured(integrationConfig);
    setIsSavingAttendance(true);
    try {
      const savedRows = usingSupabase
        ? await upsertAttendanceInSupabase(recordsToSave, employees)
        : recordsToSave;

      const merged = mergeAttendanceRecords(attendanceRecords, savedRows);
      setAttendanceRecords(merged);
      if (!usingSupabase) {
        saveAttendanceRecords(merged);
      }
      showToast(
        sessionRole === 'attendance_operator'
          ? `Daily attendance submitted for ${effectiveDate}!`
          : `Attendance saved for ${effectiveDate}!`,
        'success'
      );

      // Sync ONLY unsynced records once per (employee_id, date) — never push duplicates on re-save
      if (isGoogleSheetsConfigured(integrationConfig)) {
        const { unsynced } = filterUnsyncedAttendanceRecords(savedRows);
        if (unsynced.length > 0) {
          setIsSyncingSheets(true);
          void syncAttendanceBatchToGoogleSheets(unsynced, employees, integrationConfig)
            .then((res) => {
              if (res.syncedCount > 0) {
                setIsGoogleSheetsSynced(true);
                setIntegrationConfig(getIntegrationConfig());
                setSheetsSyncedLedger(getSyncedAttendanceLedger());
                if (sessionRole !== 'attendance_operator') {
                  showToast(`Synced ${res.syncedCount} new record(s) to Google Sheets!`, 'success');
                }
              } else if (res.error && sessionRole !== 'attendance_operator') {
                showToast(`Google Sheets sync failed: ${res.error}`, 'error');
              }
            })
            .finally(() => setIsSyncingSheets(false));
        }
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to save attendance.',
        'error'
      );
    } finally {
      setIsSavingAttendance(false);
    }
  };

  const handleSaveSingleAttendance = async (record: AttendanceRecord, actionMessage?: string) => {
    const todayStr = getDateString(0, companySettings.timezone);
    let recordToSave: AttendanceRecord | null = record;

    if (sessionRole === 'attendance_operator') {
      const allowedList = filterOperatorSubmittableRecords([record], attendanceRecords, todayStr);
      if (allowedList.length === 0) {
        showToast('Submitted entries are locked and can only be edited by Admin.', 'error');
        return;
      }
      recordToSave = allowedList[0];
    } else if (sessionRole === 'employee_self') {
      const selfId = sessionAccount.employeeId || '';
      recordToSave = validateEmployeeSelfSubmission(record, attendanceRecords, selfId, todayStr);
      if (!recordToSave) {
        showToast('Attendance submission is locked or invalid for today.', 'error');
        return;
      }
    }

    const usingSupabase = isSupabaseConfigured(integrationConfig);
    const empName = employees.find((e) => e.id === recordToSave.employeeId)?.name || 'Employee';

    setIsSavingAttendance(true);
    try {
      const savedRows = usingSupabase
        ? await upsertAttendanceInSupabase([recordToSave], employees)
        : [recordToSave];

      const merged = mergeAttendanceRecords(attendanceRecords, savedRows);
      setAttendanceRecords(merged);
      if (!usingSupabase) {
        saveAttendanceRecords(merged);
      }
      showToast(actionMessage || `Saved attendance for ${empName}.`, 'success');

      if (isGoogleSheetsConfigured(integrationConfig)) {
        const { unsynced } = filterUnsyncedAttendanceRecords(savedRows);
        if (unsynced.length > 0) {
          void syncAttendanceBatchToGoogleSheets(unsynced, employees, integrationConfig).then((res) => {
            if (res.syncedCount > 0) {
              setIsGoogleSheetsSynced(true);
              setIntegrationConfig(getIntegrationConfig());
              setSheetsSyncedLedger(getSyncedAttendanceLedger());
            }
          });
        }
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to save attendance record.',
        'error'
      );
      throw err;
    } finally {
      setIsSavingAttendance(false);
    }
  };

  const handleCheckOutRecord = async (record: AttendanceRecord) => {
    const empName = employees.find((e) => e.id === record.employeeId)?.name || 'Employee';
    await handleSaveSingleAttendance(record, `Punched out ${empName} at ${record.checkOutTime}.`);
  };

  const handleClearAttendanceRecord = async (employeeId: string, selectedDate: string) => {
    if (sessionRole === 'attendance_operator') {
      showToast('Only an Administrator can reset submitted attendance.', 'error');
      return;
    }
    const usingSupabase = isSupabaseConfigured(integrationConfig);
    const empName = employees.find((e) => e.id === employeeId)?.name || 'Employee';

    try {
      if (usingSupabase) {
        const client = getSupabaseClient(integrationConfig);
        if (client) {
          const { error } = await client
            .from('attendance')
            .delete()
            .eq('employee_id', employeeId)
            .eq('date', selectedDate);
          if (error) {
            throw new Error(error.message || 'Failed to clear attendance record.');
          }
        }
      }

      const remaining = attendanceRecords.filter(
        (r) => !(r.employeeId === employeeId && r.date === selectedDate)
      );
      setAttendanceRecords(remaining);
      if (!usingSupabase) {
        saveAttendanceRecords(remaining);
      }
      showToast(`Reset attendance for ${empName} on ${selectedDate} to Unmarked.`, 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to clear attendance record.',
        'error'
      );
    }
  };

  // Application Handlers
  const handleCreateApplication = async (newApp: EmployeeApplication) => {
    setIsSavingApplication(true);
    try {
      const res = await upsertApplication(newApp, integrationConfig);
      setApplications((prev) => [
        res.application,
        ...prev.filter((item) => item.id !== res.application.id),
      ]);
      setApplicationsSource(res.source);
      showToast(`Application ${res.application.referenceNo} submitted!`, 'success');

      // Best-effort background webhook notification (includes WhatsApp target & formatted alert)
      if (isGoogleSheetsConfigured(integrationConfig)) {
        void notifyApplicationWebhook(
          res.application,
          {
            whatsappNumber: companySettings.applicationWhatsAppNumber,
            companyName: companySettings.companyName,
            portalOrigin: companySettings.publicPortalUrl,
          },
          integrationConfig
        ).catch(() => {});
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to submit application.',
        'error'
      );
      throw err;
    } finally {
      setIsSavingApplication(false);
    }
  };

  const handleReviewApplication = async (
    application: EmployeeApplication,
    status: 'Approved' | 'Rejected',
    adminNote: string,
    syncLeaveToAttendance: boolean
  ) => {
    setIsSavingApplication(true);
    try {
      const updatedApp: EmployeeApplication = {
        ...application,
        status,
        adminNote,
        reviewedAt: new Date().toISOString(),
        reviewedBy: sessionAccount.name || adminAccount.name,
      };
      const res = await upsertApplication(updatedApp, integrationConfig);
      setApplications((prev) =>
        prev.map((item) => (item.id === res.application.id ? res.application : item))
      );
      setApplicationsSource(res.source);

      if (status === 'Approved' && syncLeaveToAttendance && application.type === 'leave') {
        const leaveRecords = buildLeaveAttendanceRecordsFromApplication(res.application);
        if (leaveRecords.length > 0) {
          const usingSupabase = isSupabaseConfigured(integrationConfig);
          const savedRows = usingSupabase
            ? await upsertAttendanceInSupabase(leaveRecords, employees)
            : leaveRecords;
          const merged = mergeAttendanceRecords(attendanceRecords, savedRows);
          setAttendanceRecords(merged);
          if (!usingSupabase) {
            saveAttendanceRecords(merged);
          }
          showToast(
            `Approved & marked ${leaveRecords.length} day(s) as Leave in Daily Attendance.`,
            'success'
          );
          return;
        }
      }

      showToast(`Application ${application.referenceNo} ${status.toLowerCase()}.`, 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to update application status.',
        'error'
      );
    } finally {
      setIsSavingApplication(false);
    }
  };

  const handleDeleteApplication = async (applicationId: string) => {
    setIsSavingApplication(true);
    try {
      const res = await deleteApplication(applicationId, integrationConfig);
      setApplications((prev) => prev.filter((item) => item.id !== applicationId));
      setApplicationsSource(res.source);
      showToast('Application removed.', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to remove application.',
        'error'
      );
    } finally {
      setIsSavingApplication(false);
    }
  };

  // Salary Payment Handlers (Admin & Attendance Manager)
  const handleSaveSalaryPayment = async (payment: SalaryPayment, isEdit: boolean) => {
    const duplicatePayment = findDuplicateTransactionPayment(
      salaryPayments,
      payment.transactionId,
      isEdit ? payment.id : undefined
    );
    if (duplicatePayment) {
      const msg = `Duplicate TrxID "${payment.transactionId?.trim()}" already exists for ${duplicatePayment.employeeName} (${duplicatePayment.paymentDate}, ৳ ${duplicatePayment.amount.toLocaleString('en-US')}).`;
      showToast(msg, 'error');
      throw new Error(msg);
    }

    setIsSavingSalary(true);
    try {
      const res = await upsertSalaryPayment(payment, integrationConfig);
      setSalaryPayments((prev) => [
        res.payment,
        ...prev.filter((item) => item.id !== res.payment.id),
      ]);
      showToast(
        isEdit
          ? `Updated ${res.payment.employeeName}'s ${res.payment.method} payment.`
          : `Recorded ৳ ${res.payment.amount.toLocaleString('en-US')} (${res.payment.method}) for ${res.payment.employeeName}!`,
        'success'
      );

      if (isGoogleSheetsConfigured(integrationConfig)) {
        const matchedEmp = employees.find((e) => e.id === res.payment.employeeId);
        void notifySalaryPaymentWebhook(
          res.payment,
          integrationConfig,
          isEdit ? 'update' : 'create',
          matchedEmp
        ).catch(() => {});
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to save salary payment.',
        'error'
      );
      throw err;
    } finally {
      setIsSavingSalary(false);
    }
  };

  const handleDeleteSalaryPayment = async (paymentId: string) => {
    const existingPayment = salaryPayments.find((item) => item.id === paymentId);
    setIsSavingSalary(true);
    try {
      await deleteSalaryPayment(paymentId, integrationConfig);
      setSalaryPayments((prev) => prev.filter((item) => item.id !== paymentId));
      showToast('Salary payment entry deleted.', 'success');
      if (existingPayment && isGoogleSheetsConfigured(integrationConfig)) {
        const matchedEmp = employees.find((e) => e.id === existingPayment.employeeId);
        void notifySalaryPaymentWebhook(
          existingPayment,
          integrationConfig,
          'delete',
          matchedEmp
        ).catch(() => {});
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to delete salary payment.',
        'error'
      );
    } finally {
      setIsSavingSalary(false);
    }
  };

  const handleManualGoogleSheetsSync = async (
    recordsForDate: AttendanceRecord[],
    selectedDate: string
  ) => {
    if (!isGoogleSheetsConfigured(integrationConfig)) {
      showToast('Configure your Google Sheets Apps Script Web App URL in Settings first.', 'error');
      return;
    }

    const { unsynced, skippedCount } = filterUnsyncedAttendanceRecords(recordsForDate);
    if (unsynced.length === 0) {
      showToast(
        `All ${recordsForDate.length} attendance record(s) for ${selectedDate} are already synced to Google Sheets. Duplicate sync blocked.`,
        'success'
      );
      return;
    }

    setIsSyncingSheets(true);
    try {
      const res = await syncAttendanceBatchToGoogleSheets(unsynced, employees, integrationConfig);
      if (res.syncedCount > 0) {
        setIsGoogleSheetsSynced(true);
        setIntegrationConfig(getIntegrationConfig());
        setSheetsSyncedLedger(getSyncedAttendanceLedger());
        const skipNote = skippedCount > 0 ? ` (${skippedCount} already synced skipped)` : '';
        showToast(
          `Synced ${res.syncedCount} new record(s) for ${selectedDate} to Google Sheets${skipNote}!`,
          'success'
        );
      } else {
        showToast(res.error || 'No new records were synced to Google Sheets.', 'error');
      }
    } finally {
      setIsSyncingSheets(false);
    }
  };

  const handleOpenEmployeeSheet = (emp: Employee) => {
    navigateToTab('employee-sheets', { employeeId: emp.id });
  };

  const handleOpenSalaryLedger = (emp: Employee) => {
    navigateToTab('salary', { employeeId: emp.id });
  };

  const handleSyncAllEmployeeTabs = async () => {
    if (!isGoogleSheetsConfigured(integrationConfig)) {
      showToast('Configure your Google Sheets Apps Script Web App URL in Settings first.', 'error');
      return;
    }
    if (employees.length === 0) return;

    setIsSyncingEmployeeTabs(true);
    try {
      const res = await syncAllEmployeeSheetTabsToGoogleSheets(
        employees,
        attendanceRecords,
        companySettings.workStartTime,
        companySettings.workEndTime,
        integrationConfig
      );
      if (res.syncedTabs > 0) {
        setIsGoogleSheetsSynced(true);
        setIntegrationConfig(getIntegrationConfig());
        showToast(
          `Created / synced ${res.syncedTabs} individual employee tab(s) in Google Sheets!`,
          'success'
        );
      } else {
        showToast(res.error || 'Failed to sync employee tabs to Google Sheets.', 'error');
      }
    } finally {
      setIsSyncingEmployeeTabs(false);
    }
  };

  const handleSyncSingleEmployeeTab = async (emp: Employee) => {
    if (!isGoogleSheetsConfigured(integrationConfig)) {
      showToast('Configure your Google Sheets Apps Script Web App URL in Settings first.', 'error');
      return;
    }

    setIsSyncingEmployeeTabs(true);
    try {
      const res = await syncEmployeeSheetTabToGoogleSheets(
        emp,
        attendanceRecords,
        companySettings.workStartTime,
        companySettings.workEndTime,
        integrationConfig
      );
      if (res.synced) {
        setIsGoogleSheetsSynced(true);
        setIntegrationConfig(getIntegrationConfig());
        showToast(`Synced ${emp.name}'s individual tab to Google Sheets!`, 'success');
      } else {
        showToast(res.error || `Failed to sync tab for ${emp.name}.`, 'error');
      }
    } finally {
      setIsSyncingEmployeeTabs(false);
    }
  };

  const handleSyncAllSalaryTabs = async () => {
    if (!isGoogleSheetsConfigured(integrationConfig)) {
      showToast('Configure your Google Sheets Apps Script Web App URL in Settings first.', 'error');
      return;
    }
    if (employees.length === 0) return;

    setIsSyncingSalaryTabs(true);
    try {
      const res = await syncAllEmployeeSalaryTabsToGoogleSheets(
        employees,
        salaryPayments,
        integrationConfig
      );
      if (res.syncedTabs > 0) {
        setIsGoogleSheetsSynced(true);
        setIntegrationConfig(getIntegrationConfig());
        showToast(
          `Created / synced ${res.syncedTabs} employee salary tab(s) in Google Sheets!`,
          'success'
        );
      } else {
        showToast(res.error || 'Failed to sync employee salary tabs to Google Sheets.', 'error');
      }
    } finally {
      setIsSyncingSalaryTabs(false);
    }
  };

  const handleSyncEmployeeSalaryTab = async (emp: Employee) => {
    if (!isGoogleSheetsConfigured(integrationConfig)) {
      showToast('Configure your Google Sheets Apps Script Web App URL in Settings first.', 'error');
      return;
    }

    setIsSyncingSalaryTabs(true);
    try {
      const res = await syncEmployeeSalarySheetTabToGoogleSheets(
        emp,
        salaryPayments,
        integrationConfig
      );
      if (res.synced) {
        setIsGoogleSheetsSynced(true);
        setIntegrationConfig(getIntegrationConfig());
        showToast(`Synced ${emp.name}'s salary tab to Google Sheets!`, 'success');
      } else {
        showToast(res.error || `Failed to sync salary tab for ${emp.name}.`, 'error');
      }
    } finally {
      setIsSyncingSalaryTabs(false);
    }
  };

  const handleSaveCompanySettings = async (
    nextSettings: CompanySettings,
    options?: { silent?: boolean }
  ) => {
    setCompanySettings(nextSettings);
    saveCompanySettings(nextSettings);
    if (!isSupabaseConfigured(integrationConfig)) {
      if (!options?.silent) showToast('Company settings updated locally.', 'success');
      return;
    }
    try {
      const res = await upsertCompanySettingsToSupabase(nextSettings, integrationConfig);
      if (!options?.silent) {
        if (res.source === 'supabase') {
          showToast('Company settings saved & synced to Supabase!', 'success');
        } else if (res.missingTable) {
          showToast('Saved locally. Run the SQL setup in Settings to sync across devices.', 'success');
        } else {
          showToast('Company settings updated!', 'success');
        }
      }
    } catch (err) {
      if (!options?.silent) {
        showToast(
          err instanceof Error ? err.message : 'Saved locally, but Supabase sync failed.',
          'error'
        );
      }
    }
  };

  const handleAddDepartment = async (newDept: Department) => {
    const updated = [...departments, newDept];
    setDepartments(updated);
    saveDepartments(updated);
    if (!isSupabaseConfigured(integrationConfig)) {
      showToast('Department added locally.', 'success');
      return;
    }
    try {
      const res = await upsertDepartmentToSupabase(newDept, integrationConfig);
      if (res.source === 'supabase') {
        showToast(`Department "${newDept.name}" synced to Supabase!`, 'success');
      } else if (res.missingTable) {
        showToast('Added locally. Run the SQL setup in Settings to sync across devices.', 'success');
      } else {
        showToast('Department added!', 'success');
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Added locally, but Supabase sync failed.',
        'error'
      );
    }
  };

  const handleUpdateDepartment = async (updatedDept: Department) => {
    const updated = departments.map((d) => (d.id === updatedDept.id ? updatedDept : d));
    setDepartments(updated);
    saveDepartments(updated);
    if (!isSupabaseConfigured(integrationConfig)) {
      showToast('Department updated locally.', 'success');
      return;
    }
    try {
      const res = await upsertDepartmentToSupabase(updatedDept, integrationConfig);
      if (res.source === 'supabase') {
        showToast(`Department "${updatedDept.name}" updated & synced!`, 'success');
      } else if (res.missingTable) {
        showToast('Updated locally. Run the SQL setup in Settings to sync across devices.', 'success');
      } else {
        showToast('Department updated!', 'success');
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Updated locally, but Supabase sync failed.',
        'error'
      );
    }
  };

  const handleDeleteDepartment = async (deptId: string) => {
    const updated = departments.filter((d) => d.id !== deptId);
    setDepartments(updated);
    saveDepartments(updated);
    if (!isSupabaseConfigured(integrationConfig)) {
      showToast('Department removed locally.', 'success');
      return;
    }
    try {
      const res = await deleteDepartmentFromSupabase(deptId, integrationConfig);
      if (res.source === 'supabase') {
        showToast('Department removed & synced to Supabase!', 'success');
      } else if (res.missingTable) {
        showToast('Removed locally. Run the SQL setup in Settings to sync across devices.', 'success');
      } else {
        showToast('Department removed!', 'success');
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Removed locally, but Supabase sync failed.',
        'error'
      );
    }
  };

  const handleSyncWorkspaceToSupabase = async () => {
    if (!isSupabaseConfigured(integrationConfig)) {
      showToast('Configure Supabase credentials first.', 'error');
      return;
    }
    setIsSyncingWorkspace(true);
    try {
      clearWorkspaceSyncMissingCache();
      const [deptRes, settingsRes, offerRes] = await Promise.all([
        syncAllDepartmentsToSupabase(departments, integrationConfig),
        upsertCompanySettingsToSupabase(companySettings, integrationConfig),
        syncAllLocalOfferLettersToSupabase(integrationConfig),
      ]);
      const statuses = await probeWorkspaceTableStatuses(integrationConfig);
      setTableStatuses(statuses);

      const missing: string[] = [];
      if (deptRes.missingTable || !statuses.departments) missing.push('departments');
      if (settingsRes.missingTable || !statuses.companySettings) missing.push('company_settings');
      if (offerRes.missingTable || !statuses.offerLetters) missing.push('offer_letters');
      if (!statuses.applications) missing.push('employee_applications');

      if (missing.length > 0) {
        showToast(
          `Run the SQL setup in Settings to create: ${missing.join(', ')}.`,
          'error'
        );
      } else {
        showToast(
          `Synced ${deptRes.count} department(s), company settings, and ${offerRes.count} offer letter(s) to Supabase!`,
          'success'
        );
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to sync local data to Supabase.',
        'error'
      );
    } finally {
      setIsSyncingWorkspace(false);
    }
  };

  const handleClearWorkspaceData = () => {
    resetSampleDatabase();
    setEmployees(getEmployees());
    setAttendanceRecords(getAttendanceRecords());
    setDepartments(getDepartments());
    setCompanySettings(getCompanySettings());
    showToast('Workspace cleared. Local employees and attendance logs reset to empty.', 'success');
  };

  const handleExportCsv = () => {
    const csvRows = buildEmployeesCsvContent(employees);
    const csvContent = 'data:text/csv;charset=utf-8,' + csvRows;
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `runbd_employees_${getLocalDateString(0, companySettings.timezone)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    showToast('Exported employee directory to CSV successfully!', 'success');
  };

  // Public Digital Salary Receipt / Statement Route (no login required — opens directly from WhatsApp)
  if (typeof window !== 'undefined' && isSalaryReceiptPathname(window.location.pathname)) {
    const parsedReceipt = parseSalaryReceiptPath(window.location.pathname);

    return (
      <>
        <PublicSalaryReceiptRoute
          parsedReceipt={parsedReceipt}
          search={window.location.search}
          receiptUrl={window.location.href}
          companyName={companySettings.companyName}
          integrationConfig={integrationConfig}
          salaryPayments={salaryPayments}
          employees={employees}
          onNotify={showToast}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  // Public Bangla Offer / Joining Letter Route (no login required — opens directly from WhatsApp)
  if (typeof window !== 'undefined' && isOfferLetterPathname(window.location.pathname)) {
    const parsedOffer = parseOfferLetterPath(window.location.pathname);

    return (
      <>
        <PublicOfferLetterRoute
          parsedOffer={parsedOffer}
          search={window.location.search}
          offerUrl={window.location.href}
          companyName={companySettings.companyName}
          integrationConfig={integrationConfig}
          employees={employees}
          onNotify={showToast}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  // Prevent flashing a previous session or login page while resolving a direct check-in link
  if (pendingSelfLinkRef.current && !isEmployeesReady) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="inline-flex items-center gap-2 text-xs font-medium text-indigo-600 bg-white px-4 py-2.5 rounded-xl border border-slate-200 shadow-xs">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Opening your check-in portal...</span>
        </div>
      </div>
    );
  }

  // Show Workspace Login screen when not authenticated
  if (!isAuthenticated) {
    return (
      <>
        <AuthScreen
          companyName={companySettings.companyName}
          employees={employees}
          onAuthenticated={handleAuthenticated}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  const todayStr = getDateString(0, companySettings.timezone);

  if (sessionRole === 'attendance_operator') {
    const operatorEmployees = sanitizeEmployeesForOperator(employees);
    const salaryEmployees = sanitizeEmployeesForSalary(employees);
    const todayOnlyAttendance = attendanceRecords.filter((r) => r.date === todayStr);

    return (
      <>
        <OperatorAttendancePortal
          employees={operatorEmployees}
          salaryEmployees={salaryEmployees}
          departments={departments}
          todayAttendanceRecords={todayOnlyAttendance}
          applications={applications}
          salaryPayments={salaryPayments}
          companySettings={companySettings}
          todayDate={todayStr}
          operatorName={sessionAccount.name}
          operatorEmail={sessionAccount.email}
          isLoadingData={isLoadingData}
          isSaving={isSavingAttendance}
          isSavingApplication={isSavingApplication}
          isSavingSalary={isSavingSalary}
          googleSheetsConfigured={isGoogleSheetsConfigured(integrationConfig)}
          isSyncingSalaryTabs={isSyncingSalaryTabs}
          onSyncAllSalaryTabs={handleSyncAllSalaryTabs}
          onSyncEmployeeSalaryTab={handleSyncEmployeeSalaryTab}
          onSubmitAttendance={handleSaveAttendance}
          onSaveSingleAttendance={handleSaveSingleAttendance}
          onCheckOutRecord={handleCheckOutRecord}
          onReviewApplication={handleReviewApplication}
          onSaveSalaryPayment={handleSaveSalaryPayment}
          onDeleteSalaryPayment={handleDeleteSalaryPayment}
          onLogout={handleLogout}
          showToast={showToast}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  if (sessionRole === 'salary_manager') {
    const salaryEmployees = sanitizeEmployeesForSalary(employees);

    return (
      <>
        <SalaryManagerPortal
          employees={salaryEmployees}
          salaryPayments={salaryPayments}
          companySettings={companySettings}
          managerName={sessionAccount.name}
          managerEmail={sessionAccount.email}
          isLoadingData={isLoadingData}
          isSavingSalary={isSavingSalary}
          googleSheetsConfigured={isGoogleSheetsConfigured(integrationConfig)}
          isSyncingSalaryTabs={isSyncingSalaryTabs}
          onSyncAllSalaryTabs={handleSyncAllSalaryTabs}
          onSyncEmployeeSalaryTab={handleSyncEmployeeSalaryTab}
          onSaveSalaryPayment={handleSaveSalaryPayment}
          onDeleteSalaryPayment={handleDeleteSalaryPayment}
          onLogout={handleLogout}
          showToast={showToast}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  if (sessionRole === 'employee_self') {
    const matchedEmployee = employees.find((e) => e.id === sessionAccount.employeeId);
    const todayOnlyAttendance = attendanceRecords.filter(
      (r) => r.date === todayStr && r.employeeId === sessionAccount.employeeId
    );

    if (!isEmployeesReady && isLoadingData) {
      return (
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
          <div className="inline-flex items-center gap-2 text-xs font-medium text-indigo-600 bg-white px-4 py-2.5 rounded-xl border border-slate-200">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading your attendance portal...</span>
          </div>
        </div>
      );
    }

    if (!matchedEmployee || matchedEmployee.status === 'Inactive') {
      return (
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6 text-center">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 max-w-sm w-full space-y-3 shadow-xs">
            <h2 className="text-lg font-bold text-slate-900">
              {matchedEmployee ? 'Profile Inactive' : 'Employee profile not found'}
            </h2>
            <p className="text-xs text-slate-500">
              {matchedEmployee
                ? 'Your profile is currently marked Inactive. Please contact your administrator.'
                : 'Your employee profile could not be matched. Please contact your administrator.'}
            </p>
            <button
              type="button"
              onClick={handleLogout}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-medium cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>
      );
    }

    const myApps = applications
      .filter((a) => a.employeeId === matchedEmployee.id)
      .slice()
      .sort((a, b) => (b.submittedAt || '').localeCompare(a.submittedAt || ''));

    return (
      <>
        <EmployeeSelfAttendancePortal
          employee={sanitizeSingleEmployeeForSelf(matchedEmployee)}
          todayAttendanceRecords={todayOnlyAttendance}
          myApplications={myApps}
          companySettings={companySettings}
          todayDate={todayStr}
          initialView={selfPortalInitialView}
          isSaving={isSavingAttendance}
          isSavingApplication={isSavingApplication}
          onSaveSelfAttendance={async (rec, actionMessage) => {
            await handleSaveSingleAttendance(rec, actionMessage);
          }}
          onSubmitApplication={handleCreateApplication}
          onDeleteApplication={handleDeleteApplication}
          onLogout={handleLogout}
          showToast={showToast}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  // Today present count for sidebar badge & dynamic notification count
  const attendanceEligibleEmployees = getDailyAttendanceEmployees(employees);
  const eligibleEmployeeIds = new Set(attendanceEligibleEmployees.map((e) => e.id));
  const todayPresentCount = attendanceRecords.filter(
    (r) =>
      r.date === todayStr &&
      eligibleEmployeeIds.has(r.employeeId) &&
      (r.status === 'Present' || r.status === 'Late')
  ).length;
  const pendingApplicationsCount = computeApplicationCounts(applications).pending;
  const unreadNotificationsCount =
    buildTodayNotifications(employees, attendanceRecords, companySettings).length;

  return (
    <>
    <div
      className={`min-h-screen bg-[#F8FAFC] flex font-sans text-slate-900 antialiased selection:bg-indigo-100 selection:text-indigo-700 print:block print:bg-white print:min-h-0 ${
        offerLetterEmployee ? 'print:hidden' : ''
      }`}
    >
      {/* Left Sidebar Navigation & Mobile Drawer */}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={(tab) => navigateToTab(tab, { employeeId: null })}
        employeeCount={employees.length}
        attendanceEligibleCount={attendanceEligibleEmployees.length}
        todayPresentCount={todayPresentCount}
        pendingApplicationsCount={pendingApplicationsCount}
        companyName={companySettings.companyName}
        adminName={adminAccount.name}
        adminEmail={adminAccount.email}
        onLogout={handleLogout}
        isMobileOpen={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {isGmpQuotaExceeded && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-amber-950 hover:text-amber-800"
              >
                maps developer site
              </a>{' '}
              for instructions to update your account.
            </span>
          </div>
        )}
        <Header
          title={
            activeTab === 'dashboard' ? 'Dashboard Overview' :
            activeTab === 'attendance' ? 'Daily Attendance' :
            activeTab === 'applications' ? 'Applications & Leave' :
            activeTab === 'employee-sheets' ? 'Employee Sheets' :
            activeTab === 'salary' ? 'Salary & Payouts' :
            activeTab === 'employees' ? 'Employee Directory' :
            activeTab === 'analytics' ? 'Analytics & Reports' : 'Settings'
          }
          companyName={companySettings.companyName}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          onExportCsv={handleExportCsv}
          onOpenNotifications={() => setIsNotificationOpen(true)}
          unreadNotificationsCount={unreadNotificationsCount}
          adminName={adminAccount.name}
          adminEmail={adminAccount.email}
          onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
        />

        {isLoadingData && (
          <div className="px-4 sm:px-6 lg:px-8 pt-4 max-w-7xl mx-auto w-full print:hidden">
            <div className="inline-flex items-center gap-2 bg-white border border-slate-200 text-indigo-600 px-3.5 py-2 rounded-lg text-xs font-medium">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Loading workforce data...</span>
            </div>
          </div>
        )}

        <main className="flex-1 overflow-y-auto pb-8 print:overflow-visible print:pb-0">
          {searchQuery.trim() && (activeTab === 'dashboard' || activeTab === 'analytics' || activeTab === 'settings') && (
            <div className="px-4 sm:px-6 lg:px-8 pt-4 max-w-7xl mx-auto">
              <div className="bg-white rounded-xl border border-slate-200/80 p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-slate-700 tabular-nums">
                    Search results for &ldquo;{searchQuery.trim()}&rdquo;
                  </p>
                  <button
                    type="button"
                    onClick={() => navigateToTab('employees')}
                    className="text-xs font-medium text-indigo-600 hover:underline cursor-pointer"
                  >
                    Open Employee Directory &rarr;
                  </button>
                </div>
                <div className="divide-y divide-slate-100">
                  {employees
                    .filter((emp) => {
                      const q = searchQuery.trim().toLowerCase();
                      return (
                        emp.name.toLowerCase().includes(q) ||
                        emp.role.toLowerCase().includes(q) ||
                        emp.department.toLowerCase().includes(q)
                      );
                    })
                    .slice(0, 5)
                    .map((emp) => (
                      <button
                        key={emp.id}
                        type="button"
                        onClick={() => {
                          setSelectedEmployeeDetail(emp);
                          setIsDetailModalOpen(true);
                        }}
                        className="w-full py-2 flex items-center justify-between gap-3 text-left hover:bg-slate-50 px-2 rounded-lg transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-medium text-slate-900 truncate">
                            {emp.name}
                          </p>
                          <p className="text-xs text-slate-500 truncate">
                            {emp.role} · {emp.department}
                          </p>
                        </div>
                        <span className="text-xs font-medium text-indigo-600 shrink-0">
                          View Profile
                        </span>
                      </button>
                    ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'dashboard' && (
            <Dashboard
              employees={employees}
              attendanceRecords={attendanceRecords}
              companySettings={companySettings}
              quotaExceeded={isGmpQuotaExceeded}
              setActiveTab={(tab) => navigateToTab(tab)}
              onOpenAddEmployee={() => {
                setEmployeeToEdit(null);
                setIsAddModalOpen(true);
              }}
            />
          )}

          {activeTab === 'attendance' && (
            <AttendanceView
              employees={employees}
              departments={departments}
              attendanceRecords={attendanceRecords}
              companySettings={companySettings}
              globalSearchQuery={searchQuery}
              onSaveAttendance={handleSaveAttendance}
              onSaveSingleAttendance={handleSaveSingleAttendance}
              onCheckOutRecord={handleCheckOutRecord}
              onClearAttendanceRecord={handleClearAttendanceRecord}
              onSyncToGoogleSheets={handleManualGoogleSheetsSync}
              onUpdatePublicPortalUrl={(publicPortalUrl) => {
                const updatedSettings = { ...companySettings, publicPortalUrl };
                void handleSaveCompanySettings(updatedSettings, { silent: true });
              }}
              sheetsSyncedLedger={sheetsSyncedLedger}
              isSaving={isSavingAttendance}
              isSyncingSheets={isSyncingSheets}
              isGoogleSheetsSynced={isGoogleSheetsSynced}
              googleSheetsConfigured={isGoogleSheetsConfigured(integrationConfig)}
              onNavigateToEmployees={() => navigateToTab('employees')}
              showToast={showToast}
              adminName={adminAccount.name}
            />
          )}

          {activeTab === 'applications' && (
            <ApplicationsView
              employees={employees}
              applications={applications}
              companySettings={companySettings}
              applicationsSource={applicationsSource}
              globalSearchQuery={searchQuery}
              adminName={adminAccount.name}
              isProcessing={isSavingApplication}
              onCreateApplication={handleCreateApplication}
              onReviewApplication={handleReviewApplication}
              onDeleteApplication={handleDeleteApplication}
              onUpdatePublicPortalUrl={(publicPortalUrl) => {
                const updatedSettings = { ...companySettings, publicPortalUrl };
                void handleSaveCompanySettings(updatedSettings, { silent: true });
              }}
              showToast={showToast}
            />
          )}

          {activeTab === 'employee-sheets' && (
            <EmployeeSheetsView
              employees={employees}
              departments={departments}
              attendanceRecords={attendanceRecords}
              companySettings={companySettings}
              selectedEmployeeId={selectedSheetEmployeeId}
              onSelectEmployeeId={(empId) =>
                navigateToTab('employee-sheets', { employeeId: empId })
              }
              globalSearchQuery={searchQuery}
              onSyncAllEmployeeTabs={handleSyncAllEmployeeTabs}
              onSyncSingleEmployeeTab={handleSyncSingleEmployeeTab}
              isSyncingTabs={isSyncingEmployeeTabs}
              googleSheetsConfigured={isGoogleSheetsConfigured(integrationConfig)}
              onNavigateToEmployees={() => navigateToTab('employees')}
              onNavigateToSettings={() => navigateToTab('settings')}
              showToast={showToast}
              adminName={adminAccount.name}
            />
          )}

          {activeTab === 'salary' && (
            <SalaryView
              employees={employees}
              salaryPayments={salaryPayments}
              companySettings={companySettings}
              selectedEmployeeId={selectedSalaryEmployeeId}
              onSelectEmployeeId={(empId) =>
                navigateToTab('salary', { employeeId: empId })
              }
              globalSearchQuery={searchQuery}
              adminName={adminAccount.name}
              isSaving={isSavingSalary}
              googleSheetsConfigured={isGoogleSheetsConfigured(integrationConfig)}
              isSyncingTabs={isSyncingSalaryTabs}
              onSyncAllSalaryTabs={handleSyncAllSalaryTabs}
              onSyncEmployeeSalaryTab={handleSyncEmployeeSalaryTab}
              onSavePayment={handleSaveSalaryPayment}
              onDeletePayment={handleDeleteSalaryPayment}
              showToast={showToast}
            />
          )}

          {activeTab === 'employees' && (
            <EmployeeList
              employees={employees}
              departments={departments}
              globalSearchQuery={searchQuery}
              onOpenAddModal={() => {
                setEmployeeToEdit(null);
                setIsAddModalOpen(true);
              }}
              onOpenEditModal={(emp) => {
                setEmployeeToEdit(emp);
                setIsAddModalOpen(true);
              }}
              onOpenDetailModal={(emp) => {
                setSelectedEmployeeDetail(emp);
                setIsDetailModalOpen(true);
              }}
              onOpenEmployeeSheet={handleOpenEmployeeSheet}
              onOpenOfferLetter={(emp) => setOfferLetterEmployee(emp)}
              onDeleteEmployee={handleDeleteEmployee}
              onExportCsv={handleExportCsv}
            />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsView
              employees={employees}
              departments={departments}
              attendanceRecords={attendanceRecords}
              onExportCsv={handleExportCsv}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              settings={companySettings}
              onSaveSettings={handleSaveCompanySettings}
              departments={departments}
              onSaveDepartments={(d) => {
                setDepartments(d);
                saveDepartments(d);
              }}
              onAddDepartment={handleAddDepartment}
              onUpdateDepartment={handleUpdateDepartment}
              onDeleteDepartment={handleDeleteDepartment}
              onSyncWorkspaceToSupabase={handleSyncWorkspaceToSupabase}
              tableStatuses={tableStatuses}
              isSyncingWorkspace={isSyncingWorkspace}
              onResetData={handleClearWorkspaceData}
              adminAccount={adminAccount}
              onLogout={handleLogout}
              integrationConfig={integrationConfig}
              onIntegrationsUpdated={(updatedConfig) => {
                setIntegrationConfig(updatedConfig);
                setIsGoogleSheetsSynced(Boolean(updatedConfig.lastGoogleSheetsSyncAt));
                clearWorkspaceSyncMissingCache();
              }}
              showToast={showToast}
            />
          )}
        </main>
      </div>

      {/* Modals & Toasts */}
      <EmployeeModal
        isOpen={isAddModalOpen}
        onClose={() => {
          setIsAddModalOpen(false);
          setEmployeeToEdit(null);
        }}
        onSave={handleSaveEmployee}
        employeeToEdit={employeeToEdit}
        departments={departments}
      />

      <EmployeeDetailModal
        isOpen={isDetailModalOpen}
        onClose={() => {
          setIsDetailModalOpen(false);
          setSelectedEmployeeDetail(null);
        }}
        employee={selectedEmployeeDetail}
        attendanceRecords={attendanceRecords}
        publicPortalUrl={companySettings.publicPortalUrl}
        onOpenEmployeeSheet={handleOpenEmployeeSheet}
        onOpenSalaryLedger={handleOpenSalaryLedger}
        onOpenOfferLetter={(emp) => setOfferLetterEmployee(emp)}
        showToast={showToast}
      />

      <NotificationModal
        isOpen={isNotificationOpen}
        onClose={() => setIsNotificationOpen(false)}
        employees={employees}
        attendanceRecords={attendanceRecords}
        companySettings={companySettings}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>

    <OfferLetterModal
      employee={offerLetterEmployee}
      publicPortalUrl={companySettings.publicPortalUrl}
      onClose={() => setOfferLetterEmployee(null)}
      showToast={showToast}
    />
    </>
  );
}
