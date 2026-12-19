import React, { useState, useMemo, useEffect } from 'react';
import {
  ApplicationLanguage,
  ApplicationType,
  Employee,
  EmployeeApplication,
  LeaveSubtype,
  SelfEmployeeProfile,
} from '../types';
import {
  APPLICATION_TYPE_OPTIONS,
  LEAVE_SUBTYPE_OPTIONS,
  buildApplicationFromEmployee,
  buildApplicationTemplate,
  calculateInclusiveDays,
  validateApplicationInput,
} from '../utils/applicationUtils';
import { getDateString } from '../data/initialData';
import { ApplicationLetterView } from './ApplicationLetterView';
import {
  Sparkles,
  Send,
  Eye,
  PenLine,
  CalendarDays,
  Loader2,
  AlertCircle,
} from 'lucide-react';

type ComposerEmployee =
  | SelfEmployeeProfile
  | Pick<Employee, 'id' | 'name' | 'role' | 'department' | 'email' | 'phone'>;

interface ApplicationComposerProps {
  /** Fixed employee when opened inside Employee Self Portal / Apply link */
  fixedEmployee?: ComposerEmployee;
  /** List of selectable employees when Admin drafts on behalf of staff */
  selectableEmployees?: Employee[];
  companyName?: string;
  existingCount?: number;
  initialLanguage?: ApplicationLanguage;
  initialType?: ApplicationType;
  isSubmitting?: boolean;
  onSubmit: (application: EmployeeApplication) => Promise<void> | void;
  onCancel?: () => void;
}

