import React, { useState, useMemo } from 'react';
import {
  ApplicationStatus,
  ApplicationType,
  CompanySettings,
  Employee,
  EmployeeApplication,
} from '../types';
import {
  APPLICATION_TYPE_OPTIONS,
  DEFAULT_APPLICATION_WHATSAPP_NUMBER,
  buildApplicationWhatsAppUrl,
  computeApplicationCounts,
  filterApplications,
  formatApplicationDateRange,
  getApplicationTypeLabel,
  getLeaveSubtypeLabel,
} from '../utils/applicationUtils';
import {
  buildEmployeeApplyUrl,
  buildSharedApplyPortalUrl,
  computeEmployeeAccessCode,
  normalizePublicPortalOrigin,
} from '../services/auth';
import { EmployeeAvatar } from './EmployeeAvatar';
import { ApplicationComposer } from './ApplicationComposer';
import { ApplicationDetailModal } from './ApplicationDetailModal';
import {
  FileText,
  Plus,
  Search,
  Link2,
  Copy,
  Check,
  X,
  Clock,
  CheckCircle2,
  XCircle,
  Eye,
  MessageCircle,
} from 'lucide-react';

interface ApplicationsViewProps {
  employees: Employee[];
  applications: EmployeeApplication[];
  companySettings: CompanySettings;
  applicationsSource: 'supabase' | 'local';
  globalSearchQuery?: string;
  adminName?: string;
  isProcessing?: boolean;
  onCreateApplication: (application: EmployeeApplication) => Promise<void> | void;
  onReviewApplication: (
    application: EmployeeApplication,
    status: 'Approved' | 'Rejected',
    adminNote: string,
    syncLeaveToAttendance: boolean
  ) => Promise<void> | void;
  onDeleteApplication: (applicationId: string) => Promise<void> | void;
  onUpdatePublicPortalUrl?: (nextUrl: string) => void;
  showToast: (message: string, type?: 'success' | 'error') => void;
}

