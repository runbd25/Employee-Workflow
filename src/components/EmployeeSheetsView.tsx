import React, { useState, useEffect, useMemo } from 'react';
import { AttendanceRecord, CompanySettings, Department, Employee } from '../types';
import {
  Search,
  Download,
  Printer,
  FileSpreadsheet,
  Loader2,
  Users,
  UserPlus,
  Copy,
  CheckCircle2,
  Calendar,
  ArrowUpDown,
} from 'lucide-react';
import {
  buildEmployeeAttendanceSheet,
  buildSingleEmployeeSheetCsvContent,
  formatTime12Hour,
} from '../utils/attendanceUtils';
import { GOOGLE_APPS_SCRIPT_SNIPPET } from '../services/googleSheets';
import { EmployeeAvatar } from './EmployeeAvatar';

interface EmployeeSheetsViewProps {
  employees: Employee[];
  departments: Department[];
  attendanceRecords: AttendanceRecord[];
  companySettings: CompanySettings;
  selectedEmployeeId?: string | null;
  onSelectEmployeeId?: (id: string) => void;
  globalSearchQuery?: string;
  onSyncAllEmployeeTabs?: () => Promise<void> | void;
  onSyncSingleEmployeeTab?: (employee: Employee) => Promise<void> | void;
  isSyncingTabs?: boolean;
  googleSheetsConfigured?: boolean;
  onNavigateToEmployees?: () => void;
  onNavigateToSettings?: () => void;
  showToast: (message: string, type?: 'success' | 'error') => void;
  adminName?: string;
}