export const ApplicationComposer: React.FC<ApplicationComposerProps> = ({
  fixedEmployee,
  selectableEmployees = [],
  companyName = 'RunBD',
  existingCount = 0,
  initialLanguage = 'bn',
  initialType = 'leave',
  isSubmitting = false,
  onSubmit,
  onCancel,
}) => {
  const todayStr = getDateString(0);
  const [selectedEmpId, setSelectedEmpId] = useState<string>(
    fixedEmployee?.id || selectableEmployees[0]?.id || ''
  );
  const [type, setType] = useState<ApplicationType>(initialType);
  const [leaveSubtype, setLeaveSubtype] = useState<LeaveSubtype>('Sick');
  const [language, setLanguage] = useState<ApplicationLanguage>(initialLanguage);
  const [fromDate, setFromDate] = useState<string>(todayStr);
  const [toDate, setToDate] = useState<string>(todayStr);
  const [handoverNote, setHandoverNote] = useState<string>('');
  const [emergencyContact, setEmergencyContact] = useState<string>('');
  const [subject, setSubject] = useState<string>('');
  const [body, setBody] = useState<string>('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [mobilePane, setMobilePane] = useState<'write' | 'preview'>('write');
  const [hasEditedManually, setHasEditedManually] = useState<boolean>(false);

  const activeEmployee: ComposerEmployee | undefined = useMemo(() => {
    if (fixedEmployee) return fixedEmployee;
    return selectableEmployees.find((e) => e.id === selectedEmpId);
  }, [fixedEmployee, selectableEmployees, selectedEmpId]);

  const totalDays = useMemo(
    () => calculateInclusiveDays(fromDate, toDate),
    [fromDate, toDate]
  );

  // Auto-populate template when first loaded or before manual edits
  useEffect(() => {
    if (!activeEmployee || hasEditedManually) return;
    const draft = buildApplicationTemplate({
      employeeName: activeEmployee.name,
      employeeRole: activeEmployee.role,
      employeeDepartment: activeEmployee.department,
      companyName,
      type,
      leaveSubtype,
      language,
      fromDate,
      toDate,
    });
    setSubject(draft.subject);
    setBody(draft.body);
  }, [activeEmployee, companyName, type, leaveSubtype, language, fromDate, toDate, hasEditedManually]);

  const handleApplyTemplate = (overrideLang?: ApplicationLanguage) => {
    if (!activeEmployee) return;
    const targetLang = overrideLang || language;
    const draft = buildApplicationTemplate({
      employeeName: activeEmployee.name,
      employeeRole: activeEmployee.role,
      employeeDepartment: activeEmployee.department,
      companyName,
      type,
      leaveSubtype,
      language: targetLang,
      fromDate,
      toDate,
    });
    setSubject(draft.subject);
    setBody(draft.body);
    setHasEditedManually(false);
    setErrors((prev) => {
      const next = { ...prev };
      delete next.subject;
      delete next.body;
      return next;
    });
  };

  const previewApplication: EmployeeApplication = useMemo(() => {
    const emp = activeEmployee || {
      id: 'preview',
      name: 'Employee Name',
      role: 'Designation',
      department: 'Department',
      email: '',
      phone: '',
    };
    return buildApplicationFromEmployee(
      emp,
      {
        type,
        leaveSubtype,
        language,
        subject,
        body,
        fromDate,
        toDate,
        handoverNote,
        emergencyContact,
      },
      existingCount
    );
  }, [
    activeEmployee,
    type,
    leaveSubtype,
    language,
    subject,
    body,
    fromDate,
    toDate,
    handoverNote,
    emergencyContact,
    existingCount,
  ]);

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateApplicationInput({
      employeeId: activeEmployee?.id || '',
      subject,
      body,
      fromDate,
      toDate,
    });

    if (!validation.valid || !activeEmployee) {
      setErrors(validation.errors);
      setMobilePane('write');
      return;
    }

    setErrors({});
    const payload = buildApplicationFromEmployee(
      activeEmployee,
      {
        type,
        leaveSubtype,
        language,
        subject,
        body,
        fromDate,
        toDate,
        handoverNote,
        emergencyContact,
      },
      existingCount
    );
    await onSubmit(payload);
  };

  const isBn = language === 'bn';

  return (
    <div className="space-y-4">
      {/* Mobile Write / Preview Toggle */}
      <div className="lg:hidden flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl">
        <button
          type="button"
          onClick={() => setMobilePane('write')}
          className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
            mobilePane === 'write' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600'
          }`}
        >
          <PenLine className="w-3.5 h-3.5" />
          <span>{isBn ? 'আবেদন লিখুন' : 'Write Letter'}</span>
        </button>
        <button
          type="button"
          onClick={() => setMobilePane('preview')}
          className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
            mobilePane === 'preview' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600'
          }`}
        >
          <Eye className="w-3.5 h-3.5" />
          <span>{isBn ? 'লেটার প্রিভিউ' : 'Letter Preview'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Application Form */}
        <form
          onSubmit={handleFormSubmit}
          className={`lg:col-span-7 bg-white border border-slate-200/80 rounded-xl p-4 sm:p-6 space-y-5 ${
            mobilePane === 'preview' ? 'hidden lg:block' : 'block'
          }`}
        >
          {/* Language & Auto-Write Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-slate-100">
            <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg gap-1">
              <button
                type="button"
                onClick={() => {
                  setLanguage('bn');
                  setHasEditedManually(false);
                }}
                className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                  language === 'bn' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => {
                  setLanguage('en');
                  setHasEditedManually(false);
                }}
                className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                  language === 'en' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                English
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleApplyTemplate()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-semibold transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isBn ? 'অটো আবেদন লিখুন' : 'Auto-Write Letter'}</span>
            </button>
          </div>

          {/* Employee Picker (Admin mode only) */}
          {!fixedEmployee && (
            <div className="space-y-1.5">
              <label htmlFor="app-employee-select" className="block text-xs font-semibold text-slate-700">
                {isBn ? 'এমপ্লয়ি নির্বাচন করুন' : 'Select Employee'}
              </label>
              <select
                id="app-employee-select"
                value={selectedEmpId}
                onChange={(e) => setSelectedEmpId(e.target.value)}
                className="w-full h-10 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-lg px-3 text-sm text-slate-900 outline-none"
              >
                <option value="">{isBn ? '-- এমপ্লয়ি নির্বাচন --' : '-- Choose employee --'}</option>
                {selectableEmployees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name} ({emp.role} · {emp.department})
                  </option>
                ))}
              </select>
              {errors.employeeId && (
                <p className="text-xs text-rose-600 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>{errors.employeeId}</span>
                </p>
              )}
            </div>
          )}

          {/* Application Type Selector */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-700">
              {isBn ? 'আবেদনের ধরন' : 'Application Type'}
            </p>
            <div className="flex flex-wrap gap-2">
              {APPLICATION_TYPE_OPTIONS.map((opt) => {
                const active = type === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setType(opt.value);
                      setHasEditedManually(false);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      active
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {isBn ? opt.labelBn : opt.labelEn}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Leave Subtype (when Leave Application selected) */}
          {type === 'leave' && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-700">
                {isBn ? 'ছুটির ধরন' : 'Leave Category'}
              </p>
              <div className="flex flex-wrap gap-2">
                {LEAVE_SUBTYPE_OPTIONS.map((sub) => {
                  const active = leaveSubtype === sub.value;
                  return (
                    <button
                      key={sub.value}
                      type="button"
                      onClick={() => {
                        setLeaveSubtype(sub.value);
                        setHasEditedManually(false);
                      }}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                        active
                          ? 'bg-indigo-50 text-indigo-700 border-indigo-300 font-semibold'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {isBn ? sub.labelBn : sub.labelEn}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Date Range */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div className="space-y-1.5">
              <label htmlFor="app-from-date" className="block text-xs font-semibold text-slate-700">
                {isBn ? 'শুরুর তারিখ' : 'From Date'}
              </label>
              <input
                id="app-from-date"
                type="date"
                required
                value={fromDate}
                onChange={(e) => {
                  const nextFrom = e.target.value;
                  setFromDate(nextFrom);
                  if (toDate < nextFrom) setToDate(nextFrom);
                }}
                className="w-full h-10 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-lg px-3 text-sm font-mono tabular-nums text-slate-900 outline-none"
              />
              {errors.fromDate && <p className="text-xs text-rose-600">{errors.fromDate}</p>}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="app-to-date" className="block text-xs font-semibold text-slate-700">
                {isBn ? 'শেষ তারিখ' : 'To Date'}
              </label>
              <input
                id="app-to-date"
                type="date"
                required
                min={fromDate}
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="w-full h-10 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-lg px-3 text-sm font-mono tabular-nums text-slate-900 outline-none"
              />
              {errors.toDate && <p className="text-xs text-rose-600">{errors.toDate}</p>}
            </div>

            <div className="h-10 px-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-800 tabular-nums">
              <CalendarDays className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span>
                {totalDays > 0
                  ? `${totalDays} ${isBn ? 'দিন' : totalDays === 1 ? 'Day' : 'Days'}`
                  : isBn
                    ? 'ভুল তারিখ'
                    : 'Invalid range'}
              </span>
            </div>
          </div>

          {/* Subject */}
          <div className="space-y-1.5">
            <label htmlFor="app-subject" className="block text-xs font-semibold text-slate-700">
              {isBn ? 'বিষয় (Subject)' : 'Subject'}
            </label>
            <input
              id="app-subject"
              type="text"
              required
              placeholder={isBn ? 'আবেদনের বিষয় লিখুন...' : 'Enter application subject...'}
              value={subject}
              onChange={(e) => {
                setSubject(e.target.value);
                setHasEditedManually(true);
              }}
              className="w-full h-10 bg-white border border-slate-300 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 rounded-lg px-3.5 text-sm text-slate-900 outline-none"
            />
            {errors.subject && <p className="text-xs text-rose-600">{errors.subject}</p>}
          </div>

          {/* Body */}
          <div className="space-y-1.5">
            <label htmlFor="app-body" className="block text-xs font-semibold text-slate-700">
              {isBn ? 'আবেদনপত্রের মূল বক্তব্য' : 'Application Letter'}
            </label>
            <textarea
              id="app-body"
              rows={7}
              required
              placeholder={
                isBn
                  ? 'আপনার আবেদনপত্র বিস্তারিত লিখুন বা "অটো আবেদন লিখুন" বাটনে ক্লিক করুন...'
                  : 'Write your application letter or click "Auto-Write Letter"...'
              }
              value={body}
              onChange={(e) => {
                setBody(e.target.value);
                setHasEditedManually(true);
              }}
              className="w-full bg-white border border-slate-300 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 rounded-lg px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 outline-none resize-y"
            />
            {errors.body && <p className="text-xs text-rose-600">{errors.body}</p>}
          </div>

          {/* Optional Handover & Emergency Contact */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="app-handover" className="block text-xs font-semibold text-slate-600">
                {isBn ? 'দায়িত্ব হস্তান্তর (ঐচ্ছিক)' : 'Handover Note (Optional)'}
              </label>
              <input
                id="app-handover"
                type="text"
                placeholder={isBn ? 'যেমন: জরুরি কাজ সহকর্মীকে জানানো হয়েছে' : 'e.g. Pending tasks shared with team'}
                value={handoverNote}
                onChange={(e) => setHandoverNote(e.target.value)}
                className="w-full h-9 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-lg px-3 text-xs sm:text-sm text-slate-900 outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="app-emergency" className="block text-xs font-semibold text-slate-600">
                {isBn ? 'জরুরি যোগাযোগ নম্বর (ঐচ্ছিক)' : 'Emergency Contact (Optional)'}
              </label>
              <input
                id="app-emergency"
                type="text"
                placeholder="e.g. 01XXXXXXXXX"
                value={emergencyContact}
                onChange={(e) => setEmergencyContact(e.target.value)}
                className="w-full h-9 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-lg px-3 text-xs sm:text-sm text-slate-900 font-mono tabular-nums outline-none"
              />
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="h-10 px-4 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-medium cursor-pointer transition-colors"
              >
                {isBn ? 'বাতিল' : 'Cancel'}
              </button>
            )}
            <button
              type="submit"
              disabled={isSubmitting}
              className="h-10 px-5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors shadow-sm"
            >
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              <span>{isBn ? 'আবেদন জমা দিন' : 'Submit Application'}</span>
            </button>
          </div>
        </form>

        {/* Right: Live Formal Letter Preview */}
        <div
          className={`lg:col-span-5 space-y-2.5 lg:sticky lg:top-2 ${
            mobilePane === 'write' ? 'hidden lg:block' : 'block'
          }`}
        >
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-1">
            {isBn ? 'লাইভ অফিসিয়াল লেটার প্রিভিউ' : 'Live Official Letter Preview'}
          </p>
          <ApplicationLetterView
            application={previewApplication}
            companyName={companyName}
            compact
          />
        </div>
      </div>
    </div>
  );
};
