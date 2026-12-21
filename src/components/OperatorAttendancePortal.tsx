import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ApplicationStatus,
  AttendanceRecord,
  AttendanceStatus,
  CompanySettings,
  Department,
  Employee,
  EmployeeApplication,
  OperatorEmployee,
  SalaryPayment,
} from '../types';
import {
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  FileText,
  ImageDown,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  MessageCircle,
  Search,
  Send,
  ShieldCheck,
  UserX,
  Users,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import {
  AttendanceFilterStatus,
  BulkAttendanceActionType,
  QUICK_NOTE_PRESETS,
  applyQuickNotePreset,
  buildBulkAttendanceUpdate,
  buildDailyReportData,
  calculateShiftMetrics,
  computeAttendanceStatusCounts,
  evaluateCheckInStatus,
  filterAttendanceEmployees,
  formatTime12Hour,
  getActiveCheckOutCandidates,
  getDailyAttendanceEmployees,
  getRowAttendanceStatus,
  parseTimeToMinutes,
} from '../utils/attendanceUtils';
import {
  copyPngBlobToClipboard,
  downloadDataUrlFile,
  generateDailyReportPngBlob,
} from '../utils/reportImageUtils';
import {
  DEFAULT_APPLICATION_WHATSAPP_NUMBER,
  buildApplicationWhatsAppUrl,
  computeApplicationCounts,
  filterApplications,
  formatApplicationDateRange,
  getApplicationTypeLabel,
  getLeaveSubtypeLabel,
} from '../utils/applicationUtils';
import { normalizePublicPortalOrigin } from '../services/auth';
import { EmployeeAvatar } from './EmployeeAvatar';
import { ApplicationDetailModal } from './ApplicationDetailModal';
import { SalaryView } from './SalaryView';

interface OperatorAttendancePortalProps {
  employees: OperatorEmployee[];
  salaryEmployees?: Employee[];
  departments: Department[];
  todayAttendanceRecords: AttendanceRecord[];
  applications?: EmployeeApplication[];
  salaryPayments?: SalaryPayment[];
  companySettings: CompanySettings;
  todayDate: string;
  operatorName: string;
  operatorEmail: string;
  isLoadingData?: boolean;
  isSaving?: boolean;
  isSavingApplication?: boolean;
  isSavingSalary?: boolean;
  googleSheetsConfigured?: boolean;
  isSyncingSalaryTabs?: boolean;
  onSyncAllSalaryTabs?: () => Promise<void> | void;
  onSyncEmployeeSalaryTab?: (employee: Employee) => Promise<void> | void;
  onSubmitAttendance: (
    dateRecords: AttendanceRecord[],
    selectedDate: string
  ) => Promise<void> | void;
  onSaveSingleAttendance: (
    record: AttendanceRecord,
    actionMessage?: string
  ) => Promise<void> | void;
  onCheckOutRecord: (record: AttendanceRecord) => Promise<void> | void;
  onReviewApplication?: (
    application: EmployeeApplication,
    status: 'Approved' | 'Rejected',
    adminNote: string,
    syncLeaveToAttendance: boolean
  ) => Promise<void> | void;
  onSaveSalaryPayment?: (payment: SalaryPayment, isEdit: boolean) => Promise<void> | void;
  onDeleteSalaryPayment?: (paymentId: string) => Promise<void> | void;
  onLogout: () => void;
  showToast: (message: string, type?: 'success' | 'error') => void;
}

type ConfirmModalState = { type: 'mark_unmarked_absent'; count: number } | null;

function getCurrentTime24(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function formatImageTimestamp(date: Date): string {
  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const OperatorAttendancePortal: React.FC<OperatorAttendancePortalProps> = ({
  employees,
  salaryEmployees = [],
  departments,
  todayAttendanceRecords,
  applications = [],
  salaryPayments = [],
  companySettings,
  todayDate,
  operatorName,
  operatorEmail,
  isLoadingData = false,
  isSaving = false,
  isSavingApplication = false,
  isSavingSalary = false,
  googleSheetsConfigured = false,
  isSyncingSalaryTabs = false,
  onSyncAllSalaryTabs,
  onSyncEmployeeSalaryTab,
  onSubmitAttendance,
  onSaveSingleAttendance,
  onCheckOutRecord,
  onReviewApplication,
  onSaveSalaryPayment,
  onDeleteSalaryPayment,
  onLogout,
  showToast,
}) => {
  const [activeView, setActiveView] = useState<'attendance' | 'applications' | 'salary'>('attendance');
  const [selectedSalaryEmployeeId, setSelectedSalaryEmployeeId] = useState<string | null>(null);
  const [appSearchQuery, setAppSearchQuery] = useState<string>('');
  const [appStatusFilter, setAppStatusFilter] = useState<'All' | ApplicationStatus>('All');
  const [selectedApplication, setSelectedApplication] = useState<EmployeeApplication | null>(null);
  const [filterDept, setFilterDept] = useState<string>('All');
  const [filterStatus, setFilterStatus] = useState<AttendanceFilterStatus>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [dirtyIds, setDirtyIds] = useState<string[]>([]);
  const [confirmModal, setConfirmModal] = useState<ConfirmModalState>(null);
  const [lastSubmittedAt, setLastSubmittedAt] = useState<string | null>(null);
  const [isExportingImage, setIsExportingImage] = useState<'download' | 'copy' | null>(null);
  const [imageCopiedJustNow, setImageCopiedJustNow] = useState<boolean>(false);
  const [reportImagePreview, setReportImagePreview] = useState<{
    dataUrl: string;
    fileName: string;
    blob: Blob;
  } | null>(null);

  const portalOrigin = normalizePublicPortalOrigin(companySettings.publicPortalUrl);
  const whatsappNumber =
    (companySettings.applicationWhatsAppNumber || '').trim() || DEFAULT_APPLICATION_WHATSAPP_NUMBER;
  const appCounts = useMemo(() => computeApplicationCounts(applications), [applications]);
  const filteredApplications = useMemo(
    () =>
      filterApplications(applications, {
        searchQuery: appSearchQuery,
        status: appStatusFilter,
      }),
    [applications, appSearchQuery, appStatusFilter]
  );
  const operatorEmpById = useMemo(
    () => new Map(employees.map((e) => [e.id, e])),
    [employees]
  );

  const attendanceEmployees = useMemo(
    () => getDailyAttendanceEmployees(employees),
    [employees]
  );

  const savedEmployeeIds = useMemo(
    () =>
      new Set(
        todayAttendanceRecords.filter((r) => r.date === todayDate).map((r) => r.employeeId)
      ),
    [todayAttendanceRecords, todayDate]
  );

  const { workStartTime, workEndTime, lateGraceMinutes = 0 } = companySettings;
  const shiftPreview = calculateShiftMetrics(
    workStartTime,
    workEndTime,
    workStartTime,
    workEndTime
  );

  const [currentTime, setCurrentTime] = useState<string>(() =>
    new Date().toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
  );

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(
        new Date().toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const [dailyMap, setDailyMap] = useState<Record<string, Partial<AttendanceRecord>>>({});
  const dirtyIdsRef = useRef<Set<string>>(new Set());

  const markDirty = (ids: string[]) => {
    ids.forEach((id) => {
      if (!savedEmployeeIds.has(id)) {
        dirtyIdsRef.current.add(id);
      }
    });
    setDirtyIds(Array.from(dirtyIdsRef.current));
  };

  const clearDirty = (ids: string[]) => {
    ids.forEach((id) => dirtyIdsRef.current.delete(id));
    setDirtyIds(Array.from(dirtyIdsRef.current));
  };

  useEffect(() => {
    setDailyMap((prev) => {
      const map: Record<string, Partial<AttendanceRecord>> = {};
      attendanceEmployees.forEach((emp) => {
        const existing = todayAttendanceRecords.find(
          (r) => r.employeeId === emp.id && r.date === todayDate
        );
        if (existing) {
          // Saved rows are strictly read-only for the Attendance Officer
          dirtyIdsRef.current.delete(emp.id);
          const isOff = existing.status === 'Absent' || existing.status === 'Leave';
          const hasBothTimes =
            parseTimeToMinutes(existing.checkInTime) !== null &&
            parseTimeToMinutes(existing.checkOutTime) !== null;
          const metrics =
            isOff || !hasBothTimes
              ? { workingHours: 0, overtimeHours: 0 }
              : calculateShiftMetrics(
                  existing.checkInTime,
                  existing.checkOutTime,
                  workStartTime,
                  workEndTime
                );
          map[emp.id] = {
            ...existing,
            checkInTime: existing.checkInTime || undefined,
            checkOutTime: existing.checkOutTime || undefined,
            notes: existing.notes || '',
            workingHours:
              existing.workingHours !== undefined && existing.workingHours > 0
                ? existing.workingHours
                : metrics.workingHours,
            overtimeHours: existing.overtimeHours ?? metrics.overtimeHours,
          };
          return;
        }

        if (dirtyIdsRef.current.has(emp.id) && prev[emp.id]) {
          map[emp.id] = prev[emp.id];
        }
      });
      setDirtyIds(Array.from(dirtyIdsRef.current));
      return map;
    });
  }, [todayDate, todayAttendanceRecords, attendanceEmployees, workStartTime, workEndTime]);

  useEffect(() => {
    setSelectedIds((prev) =>
      prev.filter(
        (id) => !savedEmployeeIds.has(id) && attendanceEmployees.some((e) => e.id === id)
      )
    );
  }, [attendanceEmployees, savedEmployeeIds]);

  const buildUnsavedRecordsForToday = (
    sourceMap: Record<string, Partial<AttendanceRecord>>
  ): AttendanceRecord[] => {
    return Object.entries(sourceMap)
      .filter(([empId, rec]) => Boolean(rec?.status) && !savedEmployeeIds.has(empId))
      .map(([empId, rec]) => ({
        id: `att-${empId}-${todayDate}`,
        employeeId: empId,
        date: todayDate,
        status: rec.status as AttendanceStatus,
        checkInTime: rec.checkInTime || undefined,
        checkOutTime: rec.checkOutTime || undefined,
        notes: rec.notes || '',
        workingHours: rec.workingHours ?? 0,
        overtimeHours: rec.overtimeHours ?? 0,
      }));
  };

  const handleStatusChange = (employeeId: string, status: AttendanceStatus) => {
    if (savedEmployeeIds.has(employeeId)) return;
    markDirty([employeeId]);
    setDailyMap((prev) => {
      const current = prev[employeeId] || {};
      let checkIn = current.checkInTime;
      let checkOut = current.checkOutTime;
      let workingHours = current.workingHours ?? 0;
      let overtimeHours = current.overtimeHours ?? 0;

      if (status === 'Absent' || status === 'Leave') {
        checkIn = undefined;
        checkOut = undefined;
        workingHours = 0;
        overtimeHours = 0;
      } else {
        const wasUnmarkedOrOff =
          !current.status || current.status === 'Absent' || current.status === 'Leave';
        if (!checkIn) checkIn = workStartTime;
        if (!checkOut && wasUnmarkedOrOff) checkOut = workEndTime;
        const metrics = calculateShiftMetrics(checkIn, checkOut, workStartTime, workEndTime);
        workingHours = metrics.workingHours;
        overtimeHours = metrics.overtimeHours;
      }

      return {
        ...prev,
        [employeeId]: {
          ...current,
          employeeId,
          date: todayDate,
          status,
          checkInTime: checkIn,
          checkOutTime: checkOut,
          notes: current.notes || '',
          workingHours,
          overtimeHours,
        },
      };
    });
  };

  const handleCheckInChange = (employeeId: string, newCheckIn: string) => {
    if (savedEmployeeIds.has(employeeId)) return;
    markDirty([employeeId]);
    setDailyMap((prev) => {
      const current = prev[employeeId] || {};
      const checkOut = current.checkOutTime;
      const isValid = parseTimeToMinutes(newCheckIn) !== null;
      const updatedStatus = isValid
        ? evaluateCheckInStatus(newCheckIn, workStartTime, lateGraceMinutes)
        : current.status || 'Present';
      const metrics = isValid
        ? calculateShiftMetrics(newCheckIn, checkOut, workStartTime, workEndTime)
        : { workingHours: 0, overtimeHours: 0 };

      return {
        ...prev,
        [employeeId]: {
          ...current,
          employeeId,
          date: todayDate,
          status: updatedStatus,
          checkInTime: newCheckIn,
          checkOutTime: checkOut,
          notes: current.notes || '',
          workingHours: metrics.workingHours,
          overtimeHours: metrics.overtimeHours,
        },
      };
    });
  };

  const handleCheckOutChange = (employeeId: string, newCheckOut: string) => {
    if (savedEmployeeIds.has(employeeId)) return;
    markDirty([employeeId]);
    setDailyMap((prev) => {
      const current = prev[employeeId] || {};
      const checkIn = current.checkInTime || workStartTime;
      const isValid = parseTimeToMinutes(newCheckOut) !== null;
      const status =
        current.status && current.status !== 'Absent' && current.status !== 'Leave'
          ? current.status
          : evaluateCheckInStatus(checkIn, workStartTime, lateGraceMinutes);
      const metrics = isValid
        ? calculateShiftMetrics(checkIn, newCheckOut, workStartTime, workEndTime)
        : { workingHours: 0, overtimeHours: 0 };

      return {
        ...prev,
        [employeeId]: {
          ...current,
          employeeId,
          date: todayDate,
          status,
          checkInTime: checkIn,
          checkOutTime: newCheckOut,
          notes: current.notes || '',
          workingHours: metrics.workingHours,
          overtimeHours: metrics.overtimeHours,
        },
      };
    });
  };

  const handleCheckInNow = (employeeId: string) => {
    if (savedEmployeeIds.has(employeeId)) return;
    const nowTime = getCurrentTime24();
    const autoStatus = evaluateCheckInStatus(nowTime, workStartTime, lateGraceMinutes);
    const current = dailyMap[employeeId] || {};
    const empName = employees.find((e) => e.id === employeeId)?.name || 'Employee';
    const checkOut = current.checkOutTime;
    const metrics = calculateShiftMetrics(nowTime, checkOut, workStartTime, workEndTime);

    const recordObj: AttendanceRecord = {
      id: `att-${employeeId}-${todayDate}`,
      employeeId,
      date: todayDate,
      status: autoStatus,
      checkInTime: nowTime,
      checkOutTime: checkOut,
      notes: current.notes || '',
      workingHours: metrics.workingHours,
      overtimeHours: metrics.overtimeHours,
    };

    clearDirty([employeeId]);
    setDailyMap((prev) => ({
      ...prev,
      [employeeId]: recordObj,
    }));
    void onSaveSingleAttendance(
      recordObj,
      `Punched in ${empName} at ${formatTime12Hour(nowTime)} (${autoStatus}).`
    );
  };

  const handleCheckOutNow = (employeeId: string) => {
    const current = dailyMap[employeeId] || {};
    // Only allow one-way check-out completion when checkOutTime is still missing
    if (current.checkOutTime && current.checkOutTime.trim()) return;

    const nowTime = getCurrentTime24();
    const checkIn = current.checkInTime || workStartTime;
    const metrics = calculateShiftMetrics(checkIn, nowTime, workStartTime, workEndTime);
    const updatedStatus =
      current.status && current.status !== 'Absent' && current.status !== 'Leave'
        ? current.status
        : evaluateCheckInStatus(checkIn, workStartTime, lateGraceMinutes);

    const recordObj: AttendanceRecord = {
      id: `att-${employeeId}-${todayDate}`,
      employeeId,
      date: todayDate,
      status: updatedStatus,
      checkInTime: checkIn,
      checkOutTime: nowTime,
      notes: current.notes || '',
      workingHours: metrics.workingHours,
      overtimeHours: metrics.overtimeHours,
    };

    clearDirty([employeeId]);
    setDailyMap((prev) => ({
      ...prev,
      [employeeId]: recordObj,
    }));

    void onCheckOutRecord(recordObj);
  };

  const handleSaveNewRow = async (employeeId: string) => {
    if (savedEmployeeIds.has(employeeId)) return;
    const current = dailyMap[employeeId];
    const empName = employees.find((e) => e.id === employeeId)?.name || 'Employee';
    if (!current?.status) {
      showToast(`Select an attendance status for ${empName} first.`, 'error');
      return;
    }

    const isOff = current.status === 'Absent' || current.status === 'Leave';
    const checkIn = isOff ? undefined : current.checkInTime || workStartTime;
    const checkOut = isOff ? undefined : current.checkOutTime;
    const metrics =
      isOff || parseTimeToMinutes(checkOut) === null
        ? { workingHours: 0, overtimeHours: 0 }
        : calculateShiftMetrics(checkIn, checkOut, workStartTime, workEndTime);

    const recordObj: AttendanceRecord = {
      id: `att-${employeeId}-${todayDate}`,
      employeeId,
      date: todayDate,
      status: current.status,
      checkInTime: checkIn,
      checkOutTime: checkOut,
      notes: current.notes || '',
      workingHours: metrics.workingHours,
      overtimeHours: metrics.overtimeHours,
    };

    clearDirty([employeeId]);
    setDailyMap((prev) => ({
      ...prev,
      [employeeId]: recordObj,
    }));

    await onSaveSingleAttendance(recordObj, `Submitted attendance for ${empName}.`);
  };

  const handleNoteChange = (employeeId: string, notes: string) => {
    if (savedEmployeeIds.has(employeeId)) return;
    markDirty([employeeId]);
    setDailyMap((prev) => ({
      ...prev,
      [employeeId]: {
        ...prev[employeeId],
        employeeId,
        date: todayDate,
        notes,
      },
    }));
  };

  const handleQuickNoteChipClick = (employeeId: string, preset: string) => {
    if (savedEmployeeIds.has(employeeId)) return;
    const currentNote = dailyMap[employeeId]?.notes;
    const nextNote = applyQuickNotePreset(currentNote, preset);
    handleNoteChange(employeeId, nextNote);
  };

  const executeBulkAction = async (action: BulkAttendanceActionType) => {
    // Only unmarked/unsaved rows can be marked in bulk; already-saved entries remain locked
    const eligibleUnsavedIds = selectedIds.filter((id) => !savedEmployeeIds.has(id));
    if (
      action !== 'mark_unmarked_absent' &&
      action !== 'checkout_active' &&
      eligibleUnsavedIds.length === 0
    ) {
      showToast('Saved attendance records are locked and cannot be overwritten.', 'error');
      return;
    }

    const { nextMap, affectedRecords } = buildBulkAttendanceUpdate({
      employees: attendanceEmployees,
      dailyMap,
      selectedIds: eligibleUnsavedIds,
      action,
      selectedDate: todayDate,
      workStartTime,
      workEndTime,
      lateGraceMinutes,
      nowTime: getCurrentTime24(),
    });

    if (affectedRecords.length === 0) {
      showToast('No eligible staff for this bulk action.', 'error');
      return;
    }

    const affectedIds = affectedRecords.map((rec) => rec.employeeId);
    clearDirty(affectedIds);
    setDailyMap(nextMap);
    setSelectedIds([]);
    await onSubmitAttendance(affectedRecords, todayDate);
    setLastSubmittedAt(
      new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
    );
  };

  const handleConfirmModalAction = async () => {
    if (!confirmModal) return;
    if (confirmModal.type === 'mark_unmarked_absent') {
      setConfirmModal(null);
      await executeBulkAction('mark_unmarked_absent');
    }
  };

  const unsavedRecordsToSubmit = buildUnsavedRecordsForToday(dailyMap);

  const handleSubmitAll = async () => {
    if (attendanceEmployees.length === 0) {
      showToast('No active staff available for today.', 'error');
      return;
    }
    if (unsavedRecordsToSubmit.length === 0) {
      showToast('No new unsaved attendance entries to submit.', 'error');
      return;
    }

    const savedIds = unsavedRecordsToSubmit.map((rec) => rec.employeeId);
    clearDirty(savedIds);
    await onSubmitAttendance(unsavedRecordsToSubmit, todayDate);
    setLastSubmittedAt(
      new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
    );
  };

  const reportSummary = buildDailyReportData(
    attendanceEmployees,
    dailyMap,
    workStartTime,
    workEndTime
  );

  const generateReportImageAssets = async () => {
    const timestamp = formatImageTimestamp(new Date());
    return generateDailyReportPngBlob(reportSummary, {
      companyName: companySettings.companyName,
      selectedDate: todayDate,
      workStartTime,
      workEndTime,
      adminName: operatorName,
      printedAt: timestamp,
    });
  };

  const handleDownloadReportImage = async () => {
    if (attendanceEmployees.length === 0) {
      showToast('No active staff available for daily report image.', 'error');
      return;
    }
    setIsExportingImage('download');
    try {
      const assets = await generateReportImageAssets();
      downloadDataUrlFile(assets.dataUrl, assets.fileName);
      showToast(`Downloaded daily attendance image (${assets.fileName}).`, 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to generate daily report image.',
        'error'
      );
    } finally {
      setIsExportingImage(null);
    }
  };

  const handleCopyReportImage = async () => {
    if (attendanceEmployees.length === 0) {
      showToast('No active staff available for daily report image.', 'error');
      return;
    }
    setIsExportingImage('copy');
    try {
      const assets = await generateReportImageAssets();
      const copyRes = await copyPngBlobToClipboard(assets.blob);
      if (copyRes.ok) {
        setImageCopiedJustNow(true);
        setTimeout(() => setImageCopiedJustNow(false), 2500);
        showToast('Daily attendance report image copied to clipboard!', 'success');
      } else {
        setReportImagePreview(assets);
        showToast(
          'Browser blocked direct clipboard copy — preview opened so you can copy or download.',
          'error'
        );
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to copy daily report image.',
        'error'
      );
    } finally {
      setIsExportingImage(null);
    }
  };

  const statusCounts = computeAttendanceStatusCounts(attendanceEmployees, dailyMap);
  const filteredEmployees = filterAttendanceEmployees(attendanceEmployees, dailyMap, {
    searchQuery,
    department: filterDept,
    status: filterStatus,
  });
  const activeCheckOutCandidates = getActiveCheckOutCandidates(attendanceEmployees, dailyMap);

  const selectableFilteredIds = filteredEmployees
    .filter((e) => !savedEmployeeIds.has(e.id))
    .map((e) => e.id);
  const selectedFilteredCount = selectableFilteredIds.filter((id) =>
    selectedIds.includes(id)
  ).length;
  const allSelectableFilteredSelected =
    selectableFilteredIds.length > 0 && selectedFilteredCount === selectableFilteredIds.length;

  const toggleSelectAllFiltered = () => {
    if (allSelectableFilteredSelected) {
      const filteredSet = new Set(selectableFilteredIds);
      setSelectedIds((prev) => prev.filter((id) => !filteredSet.has(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...selectableFilteredIds])));
    }
  };

  const toggleSelectOne = (employeeId: string) => {
    if (savedEmployeeIds.has(employeeId)) return;
    setSelectedIds((prev) =>
      prev.includes(employeeId) ? prev.filter((id) => id !== employeeId) : [...prev, employeeId]
    );
  };

  const statusFilterTabs: Array<{
    value: AttendanceFilterStatus;
    label: string;
    count: number;
    activeStyle: string;
  }> = [
    {
      value: 'All',
      label: 'All',
      count: statusCounts.total,
      activeStyle: 'bg-slate-900 text-white border-slate-900',
    },
    {
      value: 'Present',
      label: 'Present',
      count: statusCounts.present,
      activeStyle: 'bg-emerald-600 text-white border-emerald-600',
    },
    {
      value: 'Late',
      label: 'Late',
      count: statusCounts.late,
      activeStyle: 'bg-amber-500 text-white border-amber-500',
    },
    {
      value: 'Absent',
      label: 'Absent',
      count: statusCounts.absent,
      activeStyle: 'bg-rose-600 text-white border-rose-600',
    },
    {
      value: 'Leave',
      label: 'On Leave',
      count: statusCounts.leave,
      activeStyle: 'bg-indigo-600 text-white border-indigo-600',
    },
    {
      value: 'Unmarked',
      label: 'Unmarked',
      count: statusCounts.unmarked,
      activeStyle: 'bg-slate-700 text-white border-slate-700',
    },
  ];

  const availableDepartments = useMemo(() => {
    const names = new Set<string>(departments.map((d) => d.name));
    attendanceEmployees.forEach((emp) => {
      if (emp.department) names.add(emp.department);
    });
    return Array.from(names);
  }, [departments, attendanceEmployees]);

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col font-sans text-slate-900 antialiased selection:bg-indigo-100 selection:text-indigo-700">
      {/* Restricted Top Bar (3-zone layout, zero admin routes or internal controls) */}
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8">
        <div className="flex items-center gap-3 min-w-0 shrink-0">
          <img
            src="/assets/aistudio/logo_24b51984.png"
            alt={`${companySettings.companyName} logo`}
            className="h-8 w-auto object-contain shrink-0"
          />
          <span className="text-base sm:text-lg font-semibold text-slate-900 tracking-tight whitespace-nowrap shrink-0">
            {companySettings.companyName}
          </span>
        </div>

        <div className="hidden md:flex items-center gap-3 text-xs text-slate-500 tabular-nums whitespace-nowrap">
          <span className="font-medium text-slate-800">Daily Attendance Portal</span>
          <span aria-hidden="true">·</span>
          <span>Today: {todayDate}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono text-slate-700">{currentTime}</span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="hidden sm:flex flex-col items-end leading-tight">
            <span className="text-xs font-semibold text-slate-900 whitespace-nowrap">
              {operatorName}
            </span>
            <span className="text-[11px] text-slate-500 whitespace-nowrap">{operatorEmail}</span>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="h-9 px-3.5 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 text-slate-700 text-xs font-medium transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Logout</span>
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto p-4 sm:p-6 lg:p-8 space-y-5">
        {/* Operator Portal Section Switcher (Daily Attendance + Applications + Salary & Payouts) */}
        <div className="flex flex-wrap sm:inline-flex items-center gap-1 p-1 bg-white border border-slate-200/80 rounded-xl shadow-xs">
          <button
            type="button"
            onClick={() => setActiveView('attendance')}
            className={`h-9 px-3 sm:px-4 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              activeView === 'attendance'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Daily Attendance</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveView('applications')}
            className={`h-9 px-3 sm:px-4 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              activeView === 'applications'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Applications</span>
            {appCounts.pending > 0 && (
              <span
                className={`text-[11px] font-mono font-semibold px-1.5 py-0.5 rounded-md tabular-nums ${
                  activeView === 'applications'
                    ? 'bg-white/20 text-white'
                    : 'bg-amber-100 text-amber-800 border border-amber-200'
                }`}
              >
                {appCounts.pending}
              </span>
            )}
          </button>
          {onSaveSalaryPayment && onDeleteSalaryPayment && (
            <button
              type="button"
              onClick={() => {
                setActiveView('salary');
                setSelectedSalaryEmployeeId(null);
              }}
              className={`h-9 px-3 sm:px-4 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                activeView === 'salary'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <Wallet className="w-3.5 h-3.5" />
              <span>Salary &amp; Payouts</span>
            </button>
          )}
        </div>

        {activeView === 'salary' && onSaveSalaryPayment && onDeleteSalaryPayment ? (
          <SalaryView
            embedded
            employees={salaryEmployees}
            salaryPayments={salaryPayments}
            companySettings={companySettings}
            selectedEmployeeId={selectedSalaryEmployeeId}
            onSelectEmployeeId={setSelectedSalaryEmployeeId}
            adminName={operatorName}
            isSaving={isSavingSalary}
            googleSheetsConfigured={googleSheetsConfigured}
            isSyncingTabs={isSyncingSalaryTabs}
            onSyncAllSalaryTabs={onSyncAllSalaryTabs}
            onSyncEmployeeSalaryTab={onSyncEmployeeSalaryTab}
            onSavePayment={onSaveSalaryPayment}
            onDeletePayment={onDeleteSalaryPayment}
            showToast={showToast}
          />
        ) : activeView === 'applications' ? (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200/80">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs text-indigo-700 font-medium">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Application Review &amp; Approval</span>
                </div>
                <h1 className="text-xl sm:text-2xl font-semibold text-slate-900 tracking-tight">
                  Employee Applications &amp; Leave
                </h1>
              </div>
              <p className="text-xs text-slate-500">
                WhatsApp Alert Target:{' '}
                <span className="font-mono font-semibold text-slate-700 tabular-nums">
                  {whatsappNumber}
                </span>
              </p>
            </div>

            {/* KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div className="bg-white border border-slate-200/80 rounded-xl p-4 space-y-1">
                <p className="text-xs font-medium text-slate-500">Total Applications</p>
                <p className="text-2xl font-bold text-slate-900 tabular-nums">{appCounts.total}</p>
              </div>
              <div className="bg-white border border-amber-200/80 rounded-xl p-4 space-y-1">
                <p className="text-xs font-medium text-amber-700 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  <span>Pending Review</span>
                </p>
                <p className="text-2xl font-bold text-amber-700 tabular-nums">{appCounts.pending}</p>
              </div>
              <div className="bg-white border border-emerald-200/80 rounded-xl p-4 space-y-1">
                <p className="text-xs font-medium text-emerald-700 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Approved</span>
                </p>
                <p className="text-2xl font-bold text-emerald-700 tabular-nums">{appCounts.approved}</p>
              </div>
              <div className="bg-white border border-rose-200/80 rounded-xl p-4 space-y-1">
                <p className="text-xs font-medium text-rose-700 flex items-center gap-1.5">
                  <XCircle className="w-3.5 h-3.5" />
                  <span>Rejected</span>
                </p>
                <p className="text-2xl font-bold text-rose-700 tabular-nums">{appCounts.rejected}</p>
              </div>
            </div>

            {/* Search & Status Filter */}
            <div className="bg-white border border-slate-200/80 rounded-xl p-3.5 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  aria-label="Search employee applications"
                  placeholder="Search by employee, subject, ref ID..."
                  value={appSearchQuery}
                  onChange={(e) => setAppSearchQuery(e.target.value)}
                  className="w-full h-9 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-lg pl-9 pr-3 text-xs sm:text-sm text-slate-900 outline-none"
                />
              </div>

              <select
                aria-label="Filter applications by status"
                value={appStatusFilter}
                onChange={(e) => setAppStatusFilter(e.target.value as 'All' | ApplicationStatus)}
                className="h-9 bg-white border border-slate-200 rounded-lg px-3 text-xs sm:text-sm text-slate-700 outline-none focus:border-indigo-500"
              >
                <option value="All">All Statuses</option>
                <option value="Pending">Pending</option>
                <option value="Approved">Approved</option>
                <option value="Rejected">Rejected</option>
              </select>
            </div>

            {/* Applications List */}
            <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
              {filteredApplications.length === 0 ? (
                <div className="py-14 px-6 text-center space-y-2">
                  <FileText className="w-8 h-8 text-slate-400 mx-auto" />
                  <h2 className="text-sm sm:text-base font-semibold text-slate-900">
                    {applications.length === 0
                      ? 'No employee applications submitted yet'
                      : 'No applications match your filter'}
                  </h2>
                  <p className="text-xs text-slate-500">
                    New leave and official requests from employees will appear here for review and approval.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {filteredApplications.map((app) => {
                    const emp = operatorEmpById.get(app.employeeId);
                    const statusStyle =
                      app.status === 'Approved'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : app.status === 'Rejected'
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : 'bg-amber-50 text-amber-700 border-amber-200';
                    const rangeLabel = formatApplicationDateRange(app.fromDate, app.toDate, 'en');
                    return (
                      <div
                        key={app.id}
                        className="p-4 sm:px-5 hover:bg-slate-50/70 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          <EmployeeAvatar
                            name={app.employeeName}
                            avatarUrl={emp?.avatarUrl || ''}
                            sizeClass="w-10 h-10"
                            textSizeClass="text-xs"
                            className="shrink-0 mt-0.5"
                          />
                          <div className="min-w-0 space-y-1 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-semibold text-slate-900 truncate">
                                {app.employeeName}
                              </span>
                              <span className="text-[11px] font-mono text-slate-400">
                                {app.referenceNo}
                              </span>
                              <span
                                className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${statusStyle}`}
                              >
                                {app.status}
                              </span>
                              <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200/80">
                                {getApplicationTypeLabel(app.type, 'en')}
                                {app.type === 'leave' && app.leaveSubtype
                                  ? ` · ${getLeaveSubtypeLabel(app.leaveSubtype, 'en')}`
                                  : ''}
                              </span>
                            </div>
                            <p className="text-xs sm:text-sm font-medium text-slate-800 truncate">
                              {app.subject}
                            </p>
                            <p className="text-xs text-slate-500 tabular-nums">
                              {app.employeeDepartment} · {rangeLabel} ({app.totalDays}{' '}
                              {app.totalDays === 1 ? 'day' : 'days'})
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                          <a
                            href={buildApplicationWhatsAppUrl(
                              app,
                              whatsappNumber,
                              companySettings.companyName,
                              portalOrigin
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={`Send WhatsApp notification to ${whatsappNumber}`}
                            aria-label={`Send WhatsApp notification for ${app.employeeName}`}
                            className="h-8 px-2.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span className="hidden md:inline">WhatsApp</span>
                          </a>
                          <button
                            type="button"
                            onClick={() => setSelectedApplication(app)}
                            className="h-8 px-3 rounded-lg bg-white hover:bg-indigo-50 border border-slate-200 hover:border-indigo-200 text-slate-700 hover:text-indigo-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>{app.status === 'Pending' ? 'Review' : 'View Letter'}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ) : (
        <>
        {/* Focused Operator Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-200/80">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1 text-indigo-700 font-medium">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Intake &amp; Report Image Only (Submitted Entries Locked)</span>
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                Shift {formatTime12Hour(workStartTime)} – {formatTime12Hour(workEndTime)} (
                {shiftPreview.scheduledHours}h)
              </span>
              {lastSubmittedAt && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-emerald-700 font-medium tabular-nums">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Submitted at {lastSubmittedAt}</span>
                  </span>
                </>
              )}
            </div>
            <h1 className="text-xl sm:text-2xl font-semibold text-slate-900 tracking-tight">
              Daily Attendance Submission
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex items-center gap-2 bg-white px-3 h-9 rounded-lg border border-slate-200 text-xs font-mono font-medium text-slate-700 tabular-nums">
              <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span>{todayDate} (Today)</span>
            </div>

            <div className="md:hidden inline-flex items-center gap-1.5 bg-slate-900 text-white px-3 h-9 rounded-lg font-mono text-xs tabular-nums">
              <Clock className="w-3.5 h-3.5 text-indigo-300 shrink-0" />
              <span>{currentTime}</span>
            </div>

            <button
              type="button"
              onClick={() => void handleDownloadReportImage()}
              disabled={attendanceEmployees.length === 0 || isExportingImage !== null}
              title="Download Daily Office Attendance Report as PNG Image"
              className="h-9 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed text-slate-700 text-xs font-medium transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {isExportingImage === 'download' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <ImageDown className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              )}
              <span>Download Image</span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopyReportImage()}
              disabled={attendanceEmployees.length === 0 || isExportingImage !== null}
              title="Copy Daily Office Attendance Report PNG Image to Clipboard"
              className={`h-9 px-3 rounded-lg border text-xs font-medium transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed ${
                imageCopiedJustNow
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                  : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
              }`}
            >
              {isExportingImage === 'copy' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : imageCopiedJustNow ? (
                <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              )}
              <span>{imageCopiedJustNow ? 'Image Copied!' : 'Copy Image'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleSubmitAll()}
              disabled={
                attendanceEmployees.length === 0 ||
                isSaving ||
                unsavedRecordsToSubmit.length === 0
              }
              className="h-9 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white px-4 rounded-lg text-xs sm:text-sm font-medium transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap tabular-nums"
            >
              {isSaving ? (
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              ) : (
                <Send className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>
                {isSaving
                  ? 'Submitting...'
                  : unsavedRecordsToSubmit.length > 0
                    ? `Submit Daily Attendance (${unsavedRecordsToSubmit.length})`
                    : 'All Marked Submitted'}
              </span>
            </button>
          </div>
        </div>

        {isLoadingData && (
          <div className="inline-flex items-center gap-2 bg-white border border-slate-200 text-indigo-600 px-3.5 py-2 rounded-lg text-xs font-medium">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>Loading today&apos;s staff roster...</span>
          </div>
        )}

        {/* Quick Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="bg-white p-3.5 rounded-xl border border-slate-200/80">
            <p className="text-[11px] font-medium text-slate-500">Total Staff</p>
            <p className="text-xl font-semibold text-slate-900 mt-1 tabular-nums">
              {statusCounts.total}
            </p>
          </div>
          <div className="bg-white p-3.5 rounded-xl border border-slate-200/80">
            <p className="text-[11px] font-medium text-emerald-700">Present</p>
            <p className="text-xl font-semibold text-emerald-700 mt-1 tabular-nums">
              {statusCounts.present}
            </p>
          </div>
          <div className="bg-white p-3.5 rounded-xl border border-slate-200/80">
            <p className="text-[11px] font-medium text-amber-700">Late</p>
            <p className="text-xl font-semibold text-amber-700 mt-1 tabular-nums">
              {statusCounts.late}
            </p>
          </div>
          <div className="bg-white p-3.5 rounded-xl border border-slate-200/80">
            <p className="text-[11px] font-medium text-rose-700">Absent</p>
            <p className="text-xl font-semibold text-rose-700 mt-1 tabular-nums">
              {statusCounts.absent}
            </p>
          </div>
          <div className="bg-white p-3.5 rounded-xl border border-slate-200/80">
            <p className="text-[11px] font-medium text-indigo-700">On Leave</p>
            <p className="text-xl font-semibold text-indigo-700 mt-1 tabular-nums">
              {statusCounts.leave}
            </p>
          </div>
          <div className="bg-white p-3.5 rounded-xl border border-slate-200/80">
            <p className="text-[11px] font-medium text-slate-600">Unmarked</p>
            <p className="text-xl font-semibold text-slate-700 mt-1 tabular-nums">
              {statusCounts.unmarked}
            </p>
          </div>
        </div>

        {/* Filter & Quick Operational Controls */}
        <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  aria-label="Search staff roster"
                  placeholder="Search staff name or role..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full h-9 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white text-sm text-slate-900 rounded-lg pl-9 pr-3 outline-none transition-colors"
                />
              </div>

              <select
                aria-label="Filter by department"
                value={filterDept}
                onChange={(e) => setFilterDept(e.target.value)}
                className="h-9 bg-slate-50 border border-slate-200 focus:border-indigo-500 text-xs sm:text-sm font-medium text-slate-700 rounded-lg px-3 outline-none"
              >
                <option value="All">All Departments</option>
                {availableDepartments.map((deptName) => (
                  <option key={deptName} value={deptName}>
                    {deptName}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() =>
                  setConfirmModal({ type: 'mark_unmarked_absent', count: statusCounts.unmarked })
                }
                disabled={statusCounts.unmarked === 0 || isSaving}
                className="h-9 px-3 rounded-lg border border-rose-200 bg-rose-50/70 hover:bg-rose-100/80 disabled:opacity-45 disabled:cursor-not-allowed text-rose-700 text-xs font-medium transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap tabular-nums"
              >
                <UserX className="w-3.5 h-3.5 shrink-0" />
                <span>Mark Remaining Unmarked as Absent ({statusCounts.unmarked})</span>
              </button>

              <button
                type="button"
                onClick={() => void executeBulkAction('checkout_active')}
                disabled={activeCheckOutCandidates.length === 0 || isSaving}
                className="h-9 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed text-slate-700 text-xs font-medium transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap tabular-nums"
              >
                <LogOut className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                <span>Bulk Check-Out Active ({activeCheckOutCandidates.length})</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2.5 border-t border-slate-100">
            <div
              className="flex flex-wrap items-center gap-1.5"
              role="group"
              aria-label="Filter by attendance status"
            >
              {statusFilterTabs.map((tab) => {
                const isActive = filterStatus === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setFilterStatus(tab.value)}
                    className={`h-7 px-2.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? tab.activeStyle
                        : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`font-mono text-[11px] tabular-nums px-1.5 py-0.5 rounded-md ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-white text-slate-600 border border-slate-200/70'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {selectableFilteredIds.length > 0 && (
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none shrink-0">
                <input
                  type="checkbox"
                  checked={allSelectableFilteredSelected}
                  onChange={toggleSelectAllFiltered}
                  aria-label="Select All Unsaved (Filtered)"
                  className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                />
                <span>Select Unmarked ({selectableFilteredIds.length})</span>
              </label>
            )}
          </div>
        </div>

        {/* Bulk Selection Bar (Unsaved rows only) */}
        {selectedIds.length > 0 && (
          <div
            role="region"
            aria-label="Bulk attendance actions"
            className="bg-slate-900 text-white px-4 py-3 rounded-xl border border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
          >
            <div className="flex items-center justify-between lg:justify-start gap-3">
              <span className="text-xs sm:text-sm font-semibold tabular-nums">
                {selectedIds.length} unmarked staff selected
              </span>
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="text-xs text-slate-300 hover:text-white inline-flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Clear selection</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => void executeBulkAction('present_shift')}
                className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                Present ({formatTime12Hour(workStartTime)})
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => void executeBulkAction('present_now')}
                className="h-8 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                Present (Now)
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => void executeBulkAction('absent')}
                className="h-8 px-3 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                Absent
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => void executeBulkAction('leave')}
                className="h-8 px-3 rounded-lg bg-slate-700 hover:bg-slate-600 disabled:opacity-50 text-white text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                On Leave
              </button>
            </div>
          </div>
        )}

        {/* Roster Section */}
        {attendanceEmployees.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200/80 p-10 text-center space-y-2">
            <Users className="w-8 h-8 text-slate-400 mx-auto" />
            <h2 className="text-base font-semibold text-slate-900">No active staff available</h2>
            <p className="text-xs sm:text-sm text-slate-500">
              Active staff members will appear here when ready for daily attendance.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Cards (< md) */}
            <div className="md:hidden space-y-3">
              {filteredEmployees.length === 0 ? (
                <div className="bg-white rounded-xl border border-slate-200/80 p-8 text-center text-xs text-slate-500">
                  No staff found matching your filter.
                </div>
              ) : (
                filteredEmployees.map((emp) => {
                  const rec = dailyMap[emp.id];
                  const rowStatus = getRowAttendanceStatus(dailyMap, emp.id);
                  const isUnmarked = rowStatus === 'Unmarked';
                  const isOff = rowStatus === 'Absent' || rowStatus === 'Leave';
                  const overtime = rec?.overtimeHours ?? 0;
                  const isSaved = savedEmployeeIds.has(emp.id);
                  const isChecked = !isSaved && selectedIds.includes(emp.id);
                  const showNotePresets = !isSaved && (rowStatus === 'Late' || rowStatus === 'Leave');
                  const canPunchOut =
                    !isOff &&
                    !isUnmarked &&
                    parseTimeToMinutes(rec?.checkInTime) !== null &&
                    !rec?.checkOutTime;

                  return (
                    <div
                      key={emp.id}
                      className={`bg-white rounded-xl border p-4 space-y-3.5 transition-colors ${
                        isChecked
                          ? 'border-indigo-400 bg-indigo-50/20'
                          : 'border-slate-200/80'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {!isSaved ? (
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleSelectOne(emp.id)}
                              aria-label={`Select ${emp.name}`}
                              className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer shrink-0"
                            />
                          ) : (
                            <span
                              title="Submitted attendance is locked (Admin edit only)"
                              className="w-4 h-4 flex items-center justify-center text-slate-400 shrink-0"
                            >
                              <Lock className="w-3.5 h-3.5" />
                            </span>
                          )}
                          <EmployeeAvatar
                            name={emp.name}
                            avatarUrl={emp.avatarUrl}
                            sizeClass="w-9 h-9"
                            textSizeClass="text-xs"
                            className="border border-slate-200"
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 truncate">
                              {emp.name}
                            </p>
                            <p className="text-xs text-slate-500 truncate">
                              {emp.role} · {emp.department}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-1 shrink-0">
                          {isUnmarked ? (
                            <button
                              type="button"
                              onClick={() => handleCheckInNow(emp.id)}
                              aria-label={`Punch in ${emp.name}`}
                              className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <LogIn className="w-3.5 h-3.5" />
                              <span>Punch In</span>
                            </button>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              {isSaved && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                                  <Lock className="w-2.5 h-2.5" />
                                  <span>Locked</span>
                                </span>
                              )}
                              <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums">
                                {isOff ? '0.0 hrs' : `${(rec?.workingHours ?? 0).toFixed(1)} hrs`}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>

                      {!isSaved ? (
                        <div className="grid grid-cols-4 gap-1 bg-slate-100 p-1 rounded-lg">
                          {(['Present', 'Late', 'Absent', 'Leave'] as AttendanceStatus[]).map(
                            (st) => {
                              const isSelected = rowStatus === st;
                              let activeClass = 'bg-white text-slate-900 font-semibold';
                              if (isSelected) {
                                if (st === 'Present')
                                  activeClass = 'bg-emerald-600 text-white font-semibold';
                                if (st === 'Late')
                                  activeClass = 'bg-amber-500 text-white font-semibold';
                                if (st === 'Absent')
                                  activeClass = 'bg-rose-600 text-white font-semibold';
                                if (st === 'Leave')
                                  activeClass = 'bg-indigo-600 text-white font-semibold';
                              }
                              return (
                                <button
                                  key={st}
                                  type="button"
                                  onClick={() => handleStatusChange(emp.id, st)}
                                  className={`py-1.5 text-xs rounded-md transition-colors cursor-pointer ${
                                    isSelected
                                      ? activeClass
                                      : 'text-slate-600 hover:text-slate-900'
                                  }`}
                                >
                                  {st === 'Leave' ? 'On Leave' : st}
                                </button>
                              );
                            }
                          )}
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200/80 rounded-lg px-3 py-2">
                          <div className="flex items-center gap-2">
                            <span
                              className={`text-xs font-semibold px-2 py-0.5 rounded-md ${
                                rowStatus === 'Present'
                                  ? 'bg-emerald-600 text-white'
                                  : rowStatus === 'Late'
                                    ? 'bg-amber-500 text-white'
                                    : rowStatus === 'Absent'
                                      ? 'bg-rose-600 text-white'
                                      : 'bg-indigo-600 text-white'
                              }`}
                            >
                              {rowStatus === 'Leave' ? 'On Leave' : rowStatus}
                            </span>
                            {!isOff && (
                              <span className="font-mono text-xs text-slate-700 tabular-nums">
                                {rec?.checkInTime ? formatTime12Hour(rec.checkInTime) : '—'}
                                {rec?.checkOutTime
                                  ? ` – ${formatTime12Hour(rec.checkOutTime)}`
                                  : ''}
                              </span>
                            )}
                          </div>
                          {canPunchOut && (
                            <button
                              type="button"
                              onClick={() => handleCheckOutNow(emp.id)}
                              aria-label={`Punch out ${emp.name}`}
                              className="h-7 px-2.5 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                            >
                              <LogOut className="w-3 h-3" />
                              <span>Punch Out</span>
                            </button>
                          )}
                        </div>
                      )}

                      {!isSaved && !isOff && (
                        <div className="grid grid-cols-2 gap-2.5">
                          <div className="flex items-center gap-1">
                            <input
                              type="time"
                              aria-label={`Mobile check-in time for ${emp.name}`}
                              value={rec?.checkInTime ?? ''}
                              onChange={(e) => handleCheckInChange(emp.id, e.target.value)}
                              className="flex-1 min-w-0 h-8 bg-slate-50 border border-slate-200 text-xs font-mono tabular-nums px-1.5 rounded-lg outline-none focus:border-indigo-500"
                            />
                            <button
                              type="button"
                              onClick={() => handleCheckInNow(emp.id)}
                              className="h-8 px-2 text-[11px] bg-indigo-50 text-indigo-700 font-medium rounded-lg cursor-pointer shrink-0"
                            >
                              In Now
                            </button>
                          </div>
                          <div className="flex items-center gap-1">
                            <input
                              type="time"
                              aria-label={`Mobile check-out time for ${emp.name}`}
                              value={rec?.checkOutTime ?? ''}
                              onChange={(e) => handleCheckOutChange(emp.id, e.target.value)}
                              className="flex-1 min-w-0 h-8 bg-slate-50 border border-slate-200 text-xs font-mono tabular-nums px-1.5 rounded-lg outline-none focus:border-indigo-500"
                            />
                            <button
                              type="button"
                              onClick={() => handleCheckOutNow(emp.id)}
                              className="h-8 px-2 text-[11px] bg-indigo-50 text-indigo-700 font-medium rounded-lg cursor-pointer shrink-0"
                            >
                              Out Now
                            </button>
                          </div>
                        </div>
                      )}

                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          {!isSaved ? (
                            <input
                              type="text"
                              aria-label={`Mobile notes for ${emp.name}`}
                              placeholder="Add note..."
                              value={rec?.notes || ''}
                              onChange={(e) => handleNoteChange(emp.id, e.target.value)}
                              className="flex-1 h-8 bg-slate-50 border border-slate-200 focus:bg-white text-xs text-slate-800 px-3 rounded-lg outline-none focus:border-indigo-500"
                            />
                          ) : (
                            <p className="flex-1 text-xs text-slate-600 truncate">
                              {rec?.notes ? `Note: ${rec.notes}` : 'No note'}
                            </p>
                          )}

                          {overtime > 0 && !isOff && !isUnmarked && (
                            <span className="text-[11px] font-mono font-semibold text-emerald-700 bg-emerald-50 px-2 py-1 rounded-md border border-emerald-200 whitespace-nowrap">
                              +{overtime.toFixed(1)}h OT
                            </span>
                          )}
                        </div>

                        {showNotePresets && (
                          <div className="flex flex-wrap gap-1.5">
                            {QUICK_NOTE_PRESETS.map((preset) => {
                              const active = (rec?.notes || '').trim() === preset;
                              return (
                                <button
                                  key={preset}
                                  type="button"
                                  onClick={() => handleQuickNoteChipClick(emp.id, preset)}
                                  className={`px-2 py-0.5 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${
                                    active
                                      ? 'bg-indigo-600 text-white border-indigo-600'
                                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                                  }`}
                                >
                                  {preset}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {!isUnmarked && !isSaved && (
                          <div className="flex items-center justify-end gap-2 pt-1 border-t border-slate-100">
                            <button
                              type="button"
                              onClick={() => void handleSaveNewRow(emp.id)}
                              aria-label={`Submit attendance for ${emp.name}`}
                              className="h-8 px-3 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Submit Row</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}

              <div className="bg-white rounded-xl border border-slate-200/80 p-4 flex flex-col gap-3">
                <p className="text-xs text-slate-500 tabular-nums text-center">
                  Showing {filteredEmployees.length} of {attendanceEmployees.length} active staff
                  for {todayDate}
                </p>
                <button
                  type="button"
                  onClick={() => void handleSubmitAll()}
                  disabled={isSaving || unsavedRecordsToSubmit.length === 0}
                  className="w-full h-10 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white rounded-lg font-medium text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer tabular-nums"
                >
                  {isSaving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  <span>
                    {isSaving
                      ? 'Submitting...'
                      : unsavedRecordsToSubmit.length > 0
                        ? `Submit Daily Attendance (${unsavedRecordsToSubmit.length})`
                        : 'All Marked Submitted'}
                  </span>
                </button>
              </div>
            </div>

            {/* Desktop Table View (md+) */}
            <div className="hidden md:block bg-white rounded-xl border border-slate-200/80 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="py-3 pl-3.5 pr-1.5 w-9">
                        <input
                          type="checkbox"
                          checked={allSelectableFilteredSelected}
                          disabled={selectableFilteredIds.length === 0}
                          onChange={toggleSelectAllFiltered}
                          aria-label="Select all unsaved rows"
                          className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer disabled:opacity-40"
                        />
                      </th>
                      <th className="py-3 px-2">Staff Member</th>
                      <th className="py-3 px-2">Dept</th>
                      <th className="py-3 px-2">Status</th>
                      <th className="py-3 px-2">Check-In / Out</th>
                      <th className="py-3 px-2">Hours</th>
                      <th className="py-3 px-2">Notes</th>
                      <th className="py-3 pl-2 pr-3.5 text-right">Submission</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredEmployees.length === 0 ? (
                      <tr>
                        <td
                          colSpan={8}
                          className="text-center py-10 text-slate-400 font-medium text-xs"
                        >
                          No staff found matching the filter criteria.
                        </td>
                      </tr>
                    ) : (
                      filteredEmployees.map((emp) => {
                        const rec = dailyMap[emp.id];
                        const rowStatus = getRowAttendanceStatus(dailyMap, emp.id);
                        const isUnmarked = rowStatus === 'Unmarked';
                        const isOff = rowStatus === 'Absent' || rowStatus === 'Leave';
                        const overtime = rec?.overtimeHours ?? 0;
                        const isSaved = savedEmployeeIds.has(emp.id);
                        const isChecked = !isSaved && selectedIds.includes(emp.id);
                        const showNotePresets =
                          !isSaved && (rowStatus === 'Late' || rowStatus === 'Leave');
                        const canPunchOut =
                          !isOff &&
                          !isUnmarked &&
                          parseTimeToMinutes(rec?.checkInTime) !== null &&
                          !rec?.checkOutTime;

                        return (
                          <tr
                            key={emp.id}
                            className={`transition-colors ${
                              isChecked ? 'bg-indigo-50/35' : 'hover:bg-slate-50/60'
                            }`}
                          >
                            <td className="py-3 pl-3.5 pr-1.5 align-top pt-4">
                              {!isSaved ? (
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() => toggleSelectOne(emp.id)}
                                  aria-label={`Select ${emp.name}`}
                                  className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                                />
                              ) : (
                                <span
                                  title="Submitted attendance is locked (Admin edit only)"
                                  className="inline-flex text-slate-300"
                                >
                                  <Lock className="w-3.5 h-3.5" />
                                </span>
                              )}
                            </td>

                            <td className="py-3 px-2 align-top">
                              <div className="flex items-center gap-2.5">
                                <EmployeeAvatar
                                  name={emp.name}
                                  avatarUrl={emp.avatarUrl}
                                  sizeClass="w-8 h-8"
                                  textSizeClass="text-[11px]"
                                  className="border border-slate-200 shrink-0"
                                />
                                <div className="min-w-0 max-w-[140px]">
                                  <p className="font-semibold text-slate-900 text-xs leading-tight truncate">
                                    {emp.name}
                                  </p>
                                  <p className="text-[11px] text-slate-500 truncate">{emp.role}</p>
                                </div>
                              </div>
                            </td>

                            <td className="py-3 px-2 whitespace-nowrap text-[11px] font-medium text-slate-600 align-top pt-4">
                              {emp.department}
                            </td>

                            <td className="py-3 px-2 whitespace-nowrap align-top">
                              {!isSaved ? (
                                <div className="space-y-1">
                                  <div className="inline-flex rounded-lg bg-slate-100 p-0.5 gap-0.5">
                                    {(
                                      ['Present', 'Late', 'Absent', 'Leave'] as AttendanceStatus[]
                                    ).map((st) => {
                                      const isSelected = rowStatus === st;
                                      let activeClass = 'bg-white text-slate-900 font-semibold';
                                      if (isSelected) {
                                        if (st === 'Present')
                                          activeClass = 'bg-emerald-600 text-white font-semibold';
                                        if (st === 'Late')
                                          activeClass = 'bg-amber-500 text-white font-semibold';
                                        if (st === 'Absent')
                                          activeClass = 'bg-rose-600 text-white font-semibold';
                                        if (st === 'Leave')
                                          activeClass = 'bg-indigo-600 text-white font-semibold';
                                      }
                                      return (
                                        <button
                                          key={st}
                                          type="button"
                                          onClick={() => handleStatusChange(emp.id, st)}
                                          className={`px-2 py-1 text-[11px] rounded-md transition-colors cursor-pointer ${
                                            isSelected
                                              ? activeClass
                                              : 'text-slate-600 hover:text-slate-900 font-medium'
                                          }`}
                                        >
                                          {st === 'Leave' ? 'Leave' : st}
                                        </button>
                                      );
                                    })}
                                  </div>
                                  {isUnmarked && (
                                    <p className="text-[10px] font-medium text-slate-400 pl-0.5">
                                      Unmarked
                                    </p>
                                  )}
                                </div>
                              ) : (
                                <div className="flex items-center gap-1.5 pt-0.5">
                                  <span
                                    className={`px-2 py-1 text-[11px] font-semibold rounded-md ${
                                      rowStatus === 'Present'
                                        ? 'bg-emerald-600 text-white'
                                        : rowStatus === 'Late'
                                          ? 'bg-amber-500 text-white'
                                          : rowStatus === 'Absent'
                                            ? 'bg-rose-600 text-white'
                                            : 'bg-indigo-600 text-white'
                                    }`}
                                  >
                                    {rowStatus === 'Leave' ? 'On Leave' : rowStatus}
                                  </span>
                                </div>
                              )}
                            </td>

                            <td className="py-3 px-2 whitespace-nowrap align-top">
                              {isOff ? (
                                <span className="text-xs text-slate-400 italic inline-block pt-1.5">
                                  N/A
                                </span>
                              ) : !isSaved ? (
                                <div className="flex items-center gap-1">
                                  {isUnmarked && (
                                    <button
                                      type="button"
                                      onClick={() => handleCheckInNow(emp.id)}
                                      aria-label={`Punch in ${emp.name}`}
                                      className="h-7 px-2 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer shrink-0"
                                    >
                                      <LogIn className="w-3 h-3" />
                                      <span>Punch In</span>
                                    </button>
                                  )}
                                  <input
                                    type="time"
                                    aria-label={`Check-in time for ${emp.name}`}
                                    value={rec?.checkInTime ?? ''}
                                    onChange={(e) => handleCheckInChange(emp.id, e.target.value)}
                                    className="w-[84px] h-7 bg-slate-50 border border-slate-200 text-[11px] font-mono tabular-nums font-medium px-1 rounded-md outline-none focus:bg-white focus:border-indigo-500"
                                  />
                                  <span className="text-slate-300">-</span>
                                  <input
                                    type="time"
                                    aria-label={`Check-out time for ${emp.name}`}
                                    value={rec?.checkOutTime ?? ''}
                                    onChange={(e) => handleCheckOutChange(emp.id, e.target.value)}
                                    className="w-[84px] h-7 bg-slate-50 border border-slate-200 text-[11px] font-mono tabular-nums font-medium px-1 rounded-md outline-none focus:bg-white focus:border-indigo-500"
                                  />
                                  {!isUnmarked && (
                                    <button
                                      type="button"
                                      onClick={() => handleCheckOutNow(emp.id)}
                                      className="h-7 text-[10px] bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-medium px-1.5 rounded-md cursor-pointer"
                                    >
                                      Out
                                    </button>
                                  )}
                                </div>
                              ) : (
                                <div className="flex items-center gap-2 pt-1">
                                  <span className="font-mono text-xs text-slate-700 tabular-nums">
                                    {rec?.checkInTime ? formatTime12Hour(rec.checkInTime) : '—'}
                                    {rec?.checkOutTime
                                      ? ` – ${formatTime12Hour(rec.checkOutTime)}`
                                      : ''}
                                  </span>
                                  {canPunchOut && (
                                    <button
                                      type="button"
                                      onClick={() => handleCheckOutNow(emp.id)}
                                      aria-label={`Punch out ${emp.name}`}
                                      className="h-7 px-2 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <LogOut className="w-3 h-3" />
                                      <span>Punch Out</span>
                                    </button>
                                  )}
                                </div>
                              )}
                            </td>

                            <td className="py-3 px-2 font-mono text-xs font-semibold text-slate-800 tabular-nums whitespace-nowrap align-top pt-4">
                              {isUnmarked || isOff ? (
                                <span className="text-slate-400">0.0h</span>
                              ) : (
                                <div className="flex flex-col items-start gap-0.5">
                                  <span>{(rec?.workingHours ?? 0).toFixed(1)} hrs</span>
                                  {overtime > 0 && (
                                    <span className="text-[10px] font-sans font-medium bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded border border-emerald-200 whitespace-nowrap">
                                      +{overtime.toFixed(1)}h OT
                                    </span>
                                  )}
                                </div>
                              )}
                            </td>

                            <td className="py-3 px-2 min-w-[115px] max-w-[160px] align-top">
                              {!isSaved ? (
                                <div className="space-y-1.5">
                                  <input
                                    type="text"
                                    aria-label={`Notes for ${emp.name}`}
                                    placeholder="Add note..."
                                    value={rec?.notes || ''}
                                    onChange={(e) => handleNoteChange(emp.id, e.target.value)}
                                    className="w-full h-7 bg-slate-50 border border-slate-200/80 hover:border-slate-300 focus:bg-white focus:border-indigo-500 text-xs text-slate-800 px-2 rounded-md outline-none transition-colors"
                                  />
                                  {showNotePresets && (
                                    <div className="flex flex-wrap gap-1">
                                      {QUICK_NOTE_PRESETS.map((preset) => {
                                        const active = (rec?.notes || '').trim() === preset;
                                        return (
                                          <button
                                            key={preset}
                                            type="button"
                                            onClick={() =>
                                              handleQuickNoteChipClick(emp.id, preset)
                                            }
                                            className={`px-1.5 py-0.5 rounded text-[10px] font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                                              active
                                                ? 'bg-indigo-600 text-white border-indigo-600'
                                                : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                                            }`}
                                          >
                                            {preset}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <p
                                  className="text-xs text-slate-600 pt-1.5 truncate"
                                  title={rec?.notes || ''}
                                >
                                  {rec?.notes ? rec.notes : <span className="text-slate-300">—</span>}
                                </p>
                              )}
                            </td>

                            <td className="py-3 pl-2 pr-3.5 text-right whitespace-nowrap align-top">
                              {isUnmarked ? (
                                <span className="text-xs text-slate-300 inline-block pt-1.5">—</span>
                              ) : isSaved ? (
                                <span
                                  title="Submitted attendance is locked. Only an Administrator can edit."
                                  className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-1 rounded-md mt-0.5"
                                >
                                  <Lock className="w-3 h-3" />
                                  <span>Locked</span>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => void handleSaveNewRow(emp.id)}
                                  aria-label={`Submit attendance for ${emp.name}`}
                                  className="h-7 px-2.5 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Check className="w-3 h-3" />
                                  <span>Submit Row</span>
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              <div className="px-5 py-4 bg-slate-50/60 border-t border-slate-200/80 flex items-center justify-between gap-4">
                <p className="text-xs text-slate-500 tabular-nums">
                  Showing {filteredEmployees.length} of {attendanceEmployees.length} active staff
                  for {todayDate} · Submitted entries are locked (Admin edit only)
                </p>
                <button
                  type="button"
                  onClick={() => void handleSubmitAll()}
                  disabled={isSaving || unsavedRecordsToSubmit.length === 0}
                  className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white px-4 py-2 rounded-lg font-medium text-xs sm:text-sm transition-colors inline-flex items-center gap-1.5 cursor-pointer tabular-nums"
                >
                  {isSaving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  <span>
                    {isSaving
                      ? 'Submitting...'
                      : unsavedRecordsToSubmit.length > 0
                        ? `Submit Daily Attendance (${unsavedRecordsToSubmit.length})`
                        : 'All Marked Submitted'}
                  </span>
                </button>
              </div>
            </div>
          </>
        )}
        </>
        )}
      </main>

      {/* Confirmation Dialog for Mark Unmarked as Absent */}
      {confirmModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="operator-confirm-title"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl max-w-md w-full p-5 space-y-4">
            <div className="space-y-1.5">
              <h3 id="operator-confirm-title" className="text-base font-semibold text-slate-900">
                Mark Remaining Unmarked as Absent?
              </h3>
              <p className="text-xs sm:text-sm text-slate-600">
                This will mark {confirmModal.count} unmarked staff member
                {confirmModal.count === 1 ? '' : 's'} as Absent for {todayDate} and submit
                immediately. Once submitted, entries cannot be edited from this account.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmModalAction()}
                className="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium cursor-pointer"
              >
                Confirm &amp; Submit Absent
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Report Image Fallback / Preview Modal */}
      {reportImagePreview && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Daily Attendance Report Image Preview"
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200/80 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-semibold text-slate-900 truncate">
                  Daily Attendance Report Image ({todayDate})
                </h3>
                <p className="text-xs text-slate-500">
                  Download as PNG or right-click the image to copy directly
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReportImagePreview(null)}
                aria-label="Close report image preview"
                className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-500 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 bg-slate-50 overflow-auto flex-1 flex items-start justify-center">
              <img
                src={reportImagePreview.dataUrl}
                alt={`Daily attendance report for ${todayDate}`}
                className="max-w-full h-auto rounded-lg border border-slate-200 shadow-xs bg-white"
              />
            </div>

            <div className="px-5 py-3 border-t border-slate-200/80 bg-white flex flex-wrap items-center justify-end gap-2.5 shrink-0">
              <button
                type="button"
                onClick={async () => {
                  const res = await copyPngBlobToClipboard(reportImagePreview.blob);
                  if (res.ok) {
                    setImageCopiedJustNow(true);
                    setTimeout(() => setImageCopiedJustNow(false), 2500);
                    showToast('Daily attendance report image copied to clipboard!', 'success');
                    setReportImagePreview(null);
                  } else {
                    showToast('Right-click the preview image above and click "Copy Image".', 'error');
                  }
                }}
                className="h-9 px-3.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Image</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  downloadDataUrlFile(reportImagePreview.dataUrl, reportImagePreview.fileName);
                  showToast(`Downloaded ${reportImagePreview.fileName}.`, 'success');
                }}
                className="h-9 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ImageDown className="w-3.5 h-3.5" />
                <span>Download PNG</span>
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Application Review Modal (Approve / Reject + Leave Sync, no Delete for Officer) */}
      <ApplicationDetailModal
        application={selectedApplication}
        isOpen={Boolean(selectedApplication)}
        onClose={() => setSelectedApplication(null)}
        companyName={companySettings.companyName}
        isAdmin={Boolean(onReviewApplication)}
        allowDelete={false}
        reviewerLabel="Attendance Officer Review & Decision"
        whatsappNumber={whatsappNumber}
        portalOrigin={portalOrigin}
        adminName={operatorName}
        isProcessing={isSavingApplication}
        onDecision={
          onReviewApplication
            ? async (app, status, note, syncLeave) => {
                await onReviewApplication(app, status, note, syncLeave);
                setSelectedApplication(null);
              }
            : undefined
        }
        showToast={showToast}
      />
    </div>
  );
};