export const EmployeeSheetsView: React.FC<EmployeeSheetsViewProps> = ({
  employees,
  departments,
  attendanceRecords,
  companySettings,
  selectedEmployeeId,
  onSelectEmployeeId,
  globalSearchQuery = '',
  onSyncAllEmployeeTabs,
  onSyncSingleEmployeeTab,
  isSyncingTabs = false,
  googleSheetsConfigured = false,
  onNavigateToEmployees,
  onNavigateToSettings,
  showToast,
  adminName = 'Administrator',
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filterDept, setFilterDept] = useState<string>('All');
  const [monthFilter, setMonthFilter] = useState<string>('All');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [localActiveId, setLocalActiveId] = useState<string>(
    selectedEmployeeId || employees[0]?.id || ''
  );

  useEffect(() => {
    if (selectedEmployeeId && employees.some((e) => e.id === selectedEmployeeId)) {
      setLocalActiveId(selectedEmployeeId);
    }
  }, [selectedEmployeeId, employees]);

  const effectiveSearch = (searchQuery || globalSearchQuery).trim().toLowerCase();

  const filteredEmployees = useMemo(() => {
    return employees.filter((emp) => {
      const matchesSearch =
        !effectiveSearch ||
        emp.name.toLowerCase().includes(effectiveSearch) ||
        emp.role.toLowerCase().includes(effectiveSearch) ||
        emp.department.toLowerCase().includes(effectiveSearch);
      const matchesDept = filterDept === 'All' || emp.department === filterDept;
      return matchesSearch && matchesDept;
    });
  }, [employees, effectiveSearch, filterDept]);

  const activeEmployee = useMemo(() => {
    if (filteredEmployees.length === 0) {
      return employees.find((e) => e.id === localActiveId) || employees[0] || null;
    }
    return (
      filteredEmployees.find((e) => e.id === localActiveId) ||
      filteredEmployees[0] ||
      employees[0] ||
      null
    );
  }, [filteredEmployees, employees, localActiveId]);

  const handleSelectTab = (empId: string) => {
    setLocalActiveId(empId);
    onSelectEmployeeId?.(empId);
  };

  // Precompute record counts per employee for tab badges
  const countByEmployeeId = useMemo(() => {
    const map = new Map<string, number>();
    attendanceRecords.forEach((rec) => {
      map.set(rec.employeeId, (map.get(rec.employeeId) || 0) + 1);
    });
    return map;
  }, [attendanceRecords]);

  // Available YYYY-MM months for active employee
  const availableMonths = useMemo(() => {
    if (!activeEmployee) return [];
    const set = new Set<string>();
    attendanceRecords.forEach((rec) => {
      if (rec.employeeId === activeEmployee.id && rec.date.length >= 7) {
        set.add(rec.date.slice(0, 7));
      }
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [attendanceRecords, activeEmployee]);

  useEffect(() => {
    if (monthFilter !== 'All' && !availableMonths.includes(monthFilter)) {
      setMonthFilter('All');
    }
  }, [availableMonths, monthFilter]);

  const scopedRecords = useMemo(() => {
    if (!activeEmployee) return [];
    if (monthFilter === 'All') return attendanceRecords;
    return attendanceRecords.filter(
      (rec) => rec.employeeId === activeEmployee.id && rec.date.startsWith(monthFilter)
    );
  }, [attendanceRecords, activeEmployee, monthFilter]);

  const sheetSummary = useMemo(() => {
    if (!activeEmployee) return null;
    return buildEmployeeAttendanceSheet(
      activeEmployee,
      scopedRecords,
      companySettings.workStartTime,
      companySettings.workEndTime,
      sortOrder
    );
  }, [
    activeEmployee,
    scopedRecords,
    companySettings.workStartTime,
    companySettings.workEndTime,
    sortOrder,
  ]);

  const handleExportEmployeeCsv = () => {
    if (!sheetSummary) return;
    const csv = buildSingleEmployeeSheetCsvContent(sheetSummary);
    const encoded = encodeURI('data:text/csv;charset=utf-8,' + csv);
    const link = document.createElement('a');
    const safeFileName = sheetSummary.sheetTabName.toLowerCase().replace(/[^a-z0-9]+/g, '_');
    link.setAttribute('href', encoded);
    link.setAttribute(
      'download',
      `attendance_sheet_${safeFileName}_${monthFilter === 'All' ? 'all' : monthFilter}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast(`Exported attendance sheet CSV for ${sheetSummary.employee.name}!`, 'success');
  };

  const handlePrintSheet = () => {
    requestAnimationFrame(() => {
      window.print();
    });
  };

  const handleCopyMultiTabScript = async () => {
    try {
      await navigator.clipboard.writeText(GOOGLE_APPS_SCRIPT_SNIPPET);
      showToast('Multi-Tab Google Apps Script copied! Paste & redeploy in your Google Sheet.', 'success');
    } catch {
      showToast('Open Settings → Setup Guide to copy the Multi-Tab Apps Script.', 'error');
    }
  };

  const getStatusBadgeClass = (status: string) => {
    switch (status) {
      case 'Present':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'Late':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'Absent':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      default:
        return 'bg-indigo-50 text-indigo-700 border-indigo-200';
    }
  };

  const safeCompany = companySettings.companyName.trim() || 'RunBD';

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-5 sm:space-y-6 print:p-0 print:max-w-none print:space-y-0">
      <div className="space-y-5 print:hidden">
        {/* Compact Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-200/80">
          <div className="space-y-1 min-w-0">
            <h2 className="text-xl sm:text-2xl font-semibold text-slate-900 tracking-tight">
              Individual Employee Attendance Sheets
            </h2>
            <p className="text-xs text-slate-500">
              Select any employee tab below to inspect their complete attendance log, totals, and Google Sheet tab
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyMultiTabScript}
              className="h-9 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Copy className="w-3.5 h-3.5 text-slate-500" />
              <span>Copy Multi-Tab Script</span>
            </button>

            {onSyncAllEmployeeTabs && (
              <button
                type="button"
                onClick={() => void onSyncAllEmployeeTabs()}
                disabled={employees.length === 0 || isSyncingTabs || !googleSheetsConfigured}
                className="h-9 px-3.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-50 disabled:cursor-not-allowed text-emerald-700 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                {isSyncingTabs ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                )}
                <span>
                  {isSyncingTabs
                    ? 'Syncing Tabs...'
                    : `Create / Sync All Tabs (${employees.length})`}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={handleExportEmployeeCsv}
              disabled={!sheetSummary}
              className="h-9 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-700 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span>Export Sheet CSV</span>
            </button>

            <button
              type="button"
              onClick={handlePrintSheet}
              disabled={!sheetSummary}
              className="h-9 px-3.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Sheet</span>
            </button>
          </div>
        </div>

        {/* Empty State if No Employees */}
        {employees.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200/80 p-10 sm:p-14 text-center space-y-3">
            <Users className="w-8 h-8 text-slate-400 mx-auto" />
            <div className="max-w-md mx-auto space-y-1">
              <h4 className="text-base font-semibold text-slate-900">No employees found</h4>
              <p className="text-xs sm:text-sm text-slate-500">
                Add employees to automatically generate individual attendance sheets and Google Sheet tabs.
              </p>
            </div>
            {onNavigateToEmployees && (
              <button
                type="button"
                onClick={onNavigateToEmployees}
                className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors inline-flex items-center gap-1.5 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>Go to Employee Directory</span>
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Search & Employee Tabs Strip */}
            <div className="bg-white rounded-xl border border-slate-200/80 p-3.5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
                  <div className="relative w-full sm:w-64">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      aria-label="Filter employee tabs"
                      placeholder="Find employee tab..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full h-9 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white text-xs sm:text-sm text-slate-900 rounded-lg pl-9 pr-3 outline-none transition-colors"
                    />
                  </div>

                  <select
                    aria-label="Filter employee tabs by department"
                    value={filterDept}
                    onChange={(e) => setFilterDept(e.target.value)}
                    className="h-9 bg-slate-50 border border-slate-200 focus:border-indigo-500 text-xs sm:text-sm font-medium text-slate-700 rounded-lg px-3 outline-none"
                  >
                    <option value="All">All Departments</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.name}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>

                {onNavigateToSettings && (
                  <button
                    type="button"
                    onClick={onNavigateToSettings}
                    className="text-xs font-medium text-indigo-600 hover:underline self-start sm:self-center cursor-pointer shrink-0"
                  >
                    Google Sheets Setup Guide &rarr;
                  </button>
                )}
              </div>

              {/* Scrollable Employee Tab Bar */}
              <div
                role="tablist"
                aria-label="Employee attendance sheet tabs"
                className="flex items-center gap-1.5 overflow-x-auto pb-1 pt-1 border-t border-slate-100"
              >
                {filteredEmployees.length === 0 ? (
                  <p className="text-xs text-slate-500 py-1.5 px-2">
                    No employee tabs match your filter.
                  </p>
                ) : (
                  filteredEmployees.map((emp) => {
                    const isSelected = activeEmployee?.id === emp.id;
                    const count = countByEmployeeId.get(emp.id) || 0;
                    return (
                      <button
                        key={emp.id}
                        type="button"
                        role="tab"
                        aria-selected={isSelected}
                        onClick={() => handleSelectTab(emp.id)}
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          isSelected
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                            : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        <EmployeeAvatar
                          name={emp.name}
                          avatarUrl={emp.avatarUrl}
                          sizeClass="w-5 h-5"
                          textSizeClass="text-[9px]"
                        />
                        <span>{emp.name}</span>
                        <span
                          className={`font-mono text-[10px] tabular-nums px-1.5 py-0.5 rounded ${
                            isSelected
                              ? 'bg-white/20 text-white'
                              : 'bg-white text-slate-500 border border-slate-200/80'
                          }`}
                        >
                          {count}d
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Active Employee Individual Sheet */}
            {sheetSummary && (
              <div className="space-y-4 sm:space-y-5">
                {/* Employee Profile & Sheet Tab Header Card */}
                <div className="bg-white rounded-xl border border-slate-200/80 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <EmployeeAvatar
                      name={sheetSummary.employee.name}
                      avatarUrl={sheetSummary.employee.avatarUrl}
                      sizeClass="w-12 h-12"
                      textSizeClass="text-sm"
                      className="border border-slate-200 shrink-0"
                    />
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base sm:text-lg font-semibold text-slate-900 truncate">
                          {sheetSummary.employee.name}
                        </h3>
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200">
                          {sheetSummary.employee.status}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] font-mono font-medium px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <FileSpreadsheet className="w-3 h-3 shrink-0" />
                          <span>Tab: {sheetSummary.sheetTabName}</span>
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 truncate">
                        {sheetSummary.employee.role} · {sheetSummary.employee.department} · ID:{' '}
                        <span className="font-mono text-slate-700">{sheetSummary.employee.id}</span>
                        {sheetSummary.employee.phone ? ` · ${sheetSummary.employee.phone}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {onSyncSingleEmployeeTab && (
                      <button
                        type="button"
                        onClick={() => void onSyncSingleEmployeeTab(sheetSummary.employee)}
                        disabled={isSyncingTabs || !googleSheetsConfigured}
                        className="h-9 px-3 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 disabled:opacity-50 text-indigo-700 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {isSyncingTabs ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        )}
                        <span>Sync This Employee Tab</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Total Attendance Summary KPI Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
                  <div className="bg-white p-3.5 rounded-xl border border-slate-200/80">
                    <p className="text-[11px] font-medium text-slate-500">Total Logged</p>
                    <p className="text-xl font-semibold text-slate-900 mt-1 tabular-nums">
                      {sheetSummary.totalLoggedDays}
                    </p>
                  </div>
                  <div className="bg-white p-3.5 rounded-xl border border-slate-200/80">
                    <p className="text-[11px] font-medium text-emerald-700">Present</p>
                    <p className="text-xl font-semibold text-emerald-700 mt-1 tabular-nums">
                      {sheetSummary.presentCount}
                    </p>
                  </div>
                  <div className="bg-white p-3.5 rounded-xl border border-slate-200/80">
                    <p className="text-[11px] font-medium text-amber-700">Late</p>
                    <p className="text-xl font-semibold text-amber-700 mt-1 tabular-nums">
                      {sheetSummary.lateCount}
                    </p>
                  </div>
                  <div className="bg-white p-3.5 rounded-xl border border-slate-200/80">
                    <p className="text-[11px] font-medium text-rose-700">Absent</p>
                    <p className="text-xl font-semibold text-rose-700 mt-1 tabular-nums">
                      {sheetSummary.absentCount}
                    </p>
                  </div>
                  <div className="bg-white p-3.5 rounded-xl border border-slate-200/80">
                    <p className="text-[11px] font-medium text-indigo-700">On Leave</p>
                    <p className="text-xl font-semibold text-indigo-700 mt-1 tabular-nums">
                      {sheetSummary.leaveCount}
                    </p>
                  </div>
                  <div className="bg-white p-3.5 rounded-xl border border-slate-200/80">
                    <p className="text-[11px] font-medium text-slate-500">Working Hours</p>
                    <p className="text-xl font-semibold text-slate-900 mt-1 tabular-nums">
                      {sheetSummary.totalWorkingHours.toFixed(1)}h
                    </p>
                    {sheetSummary.totalOvertimeHours > 0 && (
                      <p className="text-[10px] font-semibold text-indigo-600 tabular-nums">
                        +{sheetSummary.totalOvertimeHours.toFixed(1)}h OT
                      </p>
                    )}
                  </div>
                  <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 col-span-2 sm:col-span-1">
                    <p className="text-[11px] font-medium text-slate-500">Attendance Rate</p>
                    <p className="text-xl font-semibold text-slate-900 mt-1 tabular-nums">
                      {sheetSummary.attendanceRate}%
                    </p>
                  </div>
                </div>

                {/* Sheet Filter & Table Card */}
                <div className="bg-white rounded-xl border border-slate-200/80 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-slate-50/50">
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                      <Calendar className="w-4 h-4 text-indigo-600 shrink-0" />
                      <span>
                        Main Attendance Register ({sheetSummary.records.length}{' '}
                        {sheetSummary.records.length === 1 ? 'day' : 'days'})
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        aria-label="Filter sheet by month"
                        value={monthFilter}
                        onChange={(e) => setMonthFilter(e.target.value)}
                        className="h-8 bg-white border border-slate-200 focus:border-indigo-500 text-xs font-medium text-slate-700 rounded-lg px-2.5 outline-none"
                      >
                        <option value="All">All Months (Total)</option>
                        {availableMonths.map((month) => (
                          <option key={month} value={month}>
                            {month}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
                        className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <ArrowUpDown className="w-3.5 h-3.5 text-slate-500" />
                        <span>{sortOrder === 'desc' ? 'Newest First' : 'Oldest First'}</span>
                      </button>
                    </div>
                  </div>

                  {sheetSummary.records.length === 0 ? (
                    <div className="p-10 text-center space-y-1.5">
                      <p className="text-sm font-semibold text-slate-800">
                        No attendance entries recorded yet for {sheetSummary.employee.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        Entries saved or punched in from Daily Attendance will appear here automatically.
                      </p>
                    </div>
                  ) : (
                    <>
                      {/* Mobile Card View (< md) */}
                      <div className="md:hidden divide-y divide-slate-100">
                        {sheetSummary.records.map((row) => (
                          <div key={row.id} className="p-4 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                                {row.date}
                              </span>
                              <span
                                className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${getStatusBadgeClass(
                                  row.status
                                )}`}
                              >
                                {row.status}
                              </span>
                            </div>
                            <div className="grid grid-cols-3 gap-2 text-xs text-slate-600 tabular-nums">
                              <div>
                                <p className="text-[10px] text-slate-400">Check In</p>
                                <p className="font-mono font-medium text-slate-800">
                                  {row.checkInDisplay}
                                </p>
                              </div>
                              <div>
                                <p className="text-[10px] text-slate-400">Check Out</p>
                                <p className="font-mono font-medium text-slate-800">
                                  {row.checkOutDisplay}
                                </p>
                              </div>
                              <div>
                                <p className="text-[10px] text-slate-400">Hours / OT</p>
                                <p className="font-mono font-medium text-slate-800">
                                  {row.workingHours.toFixed(1)}h
                                  {row.overtimeHours > 0 ? ` (+${row.overtimeHours.toFixed(1)}h)` : ''}
                                </p>
                              </div>
                            </div>
                            {row.notes && (
                              <p className="text-xs text-slate-500 bg-slate-50 rounded px-2.5 py-1.5">
                                {row.notes}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>

                      {/* Desktop Table (>= md) */}
                      <div className="hidden md:block overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                              <th className="py-3 px-4">Date</th>
                              <th className="py-3 px-4">Status</th>
                              <th className="py-3 px-4">Check In</th>
                              <th className="py-3 px-4">Check Out</th>
                              <th className="py-3 px-4">Working Hours</th>
                              <th className="py-3 px-4">Overtime</th>
                              <th className="py-3 px-4">Notes</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 text-xs">
                            {sheetSummary.records.map((row) => (
                              <tr key={row.id} className="hover:bg-slate-50/70 transition-colors">
                                <td className="py-3 px-4 font-mono font-semibold text-slate-900 tabular-nums">
                                  {row.date}
                                </td>
                                <td className="py-3 px-4">
                                  <span
                                    className={`inline-block text-[11px] font-semibold px-2 py-0.5 rounded-md border ${getStatusBadgeClass(
                                      row.status
                                    )}`}
                                  >
                                    {row.status}
                                  </span>
                                </td>
                                <td className="py-3 px-4 font-mono text-slate-700 tabular-nums">
                                  {row.checkInDisplay}
                                </td>
                                <td className="py-3 px-4 font-mono text-slate-700 tabular-nums">
                                  {row.checkOutDisplay}
                                </td>
                                <td className="py-3 px-4 font-mono font-semibold text-slate-800 tabular-nums">
                                  {row.workingHours.toFixed(1)} hrs
                                </td>
                                <td className="py-3 px-4 font-mono tabular-nums">
                                  {row.overtimeHours > 0 ? (
                                    <span className="text-indigo-600 font-semibold">
                                      +{row.overtimeHours.toFixed(1)} hrs
                                    </span>
                                  ) : (
                                    <span className="text-slate-400">—</span>
                                  )}
                                </td>
                                <td className="py-3 px-4 text-slate-600 max-w-xs truncate">
                                  {row.notes || '—'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Printable Individual Employee Attendance Sheet */}
      {sheetSummary && (
        <section
          aria-label="Printable Individual Employee Attendance Sheet"
          className="hidden print:block print-report-sheet bg-white text-slate-900 p-1"
        >
          <div className="flex items-start justify-between border-b-2 border-slate-800 pb-3 mb-3">
            <div className="flex items-center space-x-3">
              <div className="h-11 px-2 rounded-lg border border-slate-200 bg-white flex items-center justify-center">
                <img
                  src="/assets/aistudio/logo_24b51984.png"
                  alt={`${safeCompany} logo`}
                  className="h-7 w-auto object-contain"
                />
              </div>
              <div>
                <h1 className="text-lg font-extrabold tracking-tight text-slate-900 leading-tight">
                  {safeCompany}
                </h1>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Individual Employee Attendance Sheet
                </p>
              </div>
            </div>

            <div className="text-right">
              <h2 className="text-base font-extrabold text-slate-900">
                {sheetSummary.employee.name}
              </h2>
              <p className="text-[11px] font-medium text-slate-700">
                {sheetSummary.employee.role} · {sheetSummary.employee.department} (ID:{' '}
                {sheetSummary.employee.id})
              </p>
              <p className="text-[11px] font-medium text-slate-600">
                Shift: {formatTime12Hour(companySettings.workStartTime)} –{' '}
                {formatTime12Hour(companySettings.workEndTime)} · Period:{' '}
                {monthFilter === 'All' ? 'All Recorded Dates' : monthFilter}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-6 gap-2 mb-3">
            <div className="border border-slate-300 rounded-md px-2 py-1.5 text-center bg-slate-50">
              <p className="text-[9px] font-bold uppercase text-slate-500">Total Days</p>
              <p className="text-sm font-extrabold text-slate-900">
                {sheetSummary.totalLoggedDays}
              </p>
            </div>
            <div className="border border-emerald-300 rounded-md px-2 py-1.5 text-center bg-emerald-50">
              <p className="text-[9px] font-bold uppercase text-emerald-700">Present</p>
              <p className="text-sm font-extrabold text-emerald-800">
                {sheetSummary.presentCount}
              </p>
            </div>
            <div className="border border-amber-300 rounded-md px-2 py-1.5 text-center bg-amber-50">
              <p className="text-[9px] font-bold uppercase text-amber-700">Late</p>
              <p className="text-sm font-extrabold text-amber-800">{sheetSummary.lateCount}</p>
            </div>
            <div className="border border-rose-300 rounded-md px-2 py-1.5 text-center bg-rose-50">
              <p className="text-[9px] font-bold uppercase text-rose-700">Absent</p>
              <p className="text-sm font-extrabold text-rose-800">{sheetSummary.absentCount}</p>
            </div>
            <div className="border border-indigo-300 rounded-md px-2 py-1.5 text-center bg-indigo-50">
              <p className="text-[9px] font-bold uppercase text-indigo-700">On Leave</p>
              <p className="text-sm font-extrabold text-indigo-800">{sheetSummary.leaveCount}</p>
            </div>
            <div className="border border-slate-300 rounded-md px-2 py-1.5 text-center bg-slate-50">
              <p className="text-[9px] font-bold uppercase text-slate-500">Total Hours</p>
              <p className="text-sm font-extrabold text-slate-900">
                {sheetSummary.totalWorkingHours.toFixed(1)}h
              </p>
            </div>
          </div>

          <table className="w-full border-collapse border border-slate-300 text-[11px]">
            <thead>
              <tr className="bg-slate-100 text-slate-800 text-[10px] font-bold uppercase tracking-wider">
                <th className="border border-slate-300 py-1.5 px-2 text-left">Date</th>
                <th className="border border-slate-300 py-1.5 px-2 text-center">Status</th>
                <th className="border border-slate-300 py-1.5 px-2 text-center">Check In</th>
                <th className="border border-slate-300 py-1.5 px-2 text-center">Check Out</th>
                <th className="border border-slate-300 py-1.5 px-2 text-center">Working Hrs</th>
                <th className="border border-slate-300 py-1.5 px-2 text-center">Overtime</th>
                <th className="border border-slate-300 py-1.5 px-2 text-left">Notes</th>
              </tr>
            </thead>
            <tbody>
              {sheetSummary.records.length === 0 ? (
                <tr>
                  <td colSpan={7} className="border border-slate-300 py-6 text-center text-slate-500">
                    No attendance records found.
                  </td>
                </tr>
              ) : (
                sheetSummary.records.map((row) => (
                  <tr key={row.id}>
                    <td className="border border-slate-300 py-1 px-2 font-mono font-semibold">
                      {row.date}
                    </td>
                    <td className="border border-slate-300 py-1 px-2 text-center font-bold">
                      {row.status}
                    </td>
                    <td className="border border-slate-300 py-1 px-2 text-center font-mono">
                      {row.checkInDisplay}
                    </td>
                    <td className="border border-slate-300 py-1 px-2 text-center font-mono">
                      {row.checkOutDisplay}
                    </td>
                    <td className="border border-slate-300 py-1 px-2 text-center font-mono">
                      {row.workingHours.toFixed(1)}h
                    </td>
                    <td className="border border-slate-300 py-1 px-2 text-center font-mono">
                      {row.overtimeHours > 0 ? `+${row.overtimeHours.toFixed(1)}h` : '—'}
                    </td>
                    <td className="border border-slate-300 py-1 px-2">{row.notes || '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>

          <div className="mt-6 pt-4 border-t border-slate-300 grid grid-cols-2 gap-4 items-end text-[10px] text-slate-700">
            <div>
              <div className="border-b border-slate-400 w-44 h-6 mb-1" />
              <p className="font-bold text-slate-900">Prepared By ({adminName})</p>
            </div>
            <div className="flex flex-col items-end">
              <div className="border-b border-slate-400 w-52 h-6 mb-1" />
              <p className="font-bold text-slate-900">Authorized Signature ({safeCompany})</p>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
