import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Employee, AttendanceRecord, AttendanceStatus, Department, CompanySettings } from '../types';
import {
  Calendar,
  Clock,
  Search,
  Save,
  Users,
  UserPlus,
  FileSpreadsheet,
  CheckCircle2,
  Loader2,
  Printer,
  ImageDown,
  Copy,
  RotateCcw,
  UserX,
  LogOut,
  LogIn,
  Pencil,
  Check,
  Lock,
  X,
  KeyRound,
  Link2,
} from 'lucide-react';
import {
  evaluateCheckInStatus,
  calculateShiftMetrics,
  formatTime12Hour,
  parseTimeToMinutes,
  buildDailyReportData,
  QUICK_NOTE_PRESETS,
  AttendanceFilterStatus,
  computeAttendanceStatusCounts,
  filterAttendanceEmployees,
  getActiveCheckOutCandidates,
  buildBulkAttendanceUpdate,
  BulkAttendanceActionType,
  applyQuickNotePreset,
  getRowAttendanceStatus,
  getDailyAttendanceEmployees,
} from '../utils/attendanceUtils';
import {
  generateDailyReportPngBlob,
  copyPngBlobToClipboard,
  downloadDataUrlFile,
} from '../utils/reportImageUtils';
import { DailyAttendancePrintReport } from './DailyAttendancePrintReport';
import { EmployeeAvatar } from './EmployeeAvatar';
import {
  filterUnsyncedAttendanceRecords,
  isAttendanceSyncedToSheets,
} from '../services/googleSheets';
import {
  computeEmployeeAccessCode,
  buildEmployeeCheckInUrl,
  buildSharedCheckInPortalUrl,
  normalizePublicPortalOrigin,
} from '../services/auth';
import {
  getLocalClockDisplay,
  getLocalDateString,
  getLocalTimeString24,
} from '../utils/dateUtils';

interface AttendanceViewProps {
  employees: Employee[];
  departments: Department[];
  attendanceRecords: AttendanceRecord[];
  companySettings: CompanySettings;
  globalSearchQuery?: string;
  onSaveAttendance: (dateRecords: AttendanceRecord[], selectedDate: string) => Promise<void> | void;
  onSaveSingleAttendance?: (
    record: AttendanceRecord,
    actionMessage?: string
  ) => Promise<void> | void;
  onCheckOutRecord?: (record: AttendanceRecord) => Promise<void> | void;
  onClearAttendanceRecord?: (employeeId: string, selectedDate: string) => Promise<void> | void;
  onSyncToGoogleSheets?: (recordsForDate: AttendanceRecord[], selectedDate: string) => Promise<void> | void;
  onUpdatePublicPortalUrl?: (url: string) => void;
  sheetsSyncedLedger?: Record<string, string>;
  isSaving?: boolean;
  isSyncingSheets?: boolean;
  isGoogleSheetsSynced?: boolean;
  googleSheetsConfigured?: boolean;
  onNavigateToEmployees?: () => void;
  showToast: (message: string, type?: 'success' | 'error') => void;
  adminName?: string;
}

type ConfirmModalState =
  | { type: 'mark_unmarked_absent'; count: number }
  | { type: 'reset_row'; employeeId: string; employeeName: string }
  | null;

function getCurrentTime24(timezone?: string): string {
  return getLocalTimeString24(timezone);
}

