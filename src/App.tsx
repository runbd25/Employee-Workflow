/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Employee, AttendanceRecord, Department, CompanySettings, AdminAccount, IntegrationConfig } from './types';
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
  isSessionRemembered,
  clearAdminSession,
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
  getSyncedAttendanceLedger,
  filterUnsyncedAttendanceRecords,
} from './services/googleSheets';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { Dashboard } from './components/Dashboard';
import { AttendanceView } from './components/AttendanceView';
import { EmployeeSheetsView } from './components/EmployeeSheetsView';
import { EmployeeList } from './components/EmployeeList';
import { EmployeeModal } from './components/EmployeeModal';
import { EmployeeDetailModal } from './components/EmployeeDetailModal';
import { AnalyticsView } from './components/AnalyticsView';
import { SettingsView } from './components/SettingsView';
import { NotificationModal, buildTodayNotifications } from './components/NotificationModal';
import { AuthScreen } from './components/AuthScreen';
import { ToastContainer, ToastMessage } from './components/Toast';
import { INITIAL_SETTINGS, getDateString } from './data/initialData';
import { buildEmployeesCsvContent, getDailyAttendanceEmployees } from './utils/attendanceUtils';
import {
  AppTab,
  TAB_ROUTE_PATHS,
  buildRoutePath,
  parsePathname,
  getRouteTitle,
} from './utils/routing';
import { Loader2 } from 'lucide-react';

function isValidAppTab(tab: string): tab is AppTab {
  return tab in TAB_ROUTE_PATHS;
}