export const ApplicationsView: React.FC<ApplicationsViewProps> = ({
  employees,
  applications,
  companySettings,
  applicationsSource: _applicationsSource,
  globalSearchQuery = '',
  adminName = 'RunBD Admin',
  isProcessing = false,
  onCreateApplication,
  onReviewApplication,
  onDeleteApplication,
  onUpdatePublicPortalUrl,
  showToast,
}) => {
  const [localSearch, setLocalSearch] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'All' | ApplicationStatus>('All');
  const [typeFilter, setTypeFilter] = useState<'All' | ApplicationType>('All');
  const [isComposerOpen, setIsComposerOpen] = useState<boolean>(false);
  const [selectedApplication, setSelectedApplication] = useState<EmployeeApplication | null>(null);
  const [lastCreatedApp, setLastCreatedApp] = useState<EmployeeApplication | null>(null);
  const [isLinksModalOpen, setIsLinksModalOpen] = useState<boolean>(false);
  const [copiedKey, setCopiedKey] = useState<string>('');
  const [domainDraft, setDomainDraft] = useState<string>(
    normalizePublicPortalOrigin(companySettings.publicPortalUrl)
  );

  const effectiveSearch = localSearch.trim() || globalSearchQuery.trim();
  const counts = useMemo(() => computeApplicationCounts(applications), [applications]);
  const filteredApps = useMemo(
    () =>
      filterApplications(applications, {
        searchQuery: effectiveSearch,
        status: statusFilter,
        type: typeFilter,
      }),
    [applications, effectiveSearch, statusFilter, typeFilter]
  );

  const empById = useMemo(
    () => new Map(employees.map((e) => [e.id, e])),
    [employees]
  );
  const activeEmployees = useMemo(
    () => employees.filter((e) => e.status !== 'Inactive'),
    [employees]
  );

  const publicOrigin = normalizePublicPortalOrigin(companySettings.publicPortalUrl);
  const whatsappNumber =
    (companySettings.applicationWhatsAppNumber || '').trim() || DEFAULT_APPLICATION_WHATSAPP_NUMBER;
  const sharedApplyUrl = buildSharedApplyPortalUrl(publicOrigin);

  const handleCopy = async (key: string, text: string, successMessage: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(''), 2200);
      showToast(successMessage, 'success');
    } catch {
      showToast('Unable to copy to clipboard.', 'error');
    }
  };

  const handleCopyAllLinks = async () => {
    const lines = [
      `${companySettings.companyName} — Employee Application & Leave Links`,
      `Shared Application Portal: ${sharedApplyUrl}`,
      '',
      ...activeEmployees.map((emp) => {
        const pin = computeEmployeeAccessCode(emp.id);
        const url = buildEmployeeApplyUrl(emp.id, publicOrigin, emp.name);
        return `${emp.name} (${emp.role}) | PIN: ${pin} | ${url}`;
      }),
    ];
    await handleCopy('all-apply-links', lines.join('\n'), 'Copied all employee application links!');
  };

  const statusBadgeClass = (status: ApplicationStatus) => {
    if (status === 'Approved') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (status === 'Rejected') return 'bg-rose-50 text-rose-700 border-rose-200';
    return 'bg-amber-50 text-amber-700 border-amber-200';
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-5 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-xl sm:text-2xl font-semibold text-slate-900 tracking-tight">
            Employee Applications &amp; Leave
          </h2>
          <p className="text-xs text-slate-500">
            Review leave requests, generate official letters, and share application links
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setDomainDraft(publicOrigin);
              setIsLinksModalOpen(true);
            }}
            className="h-9 px-3.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
          >
            <Link2 className="w-4 h-4 text-indigo-600" />
            <span>Application Links</span>
          </button>

          <button
            type="button"
            onClick={() => setIsComposerOpen(true)}
            className="h-9 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>New Application</span>
          </button>
        </div>
      </div>

      {/* Instant WhatsApp Notification Banner after submission */}
      {lastCreatedApp && (
        <div
          role="status"
          className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="min-w-0 space-y-0.5">
            <p className="text-sm font-semibold text-emerald-950">
              Application {lastCreatedApp.referenceNo} saved for {lastCreatedApp.employeeName}
            </p>
            <p className="text-xs text-emerald-800">
              Send an instant WhatsApp notification alert to{' '}
              <span className="font-mono font-semibold tabular-nums">{whatsappNumber}</span>
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={buildApplicationWhatsAppUrl(
                lastCreatedApp,
                whatsappNumber,
                companySettings.companyName,
                publicOrigin
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="h-9 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Send WhatsApp Alert</span>
            </a>
            <button
              type="button"
              onClick={() => setLastCreatedApp(null)}
              aria-label="Dismiss WhatsApp notification banner"
              className="w-8 h-8 rounded-lg border border-emerald-200 bg-white hover:bg-emerald-100 text-emerald-700 flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-slate-200/80 rounded-xl p-4 space-y-1">
          <p className="text-xs font-medium text-slate-500">Total Applications</p>
          <p className="text-2xl font-bold text-slate-900 tabular-nums">{counts.total}</p>
        </div>
        <div className="bg-white border border-amber-200/80 rounded-xl p-4 space-y-1">
          <p className="text-xs font-medium text-amber-700 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            <span>Pending Review</span>
          </p>
          <p className="text-2xl font-bold text-amber-700 tabular-nums">{counts.pending}</p>
        </div>
        <div className="bg-white border border-emerald-200/80 rounded-xl p-4 space-y-1">
          <p className="text-xs font-medium text-emerald-700 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Approved</span>
          </p>
          <p className="text-2xl font-bold text-emerald-700 tabular-nums">{counts.approved}</p>
        </div>
        <div className="bg-white border border-rose-200/80 rounded-xl p-4 space-y-1">
          <p className="text-xs font-medium text-rose-700 flex items-center gap-1.5">
            <XCircle className="w-3.5 h-3.5" />
            <span>Rejected</span>
          </p>
          <p className="text-2xl font-bold text-rose-700 tabular-nums">{counts.rejected}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200/80 rounded-xl p-3.5 sm:p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            aria-label="Search applications"
            placeholder="Search by employee, subject, ref ID..."
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            className="w-full h-9 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-lg pl-9 pr-3 text-xs sm:text-sm text-slate-900 outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter by application type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'All' | ApplicationType)}
            className="h-9 bg-white border border-slate-200 rounded-lg px-3 text-xs sm:text-sm text-slate-700 outline-none focus:border-indigo-500"
          >
            <option value="All">All Types</option>
            {APPLICATION_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.labelEn}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by application status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'All' | ApplicationStatus)}
            className="h-9 bg-white border border-slate-200 rounded-lg px-3 text-xs sm:text-sm text-slate-700 outline-none focus:border-indigo-500"
          >
            <option value="All">All Statuses</option>
            <option value="Pending">Pending</option>
            <option value="Approved">Approved</option>
            <option value="Rejected">Rejected</option>
          </select>
        </div>
      </div>

      {/* Applications List */}
      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
        {filteredApps.length === 0 ? (
          <div className="py-14 px-6 text-center space-y-3">
            <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
              <FileText className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm sm:text-base font-semibold text-slate-900">
                {applications.length === 0
                  ? 'No employee applications yet'
                  : 'No applications match your filter'}
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                {applications.length === 0
                  ? `Share ${sharedApplyUrl} with employees so they can write and submit leave applications directly, or draft one yourself.`
                  : 'Try clearing the search query or changing the status/type filter.'}
              </p>
            </div>
            {applications.length === 0 && (
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() =>
                    void handleCopy('empty-apply-url', sharedApplyUrl, 'Shared application link copied!')
                  }
                  className="h-9 px-3.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Staff Apply Link</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsComposerOpen(true)}
                  className="h-9 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Write Leave Application</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredApps.map((app) => {
              const emp = empById.get(app.employeeId);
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
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${statusBadgeClass(app.status)}`}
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
                        {app.totalDays === 1 ? 'day' : 'days'}) ·{' '}
                        {app.language === 'bn' ? 'বাংলা' : 'English'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    <a
                      href={buildApplicationWhatsAppUrl(
                        app,
                        whatsappNumber,
                        companySettings.companyName,
                        publicOrigin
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

      {/* New Application Composer Modal */}
      {isComposerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="New employee application"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
        >
          <div className="bg-[#F8FAFC] rounded-2xl shadow-2xl border border-slate-200 max-w-6xl w-full max-h-[94vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 bg-white border-b border-slate-200/80 flex items-center justify-between gap-3 shrink-0">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Write Employee Application / Leave Request
                </h3>
                <p className="text-xs text-slate-500">
                  Draft a formal Bengali or English application with live official letterhead preview
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsComposerOpen(false)}
                aria-label="Close application composer"
                className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
              <ApplicationComposer
                selectableEmployees={activeEmployees}
                companyName={companySettings.companyName}
                existingCount={applications.length}
                initialLanguage="bn"
                isSubmitting={isProcessing}
                onCancel={() => setIsComposerOpen(false)}
                onSubmit={async (newApp) => {
                  await onCreateApplication(newApp);
                  setLastCreatedApp(newApp);
                  setIsComposerOpen(false);
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Share Employee Application Links Modal */}
      {isLinksModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Employee application links"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
        >
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200/80 flex items-center justify-between gap-3 shrink-0">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Shareable Application &amp; Leave Links
                </h3>
                <p className="text-xs text-slate-500">
                  Employees open their personal link to write leave requests without seeing other staff data
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsLinksModalOpen(false)}
                aria-label="Close application links modal"
                className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-5">
              {/* Public Domain Editor + Shared Portal Link */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-end gap-2.5">
                  <div className="flex-1 space-y-1">
                    <label htmlFor="apply-domain-input" className="text-xs font-semibold text-slate-700 block">
                      Active Public Domain
                    </label>
                    <input
                      id="apply-domain-input"
                      type="url"
                      value={domainDraft}
                      onChange={(e) => setDomainDraft(e.target.value)}
                      className="w-full h-9 bg-white border border-slate-200 rounded-lg px-3 text-xs font-mono text-slate-900 outline-none focus:border-indigo-500"
                    />
                  </div>
                  {onUpdatePublicPortalUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        const normalized = normalizePublicPortalOrigin(domainDraft);
                        setDomainDraft(normalized);
                        onUpdatePublicPortalUrl(normalized);
                        showToast(`Updated public domain to ${normalized}`, 'success');
                      }}
                      className="h-9 px-3.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium cursor-pointer shrink-0"
                    >
                      Save Domain
                    </button>
                  )}
                </div>

                <div className="pt-2 border-t border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-slate-500">Shared Staff Application Portal</p>
                    <p className="text-xs font-mono text-indigo-700 truncate select-all">{sharedApplyUrl}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopy('shared-apply', sharedApplyUrl, 'Copied shared application portal link!')
                      }
                      className="h-8 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedKey === 'shared-apply' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedKey === 'shared-apply' ? 'Copied' : 'Copy Link'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyAllLinks}
                      className="h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy All</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Per-employee direct apply links */}
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {activeEmployees.map((emp) => {
                  const pin = computeEmployeeAccessCode(emp.id);
                  const url = buildEmployeeApplyUrl(emp.id, publicOrigin, emp.name);
                  const inviteMsg = `আসসালামু আলাইকুম ${emp.name},\nছুটি বা যেকোনো অফিসিয়াল আবেদনের জন্য আপনার ব্যক্তিগত লিংক:\n${url}\n\nপোর্টাল: ${sharedApplyUrl}\nফোন/ইমেইল: ${emp.phone || emp.email}\nPIN: ${pin}`;
                  return (
                    <div key={emp.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="flex items-center gap-3 min-w-0">
                        <EmployeeAvatar
                          name={emp.name}
                          avatarUrl={emp.avatarUrl}
                          sizeClass="w-9 h-9"
                          textSizeClass="text-xs"
                          className="shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-semibold text-slate-900 truncate">{emp.name}</p>
                            <span className="text-[11px] font-mono font-semibold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 tabular-nums">
                              PIN: {pin}
                            </span>
                          </div>
                          <p className="text-[11px] font-mono text-slate-500 truncate select-all" title={url}>
                            {url}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopy(`url-${emp.id}`, url, `Application link copied for ${emp.name}!`)
                          }
                          className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                        >
                          {copiedKey === `url-${emp.id}` ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>Link</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopy(`msg-${emp.id}`, inviteMsg, `Invite message copied for ${emp.name}!`)
                          }
                          className="h-8 px-2.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                        >
                          {copiedKey === `msg-${emp.id}` ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>Invite</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Application Detail & Approval Modal */}
      <ApplicationDetailModal
        application={selectedApplication}
        isOpen={Boolean(selectedApplication)}
        onClose={() => setSelectedApplication(null)}
        companyName={companySettings.companyName}
        isAdmin
        whatsappNumber={whatsappNumber}
        portalOrigin={publicOrigin}
        adminName={adminName}
        isProcessing={isProcessing}
        onDecision={async (app, status, note, syncLeave) => {
          await onReviewApplication(app, status, note, syncLeave);
          setSelectedApplication(null);
        }}
        onDelete={onDeleteApplication}
        showToast={showToast}
      />
    </div>
  );
};