function formatPrintTimestamp(date: Date): string {
  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const AttendanceView: React.FC<AttendanceViewProps> = ({
  employees,
  departments,
  attendanceRecords,
  companySettings,
  globalSearchQuery = '',
  onSaveAttendance,
  onSaveSingleAttendance,
  onCheckOutRecord,
  onClearAttendanceRecord,
  onSyncToGoogleSheets,
  onUpdatePublicPortalUrl,
  sheetsSyncedLedger = {},
  isSaving = false,
  isSyncingSheets = false,
  isGoogleSheetsSynced = false,
  googleSheetsConfigured = false,
  onNavigateToEmployees,
  showToast,
  adminName = 'Administrator',
}) => {
  const [todayStr, setTodayStr] = useState<string>(() =>
    getLocalDateString(0, companySettings.timezone)
  );
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    getLocalDateString(0, companySettings.timezone)
  );
  const todayStrRef = useRef<string>(todayStr);
  todayStrRef.current = todayStr;
  const [filterDept, setFilterDept] = useState<string>('All');
  const [filterStatus, setFilterStatus] = useState<AttendanceFilterStatus>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [editingIds, setEditingIds] = useState<string[]>([]);
  const [dirtyIds, setDirtyIds] = useState<string[]>([]);
  const [confirmModal, setConfirmModal] = useState<ConfirmModalState>(null);
  const [printedAt, setPrintedAt] = useState<string>(() => formatPrintTimestamp(new Date()));
  const [isExportingImage, setIsExportingImage] = useState<'download' | 'copy' | null>(null);
  const [imageCopiedJustNow, setImageCopiedJustNow] = useState<boolean>(false);
  const [reportImagePreview, setReportImagePreview] = useState<{
    dataUrl: string;
    fileName: string;
    blob: Blob;
  } | null>(null);
  const [isSelfLinksModalOpen, setIsSelfLinksModalOpen] = useState<boolean>(false);
  const [copiedLinkEmpId, setCopiedLinkEmpId] = useState<string | null>(null);
  const [copiedInviteEmpId, setCopiedInviteEmpId] = useState<string | null>(null);
  const [copiedSharedPortal, setCopiedSharedPortal] = useState<boolean>(false);
  const [copiedAllLinks, setCopiedAllLinks] = useState<boolean>(false);
  const [isEditingDomain, setIsEditingDomain] = useState<boolean>(false);
  const [domainDraft, setDomainDraft] = useState<string>(() =>
    normalizePublicPortalOrigin(companySettings.publicPortalUrl)
  );

  const activePortalOrigin = normalizePublicPortalOrigin(companySettings.publicPortalUrl);
  const sharedCheckInUrl = buildSharedCheckInPortalUrl(activePortalOrigin);

  useEffect(() => {
    setDomainDraft(normalizePublicPortalOrigin(companySettings.publicPortalUrl));
  }, [companySettings.publicPortalUrl]);

  const attendanceEmployees = useMemo(
    () => getDailyAttendanceEmployees(employees),
    [employees]
  );
  const inactiveEmployeesCount = employees.length - attendanceEmployees.length;

  const { workStartTime, workEndTime, lateGraceMinutes = 0 } = companySettings;
  const defaultMetrics = calculateShiftMetrics(workStartTime, workEndTime, workStartTime, workEndTime);

  const [currentTime, setCurrentTime] = useState<string>(() =>
    getLocalClockDisplay(companySettings.timezone)
  );

  useEffect(() => {
    const syncClockAndDate = () => {
      setCurrentTime(getLocalClockDisplay(companySettings.timezone));
      const nextToday = getLocalDateString(0, companySettings.timezone);
      if (nextToday !== todayStrRef.current) {
        const previousToday = todayStrRef.current;
        todayStrRef.current = nextToday;
        setTodayStr(nextToday);
        setSelectedDate((prev) => (prev === previousToday ? nextToday : prev));
      }
    };

    syncClockAndDate();
    const timer = setInterval(syncClockAndDate, 1000);
    return () => clearInterval(timer);
  }, [companySettings.timezone]);

  const [dailyMap, setDailyMap] = useState<Record<string, Partial<AttendanceRecord>>>({});
  const dirtyIdsRef = useRef<Set<string>>(new Set());
  const prevSelectedDateRef = useRef<string>(selectedDate);

  const markDirty = (ids: string[]) => {
    ids.forEach((id) => dirtyIdsRef.current.add(id));
    setDirtyIds(Array.from(dirtyIdsRef.current));
  };

  const clearDirty = (ids: string[]) => {
    ids.forEach((id) => dirtyIdsRef.current.delete(id));
    setDirtyIds(Array.from(dirtyIdsRef.current));
  };

  useEffect(() => {
    const dateChanged = prevSelectedDateRef.current !== selectedDate;
    if (dateChanged) {
      dirtyIdsRef.current.clear();
      setDirtyIds([]);
      setEditingIds([]);
      prevSelectedDateRef.current = selectedDate;
    }

    setDailyMap((prev) => {
      const map: Record<string, Partial<AttendanceRecord>> = {};
      attendanceEmployees.forEach((emp) => {
        if (!dateChanged && dirtyIdsRef.current.has(emp.id) && prev[emp.id]) {
          map[emp.id] = prev[emp.id];
          return;
        }
        const existing = attendanceRecords.find(
          (r) => r.employeeId === emp.id && r.date === selectedDate
        );
        if (existing) {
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
        }
      });
      return map;
    });
  }, [
    selectedDate,
    attendanceRecords,
    attendanceEmployees,
    workStartTime,
    workEndTime,
  ]);

  // Clear stale selections if selectedDate or active employee list changes
  useEffect(() => {
    setSelectedIds((prev) => prev.filter((id) => attendanceEmployees.some((e) => e.id === id)));
  }, [attendanceEmployees]);

  useEffect(() => {
    setSelectedIds([]);
  }, [selectedDate]);

  const buildRecordsForDate = (
    sourceMap: Record<string, Partial<AttendanceRecord>>
  ): AttendanceRecord[] => {
    return Object.entries(sourceMap)
      .filter(([, rec]) => Boolean(rec?.status))
      .map(([empId, rec]) => ({
        id: `att-${empId}-${selectedDate}`,
        employeeId: empId,
        date: selectedDate,
        status: rec.status as AttendanceStatus,
        checkInTime: rec.checkInTime || undefined,
        checkOutTime: rec.checkOutTime || undefined,
        notes: rec.notes || '',
        workingHours: rec.workingHours ?? 0,
        overtimeHours: rec.overtimeHours ?? 0,
      }));
  };

  const handleStatusChange = (employeeId: string, status: AttendanceStatus) => {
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
          date: selectedDate,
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
          date: selectedDate,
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
          date: selectedDate,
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
    const nowTime = getCurrentTime24(companySettings.timezone);
    const autoStatus = evaluateCheckInStatus(nowTime, workStartTime, lateGraceMinutes);
    const current = dailyMap[employeeId] || {};
    const empName = employees.find((e) => e.id === employeeId)?.name || 'Employee';
    const checkOut = current.checkOutTime;
    const metrics = calculateShiftMetrics(nowTime, checkOut, workStartTime, workEndTime);

    const recordObj: AttendanceRecord = {
      id: `att-${employeeId}-${selectedDate}`,
      employeeId,
      date: selectedDate,
      status: autoStatus,
      checkInTime: nowTime,
      checkOutTime: checkOut,
      notes: current.notes || '',
      workingHours: metrics.workingHours,
      overtimeHours: metrics.overtimeHours,
    };

    // If not actively editing a saved row, punch-in saves immediately without pushing duplicates to Sheets
    const isEditing = editingIds.includes(employeeId);
    if (!isEditing && onSaveSingleAttendance) {
      clearDirty([employeeId]);
      setDailyMap((prev) => ({
        ...prev,
        [employeeId]: recordObj,
      }));
      void onSaveSingleAttendance(
        recordObj,
        `Punched in ${empName} at ${formatTime12Hour(nowTime)} (${autoStatus}).`
      );
      return;
    }

    markDirty([employeeId]);
    setDailyMap((prev) => ({
      ...prev,
      [employeeId]: recordObj,
    }));
  };

  const handleCheckOutNow = (employeeId: string) => {
    const nowTime = getCurrentTime24(companySettings.timezone);
    const current = dailyMap[employeeId] || {};
    const checkIn = current.checkInTime || workStartTime;
    const metrics = calculateShiftMetrics(checkIn, nowTime, workStartTime, workEndTime);
    const updatedStatus =
      current.status && current.status !== 'Absent' && current.status !== 'Leave'
        ? current.status
        : evaluateCheckInStatus(checkIn, workStartTime, lateGraceMinutes);

    const recordObj: AttendanceRecord = {
      id: `att-${employeeId}-${selectedDate}`,
      employeeId,
      date: selectedDate,
      status: updatedStatus,
      checkInTime: checkIn,
      checkOutTime: nowTime,
      notes: current.notes || '',
      workingHours: metrics.workingHours,
      overtimeHours: metrics.overtimeHours,
    };

    clearDirty([employeeId]);
    setEditingIds((prev) => prev.filter((id) => id !== employeeId));
    setDailyMap((prev) => ({
      ...prev,
      [employeeId]: recordObj,
    }));

    if (onCheckOutRecord) {
      void onCheckOutRecord(recordObj);
    } else if (onSaveSingleAttendance) {
      void onSaveSingleAttendance(recordObj);
    }
  };

  const handleStartEdit = (employeeId: string) => {
    setEditingIds((prev) => (prev.includes(employeeId) ? prev : [...prev, employeeId]));
  };

  const handleCancelRowEdit = (employeeId: string) => {
    clearDirty([employeeId]);
    setEditingIds((prev) => prev.filter((id) => id !== employeeId));
    const saved = attendanceRecords.find(
      (r) => r.employeeId === employeeId && r.date === selectedDate
    );
    setDailyMap((prev) => {
      const next = { ...prev };
      if (saved) {
        next[employeeId] = {
          ...saved,
          checkInTime: saved.checkInTime || undefined,
          checkOutTime: saved.checkOutTime || undefined,
          notes: saved.notes || '',
        };
      } else {
        delete next[employeeId];
      }
      return next;
    });
  };

  const handleSaveRowEdit = async (employeeId: string) => {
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
      id: `att-${employeeId}-${selectedDate}`,
      employeeId,
      date: selectedDate,
      status: current.status,
      checkInTime: checkIn,
      checkOutTime: checkOut,
      notes: current.notes || '',
      workingHours: metrics.workingHours,
      overtimeHours: metrics.overtimeHours,
    };

    clearDirty([employeeId]);
    setEditingIds((prev) => prev.filter((id) => id !== employeeId));
    setDailyMap((prev) => ({
      ...prev,
      [employeeId]: recordObj,
    }));

    if (onSaveSingleAttendance) {
      await onSaveSingleAttendance(
        recordObj,
        `Updated attendance for ${empName} (${selectedDate}).`
      );
    } else {
      await onSaveAttendance([recordObj], selectedDate);
    }
  };

  const handleNoteChange = (employeeId: string, notes: string) => {
    markDirty([employeeId]);
    setDailyMap((prev) => ({
      ...prev,
      [employeeId]: {
        ...prev[employeeId],
        employeeId,
        date: selectedDate,
        notes,
      },
    }));
  };

  const handleQuickNoteChipClick = (employeeId: string, preset: string) => {
    const currentNote = dailyMap[employeeId]?.notes;
    const nextNote = applyQuickNotePreset(currentNote, preset);
    handleNoteChange(employeeId, nextNote);
  };

  const executeBulkAction = async (action: BulkAttendanceActionType) => {
    const { nextMap, affectedRecords } = buildBulkAttendanceUpdate({
      employees: attendanceEmployees,
      dailyMap,
      selectedIds,
      action,
      selectedDate,
      workStartTime,
      workEndTime,
      lateGraceMinutes,
      nowTime: getCurrentTime24(companySettings.timezone),
    });

    if (affectedRecords.length === 0) {
      showToast('No eligible employees for this bulk action.', 'error');
      return;
    }

    const affectedIds = affectedRecords.map((rec) => rec.employeeId);
    clearDirty(affectedIds);
    setEditingIds((prev) => prev.filter((id) => !affectedIds.includes(id)));
    setDailyMap(nextMap);
    setSelectedIds([]);
    await onSaveAttendance(affectedRecords, selectedDate);
  };

  const handleConfirmModalAction = async () => {
    if (!confirmModal) return;

    if (confirmModal.type === 'mark_unmarked_absent') {
      setConfirmModal(null);
      await executeBulkAction('mark_unmarked_absent');
      return;
    }

    if (confirmModal.type === 'reset_row') {
      const { employeeId, employeeName } = confirmModal;
      setConfirmModal(null);

      clearDirty([employeeId]);
      setEditingIds((prev) => prev.filter((id) => id !== employeeId));
      setDailyMap((prev) => {
        const next = { ...prev };
        delete next[employeeId];
        return next;
      });
      setSelectedIds((prev) => prev.filter((id) => id !== employeeId));

      const hadSavedRecord = attendanceRecords.some(
        (r) => r.employeeId === employeeId && r.date === selectedDate
      );

      if (hadSavedRecord && onClearAttendanceRecord) {
        await onClearAttendanceRecord(employeeId, selectedDate);
      } else {
        showToast(`Reset ${employeeName} on ${selectedDate} to Unmarked.`, 'success');
      }
    }
  };

  const dirtyRecordsToSave = buildRecordsForDate(dailyMap).filter((rec) => {
    const hasSaved = attendanceRecords.some(
      (r) => r.employeeId === rec.employeeId && r.date === selectedDate
    );
    return !hasSaved || dirtyIds.includes(rec.employeeId) || editingIds.includes(rec.employeeId);
  });

  const handleSaveAll = async () => {
    if (attendanceEmployees.length === 0) {
      showToast('No active employees available for daily attendance.', 'error');
      return;
    }
    if (dirtyRecordsToSave.length === 0) {
      showToast(`All marked attendance entries for ${selectedDate} are already saved.`, 'success');
      return;
    }
    const savedIds = dirtyRecordsToSave.map((rec) => rec.employeeId);
    clearDirty(savedIds);
    setEditingIds((prev) => prev.filter((id) => !savedIds.includes(id)));
    await onSaveAttendance(dirtyRecordsToSave, selectedDate);
  };

  const allRecordsForDate = buildRecordsForDate(dailyMap);
  const { unsynced: unsyncedSheetRecords } = filterUnsyncedAttendanceRecords(
    allRecordsForDate,
    sheetsSyncedLedger
  );

  const handleManualGoogleSync = async () => {
    if (attendanceEmployees.length === 0) {
      showToast('No active employees available to sync to Google Sheets.', 'error');
      return;
    }
    if (!onSyncToGoogleSheets) return;
    if (allRecordsForDate.length === 0) {
      showToast('Mark or punch in attendance records before syncing to Google Sheets.', 'error');
      return;
    }
    await onSyncToGoogleSheets(allRecordsForDate, selectedDate);
  };

  const markAllPresent = () => {
    if (attendanceEmployees.length === 0) return;
    const updated = { ...dailyMap };
    const status = evaluateCheckInStatus(workStartTime, workStartTime, lateGraceMinutes);
    const touchedIds: string[] = [];
    attendanceEmployees.forEach((emp) => {
      if (emp.status === 'Active') {
        touchedIds.push(emp.id);
        updated[emp.id] = {
          ...updated[emp.id],
          employeeId: emp.id,
          date: selectedDate,
          status,
          checkInTime: workStartTime,
          checkOutTime: workEndTime,
          notes: updated[emp.id]?.notes || '',
          workingHours: defaultMetrics.workingHours,
          overtimeHours: defaultMetrics.overtimeHours,
        };
      }
    });
    markDirty(touchedIds);
    setDailyMap(updated);
    showToast('Marked all active employees as Present! Click Save Attendance to persist.', 'success');
  };

  const effectiveSearch = (searchQuery || globalSearchQuery).trim();
  const statusCounts = computeAttendanceStatusCounts(attendanceEmployees, dailyMap);
  const filteredEmployees = filterAttendanceEmployees(attendanceEmployees, dailyMap, {
    searchQuery: effectiveSearch,
    department: filterDept,
    status: filterStatus,
  });
  const activeCheckOutCandidates = getActiveCheckOutCandidates(attendanceEmployees, dailyMap);

  const filteredIds = filteredEmployees.map((e) => e.id);
  const selectedFilteredCount = filteredIds.filter((id) => selectedIds.includes(id)).length;
  const allFilteredSelected =
    filteredIds.length > 0 && selectedFilteredCount === filteredIds.length;

  const toggleSelectAllFiltered = () => {
    if (allFilteredSelected) {
      const filteredSet = new Set(filteredIds);
      setSelectedIds((prev) => prev.filter((id) => !filteredSet.has(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...filteredIds])));
    }
  };

  const toggleSelectOne = (employeeId: string) => {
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

  const printReportSummary = buildDailyReportData(
    attendanceEmployees,
    dailyMap,
    workStartTime,
    workEndTime
  );

  const handlePrintDailyReport = () => {
    setPrintedAt(formatPrintTimestamp(new Date()));
    requestAnimationFrame(() => {
      window.print();
    });
  };

  const generateReportImageAssets = async () => {
    const timestamp = formatPrintTimestamp(new Date());
    setPrintedAt(timestamp);
    return generateDailyReportPngBlob(printReportSummary, {
      companyName: companySettings.companyName,
      selectedDate,
      workStartTime,
      workEndTime,
      adminName,
      printedAt: timestamp,
    });
  };

  const handleDownloadReportImage = async () => {
    if (attendanceEmployees.length === 0) {
      showToast('No active employees available for daily report image.', 'error');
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
      showToast('No active employees available for daily report image.', 'error');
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
        // Fallback preview modal so user can still download or copy manually if browser blocks clipboard image write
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

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-5 sm:space-y-6 print:p-0 print:max-w-none print:space-y-0">
      <div className="space-y-4 sm:space-y-5 print:hidden">
        {/* Compact Attendance Header */}
        <div className="flex flex-col gap-3.5 pb-5 border-b border-slate-200/80">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <h2 className="text-xl sm:text-2xl font-semibold text-slate-900 tracking-tight">
                Daily Attendance Control
              </h2>
              {isGoogleSheetsSynced && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-md border border-emerald-200">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>Synced to Sheets</span>
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="inline-flex items-center gap-2 bg-white px-3 h-9 rounded-lg border border-slate-200">
                <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <input
                  type="date"
                  aria-label="Attendance date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="bg-transparent text-xs sm:text-sm font-medium text-slate-800 font-mono tabular-nums outline-none cursor-pointer"
                />
              </div>

              <div className="inline-flex items-center gap-1.5 bg-slate-900 text-white px-3 h-9 rounded-lg font-mono text-xs tabular-nums">
                <Clock className="w-3.5 h-3.5 text-indigo-300 shrink-0" />
                <span>{currentTime}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <p className="text-xs text-slate-500 tabular-nums">
              Official shift {formatTime12Hour(workStartTime)} – {formatTime12Hour(workEndTime)} (
              {defaultMetrics.scheduledHours}h) · Auto-flags Late after{' '}
              {formatTime12Hour(workStartTime)}
              {lateGraceMinutes > 0 ? ` (+${lateGraceMinutes}m grace)` : ''}
            </p>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsSelfLinksModalOpen(true)}
                disabled={attendanceEmployees.length === 0}
                title="Share personal self check-in links & access codes with employees"
                className="h-9 px-3 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 disabled:opacity-50 disabled:cursor-not-allowed text-indigo-700 text-xs font-medium transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Link2 className="w-3.5 h-3.5 shrink-0" />
                <span>Self Check-In Links</span>
              </button>

              <button
                type="button"
                onClick={markAllPresent}
                disabled={attendanceEmployees.length === 0}
                className="h-9 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed text-slate-700 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                Mark All Present
              </button>

              <button
                type="button"
                onClick={handleManualGoogleSync}
                disabled={
                  attendanceEmployees.length === 0 ||
                  isSyncingSheets ||
                  allRecordsForDate.length === 0 ||
                  unsyncedSheetRecords.length === 0
                }
                title={
                  !googleSheetsConfigured
                    ? 'Configure Google Sheets Webhook URL in Settings'
                    : allRecordsForDate.length > 0 && unsyncedSheetRecords.length === 0
                      ? 'All marked entries for this date are already synced to Google Sheets (duplicate entries blocked)'
                      : 'Sync only new unsynced entries to Google Sheets (1 entry per employee per day)'
                }
                className={`h-9 px-3 rounded-lg border text-xs font-medium transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                  allRecordsForDate.length > 0 && unsyncedSheetRecords.length === 0
                    ? 'border-emerald-200 bg-emerald-50/70 text-emerald-700 cursor-default'
                    : 'border-emerald-200 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-50 disabled:cursor-not-allowed text-emerald-700 cursor-pointer'
                }`}
              >
                {isSyncingSheets ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : allRecordsForDate.length > 0 && unsyncedSheetRecords.length === 0 ? (
                  <Lock className="w-3.5 h-3.5" />
                ) : (
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                )}
                <span>
                  {isSyncingSheets
                    ? 'Syncing...'
                    : allRecordsForDate.length > 0 && unsyncedSheetRecords.length === 0
                      ? `Sheet Synced (${allRecordsForDate.length}/${allRecordsForDate.length})`
                      : unsyncedSheetRecords.length > 0
                        ? `Sync to Sheet (${unsyncedSheetRecords.length} New)`
                        : 'Sync to Google Sheet'}
                </span>
              </button>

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
                onClick={handlePrintDailyReport}
                title="Print single-page A4 Daily Office Attendance Report"
                className="h-9 px-3.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5 shrink-0" />
                <span>Print Daily Report</span>
              </button>
            </div>
          </div>
        </div>

        {/* Quick Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="bg-white p-3.5 rounded-xl border border-slate-200/80">
            <p className="text-[11px] font-medium text-slate-500">Total Staff</p>
            <p className="text-xl font-semibold text-slate-900 mt-1 tabular-nums">{statusCounts.total}</p>
          </div>
          <div className="bg-white p-3.5 rounded-xl border border-slate-200/80">
            <p className="text-[11px] font-medium text-emerald-700">Present</p>
            <p className="text-xl font-semibold text-emerald-700 mt-1 tabular-nums">{statusCounts.present}</p>
          </div>
          <div className="bg-white p-3.5 rounded-xl border border-slate-200/80">
            <p className="text-[11px] font-medium text-amber-700">Late</p>
            <p className="text-xl font-semibold text-amber-700 mt-1 tabular-nums">{statusCounts.late}</p>
          </div>
          <div className="bg-white p-3.5 rounded-xl border border-slate-200/80">
            <p className="text-[11px] font-medium text-rose-700">Absent</p>
            <p className="text-xl font-semibold text-rose-700 mt-1 tabular-nums">{statusCounts.absent}</p>
          </div>
          <div className="bg-white p-3.5 rounded-xl border border-slate-200/80">
            <p className="text-[11px] font-medium text-indigo-700">On Leave</p>
            <p className="text-xl font-semibold text-indigo-700 mt-1 tabular-nums">{statusCounts.leave}</p>
          </div>
          <div className="bg-white p-3.5 rounded-xl border border-slate-200/80">
            <p className="text-[11px] font-medium text-slate-600">Unmarked</p>
            <p className="text-xl font-semibold text-slate-700 mt-1 tabular-nums">{statusCounts.unmarked}</p>
          </div>
        </div>

        {/* Compact Filter, Status Badges & Operational Actions Bar */}
        <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  aria-label="Search employee attendance"
                  placeholder="Search name or role..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full h-9 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white text-sm text-slate-900 rounded-lg pl-9 pr-3 outline-none transition-colors"
                />
              </div>

              <select
                aria-label="Filter attendance by department"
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

              <button
                type="button"
                onClick={handleSaveAll}
                disabled={attendanceEmployees.length === 0 || isSaving || dirtyRecordsToSave.length === 0}
                className="h-9 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white px-4 rounded-lg text-xs sm:text-sm font-medium transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 tabular-nums"
              >
                {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>
                  {isSaving
                    ? 'Saving...'
                    : dirtyRecordsToSave.length > 0
                      ? `Save Attendance (${dirtyRecordsToSave.length})`
                      : 'All Saved'}
                </span>
              </button>
            </div>
          </div>

          {/* Status Filter Chips with Live Count Badges + Select All (Filtered) */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2.5 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by attendance status">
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
                        isActive ? 'bg-white/20 text-white' : 'bg-white text-slate-600 border border-slate-200/70'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {filteredEmployees.length > 0 && (
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none shrink-0">
                <input
                  type="checkbox"
                  checked={allFilteredSelected}
                  onChange={toggleSelectAllFiltered}
                  aria-label="Select All (Filtered)"
                  className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                />
                <span>Select All (Filtered)</span>
              </label>
            )}
          </div>
        </div>

        {/* Clean Bulk Action Bar (Visible when rows are selected) */}
        {selectedIds.length > 0 && (
          <div
            role="region"
            aria-label="Bulk attendance actions"
            className="bg-slate-900 text-white px-4 py-3 rounded-xl border border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
          >
            <div className="flex items-center justify-between lg:justify-start gap-3">
              <span className="text-xs sm:text-sm font-semibold tabular-nums">
                {selectedIds.length} employee{selectedIds.length === 1 ? '' : 's'} selected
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

        {/* Empty State or Attendance Views */}
        {attendanceEmployees.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200/80 p-10 sm:p-14 text-center space-y-3">
            <Users className="w-8 h-8 text-slate-400 mx-auto" />
            <div className="max-w-md mx-auto space-y-1">
              <h4 className="text-base font-semibold text-slate-900">
                {employees.length === 0
                  ? 'No employees added yet'
                  : 'No active employees in Daily Attendance'}
              </h4>
              <p className="text-xs sm:text-sm text-slate-500">
                {employees.length === 0
                  ? `Add employees first to track daily attendance for the ${formatTime12Hour(workStartTime)} – ${formatTime12Hour(workEndTime)} shift.`
                  : `All ${employees.length} employee(s) are currently set to Inactive and excluded from daily attendance. Change an employee's status to Active in Employee List to track attendance.`}
              </p>
            </div>
            {onNavigateToEmployees && (
              <button
                type="button"
                onClick={onNavigateToEmployees}
                className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors inline-flex items-center gap-1.5 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>Go to Employee List</span>
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Mobile Card View (< md) */}
            <div className="md:hidden space-y-3">
              {filteredEmployees.length === 0 ? (
                <div className="bg-white rounded-xl border border-slate-200/80 p-8 text-center text-xs text-slate-500">
                  No employees found matching the filter criteria.
                </div>
              ) : (
                filteredEmployees.map((emp) => {
                  const rec = dailyMap[emp.id];
                  const rowStatus = getRowAttendanceStatus(dailyMap, emp.id);
                  const isUnmarked = rowStatus === 'Unmarked';
                  const isOff = rowStatus === 'Absent' || rowStatus === 'Leave';
                  const overtime = rec?.overtimeHours ?? 0;
                  const isChecked = selectedIds.includes(emp.id);
                  const showNotePresets = rowStatus === 'Late' || rowStatus === 'Leave';
                  const isSaved = attendanceRecords.some(
                    (r) => r.employeeId === emp.id && r.date === selectedDate
                  );
                  const isEditing = editingIds.includes(emp.id);
                  const isEditable = !isSaved || isEditing;
                  const isSheetSynced = isAttendanceSyncedToSheets(
                    selectedDate,
                    emp.id,
                    sheetsSyncedLedger
                  );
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
                          : isEditing
                            ? 'border-indigo-300 bg-indigo-50/10'
                            : 'border-slate-200/80'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleSelectOne(emp.id)}
                            aria-label={`Select ${emp.name}`}
                            className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer shrink-0"
                          />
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
                              {isSaved && !isEditing && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                                  <Check className="w-2.5 h-2.5" />
                                  <span>{isSheetSynced ? 'Sheet Synced' : 'Saved'}</span>
                                </span>
                              )}
                              <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums">
                                {isOff ? '0.0 hrs' : `${(rec?.workingHours ?? 0).toFixed(1)} hrs`}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>

                      {isEditable ? (
                        <div className="grid grid-cols-4 gap-1 bg-slate-100 p-1 rounded-lg">
                          {(['Present', 'Late', 'Absent', 'Leave'] as AttendanceStatus[]).map((st) => {
                            const isSelected = rowStatus === st;
                            let activeClass = 'bg-white text-slate-900 font-semibold';
                            if (isSelected) {
                              if (st === 'Present') activeClass = 'bg-emerald-600 text-white font-semibold';
                              if (st === 'Late') activeClass = 'bg-amber-500 text-white font-semibold';
                              if (st === 'Absent') activeClass = 'bg-rose-600 text-white font-semibold';
                              if (st === 'Leave') activeClass = 'bg-indigo-600 text-white font-semibold';
                            }
                            return (
                              <button
                                key={st}
                                type="button"
                                onClick={() => handleStatusChange(emp.id, st)}
                                className={`py-1.5 text-xs rounded-md transition-colors cursor-pointer ${
                                  isSelected ? activeClass : 'text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                {st === 'Leave' ? 'On Leave' : st}
                              </button>
                            );
                          })}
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
                                {rec?.checkOutTime ? ` – ${formatTime12Hour(rec.checkOutTime)}` : ''}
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

                      {isEditable && !isOff && (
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
                          {isEditable ? (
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

                        {isEditable && showNotePresets && (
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

                        {!isUnmarked && (
                          <div className="flex items-center justify-end gap-2 pt-1 border-t border-slate-100">
                            {isEditing ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleCancelRowEdit(emp.id)}
                                  aria-label={`Cancel edit for ${emp.name}`}
                                  className="h-8 px-3 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleSaveRowEdit(emp.id)}
                                  aria-label={`Save edit for ${emp.name}`}
                                  className="h-8 px-3 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Save Edit</span>
                                </button>
                              </>
                            ) : (
                              <>
                                {isSaved ? (
                                  <button
                                    type="button"
                                    onClick={() => handleStartEdit(emp.id)}
                                    aria-label={`Edit attendance for ${emp.name}`}
                                    className="h-8 px-3 text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <Pencil className="w-3 h-3" />
                                    <span>Edit</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => void handleSaveRowEdit(emp.id)}
                                    aria-label={`Save attendance for ${emp.name}`}
                                    className="h-8 px-3 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                    <span>Save</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirmModal({
                                      type: 'reset_row',
                                      employeeId: emp.id,
                                      employeeName: emp.name,
                                    })
                                  }
                                  aria-label={`Clear or reset attendance for ${emp.name}`}
                                  className="h-8 px-2.5 text-xs font-medium text-slate-600 hover:text-rose-600 bg-slate-50 hover:bg-rose-50 border border-slate-200 hover:border-rose-200 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  <span>Reset</span>
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}

              <div className="bg-white rounded-xl border border-slate-200/80 p-4 flex flex-col gap-3">
                <p className="text-xs text-slate-500 tabular-nums text-center">
                  Showing {filteredEmployees.length} of {attendanceEmployees.length} active employees for {selectedDate}
                  {inactiveEmployeesCount > 0 ? ` · ${inactiveEmployeesCount} inactive excluded` : ''}
                </p>
                <button
                  type="button"
                  onClick={handleSaveAll}
                  disabled={isSaving || dirtyRecordsToSave.length === 0}
                  className="w-full h-10 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white rounded-lg font-medium text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer tabular-nums"
                >
                  {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  <span>
                    {isSaving
                      ? 'Saving...'
                      : dirtyRecordsToSave.length > 0
                        ? `Save Attendance (${dirtyRecordsToSave.length})`
                        : 'All Attendance Saved'}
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
                          checked={allFilteredSelected}
                          onChange={toggleSelectAllFiltered}
                          aria-label="Select all filtered rows"
                          className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                        />
                      </th>
                      <th className="py-3 px-1.5">Employee</th>
                      <th className="py-3 px-1.5">Dept</th>
                      <th className="py-3 px-1.5">Status</th>
                      <th className="py-3 px-1.5">Check-In / Out</th>
                      <th className="py-3 px-1.5">Hours</th>
                      <th className="py-3 px-1.5">Notes</th>
                      <th className="py-3 pl-1.5 pr-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredEmployees.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="text-center py-10 text-slate-400 font-medium text-xs">
                          No employees found matching the filter criteria.
                        </td>
                      </tr>
                    ) : (
                      filteredEmployees.map((emp) => {
                        const rec = dailyMap[emp.id];
                        const rowStatus = getRowAttendanceStatus(dailyMap, emp.id);
                        const isUnmarked = rowStatus === 'Unmarked';
                        const isOff = rowStatus === 'Absent' || rowStatus === 'Leave';
                        const overtime = rec?.overtimeHours ?? 0;
                        const isChecked = selectedIds.includes(emp.id);
                        const showNotePresets = rowStatus === 'Late' || rowStatus === 'Leave';
                        const isSaved = attendanceRecords.some(
                          (r) => r.employeeId === emp.id && r.date === selectedDate
                        );
                        const isEditing = editingIds.includes(emp.id);
                        const isEditable = !isSaved || isEditing;
                        const isSheetSynced = isAttendanceSyncedToSheets(
                          selectedDate,
                          emp.id,
                          sheetsSyncedLedger
                        );
                        const canPunchOut =
                          !isOff &&
                          !isUnmarked &&
                          parseTimeToMinutes(rec?.checkInTime) !== null &&
                          !rec?.checkOutTime;

                        return (
                          <tr
                            key={emp.id}
                            className={`transition-colors ${
                              isChecked
                                ? 'bg-indigo-50/35'
                                : isEditing
                                  ? 'bg-indigo-50/20'
                                  : 'hover:bg-slate-50/60'
                            }`}
                          >
                            <td className="py-3 pl-3.5 pr-1.5 align-top pt-4">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => toggleSelectOne(emp.id)}
                                aria-label={`Select ${emp.name}`}
                                className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                              />
                            </td>

                            <td className="py-3 px-1.5 align-top">
                              <div className="flex items-center gap-2">
                                <EmployeeAvatar
                                  name={emp.name}
                                  avatarUrl={emp.avatarUrl}
                                  sizeClass="w-7 h-7"
                                  textSizeClass="text-[11px]"
                                  className="border border-slate-200 shrink-0"
                                />
                                <div className="min-w-0 max-w-[120px]">
                                  <p className="font-semibold text-slate-900 text-xs leading-tight truncate">
                                    {emp.name}
                                  </p>
                                  <p className="text-[11px] text-slate-500 truncate">
                                    {emp.role}
                                  </p>
                                </div>
                              </div>
                            </td>

                            <td className="py-3 px-1.5 whitespace-nowrap text-[11px] font-medium text-slate-600 align-top pt-4">
                              {emp.department}
                            </td>

                            <td className="py-3 px-1.5 whitespace-nowrap align-top">
                              {isEditable ? (
                                <div className="space-y-1">
                                  <div className="inline-flex rounded-lg bg-slate-100 p-0.5 gap-0.5">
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
                                            className={`px-1.5 py-1 text-[11px] rounded-md transition-colors cursor-pointer ${
                                              isSelected
                                                ? activeClass
                                                : 'text-slate-600 hover:text-slate-900 font-medium'
                                            }`}
                                          >
                                            {st === 'Leave' ? 'Leave' : st}
                                          </button>
                                        );
                                      }
                                    )}
                                  </div>
                                  {isUnmarked && (
                                    <p className="text-[10px] font-medium text-slate-400 pl-0.5">
                                      Unmarked
                                    </p>
                                  )}
                                  {isEditing && (
                                    <p className="text-[10px] font-medium text-indigo-600 pl-0.5">
                                      Editing saved record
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
                                  <span
                                    title={
                                      isSheetSynced
                                        ? 'Saved & synced to Google Sheets (duplicate entry locked)'
                                        : 'Saved in database'
                                    }
                                    className="inline-flex items-center gap-0.5 text-[10px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded"
                                  >
                                    {isSheetSynced ? (
                                      <Lock className="w-2.5 h-2.5" />
                                    ) : (
                                      <Check className="w-2.5 h-2.5" />
                                    )}
                                    <span>{isSheetSynced ? 'Sheet Locked' : 'Saved'}</span>
                                  </span>
                                </div>
                              )}
                            </td>

                            <td className="py-3 px-1.5 whitespace-nowrap align-top">
                              {isOff ? (
                                <span className="text-xs text-slate-400 italic inline-block pt-1.5">
                                  N/A
                                </span>
                              ) : isEditable ? (
                                <div className="flex items-center gap-1">
                                  {isUnmarked && (
                                    <button
                                      type="button"
                                      onClick={() => handleCheckInNow(emp.id)}
                                      aria-label={`Punch in ${emp.name}`}
                                      className="h-7 px-2 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer shrink-0"
                                      title="Punch in now at current time and save immediately"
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
                                      title="Punch out now"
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

                            <td className="py-3 px-1.5 font-mono text-xs font-semibold text-slate-800 tabular-nums whitespace-nowrap align-top pt-4">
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

                            <td className="py-3 px-1.5 min-w-[105px] max-w-[140px] align-top">
                              {isEditable ? (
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
                                            onClick={() => handleQuickNoteChipClick(emp.id, preset)}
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
                                <p className="text-xs text-slate-600 pt-1.5 truncate" title={rec?.notes || ''}>
                                  {rec?.notes ? rec.notes : <span className="text-slate-300">—</span>}
                                </p>
                              )}
                            </td>

                            <td className="py-3 pl-1.5 pr-3 text-right whitespace-nowrap align-top">
                              {isUnmarked ? (
                                <span className="text-xs text-slate-300 inline-block pt-1.5">—</span>
                              ) : isEditing ? (
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => void handleSaveRowEdit(emp.id)}
                                    aria-label={`Save edit for ${emp.name}`}
                                    className="h-7 px-2 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <Check className="w-3 h-3" />
                                    <span>Save</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleCancelRowEdit(emp.id)}
                                    aria-label={`Cancel edit for ${emp.name}`}
                                    className="h-7 px-2 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-[11px] font-medium cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <div className="inline-flex items-center gap-1">
                                  {isSaved ? (
                                    <button
                                      type="button"
                                      onClick={() => handleStartEdit(emp.id)}
                                      aria-label={`Edit attendance for ${emp.name}`}
                                      title="Edit this employee's attendance record"
                                      className="h-7 px-2 rounded-md border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100 text-indigo-700 text-[11px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer"
                                    >
                                      <Pencil className="w-3 h-3" />
                                      <span>Edit</span>
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => void handleSaveRowEdit(emp.id)}
                                      aria-label={`Save attendance for ${emp.name}`}
                                      title="Save this row"
                                      className="h-7 px-2 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <Check className="w-3 h-3" />
                                      <span>Save</span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setConfirmModal({
                                        type: 'reset_row',
                                        employeeId: emp.id,
                                        employeeName: emp.name,
                                      })
                                    }
                                    aria-label={`Clear or reset attendance for ${emp.name}`}
                                    title="Clear / Reset row to Unmarked"
                                    className="h-7 px-2 rounded-md border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 text-slate-600 hover:text-rose-600 text-[11px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer"
                                  >
                                    <RotateCcw className="w-3 h-3" />
                                    <span>Clear</span>
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              <div className="px-5 py-4 bg-slate-50/60 border-t border-slate-200/80 flex items-center justify-between">
                <p className="text-xs text-slate-500 tabular-nums">
                  Showing {filteredEmployees.length} of {attendanceEmployees.length} active employees for{' '}
                  {selectedDate}
                  {inactiveEmployeesCount > 0 ? ` · ${inactiveEmployeesCount} inactive excluded` : ''}
                </p>
                <button
                  type="button"
                  onClick={handleSaveAll}
                  disabled={isSaving || dirtyRecordsToSave.length === 0}
                  className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white px-4 py-2 rounded-lg font-medium text-xs sm:text-sm transition-colors inline-flex items-center gap-1.5 cursor-pointer tabular-nums"
                >
                  {isSaving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  <span>
                    {isSaving
                      ? 'Saving...'
                      : dirtyRecordsToSave.length > 0
                        ? `Save Attendance (${dirtyRecordsToSave.length})`
                        : 'All Attendance Saved'}
                  </span>
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Confirmation Dialog */}
      {confirmModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="attendance-confirm-title"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 print:hidden"
        >
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl max-w-md w-full p-5 space-y-4">
            <div className="space-y-1.5">
              <h3 id="attendance-confirm-title" className="text-base font-semibold text-slate-900">
                {confirmModal.type === 'mark_unmarked_absent'
                  ? 'Mark Remaining Unmarked as Absent?'
                  : `Reset Attendance for ${confirmModal.employeeName}?`}
              </h3>
              <p className="text-xs sm:text-sm text-slate-600">
                {confirmModal.type === 'mark_unmarked_absent'
                  ? `This will mark ${confirmModal.count} unmarked employee${
                      confirmModal.count === 1 ? '' : 's'
                    } as Absent for ${selectedDate} and save immediately.`
                  : `This will revert ${confirmModal.employeeName}'s entry on ${selectedDate} back to Unmarked without affecting records on other dates.`}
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
                {confirmModal.type === 'mark_unmarked_absent'
                  ? 'Confirm Mark Absent'
                  : 'Confirm Reset'}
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
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 print:hidden"
        >
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200/80 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-semibold text-slate-900 truncate">
                  Daily Attendance Report Image ({selectedDate})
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
                alt={`Daily attendance report for ${selectedDate}`}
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

      {/* Employee Self Check-In Links & Codes Modal */}
      {isSelfLinksModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Employee Self Check-In Links & PINs"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 print:hidden"
        >
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200/80 flex items-center justify-between gap-3 shrink-0 bg-slate-50/70">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600 shrink-0">
                  <KeyRound className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-semibold text-slate-900 truncate">
                    Staff Self Check-In Links &amp; 6-Digit PINs
                  </h3>
                  <p className="text-xs text-slate-500 tabular-nums">
                    Domain: <span className="font-mono font-semibold text-indigo-700">{activePortalOrigin}</span> · Checked in today:{' '}
                    <span className="font-semibold text-indigo-700">
                      {statusCounts.present + statusCounts.late}/{statusCounts.total}
                    </span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsSelfLinksModalOpen(false)}
                aria-label="Close check-in links modal"
                className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-500 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto space-y-3 flex-1">
              {/* Active Domain + Shared Portal Banner */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/80 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-slate-500">Active Public Domain</span>
                    {onUpdatePublicPortalUrl && !isEditingDomain && (
                      <button
                        type="button"
                        onClick={() => setIsEditingDomain(true)}
                        className="text-[11px] font-medium text-indigo-600 hover:underline cursor-pointer"
                      >
                        Change
                      </button>
                    )}
                  </div>
                  {isEditingDomain ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="url"
                        aria-label="Public check-in domain URL"
                        value={domainDraft}
                        onChange={(e) => setDomainDraft(e.target.value)}
                        className="flex-1 h-8 bg-white border border-indigo-300 rounded-lg px-2.5 text-xs font-mono text-slate-900 outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const normalized = normalizePublicPortalOrigin(domainDraft);
                          setDomainDraft(normalized);
                          onUpdatePublicPortalUrl?.(normalized);
                          setIsEditingDomain(false);
                          showToast(`Check-in domain updated to ${normalized}`, 'success');
                        }}
                        className="h-8 px-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium cursor-pointer"
                      >
                        Save
                      </button>
                    </div>
                  ) : (
                    <p className="text-xs font-mono font-semibold text-slate-900 truncate">
                      {activePortalOrigin}
                    </p>
                  )}
                </div>

                <div className="p-3.5 rounded-xl border border-indigo-200/80 bg-indigo-50/50 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-indigo-700">Shared Staff Portal Link</span>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(sharedCheckInUrl);
                          setCopiedSharedPortal(true);
                          setTimeout(() => setCopiedSharedPortal(false), 2500);
                          showToast('Shared check-in portal link copied!', 'success');
                        } catch {
                          showToast('Failed to copy shared link.', 'error');
                        }
                      }}
                      className="text-[11px] font-semibold text-indigo-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedSharedPortal ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedSharedPortal ? 'Copied!' : 'Copy'}</span>
                    </button>
                  </div>
                  <p className="text-xs font-mono font-semibold text-slate-900 truncate select-all" title={sharedCheckInUrl}>
                    {sharedCheckInUrl}
                  </p>
                </div>
              </div>

              {attendanceEmployees.map((emp) => {
                const pin = computeEmployeeAccessCode(emp.id);
                const url = buildEmployeeCheckInUrl(emp.id, activePortalOrigin, emp.name);
                const rowStatus = getRowAttendanceStatus(dailyMap, emp.id);
                const isCopied = copiedLinkEmpId === emp.id;
                const isInviteCopied = copiedInviteEmpId === emp.id;

                return (
                  <div
                    key={emp.id}
                    className="p-3.5 rounded-xl border border-slate-200/80 bg-white space-y-2.5"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <EmployeeAvatar
                          name={emp.name}
                          avatarUrl={emp.avatarUrl}
                          sizeClass="w-10 h-10"
                          textSizeClass="text-xs"
                          className="border border-slate-200 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-xs sm:text-sm font-semibold text-slate-900 truncate">
                              {emp.name}
                            </p>
                            <span
                              className={`text-[10px] font-medium px-1.5 py-0.5 rounded border ${
                                rowStatus === 'Present'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : rowStatus === 'Late'
                                    ? 'bg-amber-50 text-amber-700 border-amber-200'
                                    : rowStatus === 'Leave'
                                      ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                      : rowStatus === 'Absent'
                                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                                        : 'bg-slate-100 text-slate-600 border-slate-200'
                              }`}
                            >
                              {rowStatus}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 truncate">
                            {emp.role} · {emp.phone || emp.email || emp.id}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <span className="text-xs font-mono font-bold text-indigo-700 bg-indigo-50/70 px-2.5 py-1 rounded-lg border border-indigo-200 select-all tabular-nums">
                          PIN: {pin}
                        </span>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(url);
                              setCopiedLinkEmpId(emp.id);
                              setTimeout(() => setCopiedLinkEmpId(null), 2500);
                              showToast(`Copied check-in link for ${emp.name}!`, 'success');
                            } catch {
                              showToast('Failed to copy link.', 'error');
                            }
                          }}
                          className={`h-8 px-2.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                            isCopied
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
                          }`}
                        >
                          {isCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{isCopied ? 'Copied!' : 'Copy Link'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const inviteText = `Hi ${emp.name},\nTap your personal link below for daily attendance check-in:\n${url}\n\nOr open ${sharedCheckInUrl} and sign in with your phone/email and PIN: ${pin}`;
                            try {
                              await navigator.clipboard.writeText(inviteText);
                              setCopiedInviteEmpId(emp.id);
                              setTimeout(() => setCopiedInviteEmpId(null), 2500);
                              showToast(`Copied ready-to-send invite for ${emp.name}!`, 'success');
                            } catch {
                              showToast('Failed to copy invite message.', 'error');
                            }
                          }}
                          className={`h-8 px-2.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                            isInviteCopied
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200'
                          }`}
                        >
                          {isInviteCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{isInviteCopied ? 'Invite Copied!' : 'Copy Invite'}</span>
                        </button>
                      </div>
                    </div>

                    <p className="text-[11px] font-mono text-slate-600 bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200/70 truncate select-all" title={url}>
                      {url}
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200/80 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
              <p className="text-[11px] text-slate-500">
                Staff can also open <span className="font-mono font-medium">{sharedCheckInUrl}</span> with Phone/Email &amp; 6-digit PIN.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    const formatted = [
                      `Shared Check-In Portal: ${sharedCheckInUrl}`,
                      ...attendanceEmployees.map((emp) => {
                        const pin = computeEmployeeAccessCode(emp.id);
                        const url = buildEmployeeCheckInUrl(emp.id, activePortalOrigin, emp.name);
                        return `${emp.name} (${emp.phone || emp.email || emp.id}) | PIN: ${pin}\n${url}`;
                      }),
                    ].join('\n\n');
                    try {
                      await navigator.clipboard.writeText(formatted);
                      setCopiedAllLinks(true);
                      setTimeout(() => setCopiedAllLinks(false), 2500);
                      showToast(
                        `Copied ${activePortalOrigin} check-in links for all ${attendanceEmployees.length} staff!`,
                        'success'
                      );
                    } catch {
                      showToast('Failed to copy all links.', 'error');
                    }
                  }}
                  className="h-9 px-3.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedAllLinks ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedAllLinks ? 'All Links Copied!' : 'Copy All Links'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsSelfLinksModalOpen(false)}
                  className="h-9 px-3.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Dedicated Single-Page A4 Printable Report */}
      <DailyAttendancePrintReport
        companyName={companySettings.companyName}
        selectedDate={selectedDate}
        workStartTime={workStartTime}
        workEndTime={workEndTime}
        summary={printReportSummary}
        adminName={adminName}
        printedAt={printedAt}
      />
    </div>
  );
};