export default function App() {
  const initialParsedRoute = parsePathname(
    typeof window !== 'undefined' ? window.location.pathname : '/dashboard'
  );

  const [activeTab, setActiveTab] = useState<AppTab>(() => initialParsedRoute.tab);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);

  // Auth states (initialized synchronously so there is no dashboard flash)
  const adminAccount: AdminAccount = FIXED_ADMIN_ACCOUNT;
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    try {
      return isSessionRemembered();
    } catch {
      return false;
    }
  });
  const pendingRedirectRef = useRef<{ tab: AppTab; employeeId?: string } | null>(
    !initialParsedRoute.isLoginPath ? { tab: initialParsedRoute.tab, employeeId: initialParsedRoute.employeeId } : null
  );

  // Integration & loading states
  const [integrationConfig, setIntegrationConfig] = useState<IntegrationConfig>(() => getIntegrationConfig());
  const [isLoadingData, setIsLoadingData] = useState<boolean>(false);
  const [isSavingAttendance, setIsSavingAttendance] = useState<boolean>(false);
  const [isSyncingSheets, setIsSyncingSheets] = useState<boolean>(false);
  const [isSyncingEmployeeTabs, setIsSyncingEmployeeTabs] = useState<boolean>(false);
  const [isGoogleSheetsSynced, setIsGoogleSheetsSynced] = useState<boolean>(() =>
    Boolean(getIntegrationConfig().lastGoogleSheetsSyncAt)
  );
  const [sheetsSyncedLedger, setSheetsSyncedLedger] = useState<Record<string, string>>(() =>
    getSyncedAttendanceLedger()
  );

  // Data states
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [companySettings, setCompanySettings] = useState<CompanySettings>(INITIAL_SETTINGS);
  const [selectedSheetEmployeeId, setSelectedSheetEmployeeId] = useState<string | null>(
    () => initialParsedRoute.employeeId ?? null
  );

  // Modal states
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [employeeToEdit, setEmployeeToEdit] = useState<Employee | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState<boolean>(false);
  const [selectedEmployeeDetail, setSelectedEmployeeDetail] = useState<Employee | null>(null);
  const [isNotificationOpen, setIsNotificationOpen] = useState<boolean>(false);

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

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
        const [empResult, attResult] = await Promise.allSettled([
          fetchEmployeesFromSupabase(),
          fetchAttendanceFromSupabase(),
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
      } finally {
        setIsLoadingData(false);
      }
    } else {
      setEmployees(getEmployees());
      setAttendanceRecords(getAttendanceRecords());
    }
  }, [showToast]);

  // Initial load
  useEffect(() => {
    void loadWorkspaceData(integrationConfig);
  }, [integrationConfig, loadWorkspaceData]);

  // Real-time Supabase subscriptions for employees and attendance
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
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  }, [integrationConfig]);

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
            : null;

      setActiveTab(targetTab);
      if (targetTab === 'employee-sheets') {
        setSelectedSheetEmployeeId(nextEmployeeId);
      }

      if (typeof window !== 'undefined') {
        const targetPath = buildRoutePath(targetTab, {
          employeeId: targetTab === 'employee-sheets' ? nextEmployeeId : null,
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
    [selectedSheetEmployeeId]
  );

  // Sync URL canonical path & handle browser Back/Forward navigation
  useEffect(() => {
    if (typeof window === 'undefined') return;

    if (!isAuthenticated) {
      if (window.location.pathname !== '/login') {
        window.history.replaceState({ isLoginPath: true }, '', '/login');
      }
    } else {
      const targetPath = buildRoutePath(activeTab, {
        employeeId: activeTab === 'employee-sheets' ? selectedSheetEmployeeId : null,
      });
      if (window.location.pathname === '/' || window.location.pathname === '/login') {
        window.history.replaceState(
          { tab: activeTab, employeeId: selectedSheetEmployeeId },
          '',
          targetPath
        );
      } else if (parsePathname(window.location.pathname).needsCanonicalReplace) {
        window.history.replaceState(
          { tab: activeTab, employeeId: selectedSheetEmployeeId },
          '',
          targetPath
        );
      }
    }

    const handlePopState = () => {
      if (!isAuthenticated) {
        if (window.location.pathname !== '/login') {
          window.history.replaceState({ isLoginPath: true }, '', '/login');
        }
        return;
      }

      const parsed = parsePathname(window.location.pathname);
      if (parsed.isLoginPath) {
        const fallbackPath = buildRoutePath('dashboard');
        window.history.replaceState({ tab: 'dashboard', employeeId: null }, '', fallbackPath);
        setActiveTab('dashboard');
        setSelectedSheetEmployeeId(null);
        return;
      }

      setActiveTab(parsed.tab);
      setSelectedSheetEmployeeId(parsed.employeeId ?? null);
      if (parsed.needsCanonicalReplace) {
        const canonical = buildRoutePath(parsed.tab, { employeeId: parsed.employeeId ?? null });
        window.history.replaceState(
          { tab: parsed.tab, employeeId: parsed.employeeId ?? null },
          '',
          canonical
        );
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [isAuthenticated, activeTab, selectedSheetEmployeeId]);

  // Keep browser tab title synchronized with the active route
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.title = getRouteTitle(activeTab, companySettings.companyName, isAuthenticated);
    }
  }, [activeTab, companySettings.companyName, isAuthenticated]);

  // Auth Handlers
  const handleAuthenticated = (account: AdminAccount) => {
    const redirectTarget = pendingRedirectRef.current;
    pendingRedirectRef.current = null;
    setIsAuthenticated(true);
    const targetTab = redirectTarget?.tab || 'dashboard';
    const targetEmpId = redirectTarget?.employeeId ?? null;
    navigateToTab(targetTab, { employeeId: targetEmpId, replace: true });
    showToast(`Welcome back, ${account.name}!`, 'success');
  };

  const handleLogout = () => {
    clearAdminSession();
    pendingRedirectRef.current = null;
    setIsAuthenticated(false);
    setActiveTab('dashboard');
    setSelectedSheetEmployeeId(null);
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
    const usingSupabase = isSupabaseConfigured(integrationConfig);
    setIsSavingAttendance(true);
    try {
      const savedRows = usingSupabase
        ? await upsertAttendanceInSupabase(dateRecords, employees)
        : dateRecords;

      const merged = mergeAttendanceRecords(attendanceRecords, savedRows);
      setAttendanceRecords(merged);
      if (!usingSupabase) {
        saveAttendanceRecords(merged);
      }
      showToast(`Attendance saved for ${selectedDate}!`, 'success');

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
                showToast(`Synced ${res.syncedCount} new record(s) to Google Sheets!`, 'success');
              } else if (res.error) {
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
    const usingSupabase = isSupabaseConfigured(integrationConfig);
    const empName = employees.find((e) => e.id === record.employeeId)?.name || 'Employee';

    try {
      const savedRows = usingSupabase
        ? await upsertAttendanceInSupabase([record], employees)
        : [record];

      const merged = mergeAttendanceRecords(attendanceRecords, savedRows);
      setAttendanceRecords(merged);
      if (!usingSupabase) {
        saveAttendanceRecords(merged);
      }
      showToast(actionMessage || `Saved attendance for ${empName}.`, 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to save attendance record.',
        'error'
      );
      throw err;
    }
  };

  const handleCheckOutRecord = async (record: AttendanceRecord) => {
    const empName = employees.find((e) => e.id === record.employeeId)?.name || 'Employee';
    await handleSaveSingleAttendance(record, `Punched out ${empName} at ${record.checkOutTime}.`);
  };

  const handleClearAttendanceRecord = async (employeeId: string, selectedDate: string) => {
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
    link.setAttribute('download', `runbd_employees_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    showToast('Exported employee directory to CSV successfully!', 'success');
  };

  // Show fixed Admin Login screen when not authenticated
  if (!isAuthenticated) {
    return (
      <>
        <AuthScreen
          companyName={companySettings.companyName}
          onAuthenticated={handleAuthenticated}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  // Today present count for sidebar badge & dynamic notification count
  const todayStr = getDateString(0);
  const attendanceEligibleEmployees = getDailyAttendanceEmployees(employees);
  const eligibleEmployeeIds = new Set(attendanceEligibleEmployees.map((e) => e.id));
  const todayPresentCount = attendanceRecords.filter(
    (r) =>
      r.date === todayStr &&
      eligibleEmployeeIds.has(r.employeeId) &&
      (r.status === 'Present' || r.status === 'Late')
  ).length;
  const unreadNotificationsCount = buildTodayNotifications(employees, attendanceRecords, companySettings).length;

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex font-sans text-slate-900 antialiased selection:bg-indigo-100 selection:text-indigo-700 print:block print:bg-white print:min-h-0">
      {/* Left Sidebar Navigation & Mobile Drawer */}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={(tab) => navigateToTab(tab, { employeeId: null })}
        employeeCount={employees.length}
        attendanceEligibleCount={attendanceEligibleEmployees.length}
        todayPresentCount={todayPresentCount}
        companyName={companySettings.companyName}
        adminName={adminAccount.name}
        adminEmail={adminAccount.email}
        onLogout={handleLogout}
        isMobileOpen={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <Header
          title={
            activeTab === 'dashboard' ? 'Dashboard Overview' :
            activeTab === 'attendance' ? 'Daily Attendance' :
            activeTab === 'employee-sheets' ? 'Employee Sheets' :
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
              onSaveSettings={(s) => {
                setCompanySettings(s);
                saveCompanySettings(s);
              }}
              departments={departments}
              onSaveDepartments={(d) => {
                setDepartments(d);
                saveDepartments(d);
              }}
              onResetData={handleClearWorkspaceData}
              adminAccount={adminAccount}
              onLogout={handleLogout}
              integrationConfig={integrationConfig}
              onIntegrationsUpdated={(updatedConfig) => {
                setIntegrationConfig(updatedConfig);
                setIsGoogleSheetsSynced(Boolean(updatedConfig.lastGoogleSheetsSyncAt));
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
        onOpenEmployeeSheet={handleOpenEmployeeSheet}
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
  );
}
